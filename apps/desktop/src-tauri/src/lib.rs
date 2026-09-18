mod serial;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(serial::SerialState::default())
        .invoke_handler(tauri::generate_handler![
            serial::list_uno_ports,
            serial::connect_uno,
            serial::ping_uno,
            serial::status_uno,
            serial::disconnect_uno
        ])
        .run(tauri::generate_context!())
        .expect("failed to run ECU Bench Studio");
}
