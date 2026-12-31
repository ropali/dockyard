use std::sync::atomic::Ordering;
use bollard::models::SystemVersion;
use crate::state::AppState;

#[tauri::command]
pub fn cancel_stream(state: tauri::State<'_, AppState>, stream_type: String) {
    match stream_type.as_ref() {
        "stats" => state.cancel_stats.store(true, Ordering::Relaxed),
        "logs" => {
            state.log_stream_id.fetch_add(1, Ordering::Relaxed);
        }
        _ => {}
    };

}

#[tauri::command]
pub async fn get_version(state: tauri::State<'_, AppState>) -> Result<SystemVersion, String> {
    state.docker()?.version().await.map_err(|e| {e.to_string()})
}


#[tauri::command]
pub async fn ping(state: tauri::State<'_, AppState>) -> Result<String, String> {
    state.docker()?.ping().await.map_err(|e| {e.to_string()})
}

#[tauri::command]
pub async fn set_docker_host(
    state: tauri::State<'_, AppState>,
    host: Option<String>,
) -> Result<(), String> {
    state.apply_docker_host(host).await
}
