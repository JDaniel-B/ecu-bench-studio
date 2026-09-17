# ADR 0003 — Perfiles CKP/CMP versionados y procedencia explícita

Estado: aceptada en Fase 2.
Fecha: 2026-09-17.

## Contexto

La aplicación necesita describir patrones CKP/CMP y comprobar si un dispositivo declara las capacidades mínimas para ellos. No existe todavía una especificación medida del Arduino actual ni una etapa eléctrica validada para conectar una ECU.

## Decisión

- Guardar los perfiles como JSON versionado en `packages/vehicle-profiles` y validarlos con Zod en `packages/bench-domain`.
- El esquema `schemaVersion: 1` acepta únicamente perfiles CKP/CMP de uso `simulation-only`. Nuevos tipos o formas de uso requerirán una evolución explícita del esquema.
- Representar CKP mediante posiciones por revolución y posiciones ausentes; representar CMP mediante posiciones altas en un ciclo de dos revoluciones que comparte la base de posiciones CKP. El modelo describe secuencias lógicas, no niveles eléctricos ni temporización física.
- Registrar procedencia y estado de validación. Una fuente sintética no puede reclamar vehículo ni evidencia física. El estado `verified` exige referencias de mediciones; la existencia de referencias no sustituye la revisión de esa evidencia.
- Comprobar compatibilidad mediante capacidad CKP, capacidad CMP y cobertura del rango de RPM. Un resultado compatible solo valida esos campos declarados, no seguridad eléctrica ni fidelidad de la señal.
- El simulador de Fase 1 declara ambas capacidades de generación como `false` mientras todavía no implementa generación de señales.

## Consecuencias

El único perfil incluido, `synthetic-ckp-cmp-8-1`, es un ejemplo inventado sin identidad de vehículo y no es apto para una ECU real. La aplicación puede seguir desarrollándose sin el `.ino`, pero no se afirma equivalencia con el firmware existente. El protocolo, el simulador de generación y el firmware permanecen para fases posteriores.
