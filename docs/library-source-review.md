# Revisión de fuentes para ampliar la biblioteca

Fecha: 2026-09-23.

## Infiniti FX35 — esquema PBIB3459E

El código gráfico `PBIB3459E` fue localizado en documentación del Infiniti FX35 con motor VQ35DE. La figura presenta CKP y CMP durante 720°, pero no incluye una tabla de ángulos ni enumera cada transición. El perfil `infiniti-fx35-pbib3459e-reference` normaliza visualmente el dibujo a 60 unidades para poder estudiarlo y editarlo. Su política `isolated-digital-bench` permite cargarlo al Arduino como aproximación experimental. La interfaz lo identifica como no medido y exige mantener las salidas aisladas de una ECU.

Fuente localizada: [Infiniti FX35 2008 Service Manual, página que contiene PBIB3459E](https://www.carmanualsonline.info/infiniti-fx35-2008-service-manual/216).

## Otros candidatos encontrados

- Un documento técnico de Subaru muestra CKP, CMP derecho y CMP izquierdo y explica la correlación de flancos, pero no identifica en las páginas públicas una tabla completa de posiciones que permita transcribir un perfil para un motor concreto. Se conserva como fuente útil para el futuro soporte de dos CMP: [Subaru TechTIPS, abril de 2013](https://static.nhtsa.gov/odi/tsbs/2013/MC-10234287-9999.pdf).
- Documentación técnica de Toyota para el motor 1MZ-FE especifica un rotor CKP 36-2 y un rotor CMP de tres dientes, pero el texto indexado no aporta todas las posiciones CMP necesarias para una correlación completa. No se agregó un perfil incompleto: [documento alojado por NHTSA](https://static.nhtsa.gov/odi/inv/2004/INRD-PE04021-18337.pdf).
- Un documento Audi describe un reluctor 60-2 y detección de dirección, pero no ofrece en el contenido localizado una tabla CKP/CMP completa para un vehículo y ECU concretos: [documento alojado por NHTSA](https://static.nhtsa.gov/odi/tsbs/2015/MC-10124696-9999.pdf).

La biblioteca solo recibe un perfil ejecutable cuando la fuente identifica el vehículo/motor y permite reconstruir todas las transiciones del ciclo sin completar datos por semejanza.
