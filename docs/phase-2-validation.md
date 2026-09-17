# Fase 2 — Dominio, capacidades y perfiles

Fecha: 2026-09-17.

## Entrega

- Esquemas y tipos estrictos para `BenchDevice`, capacidades CKP/CMP, rangos de RPM y estados de conexión/generación.
- Esquema v1 de `BenchProfile` con patrón CKP/CMP, identidad de vehículo opcional, procedencia y estado de validación.
- Un perfil JSON `synthetic-ckp-cmp-8-1` marcado `simulation-only`, sin vehículo ni mediciones.
- Función de compatibilidad con códigos estables para capacidades y rango insuficientes.
- El dispositivo simulado actual declara que aún no genera CKP/CMP.

## Verificaciones

| Comando             | Resultado                                                                    |
| ------------------- | ---------------------------------------------------------------------------- |
| `pnpm typecheck`    | Correcto en dominio, perfiles y escritorio                                   |
| `pnpm test`         | 11 pruebas correctas: 9 del dominio, 1 del JSON sintético y 1 de la interfaz |
| `pnpm lint`         | Correcto                                                                     |
| `pnpm build`        | Frontend compilado correctamente                                             |
| `pnpm format:check` | Correcto                                                                     |

Las pruebas incluyen rechazo de versión no soportada, campos desconocidos, posiciones CKP/CMP inválidas, RPM invertidas, afirmaciones de vehículo en datos sintéticos y capacidades o rangos de RPM insuficientes.

## Límites

El perfil describe una secuencia lógica inventada. No indica voltajes, polaridades de un vehículo real, etapa de salida, jitter ni fase verificada por instrumentos. Compatibilidad de capacidades no significa que sea seguro conectar una ECU. No se abrió COM3 ni se modificó el Arduino.

La siguiente fase autorizable es la Fase 3: protocolo y simulador de generación.
