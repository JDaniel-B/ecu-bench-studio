# Guía para ampliar la biblioteca CKP/CMP

La biblioteca contiene patrones versionados y validados al cargar la aplicación. La identidad del vehículo y la forma de la señal se registran por separado porque una captura parecida no demuestra compatibilidad entre motores o ECU.

## Datos mínimos para proponer un perfil

1. Marca, modelo/serie, año, código de motor y número o familia de ECU.
2. Tipo de CKP, CMP A y CMP B si existe: Hall, VR u otro.
3. Número de dientes o unidades por ciclo, dientes ausentes y duración del ciclo en vueltas de cigüeñal.
4. Polaridad y posición de cada transición CMP respecto de CKP, expresada en dientes o grados.
5. Fuente exacta: manual y página, captura original o medición propia.
6. Para una medición: RPM, escala de tiempo y voltaje, puntos de conexión, referencia de masa, carga y equipo utilizado.

Una imagen recortada sin esos datos se guarda como referencia pendiente. No se convierte en un perfil ejecutable por aproximación visual.

## Plantilla para consultar otra herramienta o persona

Puedes copiar este texto junto con la fuente que encuentres:

```text
Analiza esta fuente de CKP/CMP sin inventar datos. Devuelve:
- marca, modelo, año, código de motor y ECU;
- URL, nombre del documento y página;
- tipo eléctrico de CKP y cada CMP;
- vueltas de cigüeñal por ciclo completo;
- posiciones totales por vuelta y posiciones ausentes;
- para CMP A y CMP B, todos los intervalos HIGH/LOW referidos a posiciones CKP o grados;
- polaridad, niveles y condiciones de medición;
- qué campos no pueden determinarse.

No generes código Arduino. No completes campos por semejanza con otro vehículo.
```

Puedes probar una transcripción con el editor incorporado, que guarda señales personalizadas en la biblioteca local del equipo. Para distribuir un perfil con la aplicación, incorpora el resultado revisado como JSON en `packages/vehicle-profiles/profiles` y agrégalo a `packages/vehicle-profiles/src/index.ts`. El firmware recibe el perfil desde la aplicación; no hace falta crear un sketch distinto por vehículo.

## Estados de confianza

- `synthetic`: inventado para probar software.
- `experimental`: transcrito de una fuente o sketch, todavía sin medición completa.
- `verified`: respaldado por evidencia instrumental vinculada al archivo.
- `vehicle.identificationStatus: user-reported`: asociación indicada por una persona, todavía sin documento que confirme motor y ECU.

Los perfiles actuales de Aveo 2004 y Sportage 2005 siguen como experimentales y con identificación informada por el usuario. En el segundo caso, el nombre del archivo `G4JS_Hyundai-Kia.ino` no confirma que corresponda a la variante diésel, por lo que motor y combustible permanecen pendientes.
