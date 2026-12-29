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

#[derive(Debug)]
enum RequestError {
    Link(String),
    Device(String),
}

impl RequestError {
    fn message(self) -> String {
        match self {
            Self::Link(message) | Self::Device(message) => message,
        }
    }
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
    cmp_channel_count: Option<u8>,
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

fn request(session: &mut Session, command: &str, payload: Value) -> Result<Value, RequestError> {
    session.sequence += 1;
    let request_id = format!("app-{}", session.sequence);
    let mut frame = serde_json::to_vec(&json!({
        "protocolVersion": 1,
        "requestId": request_id,
        "command": command,
        "payload": payload,
    }))
    .map_err(|error| RequestError::Link(error.to_string()))?;
    frame.push(b'\n');
    if frame.len() > FRAME_LIMIT {
        return Err(RequestError::Link(
            "La orden supera el tamaño máximo del protocolo".into(),
        ));
    }
    session.port.write_all(&frame).map_err(|error| {
        RequestError::Link(format!("No se pudo escribir en el puerto: {error}"))
    })?;

    let deadline = Instant::now() + RESPONSE_TIMEOUT;
    let mut response = Vec::with_capacity(256);
    loop {
        let remaining = deadline.saturating_duration_since(Instant::now());
        if remaining.is_zero() {
            return Err(RequestError::Link(
                "El Arduino no respondió a tiempo".into(),
            ));
        }
        session
            .port
            .set_timeout(remaining)
            .map_err(|error| RequestError::Link(error.to_string()))?;
        let mut byte = [0u8; 1];
        match session.port.read(&mut byte) {
            Ok(1) => {
                response.push(byte[0]);
                if response.len() > FRAME_LIMIT {
                    return Err(RequestError::Link(
                        "La respuesta supera el límite del protocolo".into(),
                    ));
                }
                if byte[0] == b'\n' {
                    break;
                }
            }
            Ok(_) => {}
            Err(error) if error.kind() == std::io::ErrorKind::TimedOut => {}
            Err(error) => {
                return Err(RequestError::Link(format!(
                    "No se pudo leer del puerto: {error}"
                )))
            }
        }
    }
    let response: Value = serde_json::from_slice(&response)
        .map_err(|_| RequestError::Link("El Arduino envió JSON inválido".into()))?;
    if response["protocolVersion"].as_u64() != Some(1)
        || response["requestId"].as_str() != Some(request_id.as_str())
    {
        return Err(RequestError::Link(format!(
            "La respuesta no coincide con la orden enviada: ID recibido={:?}, ID esperado={request_id}, versión={:?}",
            response["requestId"], response["protocolVersion"]
        )));
    }
    match response["status"].as_str() {
        Some("ok") => Ok(response["data"].clone()),
        Some("error") => Err(RequestError::Device(format!(
            "Arduino: {} ({})",
            response["error"]["message"].as_str().unwrap_or("error"),
            response["error"]["code"].as_str().unwrap_or("desconocido")
        ))),
        _ => Err(RequestError::Link(
            "La respuesta tiene un estado inválido".into(),
        )),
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
        let hello_data = request(&mut session, "hello", json!({})).map_err(|error| {
            format!(
                "FIRMWARE_INCOMPATIBLE: El Uno no ejecuta el protocolo ECU Bench: {}",
                error.message()
            )
        })?;
        let hello: HelloPayload = serde_json::from_value(hello_data).map_err(|_| {
            "FIRMWARE_INCOMPATIBLE: El handshake no tiene el formato esperado".to_string()
        })?;
        if hello.device_id != "ecu-bench-uno" || hello.protocol_version != 1 {
            return Err(
                "FIRMWARE_INCOMPATIBLE: El puerto no respondió como ECU Bench Uno v1".into(),
            );
        }
        *current = Some(session);
        Ok(hello)
    })
    .await
    .map_err(|error| error.to_string())?
}

fn connected_request(state: &SerialState, command: &str, payload: Value) -> Result<Value, String> {
    let mut current = state
        .inner
        .lock()
        .map_err(|_| "El estado serial está bloqueado")?;
    let session = current.as_mut().ok_or("Arduino desconectado")?;
    let result = request(session, command, payload);
    if matches!(result, Err(RequestError::Link(_))) {
        current.take();
    }
    result.map_err(RequestError::message)
}

