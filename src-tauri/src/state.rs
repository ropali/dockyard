use std::collections::HashMap;
use std::pin::Pin;
use std::sync::atomic::{AtomicBool, AtomicU64};
use std::sync::{Arc, RwLock};
use std::time::Duration;

use bollard::errors::Error as BollardError;
use bollard::Docker;
use tokio::io::AsyncWrite;
use tokio::sync::Mutex as AsyncMutex;

pub type TerminalInput = Arc<AsyncMutex<Pin<Box<dyn AsyncWrite + Send>>>>;

const DOCKER_CONNECT_TIMEOUT: Duration = Duration::from_secs(20);

struct DockerConfig {
    host: Option<String>,
    client: Option<Docker>,
    generation: u64,
}

pub struct TerminalSession {
    pub exec_id: String,
    pub input: TerminalInput,
    pub cancel: Arc<AtomicBool>,
}

pub struct AppState {
    docker: Arc<RwLock<DockerConfig>>,
    pub cancel_stats: Arc<AtomicBool>,
    pub log_stream_id: Arc<AtomicU64>,
    pub terminal_sessions: Arc<AsyncMutex<HashMap<String, TerminalSession>>>,
}

impl AppState {
    pub fn default() -> Self {
        AppState {
            docker: Arc::new(RwLock::new(DockerConfig {
                host: None,
                client: None,
                generation: 0,
            })),
            cancel_stats: Arc::new(AtomicBool::new(false)),
            log_stream_id: Arc::new(AtomicU64::new(0)),
            terminal_sessions: Arc::new(AsyncMutex::new(HashMap::new())),
        }
    }

    /// Configure the Docker host without connecting. Used at startup to apply
    /// the persisted setting before the first command runs.
    pub fn configure_docker_host(&self, host: Option<String>) {
        let normalized = host.as_deref().and_then(normalize_docker_host);
        let mut config = self.docker.write().expect("Docker client lock poisoned");
        config.host = normalized;
        config.client = None;
        config.generation = config.generation.wrapping_add(1);
    }

    /// Returns the configured Docker host, or `None` when Docker's default
    /// socket/context should be used.
    pub fn docker_host(&self) -> Option<String> {
        self.docker
            .read()
            .expect("Docker client lock poisoned")
            .host
            .clone()
    }

    /// Validate and apply a new Docker host. The previous connection is kept
    /// when the new host cannot be reached.
    pub async fn apply_docker_host(&self, host: Option<String>) -> Result<(), String> {
        let normalized = host.as_deref().and_then(normalize_docker_host);
        let client = Self::connect_docker(normalized.as_deref())?;

        match tokio::time::timeout(DOCKER_CONNECT_TIMEOUT, client.ping()).await {
            Ok(Ok(_)) => {}
            Ok(Err(error)) => {
                return Err(connection_error(normalized.as_deref(), &error));
            }
            Err(_) => {
                return Err(format!(
                    "Timed out connecting to {}",
                    host_label(normalized.as_deref())
                ));
            }
        }

        let generation = {
            let mut config = self.docker.write().expect("Docker client lock poisoned");
            config.host = normalized;
            config.client = Some(client.clone());
            config.generation = config.generation.wrapping_add(1);
            config.generation
        };

        self.spawn_version_negotiation(client, generation);
        Ok(())
    }

    /// Returns a Docker client, connecting lazily so the app can still start
    /// when the Docker daemon is not running yet.
    pub fn docker(&self) -> Result<Docker, String> {
        loop {
            let (host, generation, existing) = {
                let config = self.docker.read().expect("Docker client lock poisoned");
                (config.host.clone(), config.generation, config.client.clone())
            };

            if let Some(client) = existing {
                return Ok(client);
            }

            let docker = Self::connect_docker(host.as_deref())?;

            let should_negotiate = {
                let mut config = self.docker.write().expect("Docker client lock poisoned");
                if config.generation != generation {
                    // The host changed while we were connecting; retry with
                    // the new settings instead of caching a stale client.
                    drop(config);
                    continue;
                }
                if let Some(client) = config.client.clone() {
                    return Ok(client);
                }
                config.client = Some(docker.clone());
                true
            };

            if should_negotiate {
                // Negotiate the API version in the background so older Docker
                // engines stay compatible. The unversioned client works until
                // negotiation completes.
                self.spawn_version_negotiation(docker.clone(), generation);
            }

            return Ok(docker);
        }
    }

