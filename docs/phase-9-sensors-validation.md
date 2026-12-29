# Fase 9 — subproyecto de sensores y biblioteca

Fecha: 2026-09-23.

## Alcance ejecutado

- Separar el diseño de salidas Hall y VR del firmware de temporización.
- Definir la ampliación futura de CKP + CMP A + CMP B; D10 se implementó después durante Fase 10.
- Añadir navegación por biblioteca, año, marca, modelo/serie y patrón.
- Registrar como informadas por el usuario las asociaciones Chevrolet Aveo 2004 y Kia Sportage 2005.
- Mantener motor, ECU y variante de combustible pendientes cuando la fuente no los confirma.
- Preparar una guía para incorporar nuevos perfiles sin crear un sketch Arduino por vehículo.

## Resultado

La aplicación permite alternar entre patrones de laboratorio y vehículos. Los perfiles Chevrolet y Kia continúan con estado `experimental`; el selector muestra que su identificación fue informada por el usuario. La biblioteca y el firmware permanecen desacoplados: los perfiles JSON se transmiten al controlador mediante el protocolo existente. Fase 10 agregó una referencia visual Infiniti y perfiles personalizados locales.

El diseño eléctrico queda documentado en [ADR 0005](decisions/0005-salidas-hall-vr-y-canales.md). Un GPIO del Uno solo ofrece temporización lógica; la emulación VR requiere conversión analógica y una salida diferencial bipolar diseñada para la entrada concreta. Ninguna ECU fue conectada y el Uno no fue reprogramado en este subproyecto.

## Análisis de referencias

Las dos imágenes aportadas no se convirtieron en perfiles. La primera carece de identidad y condiciones suficientes. El identificador `PBIB3459E` de la segunda aparece en documentación Nissan/Infiniti, por lo que no corresponde a los dos vehículos catalogados. La búsqueda web tampoco produjo una fuente primaria que confirme motor, ECU, niveles y fase completa para crear otro perfil seguro.

## Verificación

- `pnpm typecheck`: correcto.
- `pnpm lint`: correcto.
- `pnpm format:check`: correcto.
- Dominio: 10 pruebas correctas.
- Biblioteca de perfiles: 5 pruebas correctas.
- Aplicación de escritorio: 15 pruebas correctas, incluida la selección Chevrolet/Kia y el envío del perfil G4JS por Tauri simulado.

## Pendientes del subproyecto

1. Identificar una ECU y su código de motor para dimensionar una etapa Hall concreta.
2. Elegir requisitos de amplitud, frecuencia, impedancia y aislamiento para diseñar un generador VR.
3. Medir D8/D9/D10 con una sonda compensada y carga conocida antes de modificar el hardware.
4. Medir y documentar eléctricamente CMP B por D10; el soporte lógico quedó implementado en firmware 0.3.0 durante la primera parte de Fase 10.
5. Validar cada nuevo perfil con documentación completa o capturas instrumentales trazables.
