# Fase 1 — Implementación y verificación

Fecha: 2026-09-17.

## Entrega

- Repositorio Git único en la raíz, workspace pnpm y lockfile.
- Aplicación React + Vite + TypeScript con identidad visual de ECU Bench Studio y modo simulado visible.
- Shell Tauri 2 y contrato mínimo `DeviceTransport` separado de la interfaz.
- Simulador local que conecta y desconecta sin acceder a puertos seriales. La pantalla mantiene la generación en estado detenido; no presenta formas de onda ni mediciones inventadas.
- Icono de Windows generado de forma reproducible mediante `scripts/generate-icon.ps1`.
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
| `pnpm desktop:build`                                                  | Correcto tras instalar Microsoft C++ Build Tools y añadir el icono Windows             |
| Arranque del ejecutable Tauri                                         | El proceso permaneció activo 4 segundos y luego se cerró de forma controlada           |

## Entorno nativo

Rust estable 1.98.1 se instaló **solo en `.tools/` del repositorio**, excluido de Git. El usuario instaló Microsoft C++ Build Tools con la carga **Desktop development with C++**. La primera compilación con este entorno llegó al proyecto y reveló que faltaba `icons/icon.ico`; se creó un icono propio y el siguiente build produjo `apps/desktop/src-tauri/target/release/ecu-bench-studio.exe`. El ejecutable se inició oculto para una prueba breve y no salió inesperadamente. Esta comprobación no sustituye una inspección visual manual de la ventana.

Con los [prerrequisitos oficiales de Tauri](https://v2.tauri.app/start/prerequisites/) instalados, abrir una terminal nueva en la raíz y ejecutar. Estos comandos detectan el Rust local en `.tools/` si existe:

```powershell
pnpm desktop:dev
pnpm desktop:build
```

## Verificación manual pendiente

Abrir la ventana Tauri y comprobar que aparece **MODO SIMULADO**, que el botón conecta y desconecta **SignalLab Simulator** y que la generación permanece **Sin señal activa**. El arranque automatizado se verificó, pero esa inspección visual sigue pendiente.

La Fase 1 no incluye identificación serial ni handshake con la placa existente. La conexión USB real sigue condicionada por las fases de protocolo, firmware y transporte serial.
