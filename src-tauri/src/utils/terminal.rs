use crate::constants::DOCKER_TERMINAL;
use crate::constants::{MACOS_COMMAND_TEMPLATE, WINDOWS_COMMAND_TEMPLATE};
use crate::utils::storage::get_storage_path;
use std::env;
use std::path::{Path, PathBuf};
use std::process::Command;
use tauri::{AppHandle, Wry};
use tauri_plugin_store::StoreExt;

#[derive(Debug, Clone, Copy)]
pub struct Terminal {
    app_name: &'static str,
    command_template: &'static str,
    os: &'static str,
}

const LINUX_TERMINALS: &[Terminal] = &[
    Terminal {
        app_name: "gnome-terminal",
        command_template: "gnome-terminal -- sh -c \"{cmd}\"",
        os: "linux",
    },
    Terminal {
        app_name: "konsole",
        command_template: "konsole -e sh -c \"{cmd}\"",
        os: "linux",
    },
    Terminal {
        app_name: "kitty",
        command_template: "kitty sh -c \"{cmd}\"",
        os: "linux",
    },
    Terminal {
        app_name: "alacritty",
        command_template: "alacritty -e sh -c \"{cmd}\"",
        os: "linux",
    },
    Terminal {
        app_name: "wezterm",
        command_template: "wezterm start -- sh -c \"{cmd}\"",
        os: "linux",
    },
    Terminal {
        app_name: "foot",
        command_template: "foot sh -c \"{cmd}\"",
        os: "linux",
    },
    Terminal {
        app_name: "ghostty",
        command_template: "ghostty -e sh -c \"{cmd}\"",
        os: "linux",
    },
    Terminal {
        app_name: "xterm",
        command_template: "xterm -e sh -c \"{cmd}\"",
        os: "linux",
    },
    Terminal {
        app_name: "terminator",
        command_template: "terminator -x sh -c \"{cmd}\"",
        os: "linux",
    },
    Terminal {
        app_name: "xfce4-terminal",
        command_template: "xfce4-terminal -x sh -c \"{cmd}\"",
        os: "linux",
    },
    Terminal {
        app_name: "tilix",
        command_template: "tilix -e sh -c \"{cmd}\"",
        os: "linux",
    },
    Terminal {
        app_name: "mate-terminal",
        command_template: "mate-terminal -x sh -c \"{cmd}\"",
        os: "linux",
    },
    Terminal {
        app_name: "qterminal",
        command_template: "qterminal -e sh -c \"{cmd}\"",
        os: "linux",
    },
    Terminal {
        app_name: "urxvt",
        command_template: "urxvt -e sh -c \"{cmd}\"",
        os: "linux",
    },
    Terminal {
        app_name: "rxvt",
        command_template: "rxvt -e sh -c \"{cmd}\"",
        os: "linux",
    },
    Terminal {
        app_name: "st",
        command_template: "st -e sh -c \"{cmd}\"",
        os: "linux",
    },
];

const MACOS_TERMINALS: &[Terminal] = &[
    Terminal {
        app_name: "Terminal",
        command_template: MACOS_COMMAND_TEMPLATE,
        os: "macos",
    },
    Terminal {
        app_name: "iTerm",
        command_template: MACOS_COMMAND_TEMPLATE,
        os: "macos",
    },
    Terminal {
        app_name: "WezTerm",
        command_template: MACOS_COMMAND_TEMPLATE,
        os: "macos",
    },
    Terminal {
        app_name: "Alacritty",
        command_template: MACOS_COMMAND_TEMPLATE,
        os: "macos",
    },
    Terminal {
        app_name: "kitty",
        command_template: MACOS_COMMAND_TEMPLATE,
        os: "macos",
    },
    Terminal {
        app_name: "Ghostty",
        command_template: MACOS_COMMAND_TEMPLATE,
        os: "macos",
    },
];

const WINDOWS_TERMINALS: &[Terminal] = &[
    Terminal {
        app_name: "cmd.exe",
        command_template: WINDOWS_COMMAND_TEMPLATE,
        os: "windows",
    },
    Terminal {
        app_name: "powershell.exe",
        command_template: WINDOWS_COMMAND_TEMPLATE,
        os: "windows",
    },
];

fn is_executable_file(path: &Path) -> bool {
    if !path.is_file() {
        return false;
    }

    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        return path
            .metadata()
            .map(|metadata| metadata.permissions().mode() & 0o111 != 0)
            .unwrap_or(false);
    }

    #[cfg(not(unix))]
    {
        true
    }
}

fn find_in_path(binary: &str) -> bool {
    if binary.contains('/') || binary.contains('\\') {
        return is_executable_file(Path::new(binary));
    }

    let Some(path_var) = env::var_os("PATH") else {
        return false;
    };

    env::split_paths(&path_var).any(|directory| is_executable_file(&directory.join(binary)))
}

