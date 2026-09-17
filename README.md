# ECU Bench Studio

Aplicación de escritorio para un banco de ECU. La primera entrega de software muestra **SignalLab CKP/CMP** y permite conectar un controlador **simulado**. No genera señales ni se comunica todavía con un Arduino real.

## Estado

- Fase 0: descubrimiento documentado en [`docs/requirements.md`](docs/requirements.md).
- Fase 1: base Tauri 2 + React + Vite, interfaz inicial y dispositivo simulado.
- Verificaciones y bloqueo de compilación nativa: [`docs/phase-1-validation.md`](docs/phase-1-validation.md).
- El Arduino Uno existente conserva su firmware. Se desconoce la revisión exacta y aún no se ha conectado para identificar COM/VID/PID.

## Requisitos de desarrollo en Windows

- Node.js 24 y pnpm 11 para el frontend.
- Para abrir o compilar la aplicación nativa: Rust estable con objetivo MSVC, Microsoft C++ Build Tools con “Desktop development with C++” y WebView2. Véase la [guía oficial de Tauri](https://v2.tauri.app/start/prerequisites/).

## Comandos PowerShell

Desde la raíz:

```powershell
pnpm install
pnpm dev             # Vista web del mismo frontend, http://127.0.0.1:1420
pnpm desktop:dev     # Ventana nativa Tauri, requiere Rust y C++ Build Tools
pnpm lint
pnpm typecheck
pnpm test
pnpm build           # Compila el frontend
pnpm desktop:build   # Compila la aplicación nativa sin instalador
pnpm format:check
```

La pantalla indica siempre **modo simulado**. Conectar o desconectar el simulador no abre ningún puerto serial. La generación CKP/CMP y el protocolo real pertenecen a fases posteriores.

## Estructura

- `apps/desktop`: frontend React y shell Tauri.
- `packages/bench-domain`: contrato mínimo de dispositivo y transporte.
- `docs/decisions`: decisiones de arquitectura y preservación del firmware.

No hay repositorios Git anidados, backend web ni base de datos.
