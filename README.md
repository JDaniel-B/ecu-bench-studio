# ECU Bench Studio

Aplicación de escritorio para un banco de ECU. La primera entrega de software muestra **SignalLab CKP/CMP** y permite conectar un controlador **simulado**. No genera señales ni se comunica todavía con un Arduino real.

## Estado

- Fase 0: descubrimiento documentado en [`docs/requirements.md`](docs/requirements.md).
- Fase 1: base Tauri 2 + React + Vite, interfaz inicial y dispositivo simulado.
- Fase 2: dominio versionado, capacidades y un perfil CKP/CMP sintético para simulación. Véase [`docs/phase-2-validation.md`](docs/phase-2-validation.md).
- Fase 3: [protocolo v1](docs/protocol/v1.md), simulador con capacidades, controles CKP/CMP y manejo de fallos. Véase [`docs/phase-3-validation.md`](docs/phase-3-validation.md).
- Verificaciones de compilación y arranque: [`docs/phase-1-validation.md`](docs/phase-1-validation.md).
- El Arduino Uno existente conserva su firmware. Windows lo enumeró en COM3 con VID 2341 y PID 0043 durante una comprobación de solo lectura; la revisión exacta y el protocolo del firmware siguen sin confirmar.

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

La pantalla indica siempre **modo simulado**. Conectar o desconectar el simulador no abre ningún puerto serial. Puedes cargar el perfil sintético, aplicar RPM, iniciar y detener una secuencia lógica CKP/CMP. La comunicación serial real y la generación física pertenecen a fases posteriores.

## Estructura

- `apps/desktop`: frontend React y shell Tauri.
- `packages/bench-domain`: contrato mínimo de dispositivo y transporte.
- `packages/vehicle-profiles`: perfil JSON sintético, validado al cargarlo.
- `packages/device-protocol`: contrato, validadores y tramas JSON Lines v1.
- `docs/decisions`: decisiones de arquitectura y preservación del firmware.

No hay repositorios Git anidados, backend web ni base de datos.
