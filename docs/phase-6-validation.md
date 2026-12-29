# Fase 6 — validación CKP/CMP

Estado: **validación USB realizada; medición eléctrica pendiente**. Fecha: 2026-09-18. El usuario confirmó previamente que el Uno estaba conectado solo por USB y que D8/D9 estaban libres. No se modificó el firmware ni se conectó una ECU. La enumeración de dispositivos USB presentes mostró el Uno y la cámara integrada, sin un instrumento de adquisición identificado.

## Evidencia obtenida

El script reproducible [`scripts/phase6-usb-validation.py`](../scripts/phase6-usb-validation.py) abrió COM3 (VID `2341`, PID `0043`) y comprobó la identidad `ecu-bench-uno`, firmware `0.1.0`. El registro completo está en [`evidence/phase6-usb-20260918-153533.json`](evidence/phase6-usb-20260918-153533.json).

| Prueba USB | Resultado | Lo que demuestra |
| --- | --- | --- |
| Perfil 8-1, 100, 600 y 1000 RPM | `running` tras inicio y `profile-loaded` tras parada en los tres casos | El firmware acepta los límites y cambia de estado por protocolo |
| Pérdida de keepalive mientras informa `running` | Tras 2,35 s, `get_status` respondió `INVALID_STATE`; nuevo `hello` volvió a `idle` | La sesión caduca según el firmware |
| Cerrar COM3 durante generación y reabrirlo | Nuevo `hello` y estado `idle`, sin perfil ni RPM | La reconexión no conserva la generación solicitada; abrir el puerto puede reiniciar el Uno por DTR |
| `close_session` | Estado `idle` | Cierre explícito aceptado |

Estos son **estados comunicados por USB**, no medidas en los pines. En particular, la prueba de cierre/reapertura no distingue por sí sola entre parada por timeout y reinicio por DTR.

## Referencia calculada para la captura

El firmware usa Timer1 a 16 MHz con prescaler 64: un tick nominal son 4 µs. Cada posición CKP ocupa dos medios intervalos. El perfil tiene 8 posiciones por vuelta, falta la posición 7 en cada vuelta y CMP está alto durante la posición 2 de la primera vuelta. La siguiente tabla se calcula con el redondeo entero del código; **no es una medición**.

| RPM solicitadas | Ticks por medio intervalo | Medio intervalo nominal | Dos vueltas nominales del firmware |
| ---: | ---: | ---: | ---: |
| 100 | 9375 | 37,500 ms | 1200,000 ms |
| 600 | 1562 | 6,248 ms | 199,936 ms |
| 1000 | 937 | 3,748 ms | 119,936 ms |

En dos vueltas se esperan 14 pulsos CKP y un intervalo alto CMP. La pantalla de la app representa el patrón ideal sin el redondeo del temporizador.

## Mediciones pendientes

Se necesita una captura simultánea de D8 (CKP), D9 (CMP) y GND con un osciloscopio o analizador lógico apto para lógica de 5 V, mientras el Uno permanece separado de cualquier ECU. Conservar archivos de captura originales, modelo y configuración del instrumento, RPM, fecha y puntos de prueba.

1. Capturar al menos dos vueltas completas a 100, 600 y 1000 RPM. Medir periodo de posición CKP y RPM resultantes, duración del hueco 8-1 y periodo CMP.
2. Medir el desplazamiento temporal de un flanco CMP respecto al primer flanco CKP de cada ciclo de dos vueltas; comparar contra la posición 2 definida en el perfil.
3. Capturar varios ciclos seguidos para calcular variación de intervalos equivalentes y jitter. No usar el hueco del diente ausente como un intervalo normal.
4. Capturar inicio, parada, caducidad de sesión y reconexión para observar directamente D8/D9. El estado de alta impedancia requiere una comprobación eléctrica apropiada; un nivel bajo en pantalla no lo prueba.
5. Guardar la evidencia junto con los valores medidos y las condiciones de prueba antes de afirmar cumplimiento.

Por ahora **frecuencia real, RPM reales, fase real, jitter, niveles y estado eléctrico al desconectar siguen sin verificar**. El perfil mantiene `validationStatus: synthetic`; una eventual medición del Uno no convierte este patrón inventado en un perfil de vehículo `verified`.
