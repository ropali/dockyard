use std::sync::{atomic::AtomicBool, Arc, RwLock};

use bollard::Docker;

pub struct AppState {
    docker: Arc<RwLock<Option<Docker>>>,
    pub cancel_stats: Arc<AtomicBool>,
    pub cancel_logs: Arc<AtomicBool>,
}

impl AppState {
    pub fn default() -> Self {
        AppState {
            docker: Arc::new(RwLock::new(None)),
            cancel_stats: Arc::new(AtomicBool::new(false)),
            cancel_logs: Arc::new(AtomicBool::new(false)),
        }
    }

    /// Returns a Docker client, connecting lazily so the app can still start
    /// when the Docker daemon is not running yet.
    pub fn docker(&self) -> Result<Docker, String> {
        if let Some(docker) = self
            .docker
            .read()
            .expect("Docker client lock poisoned")
            .as_ref()
        {
            return Ok(docker.clone());
        }

        let docker = Docker::connect_with_defaults()
            .map_err(|e| format!("Failed to connect to Docker daemon: {e}"))?;

        let mut guard = self.docker.write().expect("Docker client lock poisoned");
        if let Some(existing) = guard.as_ref() {
            return Ok(existing.clone());
        }
        let client = docker.clone();
        *guard = Some(docker.clone());
        drop(guard);

        // Negotiate the API version in the background so older Docker engines
        // stay compatible. The unversioned client works until negotiation completes.
        let shared = Arc::clone(&self.docker);
        tauri::async_runtime::spawn(async move {
            if let Ok(negotiated) = docker.negotiate_version().await {
                *shared.write().expect("Docker client lock poisoned") = Some(negotiated);
            }
        });

        Ok(client)
    }
}
