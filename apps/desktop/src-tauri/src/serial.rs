use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use serialport::{SerialPort, SerialPortType};
use std::io::{Read, Write};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};
use tauri::State;

const BAUD_RATE: u32 = 115_200;
const FRAME_LIMIT: usize = 512;
const RESPONSE_TIMEOUT: Duration = Duration::from_millis(1_000);

#[derive(Default, Clone)]
pub struct SerialState {
    inner: Arc<Mutex<Option<Session>>>,
}

struct Session {
    port: Box<dyn SerialPort>,
    sequence: u64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PortCandidate {
    port_name: String,
    display_name: String,
}

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HelloPayload {
    device_id: String,
    display_name: String,
    firmware_version: String,
    protocol_version: u8,
    capabilities: Capabilities,
}

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Capabilities {
    ckp_generator: bool,
    cmp_generator: bool,
    supported_rpm_range: RpmRange,
}

#[derive(Serialize, Deserialize)]
pub struct RpmRange {
    minimum: u16,
    maximum: u16,
}

fn compatible_ports() -> Result<Vec<serialport::SerialPortInfo>, String> {
    let ports = serialport::available_ports().map_err(|error| error.to_string())?;
    Ok(ports
        .into_iter()
        .filter(|port| match &port.port_type {
            SerialPortType::UsbPort(usb) => usb.vid == 0x2341 && usb.pid == 0x0043,
            _ => false,
        })
        .collect())
}

#[tauri::command]
pub async fn list_uno_ports() -> Result<Vec<PortCandidate>, String> {
    tauri::async_runtime::spawn_blocking(|| {
        Ok(compatible_ports()?
            .into_iter()
            .map(|port| PortCandidate {
                display_name: format!("Arduino Uno ({})", port.port_name),
                port_name: port.port_name,
            })
            .collect())
    })
    .await
    .map_err(|error| error.to_string())?
}

fn request(session: &mut Session, command: &str) -> Result<Value, String> {
    session.sequence += 1;
    let request_id = format!("app-{}", session.sequence);
    let mut frame = serde_json::to_vec(&json!({
        "protocolVersion": 1,
        "requestId": request_id,
        "command": command,
        "payload": {},
    }))
    .map_err(|error| error.to_string())?;
    frame.push(b'\n');
    if frame.len() > FRAME_LIMIT {
        return Err("La orden supera el tamaño máximo del protocolo".into());
    }
    session
        .port
        .write_all(&frame)
        .map_err(|error| format!("No se pudo escribir en el puerto: {error}"))?;

    let deadline = Instant::now() + RESPONSE_TIMEOUT;
    let mut response = Vec::with_capacity(256);
    loop {
        let remaining = deadline.saturating_duration_since(Instant::now());
        if remaining.is_zero() {
            return Err("El Arduino no respondió a tiempo".into());
        }
        session
            .port
            .set_timeout(remaining)
            .map_err(|error| error.to_string())?;
        let mut byte = [0u8; 1];
        match session.port.read(&mut byte) {
            Ok(1) => {
                response.push(byte[0]);
                if response.len() > FRAME_LIMIT {
                    return Err("La respuesta supera el límite del protocolo".into());
                }
                if byte[0] == b'\n' {
                    break;
                }
            }
            Ok(_) => {}
            Err(error) if error.kind() == std::io::ErrorKind::TimedOut => {}
            Err(error) => return Err(format!("No se pudo leer del puerto: {error}")),
        }
    }
    let response: Value =
        serde_json::from_slice(&response).map_err(|_| "El Arduino envió JSON inválido")?;
    if response["protocolVersion"].as_u64() != Some(1)
        || response["requestId"].as_str() != Some(request_id.as_str())
    {
        return Err(format!(
            "La respuesta no coincide con la orden enviada: ID recibido={:?}, ID esperado={request_id}, versión={:?}",
            response["requestId"], response["protocolVersion"]
        ));
    }
    match response["status"].as_str() {
        Some("ok") => Ok(response["data"].clone()),
        Some("error") => Err(format!(
            "Arduino: {} ({})",
            response["error"]["message"].as_str().unwrap_or("error"),
            response["error"]["code"].as_str().unwrap_or("desconocido")
        )),
        _ => Err("La respuesta tiene un estado inválido".into()),
    }
}

#[tauri::command]
pub async fn connect_uno(
    state: State<'_, SerialState>,
    port_name: String,
) -> Result<HelloPayload, String> {
    let shared = Arc::clone(&state.inner);
    tauri::async_runtime::spawn_blocking(move || {
        let mut current = shared
            .lock()
            .map_err(|_| "El estado serial está bloqueado")?;
        if current.is_some() {
            return Err("Ya hay un Arduino conectado".into());
        }
        if !compatible_ports()?
            .iter()
            .any(|port| port.port_name == port_name)
        {
            return Err("El puerto seleccionado no es el Uno autorizado".into());
        }
        let mut port = serialport::new(&port_name, BAUD_RATE)
            .timeout(RESPONSE_TIMEOUT)
            .open()
            .map_err(|error| format!("No se pudo abrir {port_name}: {error}"))?;
        port.write_data_terminal_ready(true)
            .map_err(|error| error.to_string())?;
        // Opening the Uno serial bridge may reset the ATmega328P bootloader.
        std::thread::sleep(Duration::from_millis(2_000));
        let mut session = Session { port, sequence: 0 };
        session
            .port
            .clear(serialport::ClearBuffer::Input)
            .map_err(|error| error.to_string())?;
        let hello: HelloPayload = serde_json::from_value(request(&mut session, "hello")?)
            .map_err(|_| "El handshake no tiene el formato esperado")?;
        if hello.device_id != "ecu-bench-uno" || hello.protocol_version != 1 {
            return Err("El puerto no respondió como ECU Bench Uno v1".into());
        }
        *current = Some(session);
        Ok(hello)
    })
    .await
    .map_err(|error| error.to_string())?
}

fn connected_request(state: &SerialState, command: &str) -> Result<Value, String> {
    let mut current = state
        .inner
        .lock()
        .map_err(|_| "El estado serial está bloqueado")?;
    let session = current.as_mut().ok_or("Arduino desconectado")?;
    let result = request(session, command);
    if result.is_err() {
        current.take();
    }
    result
}

#[tauri::command]
pub async fn ping_uno(state: State<'_, SerialState>) -> Result<(), String> {
    let state = state.inner.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let wrapper = SerialState { inner: state };
        if connected_request(&wrapper, "ping")?["alive"] == true {
            Ok(())
        } else {
            Err("El Arduino no confirmó el ping".into())
        }
    })
    .await
    .map_err(|error| error.to_string())?
}