#[tauri::command]
pub async fn ping_uno(state: State<'_, SerialState>) -> Result<(), String> {
    let state = state.inner.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let wrapper = SerialState { inner: state };
        if connected_request(&wrapper, "ping", json!({}))?["alive"] == true {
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
        connected_request(&SerialState { inner: state }, "get_status", json!({}))
    })
    .await
    .map_err(|error| error.to_string())?
}

#[tauri::command]
pub async fn load_uno_profile(
    state: State<'_, SerialState>,
    payload: Value,
) -> Result<Value, String> {
    if !payload.is_object() {
        return Err("El perfil enviado no es un objeto".into());
    }
    let state = state.inner.clone();
    tauri::async_runtime::spawn_blocking(move || {
        connected_request(
            &SerialState { inner: state },
            "load_signal_profile",
            payload,
        )
    })
    .await
    .map_err(|error| error.to_string())?
}

#[tauri::command]
pub async fn set_uno_rpm(state: State<'_, SerialState>, rpm: u16) -> Result<Value, String> {
    let state = state.inner.clone();
    tauri::async_runtime::spawn_blocking(move || {
        connected_request(
            &SerialState { inner: state },
            "set_rpm",
            json!({ "rpm": rpm }),
        )
    })
    .await
    .map_err(|error| error.to_string())?
}

#[tauri::command]
pub async fn start_uno_generation(state: State<'_, SerialState>) -> Result<Value, String> {
    let state = state.inner.clone();
    tauri::async_runtime::spawn_blocking(move || {
        connected_request(&SerialState { inner: state }, "start_generation", json!({}))
    })
    .await
    .map_err(|error| error.to_string())?
}

#[tauri::command]
pub async fn stop_uno_generation(state: State<'_, SerialState>) -> Result<Value, String> {
    let state = state.inner.clone();
    tauri::async_runtime::spawn_blocking(move || {
        connected_request(&SerialState { inner: state }, "stop_generation", json!({}))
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
            request(&mut session, "close_session", json!({})).map_err(RequestError::message)?;
        }
        Ok(())
    })
    .await
    .map_err(|error| error.to_string())?
}

const ECU_BENCH_FIRMWARE_HEX: &str =
    include_str!("../../../../firmware/bench-controller/dist/ecu-bench-uno-0.4.0.hex");
const STK_OK: u8 = 0x10;
const STK_INSYNC: u8 = 0x14;
const STK_EOP: u8 = 0x20;
const FLASH_PAGE_SIZE: usize = 128;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FirmwareInstallResult {
    firmware_version: &'static str,
    bytes_written: usize,
    verified: bool,
}

fn parse_hex_byte(value: &str) -> Result<u8, String> {
    u8::from_str_radix(value, 16).map_err(|_| "El firmware integrado contiene HEX inválido".into())
}

fn decode_firmware_hex(source: &str) -> Result<Vec<u8>, String> {
    let mut image = Vec::<u8>::new();
    let mut base_address = 0usize;
    let mut reached_end = false;
    for raw_line in source.lines() {
        let line = raw_line.trim();
        if line.is_empty() {
            continue;
        }
        if !line.starts_with(':') || line.len() < 11 || line.len() % 2 == 0 {
            return Err("El firmware integrado contiene una línea HEX inválida".into());
        }
        let bytes = (1..line.len())
            .step_by(2)
            .map(|index| parse_hex_byte(&line[index..index + 2]))
            .collect::<Result<Vec<_>, _>>()?;
        let count = bytes[0] as usize;
        if bytes.len() != count + 5
            || bytes.iter().fold(0u8, |sum, byte| sum.wrapping_add(*byte)) != 0
        {
            return Err("El firmware integrado no supera la validación HEX".into());
        }
        let address = ((bytes[1] as usize) << 8) | bytes[2] as usize;
        match bytes[3] {
            0x00 => {
                let absolute = base_address + address;
                let end = absolute + count;
                if end > 32_256 {
                    return Err("El firmware excede la memoria del ATmega328P".into());
                }
                if image.len() < end {
                    image.resize(end, 0xff);
                }
                image[absolute..end].copy_from_slice(&bytes[4..4 + count]);
            }
            0x01 => {
                reached_end = true;
                break;
            }
            0x02 if count == 2 => {
                base_address = (((bytes[4] as usize) << 8) | bytes[5] as usize) << 4;
            }
            0x04 if count == 2 => {
                base_address = (((bytes[4] as usize) << 8) | bytes[5] as usize) << 16;
            }
            0x03 | 0x05 => {}
            _ => return Err("El firmware integrado usa un registro HEX no compatible".into()),
        }
    }
    if !reached_end || image.is_empty() {
        return Err("El firmware integrado está incompleto".into());
    }
    if image.len() % 2 != 0 {
        image.push(0xff);
    }
    Ok(image)
}

