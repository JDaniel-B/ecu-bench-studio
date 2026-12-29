# ADR 0005 — Salidas Hall, VR y ampliación de canales

Estado: diseño aceptado; tercer canal lógico implementado, hardware automotriz pendiente.
Fecha: 2026-09-23.

## Contexto

La Fase 9 exigió separar sensores, potencia y redes en subproyectos. En ese momento, el firmware 0.2.0 solo producía niveles lógicos por **D8 (CKP)** y **D9 (CMP A)**. La ampliación de Fase 10 añadió **D10 (CMP B)** en firmware 0.3.0. Los pines D5/D6 correspondían a los sketches legados y no son salidas del firmware actual.

## Decisión

### Hall o señal lógica

El Uno conservará la temporización digital. No se considerará su GPIO como una interfaz eléctrica para ECU. La tarjeta de salida será intercambiable y declarará por canal:

- tipo `push-pull` u `open-drain/open-collector`;
- tensión y referencia;
- polaridad;
- protección y corriente máxima;
- conector y pinout;
- estado seguro al reiniciar o desconectar.

La etapa Hall de banco deberá incluir alimentación desacoplada, retorno definido, protección y un buffer adecuado para la carga elegida. Si la ECU aporta su propio pull-up, se evaluará una salida de colector/drenador abierto; si requiere un nivel conducido, se diseñará un driver push-pull para ese rango. No se elegirá la topología sin identificar la entrada de la ECU.

El firmware usa escrituras directas a `PORTB` dentro de Timer1, de modo que la forma lógica no depende de `digitalWrite()`. Un flanco redondeado, con rebote o ruido observado externamente debe revisarse en el punto de medida: pin correcto, referencia de masa, sonda y compensación, longitud de cables, carga, pull-up, adaptación y ancho de banda. Cambiar el patrón de software no corrige una limitación analógica.

### Sensor inductivo o VR

Una salida VR es analógica, bipolar y dependiente de velocidad; sus cruces por cero, amplitud, impedancia y fase forman parte de lo que interpreta el receptor. El ATmega328P del Uno no tiene DAC y un GPIO de 0–5 V no reproduce esa señal. Se requiere como mínimo:

```text
temporización digital ─> DAC externo ─> reconstrucción/amplificación
                                      └> salida diferencial bipolar protegida
```

La fuente bipolar, el DAC, el amplificador/driver, la impedancia de salida y el aislamiento se dimensionarán con datos del sensor y de la ECU concretos. PWM filtrado puede servir para experimentos de baja exigencia, pero no se adoptará como emulador VR verificable sin medir distorsión, retardo y respuesta en todo el rango. Los MAX9924–MAX9927 y LM1815 son **receptores/acondicionadores de sensores VR**, no generadores de una señal VR para la ECU. Sus documentos sí muestran por qué amplitud, cruce por cero, ruido y referencia importan: [MAX9924–MAX9927](https://www.analog.com/media/en/technical-documentation/data-sheets/MAX9924-MAX9927.pdf) y [LM1815](https://www.ti.com/lit/ds/symlink/lm1815.pdf).

### Segundo CMP

Un tercer canal lógico sincronizado es viable conceptualmente. D10 comparte `PORTB` con D8/D9 y podría actualizarse en la misma interrupción, dentro del rango temporal actual. Antes de implementarlo se evolucionarán juntos:

1. el esquema de perfil a una lista explícita de canales (`CKP`, `CMP_A`, `CMP_B`);
2. las capacidades y el protocolo, incluyendo cantidad máxima de canales;
3. el firmware y su presupuesto de RAM/tiempo de interrupción;
4. la etapa eléctrica independiente por canal;
5. pruebas que comprueben fase común, reinicio y estado seguro.

D10 quedó asignado como CMP B en firmware 0.3.0. Perfil, capacidad, transporte, firmware y vista se ampliaron juntos; D10 permanece en alta impedancia al detener o perder sesión. Sigue siendo un GPIO de banco sin interfaz automotriz. El conector futuro debe impedir que una salida lógica se confunda con una salida VR.

## Señales observadas en las imágenes aportadas

- La primera captura muestra dos trazas y una escala horizontal de 5 ms/div, pero no identifica vehículo, motor, ECU, pinout, polaridad ni condiciones de captura. Puede orientar una comparación visual; no permite crear un perfil conectable con trazabilidad.
- La segunda imagen contiene el identificador `PBIB3459E`. La búsqueda lo relaciona con documentación Nissan/Infiniti y un ejemplo de CKP/CMP a 720°, no con Chevrolet Aveo ni Kia Sportage. Se conserva como referencia visual y no se incorpora como perfil de vehículo: [referencia localizada](https://www.carmanualsonline.info/infiniti-fx35-2008-service-manual/216).
- Un documento de diagnóstico de GM de 2004 describe para una aplicación un sensor Hall con 57 pulsos y una separación por revolución. No identifica por sí solo al Aveo ni confirma fase CMP, niveles o ECU del perfil aportado, por lo que tampoco se utiliza para reclasificarlo: [documento GM](https://gsi.ext.gm.com/gmspo/mode6/pdf/2004/2004file9.pdf).

## Inmovilizador

CKP/CMP correctos solo proporcionan posición y velocidad. Una ECU con inmovilizador puede reconocer sincronía y aun así inhibir inyección, encendido u otras salidas mientras no complete su autenticación con los módulos del vehículo. El resultado depende de la ECU y debe observarse mediante diagnóstico y documentación autorizada. Este proyecto no simulará credenciales ni funciones destinadas a eludir el inmovilizador.

## Condiciones para construir el hardware

Se necesita identificar primero una ECU, su referencia exacta, esquema de terminales, tipo eléctrico de cada entrada y formas de onda medidas o especificadas. Después se prepara un esquema de una sola familia de salida, se revisa, se valida con carga simulada e instrumentos y finalmente se prueba en una ECU de banco. Hasta entonces D8/D9/D10 solo se usarán sin ECU, tal como indica el firmware.
