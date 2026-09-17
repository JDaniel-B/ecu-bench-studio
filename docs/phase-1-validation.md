# Fase 1 — Implementación y verificación

Fecha: 2026-09-17.

## Entrega

- Repositorio Git único en la raíz, workspace pnpm y lockfile.
- Aplicación React + Vite + TypeScript con identidad visual de ECU Bench Studio y modo simulado visible.
- Shell Tauri 2 y contrato mínimo `DeviceTransport` separado de la interfaz.
- Simulador local que conecta y desconecta sin acceder a puertos seriales. La pantalla mantiene la generación en estado detenido; no presenta formas de onda ni mediciones inventadas.
- ESLint, Prettier, Vitest y pruebas de interfaz.

## Verificaciones ejecutadas

| Comando o comprobación                                                | Resultado                                                                              |
| --------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `pnpm install --frozen-lockfile`                                      | Correcto; pnpm 11 permite el script de instalación de `esbuild` mediante `allowBuilds` |
| `pnpm lint`                                                           | Correcto                                                                               |
| `pnpm typecheck`                                                      | Correcto para dominio y escritorio                                                     |
| `pnpm test`                                                           | 1 prueba de conectar y desconectar el simulador, correcta                              |
| `pnpm build`                                                          | Frontend compilado correctamente con Vite                                              |
| `pnpm format:check`                                                   | Correcto                                                                               |
| `pnpm dev`                                                            | Servidor iniciado; `GET http://127.0.0.1:1420/` devolvió HTTP 200 y el título correcto |
| `cargo fmt --check --manifest-path apps/desktop/src-tauri/Cargo.toml` | Correcto con Rust local 1.98.1                                                         |
| `pnpm desktop:build`                                                  | **Bloqueado**: compilación Rust se detiene porque no existe `link.exe`                 |

## Bloqueo nativo

El equipo no tenía Rust ni Microsoft C++ Build Tools. Para verificar, se instaló Rust estable **solo en `.tools/` del repositorio**, excluido de Git. El build Tauri cargó la configuración, compiló el frontend y descargó dependencias Rust, pero falló al buscar el linker MSVC `link.exe`. No se detectó una instalación de Visual Studio ni Windows Kits en las rutas habituales. Sin Microsoft C++ Build Tools con la carga **Desktop development with C++**, no se puede abrir o compilar la ventana Tauri en este equipo. La instalación de ese componente modifica el sistema y requiere privilegios de administrador; no se ejecutó.

Para continuar la comprobación nativa tras instalar los [prerrequisitos oficiales de Tauri](https://v2.tauri.app/start/prerequisites/), abrir una terminal nueva en la raíz y ejecutar:

```powershell
pnpm desktop:dev
pnpm desktop:build
```

Si se desea usar el Rust local ya descargado en esta sesión, añadirlo solo a la terminal actual antes de los comandos:

```powershell
$env:CARGO_HOME = Join-Path (Get-Location) '.tools\cargo'
$env:RUSTUP_HOME = Join-Path (Get-Location) '.tools\rustup'
$env:PATH = "$env:CARGO_HOME\bin;$env:PATH"
```

## Verificación manual pendiente

Cuando estén disponibles los C++ Build Tools, abrir la ventana Tauri y comprobar que aparece **MODO SIMULADO**, que el botón conecta y desconecta **SignalLab Simulator** y que la generación permanece **Sin señal activa**. Esto no requiere conectar el Arduino.

La Fase 1 no incluye identificación serial ni handshake con la placa existente. La conexión USB real sigue condicionada por las fases de protocolo, firmware y transporte serial.
