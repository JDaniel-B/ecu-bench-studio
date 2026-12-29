# Fase 8 — preparación de la adquisición de inyectores y bobinas

Estado: **diseño preliminar; adquisición real no habilitada**. Fecha: 2026-09-20.

Actualización: a petición del usuario, la aplicación incluye ahora un barrido animado del patrón CKP/CMP calculado y cuatro marcadores de fase puramente ilustrativos. El movimiento sigue las RPM elegidas y se muestra a 1/6 de la velocidad calculada para que sea visible. Los marcadores no representan inyección, encendido, orden de cilindros ni mediciones. Esta demostración visual no cambia la condición para habilitar el monitor real de la Fase 8.

El [plan maestro](../PROMPT_CODEX_ECU_BENCH_STUDIO.md) exige diseñar y revisar el hardware de adquisición antes de iniciar la Fase 8. La vista de actividad de inyectores y bobinas tampoco debe aparecer como una medición mientras no exista ese hardware. El usuario confirmó que no tiene equipo de adquisición. El Arduino Uno actual genera CKP/CMP por D8/D9 y está conectado solo por USB; no tiene entradas automotrices protegidas ni captura multicanal implementada.

## Objetivo y límite

Observar eventos eléctricos de salidas de ECU sin accionar inyectores ni bobinas reales. La primera validación debe utilizar un generador de señales de baja energía o capturas instrumentales de banco claramente identificadas como tales. Los perfiles CKP/CMP experimentales de Aveo y G4JS no identifican por sí solos los canales, los niveles ni la polaridad de las salidas de una ECU.

## Información necesaria para cerrar el diseño

| Dato | Estado | Motivo |
| --- | --- | --- |
| ECU, vehículo, motor y esquema de conexión | Pendiente | Define qué nodo se observa y la referencia eléctrica. |
| Número de canales de inyección y encendido | Pendiente | Dimensiona conectores, aislamiento, captura y vista de cilindros. |
| Tipo de cada salida: conmutación a masa, lado alto, señal lógica a bobina inteligente u otra | Pendiente | Cambia la polaridad, el umbral y la interpretación del evento. |
| Rango normal, picos transitorios, tensión común y duración mínima de pulso | Pendiente de medición/documentación | Determina las tensiones nominales y transitorias del circuito de entrada, además de su resolución temporal. |
| Instrumento o placa de adquisición y sus especificaciones | No disponible actualmente | Determina si es posible obtener marcas de tiempo y compartir una referencia con CKP/CMP. |
| Tierra, alimentación, conectores y protección del banco | Pendiente | Necesarios para revisar el esquema y el procedimiento de conexión. |

No se asignará un rango de tensión, umbral, valor de resistor o clasificación de aislamiento por suposición. En particular, una salida de potencia inductiva puede producir transitorios al desconectarse; la topología del controlador y su circuito de supresión determinan la forma concreta. El Uno opera con lógica de 5 V y no constituye una entrada directa para esas salidas. [Arduino UNO R3](https://docs.arduino.cc/hardware/uno-rev3/), [Microchip ATmega328P](https://ww1.microchip.com/downloads/en/DeviceDoc/Atmel-7810-Automotive-Microcontrollers-ATmega328P_Datasheet.pdf), [TI sobre cargas inductivas](https://www.ti.com/document-viewer/lit/html/SLVAF04).

## Arquitectura propuesta para revisar

```text
Puntos de prueba de ECU ──> entradas acondicionadas/protegidas por canal
                                      │
                                      v
                         captura con marcas de tiempo
                                      │
                                      v
                            transporte hacia la app
                                      │
                                      v
                        eventos medidos + origen visible

CKP/CMP de referencia ───────> misma base de tiempo de captura
```

Cada canal requiere una definición de referencia, impedancia de entrada, intervalo admisible, respuesta ante polaridad inversa y transitorios, umbral o conversión analógica, y aislamiento cuando lo requiera la referencia elegida. El esquema debe especificar componentes y sus valores nominales frente a los límites medidos, además de un conector que evite confundir salidas CKP/CMP del Uno con entradas de la ECU. Para comparar fase, CKP/CMP e inyección/encendido deben quedar registrados con la **misma base de tiempo**; dos relojes USB independientes no bastan sin sincronización demostrada.

Si se usa un osciloscopio, se revisará la referencia de cada sonda antes de conectar. En un osciloscopio convencional, el clip de masa de la sonda suele estar unido a tierra de protección; conectarlo a un nodo activo puede cortocircuitarlo. No se debe eliminar la toma de tierra del instrumento. [Tektronix, guía de sondas](https://www.tek.com/en/documents/whitepaper/abcs-probes-primer).

## Contrato de datos previsto

- Cada captura declarará origen (`banco_sintetico` o `adquisicion_real`), equipo, canales, referencia eléctrica, configuración de umbrales y resolución temporal.
- Un evento llevará canal, marca de tiempo monotónica, transición observada y calidad de captura. Los desbordamientos o pérdidas se registrarán explícitamente.
- El ancho de pulso y el dwell se calcularán únicamente tras conocer qué transición representa activación y desactivación para ese canal; no se inferirá la polaridad por el nombre “inyector” o “bobina”.
- La asignación a cilindros y la posición respecto de CKP/CMP serán resultados configurados/verificados, no deducidos de los dos sketches legados. Una captura incompleta o sin sincronía quedará como “no determinada”.
- La interfaz distinguirá valores **calculados a partir de un perfil**, **capturados de un generador de banco** y **medidos en una ECU**. La vista de cilindros medida quedará deshabilitada hasta que exista captura válida.

## Criterio para comenzar la implementación de la Fase 8

1. Completar la tabla de datos anterior con documentación o medidas del hardware concreto.
2. Dibujar el esquema de entradas, referencias, alimentación y conectores; revisar límites de todos los componentes, protección y comportamiento ante fallos.
3. Elegir y documentar la base de tiempo común y la forma de detectar pérdidas de eventos.
4. Verificar el circuito con señales de banco conocidas, primero sin ECU, y registrar capturas de amplitud y tiempo.
5. Solo entonces integrar la captura y habilitar la vista de medición. La conexión a una ECU requerirá comprobar de nuevo el esquema y los puntos de prueba específicos.

La revisión actual cubre el alcance y los requisitos; **no certifica ningún circuito**. No se ha conectado, medido ni reprogramado hardware durante esta preparación.
