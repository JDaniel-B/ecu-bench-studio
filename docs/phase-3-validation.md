# Fase 3 — Protocolo y simulador

Fecha: 2026-09-17.

## Entrega

- Contrato JSON Lines v1 documentado en [`protocol/v1.md`](protocol/v1.md), con IDs de correlación, límite de trama, timeout, comandos y errores.
- Tipos, validadores y codificador/decodificador en `packages/device-protocol`.
- Simulador con handshake y capacidades CKP/CMP, carga de perfil, RPM, inicio, estado y parada.
- Inyección de timeout, desconexión y error para pruebas; esas fallas borran perfil/RPM y detienen el estado simulado.
- Interfaz para el perfil sintético 8-1, RPM de 100 a 1000 y vista lógica de dos vueltas. Los tiempos son ideales y se calculan localmente.

## Verificaciones

| Verificación | Resultado |
| --- | --- |
| `pnpm typecheck` | Correcto en los cuatro paquetes |
| `pnpm test` | 21 pruebas correctas: 9 dominio, 2 perfiles, 3 protocolo, 7 escritorio |
| `pnpm lint` | Correcto |
| `pnpm format:check` | Correcto |
| `pnpm build` | Frontend compilado |
| `pnpm desktop:build` | Aplicación Tauri compilada en `apps/desktop/src-tauri/target/release/ecu-bench-studio.exe` |

Las pruebas cubren el ciclo cargar → RPM → iniciar → detener, orden inválido, RPM fuera de rango, reintentos por ID, errores de trama, timeout, desconexión y error interno, además del patrón CKP/CMP sintético y el recorrido de interfaz.

## Placa física

No se abrió COM3, no se transmitieron comandos, no se leyó ni se modificó el firmware y no se probó el LED integrado. Su sketch y protocolo son desconocidos. El simulador no demuestra conectividad serial real. Para encender el LED al conectar y apagarlo al desconectar haría falta firmware compatible o un sketch nuevo; eso requiere decidir primero el destino del programa actual y autorizar la reprogramación o usar otra placa.

La Fase 4 exige identificar la placa y decidir qué hacer con el firmware anterior antes de escribir firmware nuevo. Esta entrega se detiene al terminar la Fase 3.
