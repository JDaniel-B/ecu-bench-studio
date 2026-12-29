# Análisis de los dos sketches aportados

Fecha: 2026-09-20. Se leyeron completos los archivos originales en `C:\Users\danie\Downloads`; no se modificaron. Sus nombres sugieren vehículos, pero el código por sí solo no demuestra que las señales coincidan con una ECU real.

| Archivo                | SHA-256                                                            |
| ---------------------- | ------------------------------------------------------------------ |
| `se_al_ckp_aveo1.ino`  | `1371F8FFE46274B0B85386772B9708BF8F11AD9E9806E790B22FD906B51E5988` |
| `G4JS_Hyundai-Kia.ino` | `3E1A4574AEDBB88A72C1CA42EC3F2EB7F4345C208B05825F8D354D54CE73F37C` |

## Ejemplo rotulado Aveo

- A0 se lee una vez por vuelta del bucle y se mapea linealmente a `RPM = 10…100`. El nombre `RPM` es engañoso: ese valor se pasa a `delayMicroseconds`, por lo que es un **retardo en µs**.
- D6 produce 57 pulsos: HIGH durante `T`, LOW durante `T`, con `T = RPM` del sketch. Al terminar hay otros `4T` en LOW. La secuencia repetida suma nominalmente `57 × 2T + 4T = 118T` más el tiempo de `digitalWrite`, `analogRead` y control del bucle.
- Si se divide en posiciones de `2T`, hay **59 posiciones por repetición**, 57 con pulso y dos sin pulso. El intervalo entre el último y el primer flanco ascendente siguiente abarca `6T` nominales. Este recuento se deduce del código; no debe renombrarse como un patrón de rueda de vehículo conocido sin evidencia.
- No existe salida CMP en el sketch. El comentario dice “millisecond(s)”, pero la función usada trabaja en microsegundos.
- Los retardos nominales del bucle serían 1,18–11,8 ms para `T=10…100 µs`, antes de la sobrecarga del programa. No equivalen a 10–100 RPM. Incluso el valor de “RPM” aumenta cuando la repetición se hace más lenta.

El perfil experimental de la app conserva **57 pulsos y dos posiciones inactivas**. Para permitir una perilla de RPM de banco se **reescalan** las duraciones; se asume una repetición por vuelta. Esa relación no aparece en el sketch ni ha sido medida.

## Ejemplo rotulado G4JS Hyundai/Kia

- A0 se mapea a `RPM = 100…4000`, también usado como retardo `T` en µs. No hay cálculo de RPM físicas.
- D6 y D5 cambian según 12 instrucciones de espera. Los comentarios de colores no definen qué canal representa cada pin. La app muestra **D6 como CKP y D5 como CMP por hipótesis explícita**.

| Unidades de tiempo `[inicio, fin)` |  D6 |  D5 |
| ---------------------------------- | --: | --: |
| `[0,1)`                            |   0 |   1 |
| `[1,3)`                            |   1 |   1 |
| `[3,5)`                            |   0 |   1 |
| `[5,6)`                            |   0 |   0 |
| `[6,8)`                            |   1 |   0 |
| `[8,10)`                           |   0 |   0 |
| `[10,11)`                          |   0 |   1 |
| `[11,12)`                          |   1 |   1 |
| `[12,13)`                          |   1 |   0 |
| `[13,17)`                          |   0 |   0 |
| `[17,19)`                          |   1 |   0 |
| `[19,21)`                          |   0 |   0 |

Una repetición dura nominalmente `21T` más la sobrecarga del programa. D6 tiene cuatro intervalos HIGH de `2T`; D5 está HIGH en `[0,5)` y `[10,12)`. Para `T=100…4000 µs`, el bucle nominal dura 2,1–84 ms. El sketch no indica si una repetición equivale a una o dos vueltas; la app asume **una** solo para calcular RPM equivalentes de banco. Si la relación real fuese dos vueltas, la interpretación de RPM cambiaría. No se afirma que el patrón sea una señal G4JS validada.

## Integración en ECU Bench Studio

Los sketches originales usan D6 y D5 con esperas bloqueantes y no aceptan órdenes seriales de la app. El firmware 0.2.0 genera los mismos **niveles lógicos relativos** como patrones temporales reescalados mediante Timer1: D6 original se representa en D8 del Uno, y D5 original en D9. El ejemplo Aveo deja D9 sin actividad. La app selecciona el perfil, permite ajustar RPM equivalentes y dibuja una referencia ideal. No se usa para conectar una ECU.

La carga y los cambios de estado se probaron por USB. Falta medir físicamente D8/D9, confirmar fase y frecuencia, verificar la asignación CKP/CMP y obtener una referencia del motor/ECU antes de cambiar cualquiera de estos perfiles a `verified`.