fn stk_exchange(
    port: &mut dyn SerialPort,
    command: &[u8],
    response_length: usize,
) -> Result<Vec<u8>, String> {
    port.write_all(command)
        .map_err(|error| format!("No se pudo enviar una orden al bootloader: {error}"))?;
    port.flush()
        .map_err(|error| format!("No se pudo vaciar el puerto: {error}"))?;
    let mut response = vec![0u8; response_length + 2];
    port.read_exact(&mut response)
        .map_err(|error| format!("El bootloader no respondió correctamente: {error}"))?;
    if response.first() != Some(&STK_INSYNC) || response.last() != Some(&STK_OK) {
        return Err("El Uno respondió fuera del protocolo de programación".into());
    }
    Ok(response[1..response.len() - 1].to_vec())
}

fn sync_bootloader(port: &mut dyn SerialPort) -> Result<(), String> {
    port.write_data_terminal_ready(true)
        .map_err(|error| error.to_string())?;
    std::thread::sleep(Duration::from_millis(50));
    port.write_data_terminal_ready(false)
        .map_err(|error| error.to_string())?;
    std::thread::sleep(Duration::from_millis(50));
    port.write_data_terminal_ready(true)
        .map_err(|error| error.to_string())?;
    std::thread::sleep(Duration::from_millis(300));
    port.clear(serialport::ClearBuffer::Input)
        .map_err(|error| error.to_string())?;

    for _ in 0..10 {
        if stk_exchange(port, &[0x30, STK_EOP], 0).is_ok() {
            return Ok(());
        }
        let _ = port.clear(serialport::ClearBuffer::Input);
        std::thread::sleep(Duration::from_millis(80));
    }
    Err("No se pudo iniciar el bootloader del Arduino Uno".into())
}

fn load_flash_address(port: &mut dyn SerialPort, byte_address: usize) -> Result<(), String> {
    let word_address = byte_address / 2;
    stk_exchange(
        port,
        &[
            0x55,
            (word_address & 0xff) as u8,
            ((word_address >> 8) & 0xff) as u8,
            STK_EOP,
        ],
        0,
    )?;
    Ok(())
}

fn program_firmware(port_name: &str) -> Result<FirmwareInstallResult, String> {
    let image = decode_firmware_hex(ECU_BENCH_FIRMWARE_HEX)?;
    let mut port = serialport::new(port_name, BAUD_RATE)
        .timeout(Duration::from_millis(1_500))
        .open()
        .map_err(|error| format!("No se pudo abrir {port_name} para programarlo: {error}"))?;
    sync_bootloader(port.as_mut())?;
    stk_exchange(port.as_mut(), &[0x50, STK_EOP], 0)?;
    let signature = stk_exchange(port.as_mut(), &[0x75, STK_EOP], 3)?;
    if signature != [0x1e, 0x95, 0x0f] {
        return Err(format!(
            "La firma del microcontrolador no corresponde a un ATmega328P: {:02x?}",
            signature
        ));
    }

    for (page_index, page) in image.chunks(FLASH_PAGE_SIZE).enumerate() {
        let address = page_index * FLASH_PAGE_SIZE;
        load_flash_address(port.as_mut(), address)?;
        let mut command = vec![0x64, (page.len() >> 8) as u8, page.len() as u8, b'F'];
        command.extend_from_slice(page);
        command.push(STK_EOP);
        stk_exchange(port.as_mut(), &command, 0)?;
    }

    for (page_index, expected) in image.chunks(FLASH_PAGE_SIZE).enumerate() {
        let address = page_index * FLASH_PAGE_SIZE;
        load_flash_address(port.as_mut(), address)?;
        let command = [
            0x74,
            (expected.len() >> 8) as u8,
            expected.len() as u8,
            b'F',
            STK_EOP,
        ];
        let actual = stk_exchange(port.as_mut(), &command, expected.len())?;
        if actual != expected {
            return Err(format!(
                "La verificación falló en la dirección 0x{address:04x}"
            ));
        }
    }
    stk_exchange(port.as_mut(), &[0x51, STK_EOP], 0)?;
    Ok(FirmwareInstallResult {
        firmware_version: "0.4.0",
        bytes_written: image.len(),
        verified: true,
    })
}

