use bollard::models::{Network, NetworkInspect};
use bollard::query_parameters::InspectNetworkOptions;
use crate::state::AppState;

#[tauri::command]
pub async fn list_networks(state: tauri::State<'_, AppState>) -> Result<Vec<Network>, String> {
    state
        .docker()?
        .list_networks(None)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn inspect_network(
    state: tauri::State<'_, AppState>,
    name: String,
) -> Result<NetworkInspect, String> {
    let config = InspectNetworkOptions {
        verbose: true,
        scope: Some("global".to_string()),
    };
    state
        .docker()?
        .inspect_network(&name, Some(config))
        .await
        .map_err(|e| e.to_string())
}