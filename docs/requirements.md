# Requisitos y hallazgos — Fase 0

Fecha de observación: 2026-09-17.
Fuente de alcance: `PROMPT_CODEX_ECU_BENCH_STUDIO.md`. Este documento registra el descubrimiento; no certifica el funcionamiento del hardware.

## Alcance autorizado

- Ejecutar únicamente la Fase 0, de forma no destructiva.
- Conservar el firmware actual: no leer la flash, modificar fuses, borrar ni reprogramar la placa.
- Buscar posibles fuentes únicamente dentro de este repositorio. El usuario confirmó que no autoriza otras rutas por ahora.
- Documentar cómo continuar sin el `.ino` mediante un dispositivo simulado en la fase siguiente.

## Evidencia observada

| Elemento | Resultado | Límite de la observación |
| --- | --- | --- |
| Directorio del proyecto | Solo contiene `PROMPT_CODEX_ECU_BENCH_STUDIO.md`; no existe `AGENTS.md` ni repositorio Git inicializado | No se inspeccionaron carpetas personales ni otros proyectos |
| Archivos fuente del Arduino | No hay `.ino`, `platformio.ini`, `.cpp`, `.h`, `.hex` o `.bin` en este directorio | No implica que no existan fuera de él |
| Placa | El usuario la identifica como **Arduino Uno** | Revisión exacta y microcontrolador no confirmados; no se recibió fotografía |
| Puertos seriales | `Win32_PnPEntity` filtrado por puertos y `Win32_SerialPort` no devolvieron dispositivos; la clave `HKLM\HARDWARE\DEVICEMAP\SERIALCOMM` no existe en esta observación | El usuario confirmó que la placa no estaba conectada; no se intentó abrir puertos |
| VID/PID, descripción y COM | No disponibles | La placa no estaba conectada |
| Equipo | Windows x64, versión de kernel 10.0.26200 | La consulta no determina el nombre comercial de Windows |
| Herramientas en `PATH` | Node.js 24.18.0; pnpm 11.21.0; `rustc`, `cargo`, `pio` y `platformio` no encontrados | No se instalaron ni modificaron herramientas |

## Datos pendientes del hardware

- Revisión exacta del Arduino Uno y texto del microcontrolador; fotografías de ambas caras y del chip si se necesita resolver la duda.
- La placa no estaba conectada. Cuando el usuario decida conectarla, repetir la enumeración para obtener puerto, VID/PID y descripción.
- El usuario limitó la búsqueda del sketch a esta carpeta. Si desea ampliar la búsqueda en el futuro, deberá indicar las rutas autorizadas.
- Pines conectados; vehículo, año, motor y ECU del montaje existente.
- Tipo CKP/CMP (Hall, VR u otro), niveles, polaridades, circuito entre placa y ECU y rango de RPM esperado.
- Confirmar si el programa actual genera señales y aportar capturas o medidas de osciloscopio/analizador lógico: frecuencia, patrón de dientes, fase CKP/CMP y niveles, indicando RPM y puntos de medición.
- Disponibilidad de instrumentos y procedimiento seguro de conexión/desconexión.

## Requisitos acordados para fases posteriores

- Producto: aplicación de escritorio Windows ECU Bench Studio; primer módulo SignalLab CKP/CMP.
- MVP previsto: conexión USB serial con identificación por handshake, perfil CKP/CMP, RPM, iniciar/detener, estados visibles y modo simulado.
- El dominio debe permanecer independiente de React, Tauri, USB y del modelo concreto de Arduino; el dispositivo comunica capacidades.
- El microcontrolador genera señales localmente. El protocolo transmite órdenes y configuración, nunca pulsos individuales.
- Los perfiles de demostración se identifican como sintéticos o experimentales y no se presentan como aptos para una ECU real.
- Ninguna salida GPIO se conecta directamente a una ECU sin una etapa eléctrica documentada y validada.
- No se afirma equivalencia con el programa actual ni estado `verified` sin mediciones.

## Estado de salida de Fase 0

- Identificación de placa: **Arduino Uno según el usuario**; revisión, microcontrolador y VID/PID pendientes y documentados.
- Decisión vigente sobre firmware: **preservarlo**; no reemplazarlo sin identificación, caracterización y autorización expresa. Véase [ADR 0002](decisions/0002-preservacion-firmware.md).
- Continuidad del software: la ausencia del `.ino` **no bloquea** crear una aplicación con dispositivo simulado en Fase 1, una vez autorizada.
- Hardware real y reproducción fiel de la señal anterior: **bloqueados por falta de identificación y mediciones**.