#[tauri::command]
pub async fn install_uno_firmware(
    state: State<'_, SerialState>,
    port_name: String,
) -> Result<FirmwareInstallResult, String> {
    let shared = Arc::clone(&state.inner);
    tauri::async_runtime::spawn_blocking(move || {
        {
            let mut current = shared
                .lock()
                .map_err(|_| "El estado serial está bloqueado")?;
            current.take();
        }
        if !compatible_ports()?
            .iter()
            .any(|port| port.port_name == port_name)
        {
            return Err("El puerto seleccionado dejó de ser un Arduino Uno compatible".into());
        }
        program_firmware(&port_name)
    })
    .await
    .map_err(|error| error.to_string())?
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn embedded_firmware_hex_is_valid_and_fits_the_uno() {
        let image = decode_firmware_hex(ECU_BENCH_FIRMWARE_HEX).unwrap();
        assert!(image.len() > 10_000);
        assert!(image.len() <= 32_256);
        assert_eq!(image.len() % 2, 0);
    }

    #[test]
    fn rejects_corrupt_firmware_hex() {
        assert!(decode_firmware_hex(":0100000000FE\n:00000001FF\n").is_err());
    }

    #[test]
    #[ignore = "requires the authorized Uno on an isolated USB connection"]
    fn hardware_profile_start_stop_and_close() {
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
        let hello = request(&mut session, "hello", json!({})).unwrap();
        assert_eq!(hello["deviceId"], "ecu-bench-uno");
        assert_eq!(
            request(&mut session, "ping", json!({})).unwrap()["alive"],
            true
        );
        let profile = json!({
            "profileId": "synthetic-ckp-cmp-8-1",
            "rpmRange": { "minimum": 100, "maximum": 1000 },
            "signalProfile": {
                "ckp": { "slotsPerRevolution": 8, "missingSlotIndices": [7], "polarity": "active-high" },
                "cmp": { "cycleRevolutions": 2, "highSlotIndices": [2], "polarity": "active-high" }
            }
        });
        assert_eq!(
            request(&mut session, "load_signal_profile", profile).unwrap()["state"],
            "profile-loaded"
        );
        assert_eq!(
            request(&mut session, "set_rpm", json!({ "rpm": 600 })).unwrap()["requestedRpm"],
            600
        );
        assert_eq!(
            request(&mut session, "start_generation", json!({})).unwrap()["state"],
            "running"
        );
        std::thread::sleep(Duration::from_millis(200));
        assert_eq!(
            request(&mut session, "stop_generation", json!({})).unwrap()["state"],
            "profile-loaded"
        );
        let timed_profile = json!({
            "profileId": "g4js-sketch-example",
            "rpmRange": { "minimum": 100, "maximum": 1000 },
            "signalProfile": {
                "kind": "timed-units",
                "cycleUnits": 21,
                "cycleRevolutions": 1,
                "ckp": { "mode": "level-on", "highUnitIndices": [1, 2, 6, 7, 11, 12, 17, 18] },
                "cmpHighUnitIndices": [0, 1, 2, 3, 4, 10, 11]
            }
        });
        assert_eq!(
            request(&mut session, "load_signal_profile", timed_profile).unwrap()["profileId"],
            "g4js-sketch-example"
        );
        request(&mut session, "set_rpm", json!({ "rpm": 600 })).unwrap();
        assert_eq!(
            request(&mut session, "start_generation", json!({})).unwrap()["state"],
            "running"
        );
        assert_eq!(
            request(&mut session, "set_rpm", json!({ "rpm": 900 })).unwrap()["requestedRpm"],
            900
        );
        assert_eq!(
            request(&mut session, "stop_generation", json!({})).unwrap()["state"],
            "profile-loaded"
        );
        assert_eq!(
            request(&mut session, "close_session", json!({})).unwrap()["state"],
            "idle"
        );
    }
}
