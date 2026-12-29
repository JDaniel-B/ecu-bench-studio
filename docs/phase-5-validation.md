# Validación de Fase 5 — transporte USB y oscilograma

## Alcance implementado

- La app nativa detecta el Uno autorizado por VID/PID, hace `hello` y mantiene la sesión con `ping`.
- Perfil sintético, RPM, inicio y parada pasan por comandos Tauri a un puerto serie atendido fuera del hilo de la interfaz.
- Los errores de enlace descartan la sesión local; los errores de validación devueltos por el firmware se muestran sin cerrar el puerto.
- El simulador local sigue disponible. La app solicita confirmación de que D8/D9 están libres antes de iniciar la generación física.
- La vista CKP/CMP muestra dos vueltas digitales ideales, el diente ausente, escala de tiempo y canales diferenciados. Se identifica expresamente como **vista calculada, sin captura física**.

## Evidencia

- `pnpm typecheck`, `pnpm lint`, `pnpm test`, `cargo check`, `cargo clippy` y compilación nativa `pnpm desktop:build`: correctos.
- Pruebas del frontend: flujo de simulador y flujo serial simulado perfil → RPM → inicio → parada → cierre correctos. La vista ideal también comprueba dos dientes ausentes y 200 ms para dos vueltas a 600 RPM.
- Prueba Rust `hardware_profile_start_stop_and_close` con Uno COM3 autorizado, solo USB y pines libres: `hello`, `ping`, carga del perfil 8-1, 600 RPM, `start_generation` durante 200 ms, `stop_generation` y `close_session` respondieron correctamente.
- El firmware ya estaba cargado; esta fase no lo reprogramó.

La prueba USB verifica respuestas y estados del controlador. La frecuencia, fase, niveles y jitter reales en D8/D9 siguen pendientes de medición con osciloscopio o analizador lógico en la Fase 6. El perfil 8-1 es sintético y no corresponde a un vehículo.