    fn spawn_version_negotiation(&self, docker: Docker, generation: u64) {
        let shared = Arc::clone(&self.docker);
        tauri::async_runtime::spawn(async move {
            if let Ok(negotiated) = docker.negotiate_version().await {
                let mut config = shared.write().expect("Docker client lock poisoned");
                if config.generation == generation {
                    config.client = Some(negotiated);
                }
            }
        });
    }

    fn connect_docker(host: Option<&str>) -> Result<Docker, String> {
        let result = match host {
            Some(host) => Docker::connect_with_host(host),
            None => Docker::connect_with_defaults(),
        };

        result.map_err(|error| connection_error(host, &error))
    }
}

fn host_label(host: Option<&str>) -> String {
    match host {
        Some(host) => format!("Docker daemon at {host}"),
        None => "the default Docker daemon".to_string(),
    }
}

fn connection_error(host: Option<&str>, error: &BollardError) -> String {
    match error {
        BollardError::UnsupportedURISchemeError { uri } => {
            #[cfg(not(unix))]
            if uri.starts_with("ssh://") {
                return "SSH Docker connections are not supported on Windows. Forward the remote Docker socket over SSH and connect via tcp:// or https:// instead.".to_string();
            }

            format!(
                "Unsupported Docker host URL: {uri}. Use unix://, tcp://, http://, https://, ssh://, or npipe://."
            )
        }
        BollardError::CertPathError { path } => format!(
            "Failed to connect to {}: Docker TLS certificate or key not found or invalid at {}. Set DOCKER_CERT_PATH or place ca.pem, cert.pem and key.pem in ~/.docker.",
            host_label(host),
            path.display()
        ),
        _ => format!("Failed to connect to {}: {error}", host_label(host)),
    }
}

/// Normalize a user-provided Docker host. Empty input selects Docker's default
/// resolution (environment variables, active context, then platform default).
/// Bare Unix socket paths become `unix://` URLs and bare `host:port` values
/// become `tcp://` URLs.
pub fn normalize_docker_host(input: &str) -> Option<String> {
    let trimmed = input.trim();
    if trimmed.is_empty() {
        return None;
    }

    if trimmed.contains("://") {
        return Some(trimmed.to_string());
    }

    if trimmed.starts_with('/') {
        return Some(format!("unix://{trimmed}"));
    }

    if trimmed.starts_with("//./pipe/") || trimmed.starts_with(r"\\.\pipe\") {
        let pipe = trimmed.replace('\\', "/");
        return Some(format!("npipe://{pipe}"));
    }

    if trimmed.contains('@') {
        return Some(format!("ssh://{trimmed}"));
    }

    Some(format!("tcp://{trimmed}"))
}

#[cfg(test)]
mod tests {
    use super::normalize_docker_host;

    #[test]
    fn normalizes_docker_hosts() {
        assert_eq!(normalize_docker_host("  "), None);
        assert_eq!(
            normalize_docker_host("/var/run/docker.sock"),
            Some("unix:///var/run/docker.sock".to_string())
        );
        assert_eq!(
            normalize_docker_host("unix:///run/user/1000/podman/podman.sock"),
            Some("unix:///run/user/1000/podman/podman.sock".to_string())
        );
        assert_eq!(
            normalize_docker_host("192.168.1.10:2375"),
            Some("tcp://192.168.1.10:2375".to_string())
        );
        assert_eq!(
            normalize_docker_host("tcp://host:2375"),
            Some("tcp://host:2375".to_string())
        );
        assert_eq!(
            normalize_docker_host("ssh://user@server"),
            Some("ssh://user@server".to_string())
        );
        assert_eq!(
            normalize_docker_host("user@server"),
            Some("ssh://user@server".to_string())
        );
        assert_eq!(
            normalize_docker_host("https://server:2376"),
            Some("https://server:2376".to_string())
        );
        assert_eq!(
            normalize_docker_host(r"\\.\pipe\docker_engine"),
            Some("npipe:////./pipe/docker_engine".to_string())
        );
    }
}