#[tauri::command]
pub async fn status_uno(state: State<'_, SerialState>) -> Result<Value, String> {
    let state = state.inner.clone();
    tauri::async_runtime::spawn_blocking(move || {
        connected_request(&SerialState { inner: state }, "get_status")
    })
    .await
    .map_err(|error| error.to_string())?
}

#[tauri::command]
pub async fn disconnect_uno(state: State<'_, SerialState>) -> Result<(), String> {
    let shared = Arc::clone(&state.inner);
    tauri::async_runtime::spawn_blocking(move || {
        let mut current = shared
            .lock()
            .map_err(|_| "El estado serial está bloqueado")?;
        if let Some(mut session) = current.take() {
            request(&mut session, "close_session")?;
        }
        Ok(())
    })
    .await
    .map_err(|error| error.to_string())?
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    #[ignore = "requires the authorized Uno on an isolated USB connection"]
    fn hardware_hello_and_close() {
        let port_name = std::env::var("ECU_BENCH_TEST_PORT").expect("set ECU_BENCH_TEST_PORT");
        assert!(compatible_ports()
            .unwrap()
            .iter()
            .any(|port| port.port_name == port_name));
        let mut port = serialport::new(&port_name, BAUD_RATE)
            .timeout(RESPONSE_TIMEOUT)
            .open()
            .unwrap();
        port.write_data_terminal_ready(true).unwrap();
        std::thread::sleep(Duration::from_millis(2_000));
        let mut session = Session { port, sequence: 0 };
        session.port.clear(serialport::ClearBuffer::Input).unwrap();
        let hello = request(&mut session, "hello").unwrap();
        assert_eq!(hello["deviceId"], "ecu-bench-uno");
        assert_eq!(request(&mut session, "ping").unwrap()["alive"], true);
        assert_eq!(
            request(&mut session, "close_session").unwrap()["state"],
            "idle"
        );
    }
}
