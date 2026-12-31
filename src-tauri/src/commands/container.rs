use crate::state::AppState;
use crate::utils::storage::get_user_download_dir;
use crate::utils::terminal::{get_terminal, open_terminal};
use bollard::query_parameters::{
    ListContainersOptions, LogsOptions, RemoveContainerOptions, RenameContainerOptions,
    StatsOptions, TopOptions,
};
use bollard::models::{ContainerInspectResponse, ContainerSummary};
use futures_util::StreamExt;
use std::collections::HashMap;
use std::io::ErrorKind;
use std::sync::atomic::Ordering;
use tauri::Emitter;
use tokio::fs::File;
use tokio::io::AsyncWriteExt;

#[tauri::command]
pub async fn fetch_containers(
    state: tauri::State<'_, AppState>,
) -> Result<Vec<ContainerSummary>, String> {
    let opts = ListContainersOptions {
        all: true,
        ..Default::default()
    };

    state
        .docker()?
        .list_containers(Some(opts))
        .await
        .map_err(|e| e.to_string())
}
#[tauri::command]
pub async fn get_container(
    state: tauri::State<'_, AppState>,
    c_id: String,
) -> Result<ContainerSummary, String> {
    let mut list_container_filters = HashMap::new();
    list_container_filters.insert(String::from("id"), vec![c_id]);

    let opts = ListContainersOptions {
        all: true,
        filters: Some(list_container_filters),
        ..Default::default()
    };

    state
        .docker()?
        .list_containers(Some(opts))
        .await
        .map_err(|e| e.to_string())?
        .into_iter()
        .next()
        .ok_or_else(|| "Container not found".to_string())
}

#[tauri::command]
pub async fn fetch_container_info(
    state: tauri::State<'_, AppState>,
    c_id: String,
) -> Result<ContainerInspectResponse, String> {
    state
        .docker()?
        .inspect_container(c_id.as_str(), None)
        .await
        .map_err(|e| e.to_string())
}

const INITIAL_LOG_TAIL_LINES: &str = "500";

#[tauri::command]
pub async fn stream_docker_logs(
    state: tauri::State<'_, AppState>,
    app_handle: tauri::AppHandle,
    container_name: String,
) -> Result<(), String> {
    // Only the most recent log stream is allowed to emit events.
    let stream_id = state.log_stream_id.fetch_add(1, Ordering::Relaxed) + 1;

    let docker = state.docker()?;
    let mut stream = docker.logs(
        &container_name,
        Some(LogsOptions {
            follow: true,
            stdout: true,
            stderr: false,
            tail: INITIAL_LOG_TAIL_LINES.to_string(),
            ..Default::default()
        }),
    );

    while let Some(msg) = stream.next().await {
        if state.log_stream_id.load(Ordering::Relaxed) != stream_id {
            break;
        }

        match msg {
            Ok(log) => {
                if app_handle.emit("log_chunk", log.to_string()).is_err() {
                    break;
                }
            }
            Err(error) => {
                eprintln!("Failed to stream logs: {error}");
                break;
            }
        }
    }

    Ok(())
}

#[tauri::command]
pub async fn delete_container(
    state: tauri::State<'_, AppState>,
    container_name: String,
    force: bool,
    del_volume: bool,
) -> Result<String, String> {
    let opts = RemoveContainerOptions {
        v: del_volume,
        force,
        link: false,
    };

    match state
        .docker()?
        .remove_container(&container_name, Option::from(opts))
        .await
    {
        Ok(_) => Ok("Deleted container".to_string()),
        Err(e) => Err(format!("Failed to delete container: {}", e.to_string())),
    }
}

