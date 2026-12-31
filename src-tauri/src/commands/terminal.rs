use crate::state::{AppState, TerminalSession};
use crate::utils::terminal::Terminal;
use base64::engine::general_purpose::STANDARD;
use base64::Engine as _;
use bollard::exec::{CreateExecOptions, ResizeExecOptions, StartExecOptions, StartExecResults};
use futures_util::StreamExt;
use serde::Serialize;
use std::sync::atomic::Ordering;
use std::sync::Arc;
use tauri::{AppHandle, Emitter};
use tokio::io::AsyncWriteExt;

#[tauri::command]
pub fn get_available_terminals() -> Vec<String> {
    Terminal::installed()
        .iter()
        .map(|terminal| terminal.app_name().to_string())
        .collect()
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct TerminalOutputPayload {
    session_id: String,
    data: String,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct TerminalExitPayload {
    session_id: String,
    exit_code: Option<i64>,
    message: Option<String>,
}

/// Starts an interactive shell (bash when available, otherwise sh) inside a
/// running container and streams its TTY output over Tauri events.
#[tauri::command]
pub async fn start_terminal(
    state: tauri::State<'_, AppState>,
    app_handle: AppHandle,
    session_id: String,
    container_name: String,
    cols: u16,
    rows: u16,
) -> Result<(), String> {
    let cols = if cols == 0 { 80 } else { cols };
    let rows = if rows == 0 { 24 } else { rows };

    let docker = state.docker()?;

    let config: CreateExecOptions<String> = CreateExecOptions {
        cmd: Some(vec![
            "/bin/sh".to_string(),
            "-c".to_string(),
            "if command -v bash >/dev/null 2>&1; then exec bash; else exec sh; fi".to_string(),
        ]),
        attach_stdin: Some(true),
        attach_stdout: Some(true),
        attach_stderr: Some(true),
        tty: Some(true),
        env: Some(vec![
            "TERM=xterm-256color".to_string(),
            "COLORTERM=truecolor".to_string(),
        ]),
        ..Default::default()
    };

    let exec = docker
        .create_exec(&container_name, config)
        .await
        .map_err(|e| format!("Failed to create terminal session: {e}"))?;

    let attached = docker
        .start_exec(
            &exec.id,
            Some(StartExecOptions {
                detach: false,
                tty: true,
                output_capacity: None,
            }),
        )
        .await
        .map_err(|e| format!("Failed to start terminal session: {e}"))?;

    let StartExecResults::Attached { mut output, input } = attached else {
        return Err("Failed to attach to the terminal session".to_string());
    };

    // Apply the initial terminal size now that the TTY exists.
    if let Err(error) = docker
        .resize_exec(
            &exec.id,
            ResizeExecOptions {
                width: cols,
                height: rows,
            },
        )
        .await
    {
        eprintln!("Failed to resize exec TTY: {error}");
    }

    let input = Arc::new(tokio::sync::Mutex::new(input));
    let cancel = Arc::new(std::sync::atomic::AtomicBool::new(false));

    {
        let mut sessions = state.terminal_sessions.lock().await;
        if let Some(previous) = sessions.remove(&session_id) {
            previous.cancel.store(true, Ordering::Relaxed);
        }
        sessions.insert(
            session_id.clone(),
            TerminalSession {
                exec_id: exec.id.clone(),
                input: Arc::clone(&input),
                cancel: Arc::clone(&cancel),
            },
        );
    }

    let sessions = Arc::clone(&state.terminal_sessions);
    let task_session_id = session_id.clone();
    let task_exec_id = exec.id.clone();
    let task_docker = docker.clone();
    let task_app_handle = app_handle.clone();

    tauri::async_runtime::spawn(async move {
        let mut stream_error: Option<String> = None;

        while !cancel.load(Ordering::Relaxed) {
            match output.next().await {
                Some(Ok(chunk)) => {
                    let payload = TerminalOutputPayload {
                        session_id: task_session_id.clone(),
                        data: STANDARD.encode(chunk.into_bytes()),
                    };
                    if task_app_handle.emit("terminal_output", payload).is_err() {
                        break;
                    }
                }
                Some(Err(error)) => {
                    stream_error = Some(error.to_string());
                    break;
                }
                None => break,
            }
        }

        // Drop the stdin handle so the exec session can terminate cleanly.
        {
            let mut sessions = sessions.lock().await;
            let should_remove = sessions
                .get(&task_session_id)
                .map(|session| session.exec_id == task_exec_id)
                .unwrap_or(false);
            if should_remove {
                sessions.remove(&task_session_id);
            }
        }

        let exit_code = task_docker
            .inspect_exec(&task_exec_id)
            .await
            .ok()
            .and_then(|info| info.exit_code);

        let _ = task_app_handle.emit(
            "terminal_exit",
            TerminalExitPayload {
                session_id: task_session_id,
                exit_code,
                message: stream_error,
            },
        );
    });

    Ok(())
}

#[tauri::command]
pub async fn write_terminal(
    state: tauri::State<'_, AppState>,
    session_id: String,
    data: String,
) -> Result<(), String> {
    let input = {
        let sessions = state.terminal_sessions.lock().await;
        sessions
            .get(&session_id)
            .map(|session| Arc::clone(&session.input))
    };

    let Some(input) = input else {
        return Ok(());
    };

    let mut writer = input.lock().await;
    writer
        .write_all(data.as_bytes())
        .await
        .map_err(|e| format!("Failed to write to terminal: {e}"))?;
    writer
        .flush()
        .await
        .map_err(|e| format!("Failed to flush terminal input: {e}"))?;

    Ok(())
}

#[tauri::command]
pub async fn resize_terminal(
    state: tauri::State<'_, AppState>,
    session_id: String,
    cols: u16,
    rows: u16,
) -> Result<(), String> {
    if cols == 0 || rows == 0 {
        return Ok(());
    }

    let exec_id = {
        let sessions = state.terminal_sessions.lock().await;
        sessions
            .get(&session_id)
            .map(|session| session.exec_id.clone())
    };

    let Some(exec_id) = exec_id else {
        return Ok(());
    };

    let docker = state.docker()?;
    docker
        .resize_exec(
            &exec_id,
            ResizeExecOptions {
                width: cols,
                height: rows,
            },
        )
        .await
        .map_err(|e| format!("Failed to resize terminal: {e}"))
}

#[tauri::command]
pub async fn close_terminal(
    state: tauri::State<'_, AppState>,
    session_id: String,
) -> Result<(), String> {
    let session = {
        let mut sessions = state.terminal_sessions.lock().await;
        sessions.remove(&session_id)
    };

    if let Some(session) = session {
        session.cancel.store(true, Ordering::Relaxed);
        let mut writer = session.input.lock().await;
        let _ = writer.write_all(b"exit\n").await;
        let _ = writer.flush().await;
    }

    Ok(())
}
