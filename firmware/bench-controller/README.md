# Firmware ECU Bench Uno — Fase 4

Placa objetivo: Arduino Uno clásico con ATmega328P a 16 MHz. Proyecto PlatformIO `env:uno`, Arduino framework. El perfil de demostración 8-1 es **sintético** y no representa una ECU.

## Pines y estados

| Pin                 | Función                    | Estado al arrancar, parar o perder sesión       |
| ------------------- | -------------------------- | ----------------------------------------------- |
| D13 / LED integrado | Sesión activa tras `hello` | Apagado                                         |
| D8                  | CKP lógico activo alto     | Entrada de alta impedancia, pull-up desactivado |
| D9                  | CMP lógico activo alto     | Entrada de alta impedancia, pull-up desactivado |
| D10                 | CMP B lógico activo alto   | Entrada de alta impedancia, pull-up desactivado |

Timer1 en modo CTC y prescaler 64 programa medios intervalos de CKP y las fases CMP con la misma referencia. El perfil original de rueda da un pulso CKP de medio intervalo por posición válida y repite CKP durante dos vueltas. Desde firmware **0.4.0**, los perfiles editables admiten CKP en modo de pulsos o intervalos HIGH/LOW, además de CMP A y CMP B mediante mapas compactos de 4–60 unidades por ciclo. La resolución nominal del temporizador es **4 µs**. El firmware acepta RPM entre 100 y 1000 para los perfiles actuales. No se transmiten pulsos individuales por USB.

El sketch exige `hello` antes de otros comandos. `close_session` apaga el LED y termina la sesión de inmediato. Si pasan más de dos segundos sin comandos válidos, deja D8/D9/D10 en alta impedancia, apaga el LED, borra el perfil y termina la sesión. Un mensaje JSON corrupto o demasiado largo hace lo mismo. El watchdog del microcontrolador reinicia si el lazo principal deja de progresar. Cerrar COM3 puede reiniciar el Uno mediante DTR; el timeout cubre los casos en que no ocurra.

## Compilar y cargar en Windows

Desde la raíz del repositorio, con el entorno de PlatformIO instalado en `.tools/pio-venv`:

```powershell
$env:PLATFORMIO_CORE_DIR = (Resolve-Path '.tools').Path + '\platformio'
& '.\.tools\pio-venv\Scripts\pio.exe' run -d firmware\bench-controller -e uno
& '.\.tools\pio-venv\Scripts\pio.exe' run -d firmware\bench-controller -e uno -t upload --upload-port COM3
& '.\.tools\pio-venv\Scripts\python.exe' scripts\uno-smoke.py --port COM3
```

La prueba predeterminada usa el LED integrado y el protocolo; carga el perfil y ajusta RPM sin iniciar D8/D9/D10. `--exercise-outputs` envía inicio y parada CKP/CMP a D8/D9/D10; usarla **solo con la placa desconectada de ECU y otros circuitos**. Una respuesta serial correcta no mide frecuencia, jitter, fase ni voltaje; eso queda para validación instrumental.

## Límites

- Salidas D8/D9/D10 son GPIO de 5 V sin acondicionamiento, aislamiento ni protección para automoción. No conectar a una ECU.
- La implementación soporta polaridad `active-high`; rechaza perfiles fuera de sus límites. La UI ofrece perfiles de biblioteca y perfiles personalizados. D6/D5 de los ejemplos se remapean a D8/D9, respectivamente; véase el [análisis de los sketches](../../docs/legacy-sketch-analysis.md).
- El botón **Desconectar Arduino** envía `close_session`; si la ventana se cierra sin esa orden, el timeout apaga el LED.
- La app ya controla carga de perfil, RPM, inicio y parada por USB. Exige confirmar que D8/D9/D10 están libres antes del inicio; la vista tipo osciloscopio es calculada, no una medición. Véase la [validación de Fase 10](../../docs/phase-10-editor-validation.md).