fn is_macos_app_installed(app_name: &str) -> bool {
    let bundle_name = format!("{}.app", app_name);
    let mut candidates: Vec<PathBuf> = vec![
        PathBuf::from("/Applications").join(&bundle_name),
        PathBuf::from("/System/Applications/Utilities").join(&bundle_name),
    ];

    if let Some(home) = env::var_os("HOME") {
        candidates.push(PathBuf::from(home).join("Applications").join(&bundle_name));
    }

    candidates.iter().any(|candidate| candidate.exists()) || find_in_path(app_name)
}

impl Terminal {
    pub fn app_name(&self) -> &'static str {
        self.app_name
    }

    pub fn command_template(&self) -> &'static str {
        self.command_template
    }

    pub fn variants() -> &'static [Terminal] {
        if cfg!(target_os = "windows") {
            WINDOWS_TERMINALS
        } else if cfg!(target_os = "macos") {
            MACOS_TERMINALS
        } else {
            LINUX_TERMINALS
        }
    }

    pub fn is_installed(&self) -> bool {
        if self.os == "macos" {
            is_macos_app_installed(self.app_name)
        } else {
            find_in_path(self.app_name)
        }
    }

    pub fn installed() -> Vec<Terminal> {
        Self::variants()
            .iter()
            .copied()
            .filter(Terminal::is_installed)
            .collect()
    }

    pub fn from_str(s: &str) -> Result<Self, String> {
        let trimmed = s.trim();
        let name = Path::new(trimmed)
            .file_name()
            .and_then(|value| value.to_str())
            .unwrap_or(trimmed);

        Self::variants()
            .iter()
            .copied()
            .find(|terminal| terminal.app_name.eq_ignore_ascii_case(name))
            .ok_or_else(|| format!("Unknown terminal: {}", s))
    }
}

// Find an installed terminal to use as the default, preferring the user's
// configured $TERMINAL when it is one of the supported terminals.
pub fn find_default_terminal() -> Option<Terminal> {
    if let Some(env_terminal) = env::var_os("TERMINAL") {
        if let Some(name) = Path::new(&env_terminal).file_name().and_then(|value| value.to_str()) {
            if let Ok(terminal) = Terminal::from_str(name) {
                if terminal.is_installed() {
                    return Some(terminal);
                }
            }
        }
    }

    Terminal::installed().into_iter().next()
}

pub async fn get_terminal(app: &AppHandle<Wry>) -> Result<Terminal, String> {
    let path = get_storage_path();
    let path = path.as_path();

    let store = app
        .store(path)
        .map_err(|e| format!("Failed to access store path: {}", e))?;

    if let Some(value) = store.get(DOCKER_TERMINAL) {
        if let Some(terminal_str) = value.as_str().map(str::trim).filter(|value| !value.is_empty()) {
            if let Ok(terminal) = Terminal::from_str(terminal_str) {
                if terminal.is_installed() {
                    return Ok(terminal);
                }
            }
        }
    }

    let default_terminal = find_default_terminal().ok_or_else(|| {
        "No supported terminal emulator was found on this system".to_string()
    })?;
    let app_name = default_terminal.app_name().to_string();

    // Remember the newly detected terminal so the next launch uses it directly.
    store.set(DOCKER_TERMINAL, app_name);

    Ok(default_terminal)
}

fn shell_quote(value: &str) -> String {
    #[cfg(target_os = "windows")]
    {
        format!("\"{}\"", value.replace('"', "\\\""))
    }
    #[cfg(not(target_os = "windows"))]
    {
        format!("'{}'", value.replace('\'', "'\\''"))
    }
}

pub fn open_terminal(
    term_app: &Terminal,
    command: Option<&str>,
    container_name: Option<&str>,
    docker_host: Option<&str>,
) -> Result<String, String> {
    let docker = match docker_host {
        Some(host) => format!("docker -H {}", shell_quote(host)),
        None => "docker".to_string(),
    };

    let command = match command {
        Some("exec") => match container_name {
            Some(container) => format!("{docker} exec -it {} sh", container),
            None => return Err("Container name must be provided for 'exec' command".to_string()),
        },
        Some(cmd) => cmd.to_string(),
        None => return Err("No command provided".to_string()),
    };

    let command_template = term_app.command_template();
    let shell_command = command_template
        .replace("{cmd}", &command)
        .replace("{app_name}", term_app.app_name());

    let (shell, args) = if cfg!(target_os = "windows") {
        ("cmd.exe", vec!["/C", "start", "cmd", "/K", &shell_command])
    } else {
        ("sh", vec!["-c", &shell_command])
    };

    Command::new(shell)
        .args(&args)
        .spawn()
        .map_err(|err| format!("Failed to execute terminal command: {}", err))?;

    Ok(format!("Opening terminal with command: '{}'", command))
}
