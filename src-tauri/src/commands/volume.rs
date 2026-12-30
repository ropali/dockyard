use bollard::models::{Volume, VolumeListResponse};
use bollard::query_parameters::RemoveVolumeOptions;
use crate::state::AppState;

#[tauri::command]
pub async fn list_volumes(state: tauri::State<'_, AppState>) -> Result<VolumeListResponse, String> {
    state
        .docker()?
        .list_volumes(None::<bollard::query_parameters::ListVolumesOptions>)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn inspect_volume(
    state: tauri::State<'_, AppState>,
    name: String,
) -> Result<Volume, String> {
    state
        .docker()?
        .inspect_volume(&name)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn delete_volume(
    state: tauri::State<'_, AppState>,
    name: String,
) -> Result<String, String> {
    state
        .docker()?
        .remove_volume(&name, None::<RemoveVolumeOptions>)
        .await
        .map_err(|e| format!("Failed to delete volume: {}", e))?;

    Ok("Deleted volume".to_string())
}