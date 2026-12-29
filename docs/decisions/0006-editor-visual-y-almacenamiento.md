# ADR 0006 — Editor visual y almacenamiento de perfiles

Estado: aceptado.
Fecha: 2026-09-23.

## Decisión

La interfaz se divide en dos vistas:

1. **Banco**, dedicado a seleccionar, cargar y ejecutar señales.
2. **Creador**, dedicado a diseñar, previsualizar y guardar señales personalizadas.

El creador usa una cuadrícula de 4 a 60 posiciones. Cada celda cambia entre LOW y HIGH con un clic. CKP puede comportarse como rueda pulsada con posiciones ausentes o como niveles continuos para construir pulsos de diferente anchura. CMP A y CMP B admiten intervalos independientes. La edición numérica permanece disponible dentro de un control avanzado.

Una posición es una división temporal o angular del ciclo. No equivale a una revolución. El ciclo físico continúa limitado a una o dos revoluciones, 360° o 720°.

## Persistencia

Los perfiles personalizados continuarán en `localStorage`, con validación del esquema al leer y escribir. Un perfil ocupa pocos kilobytes, la aplicación trabaja en una sola computadora y no necesita consultas relacionales, migraciones complejas ni escritura concurrente.

SQLite se incorporará cuando exista alguno de estos requisitos:

- biblioteca con miles de perfiles;
- historial de revisiones y mediciones;
- búsqueda por ECU, motor, mercado y número de parte;
- relaciones entre vehículos, capturas, pruebas y reportes;
- sincronización o importación masiva.

Antes de ese punto, SQLite aumenta instalador, migraciones y recuperación de errores sin mejorar el flujo actual. El siguiente paso de persistencia será exportar e importar perfiles JSON para respaldo y transferencia entre computadoras.

