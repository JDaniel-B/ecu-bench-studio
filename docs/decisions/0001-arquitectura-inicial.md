# ADR 0001 — Fronteras iniciales de arquitectura

Estado: aceptada para planificación de Fase 0; implementación pendiente de autorización de fases siguientes.
Fecha: 2026-09-17.

## Contexto

ECU Bench Studio comenzará con CKP/CMP y deberá poder añadir otras capacidades del banco sin mezclar el dominio con una placa, transporte o interfaz gráfica concretos. El firmware existente no dispone de código fuente y la placa aún no está identificada.

## Decisión

Seguir la separación indicada en el prompt: interfaz de escritorio → casos de uso → dominio → puerto `DeviceTransport` → adaptadores simulado y serial → protocolo → firmware → hardware. El dispositivo declarará sus capacidades; la aplicación habilitará solamente las funciones reportadas. La primera implementación podrá usar un adaptador simulado mientras se caracteriza la placa.

Para el MVP se prevén Tauri 2, React, Vite, TypeScript estricto, Rust y JSON versionado. El protocolo serial previsto usa mensajes JSON delimitados por salto de línea, versión y `requestId`. Estas son decisiones de diseño, no componentes creados durante la Fase 0.

## Consecuencias

- La ausencia del `.ino` no impide desarrollar dominio, interfaz y simulador.
- El adaptador serial y el handshake real requieren firmware compatible y verificación posterior.
- No se crean aún monorepo, aplicación, paquetes, firmware ni perfiles de vehículos.
- Las funciones futuras se contemplan en los límites, sin implementaciones vacías.
