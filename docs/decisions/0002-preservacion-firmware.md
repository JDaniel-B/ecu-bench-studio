# ADR 0002 — Preservación del firmware existente

Estado: decisión vigente de Fase 0; reevaluar cuando se identifique la placa y se obtenga evidencia.
Fecha: 2026-09-17.

## Contexto

El usuario identifica la placa como Arduino Uno y señala que contiene un programa relacionado con CKP/CMP, pero no dispone del `.ino`. No conoce su revisión exacta y aún no se ha confirmado el microcontrolador. La placa no estaba conectada durante la enumeración, por lo que Windows no expuso un puerto serial atribuible a ella. Se desconocen conexiones y comportamiento medido. El usuario indicó expresamente que no se borre ni reprograme la placa.

## Decisión

Conservar intacto el firmware existente. No leer flash, fuses o lock bits, ni borrar o cargar firmware en Fase 0. Mantener separadas tres rutas:

1. **A — Buscar fuente:** revisar Sketchbook, proyectos, repositorios y copias disponibles; buscar archivos locales solo en rutas autorizadas. El directorio del proyecto ya se revisó sin encontrar fuente.
2. **B — Preservar binario:** si el firmware tiene valor y no aparece la fuente, identificar primero placa y microcontrolador; investigar el método y sus riesgos; solicitar autorización explícita antes de cualquier lectura de memoria. Un respaldo HEX/binario no recupera el `.ino` original y deberá verificarse con hash.
3. **C — Reconstruir:** si no hay fuente recuperable, desarrollar firmware mantenible en una fase futura. Antes de reemplazar el actual, medir/documentar su señal si funciona, identificar la placa y obtener autorización para reprogramar o usar otra placa. Los patrones sin evidencia serán `synthetic` o `experimental`.

La decisión actual es **preservar el firmware de la placa existente**. La eventual elección entre respaldo binario y reconstrucción queda condicionada por los datos pendientes; no se presupone que la lectura de flash sea posible.

## Consecuencias

- La señal existente no se declara reproducida ni verificada.
- El software simulado puede avanzar sin hardware en la siguiente fase autorizada.
- La integración serial real y el firmware nuevo quedan para las fases correspondientes y sus precondiciones.