#[tauri::command]
pub async fn container_operation(
    state: tauri::State<'_, AppState>,
    app_handle: tauri::AppHandle,
    container_name: String,
    op_type: String,
) -> Result<String, String> {
    let docker = state.docker()?;

    let res = match op_type.as_str() {
        "start" => match docker
            .start_container(&container_name, None)
            .await
        {
            Ok(_) => Ok("Container started".to_string()),
            Err(e) => Err(format!("Failed to start container: {}", e.to_string())),
        },
        "stop" => match docker.stop_container(&container_name, None).await {
            Ok(_) => Ok("Container stopped".to_string()),
            Err(e) => Err(format!("Failed to stop container: {}", e.to_string())),
        },
        "restart" => match docker.restart_container(&container_name, None).await {
            Ok(_) => Ok("Container restarted".to_string()),
            Err(e) => Err(format!("Failed to restart container: {}", e.to_string())),
        },
        "web" => {
            let mut list_container_filters = std::collections::HashMap::new();
            list_container_filters.insert(String::from("name"), vec![container_name.clone()]);

            let opts = ListContainersOptions {
                all: true,
                filters: Some(list_container_filters),
                ..Default::default()
            };

            let container = docker
                .list_containers(Some(opts))
                .await
                .map_err(|e| e.to_string())?
                .into_iter()
                .next()
                .ok_or_else(|| "Container not found".to_string())?;

            open_container_url(container)
        }
        "exec" => {
            let terminal = get_terminal(&app_handle).await.map_err(|e| e.to_string())?;
            let docker_host = state.docker_host();
            match open_terminal(&terminal, Some("exec"), Some(&container_name), docker_host.as_deref()) {
                Ok(_) => Ok("Opening terminal".to_string()),
                Err(e) => {
                    let error_msg = e.to_string();

                    if error_msg.contains("deprecated") {
                        Ok("Terminal opened".to_string())
                    } else {
                        Err(format!("Failed to open terminal: {}", error_msg))
                    }
                }
            }
        }
        _ => Err("Invalid operation type".to_string()),
    };

    res
}

fn open_container_url(container: ContainerSummary) -> Result<String, String> {
    let path = format!(
        "http://0.0.0.0:{}",
        container.ports.unwrap()[0]
            .public_port
            .ok_or_else(|| "Port not available".to_string())?
    );
    match open::that(path.clone()) {
        Ok(_) => Ok(format!("Opening '{}'.", path)),
        Err(err) => Err(format!("Failed to open '{}': {}", path, err)),
    }
}

#[tauri::command]
pub async fn container_stats(
    state: tauri::State<'_, AppState>,
    app_handle: tauri::AppHandle,
    c_id: String,
) -> Result<(), String> {
    let options = Some(StatsOptions {
        stream: true,
        one_shot: false,
    });

    let docker = state.docker()?;
    let stream = &mut docker.stats(&c_id, options);

    state.cancel_stats.store(false, Ordering::Relaxed);

    while let Some(Ok(stats)) = stream.next().await {
        if state.cancel_stats.load(Ordering::Relaxed) {
            break; // Stop emitting events if the flag is set
        }

        app_handle
            .emit("stats", stats)
            .expect("Failed to emit stats data");
    }

    Ok(())
}

#[tauri::command]
pub async fn rename_container(
    state: tauri::State<'_, AppState>,
    name: String,
    new_name: String,
) -> Result<String, String> {
    let opts = RenameContainerOptions { name: new_name.clone() };
    state
        .docker()?
        .rename_container(&name, opts)
        .await
        .map(|_| {
            format!(
                "Container '{}' successfully renamed to '{}'",
                name, new_name
            )
        })
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn export_container(
    state: tauri::State<'_, AppState>,
    name: String,
) -> Result<String, String> {
    let download_dir = get_user_download_dir()?;

    let path = format!("{download_dir}/{name}.tar.gz");

    let file_result = File::create_new::<&str>(path.as_ref()).await;
    match file_result {
        Ok(mut file) => {
            let docker = state.docker()?;
            let mut stream = docker.export_container(&name);
            while let Some(response) = stream.next().await {
                file.write_all(&response.unwrap()).await.unwrap();
            }
            Ok(String::from(format!("Image exported at {}", path.clone())))
        }
        Err(err) => {
            let kind = err.kind();
            match kind {
                ErrorKind::PermissionDenied => Err(String::from(format!(
                    "Permission denied to open target file: {path}"
                ))),
                ErrorKind::AlreadyExists => {
                    Err(String::from(format!("Target file already exist at {path}")))
                }
                _ => Err(String::from(format!("Failed to open target file: {path}"))),
            }
        }
    }
}

#[tauri::command]
pub async fn get_container_processes(
    state: tauri::State<'_, AppState>,
    container: String,
) -> Result<Vec<Vec<String>>, String> {
    let options = Some(TopOptions {
        ps_args: "aux".to_string(),
    });

    let docker = state.docker()?;
    let result = docker.top_processes(&container, options).await;

    match result {
        Ok(processes) => Ok(processes
            .processes
            .expect("Failed to get processes from docker container")),
        Err(e) => return Err(e.to_string()),
    }
}
