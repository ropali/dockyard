// Prevents additional console window on Windows in release, DO NOT REMOVE!!
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use crate::commands::container::{container_operation, container_stats, delete_container, export_container, fetch_container_info, fetch_containers, get_container, get_container_processes, rename_container, stream_docker_logs};
use crate::commands::extra::{cancel_stream, get_version, ping, set_docker_host};
use crate::commands::image::{delete_image, export_image, image_history, image_info, list_images, tag_image};
use crate::commands::network::{inspect_network, list_networks};
use crate::commands::terminal::{
    close_terminal, get_available_terminals, resize_terminal, start_terminal, write_terminal,
};
use crate::commands::volume::{delete_volume, inspect_volume, list_volumes};
use crate::constants::DOCKER_HOST;
use crate::state::AppState;
use crate::utils::storage::{get_storage_path, setup_storage};
use tauri::Manager;
use tauri_plugin_store::StoreExt;

mod commands;
mod constants;
mod state;
mod utils;

fn main() {
    std::env::set_var("WEBKIT_DISABLE_COMPOSITING_MODE", "1");
    std::env::set_var("WEBKIT_DISABLE_DMABUF_RENDERER", "1");

    let state = AppState::default();

    tauri::Builder::default()
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_store::Builder::new().build())
        .manage(state)
        .setup(|app| {
            setup_storage(app);

            if let Ok(store) = app.store(get_storage_path()) {
                let stored_host = store
                    .get(DOCKER_HOST)
                    .and_then(|value| value.as_str().map(str::to_string));
                app.state::<AppState>().configure_docker_host(stored_host);
            }

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            // fetch_version,
            fetch_containers,
            fetch_container_info,
            get_container,
            stream_docker_logs,
            container_operation,
            list_images,
            image_info,
            image_history,
            delete_image,
            tag_image,
            list_volumes,
            inspect_volume,
            delete_volume,
            list_networks,
            inspect_network,
            container_stats,
            cancel_stream,
            export_image,
            get_version,
            ping,
            set_docker_host,
            get_available_terminals,
            rename_container,
            export_container,
            delete_container,
            get_container_processes,
            start_terminal,
            write_terminal,
            resize_terminal,
            close_terminal
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
