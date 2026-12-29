# Fase 10 — editor inicial de señales

Fecha: 2026-09-23.

## Resultado

La aplicación permite crear un patrón lógico con:

- 4–60 posiciones por ciclo;
- una vuelta (360°) o dos vueltas (720°);
- CKP como rueda pulsada con posiciones ausentes o como intervalos HIGH/LOW;
- cero, uno o dos CMP;
- intervalos HIGH con inicio inclusivo y fin exclusivo;
- almacenamiento local, selección posterior desde la biblioteca y edición del perfil guardado;
- vista independiente **Creador**, cuadrícula gráfica por clic y controles numéricos avanzados plegables;
- vista calculada de CKP, CMP A y CMP B.

Los perfiles personalizados se identifican como sintéticos y no medidos. La amplitud mostrada es lógica. El editor no configura voltajes, corriente, señal VR ni una interfaz directa con una ECU.

## Firmware 0.4.0

El Uno usa D8 para CKP, D9 para CMP A y D10 para CMP B. CKP puede usar pulsos de media posición o niveles continuos definidos por intervalos. Los tres canales comparten Timer1 y una misma base temporal. El adaptador serial compacta el patrón editable en tres mapas de bits hexadecimales para respetar el límite de trama y la RAM del ATmega328P.

- Compilación: 1,355 de 2,048 bytes de RAM estática; 14,134 de 32,256 bytes de flash.
- Carga en COM3: correcta; firma AVR `1E 95 0F`; 14,134 bytes escritos y verificados.
- Prueba USB: firmware 0.4.0, carga del perfil Infiniti, ajuste a 600 RPM, inicio, parada y cierre seguro correctos.
- Las salidas del perfil Infiniti se iniciaron durante 0.5 segundos y después regresaron a alta impedancia. La prueba confirma el estado lógico del firmware, no la forma eléctrica. Evidencia: [phase10-custom-profile-20260923-173132.json](evidence/phase10-custom-profile-20260923-173132.json).

## Perfil Infiniti

Se agregó `infiniti-fx35-pbib3459e-reference` a la biblioteca. Es una normalización aproximada del esquema PBIB3459E y puede cargarse al Arduino como perfil `isolated-digital-bench`. Sigue siendo una aproximación experimental; necesita una tabla angular o captura trazable antes de considerarse una correlación vehicular comprobada.

## Verificación de software

- Formato, lint y comprobación TypeScript: correctos.
- Dominio: 10 pruebas correctas.
- Protocolo: 3 pruebas correctas.
- Biblioteca: 6 pruebas correctas.
- Aplicación de escritorio: 24 pruebas correctas, incluida la navegación separada, edición gráfica, edición de un perfil guardado y vista de tres canales aunque CMP B esté en nivel bajo durante todo el ciclo.
- Compilación Tauri de producción: correcta.

## Límites pendientes de Fase 10

El plan completo todavía contempla rampas de RPM, secuencias, condiciones esperadas, aprobado/fallido y exportación de reportes. Este incremento implementa únicamente el editor de patrones y el tercer canal lógico.
