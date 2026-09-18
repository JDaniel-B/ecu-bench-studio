# ECU Bench Studio

Aplicación de escritorio para un banco de ECU. SignalLab CKP/CMP dispone de un simulador y de una conexión USB inicial con un Arduino Uno. El modo Arduino prueba el LED integrado y el protocolo; las salidas físicas CKP/CMP permanecen deshabilitadas en la interfaz hasta una validación eléctrica.

## Estado

- Fase 0: descubrimiento documentado en [`docs/requirements.md`](docs/requirements.md).
- Fase 1: base Tauri 2 + React + Vite, interfaz inicial y dispositivo simulado.
- Fase 2: dominio versionado, capacidades y un perfil CKP/CMP sintético para simulación. Véase [`docs/phase-2-validation.md`](docs/phase-2-validation.md).
- Fase 3: [protocolo v1](docs/protocol/v1.md), simulador con capacidades, controles CKP/CMP y manejo de fallos. Véase [`docs/phase-3-validation.md`](docs/phase-3-validation.md).
- Verificaciones de compilación y arranque: [`docs/phase-1-validation.md`](docs/phase-1-validation.md).
- Fase 4: [firmware nuevo para Uno](firmware/bench-controller/README.md) cargado por USB tras autorización expresa; firma `1E 95 0F` y verificación de flash correctas. Véase [validación de Fase 4](docs/phase-4-validation.md).
- Integración USB inicial de la app: selección del Uno, handshake, keepalive y cierre explícito de sesión para el LED integrado. Véase [validación del LED desde la app](docs/usb-led-validation.md).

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

La pantalla inicia en **modo simulado**; ese modo no abre ningún puerto serial y permite probar el perfil CKP/CMP sintético. En la app nativa puedes seleccionar **Arduino Uno USB**, elegir el puerto y pulsar **Conectar Arduino** para enviar `hello` y encender el LED integrado. **Desconectar Arduino** envía `close_session` y lo apaga. La versión web de desarrollo solo ofrece el simulador. En modo USB, los controles de generación física están deshabilitados.

## Estructura

- `apps/desktop`: frontend React y shell Tauri.
- `packages/bench-domain`: contrato mínimo de dispositivo y transporte.
- `packages/vehicle-profiles`: perfil JSON sintético, validado al cargarlo.
- `packages/device-protocol`: contrato, validadores y tramas JSON Lines v1.
- `firmware/bench-controller`: firmware PlatformIO para Uno; LED de sesión y motor CKP/CMP basado en Timer1.
- `docs/decisions`: decisiones de arquitectura y preservación del firmware.

No hay repositorios Git anidados, backend web ni base de datos.
