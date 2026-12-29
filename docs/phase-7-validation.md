# Fase 7 — dashboard y patrones experimentales

Fecha: 2026-09-20. La Fase 6 continúa pendiente de medición eléctrica instrumental; el trabajo visual y de control de esta fase no convierte los perfiles en señales vehiculares verificadas.

## Resultado

- Dashboard con tacómetro de **RPM solicitadas**, estado permanente del controlador, referencia de sincronía y registro de acciones y errores.
- Selector de tres patrones: demostración sintética 8-1, ejemplo de sketch Aveo y ejemplo de sketch G4JS. Los dos últimos indican su hipótesis de un ciclo por vuelta y la asignación de D6/D5 originales a D8/D9 del Uno.
- Deslizador y entrada numérica 100–1000 RPM. La escala temporal del oscilograma se actualiza en la vista previa; **Aplicar RPM** envía el valor al simulador o al Uno. Puede aplicarse durante la generación.
- Vista CKP/CMP calculada según cada perfil, con dos posiciones sin pulso en el ejemplo Aveo, niveles D6/D5 del G4JS, escala temporal y aviso permanente de ausencia de captura física.
- Firmware Uno 0.2.0 con secuencias temporales sobre Timer1, compatible con el perfil 8-1 previo. Las salidas físicas siguen en D8/D9 y se liberan al parar o perder sesión.

## Evidencia

- Compilación PlatformIO para Uno: 13 140 bytes de flash, 1295 bytes de RAM estática; carga y verificación de flash correctas, firma `1E 95 0F`.
- [Registro de 10 comprobaciones USB](evidence/phase7-profiles-20260920-215612.json): carga y estados de inicio/parada a 100, 600 y 1000 RPM en los tres perfiles, más cambio de 600 a 900 RPM mientras G4JS informaba `running`.
- Prueba Rust `hardware_profile_start_stop_and_close` con el Uno en COM3: perfil 8-1, perfil temporal G4JS, cambio de RPM durante generación, parada y cierre correctos.
- `pnpm test`: 29 pruebas correctas, incluidas selección de perfil, oscilograma y cambio de RPM en simulador y ruta Tauri simulada. `pnpm typecheck`, `pnpm lint`, `pnpm format:check` y `pnpm desktop:build`: correctos.
- Ejecutable actualizado en `apps/desktop/src-tauri/target/release/ecu-bench-studio.exe`.

## Límites observados

Los registros USB prueban que el firmware acepta la configuración y reporta estados. No prueban frecuencia, fase, jitter, amplitud ni alta impedancia real en D8/D9. Los sketches originales no definen vueltas por ciclo ni identifican inequívocamente CKP/CMP; la app usa hipótesis explícitas para el banco. Los perfiles permanecen `experimental` o `synthetic`. No conectar las salidas directas del Uno a una ECU.
