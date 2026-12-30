use crate::utils::terminal::Terminal;

#[tauri::command]
pub fn get_available_terminals() -> Vec<String> {
    Terminal::installed()
        .iter()
        .map(|terminal| terminal.app_name().to_string())
        .collect()
}
