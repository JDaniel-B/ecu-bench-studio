# ECU Bench Studio

Aplicación de escritorio para un banco de ECU. SignalLab CKP/CMP dispone de un simulador y de conexión USB con un Arduino Uno. El modo Arduino controla perfiles, RPM y señales lógicas en D8/D9/D10. La vista tipo osciloscopio es un cálculo ideal: aún no hay medición física de esas salidas.

## Estado

- Fase 0: descubrimiento documentado en [`docs/requirements.md`](docs/requirements.md).
- Fase 1: base Tauri 2 + React + Vite, interfaz inicial y dispositivo simulado.
- Fase 2: dominio versionado, capacidades y un perfil CKP/CMP sintético para simulación. Véase [`docs/phase-2-validation.md`](docs/phase-2-validation.md).
- Fase 3: [protocolo v1](docs/protocol/v1.md), simulador con capacidades, controles CKP/CMP y manejo de fallos. Véase [`docs/phase-3-validation.md`](docs/phase-3-validation.md).
- Verificaciones de compilación y arranque: [`docs/phase-1-validation.md`](docs/phase-1-validation.md).
- Fase 4: [firmware nuevo para Uno](firmware/bench-controller/README.md) cargado por USB tras autorización expresa; firma `1E 95 0F` y verificación de flash correctas. Véase [validación de Fase 4](docs/phase-4-validation.md).
- Integración USB inicial de la app: selección del Uno, handshake, keepalive y cierre explícito de sesión para el LED integrado. Véase [validación del LED desde la app](docs/usb-led-validation.md).
- Fase 5: controles USB reales de perfil, RPM, inicio y parada; oscilograma calculado CKP/CMP y prueba breve de comandos con el Uno aislado. Véase [validación de Fase 5](docs/phase-5-validation.md).
- Fase 6: pruebas USB en 100, 600 y 1000 RPM, timeout y reconexión registradas. La medición eléctrica de frecuencia, fase y jitter sigue pendiente de capturas instrumentales. Véase [estado de Fase 6](docs/phase-6-validation.md).
- Fase 7: dashboard con tacómetro de RPM solicitadas, selector de patrones, oscilograma que cambia al ajustar RPM, estado permanente y diagnósticos. Incluye dos [ejemplos experimentales deducidos de sketches](docs/legacy-sketch-analysis.md); véase [validación de Fase 7](docs/phase-7-validation.md).
- Fase 9, subproyecto de sensores: biblioteca navegable por vehículo y diseño separado para salidas Hall, VR y un futuro segundo CMP. Véase [ADR 0005](docs/decisions/0005-salidas-hall-vr-y-canales.md).
- Fase 10, editor inicial: perfiles personalizados CKP + hasta dos CMP, almacenamiento local, vista de tres canales y firmware Uno 0.4.0. Véase [validación del editor](docs/phase-10-editor-validation.md).

## Requisitos de desarrollo en Windows

- Node.js 24 y pnpm 11 para el frontend.
- Para abrir o compilar la aplicación nativa: Rust estable con objetivo MSVC, Microsoft C++ Build Tools con “Desktop development with C++” y WebView2. Véase la [guía oficial de Tauri](https://v2.tauri.app/start/prerequisites/).

## Comandos PowerShell

Desde la raíz:

```powershell
pnpm install
pnpm dev             # Vista web del mismo frontend, http://127.0.0.1:1420
pnpm desktop:dev     # Ventana nativa Tauri; usa Rust local si existe en .tools
pnpm lint
pnpm typecheck
pnpm test
pnpm build           # Compila el frontend
pnpm desktop:build   # Compila la aplicación nativa sin instalador
pnpm format:check
```

La pantalla inicia en **modo simulado**; ese modo no abre ningún puerto serial. En la app nativa selecciona **Arduino Uno USB**, el puerto y **Conectar Arduino**. Elige un patrón, pulsa **Cargar perfil**, ajusta 100–1000 RPM y pulsa **Aplicar RPM**. El editor permite guardar perfiles locales con CKP, CMP A y CMP B. Con D8/D9/D10 libres y sin ECU, marca la confirmación de aislamiento para habilitar **Iniciar señal**. **Detener señal** detiene las salidas; **Desconectar Arduino** envía `close_session` y apaga el LED integrado. La versión web de desarrollo solo ofrece el simulador. El oscilograma muestra la forma digital ideal calculada, nunca una captura de los pines.

## Estructura

- `apps/desktop`: frontend React y shell Tauri.
- `packages/bench-domain`: contrato mínimo de dispositivo y transporte.
- `packages/vehicle-profiles`: biblioteca JSON de patrones sintéticos y experimentales, validada al cargarla. Véase la [guía para ampliarla](docs/profile-library-guide.md).
- `packages/device-protocol`: contrato, validadores y tramas JSON Lines v1.
- `firmware/bench-controller`: firmware PlatformIO para Uno; LED de sesión y motor CKP/CMP basado en Timer1.
- `docs/decisions`: decisiones de arquitectura y preservación del firmware.

No hay repositorios Git anidados, backend web ni base de datos.
