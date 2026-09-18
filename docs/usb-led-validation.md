# Prueba USB del LED desde la app de escritorio

Fecha: 2026-09-18.

La app nativa ahora ofrece **Arduino Uno USB** junto al simulador. Enumera dispositivos VID `2341`/PID `0043`, deja elegir puerto, abre 115200 baudios, activa DTR para reiniciar limpiamente el Uno y valida la identidad `ecu-bench-uno` y el protocolo v1 con `hello`. Cada 500 ms envía `ping` para mantener la sesión; **Desconectar Arduino** envía `close_session` y cierra el puerto. Si se cierra la ventana sin pulsar ese botón, el firmware apaga el LED después de dos segundos sin comandos.

La UI no expone inicio, perfil ni RPM físicos en esta prueba. El controlador sí contiene el motor CKP/CMP de Fase 4, pero no se ha medido ni activado desde la app. La opción web continúa usando solo el simulador.

## Evidencia y límite

- `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm desktop:build`, `cargo fmt --check` y `cargo clippy --all-targets -- -D warnings`: correctos. `pnpm test`: 22 pruebas correctas.
- Prueba de React: el botón de modo USB selecciona COM3, invoca `connect_uno` y `disconnect_uno`, y mantiene los controles físicos ocultos.
- Prueba Rust contra COM3: `cargo test hardware_hello_and_close -- --ignored` pasó con el mismo codificador y lector serial que Tauri para `hello`, `ping` y `close_session`. Sin DTR, la primera prueba falló con `MALFORMED_JSON`; al activarlo explícitamente, pasó.
- No hay automatización visual de la ventana Tauri ni sensor óptico del LED; la observación del encendido y apagado en la placa la debe confirmar una persona frente al Uno.

## Revisión manual

1. Dejar el Uno conectado por USB. Cerrar monitores seriales o Arduino IDE que ocupen COM3.
2. Abrir `apps/desktop/src-tauri/target/release/ecu-bench-studio.exe` o ejecutar `pnpm desktop:dev`.
3. Elegir **Arduino Uno USB** y `COM3`; pulsar **Conectar Arduino**. Debe mostrarse `ECU Bench Uno` y encenderse el LED integrado `L`.
4. Pulsar **Desconectar Arduino**. El LED `L` debe apagarse y la app mostrar el dispositivo desconectado.
5. Repetir la conexión. Si el puerto cambió, usar el que aparezca en el selector.
