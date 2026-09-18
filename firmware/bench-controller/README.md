# Firmware ECU Bench Uno — Fase 4

Placa objetivo: Arduino Uno clásico con ATmega328P a 16 MHz. Proyecto PlatformIO `env:uno`, Arduino framework. El perfil de demostración 8-1 es **sintético** y no representa una ECU.

## Pines y estados

| Pin | Función | Estado al arrancar, parar o perder sesión |
| --- | --- | --- |
| D13 / LED integrado | Sesión activa tras `hello` | Apagado |
| D8 | CKP lógico activo alto | Entrada de alta impedancia, pull-up desactivado |
| D9 | CMP lógico activo alto | Entrada de alta impedancia, pull-up desactivado |

Timer1 en modo CTC y prescaler 64 programa medios intervalos de CKP y la fase CMP con la misma referencia. Cada posición CKP válida ocupa medio intervalo en HIGH y medio en LOW; una posición ausente permanece LOW. CMP permanece HIGH durante las posiciones especificadas por el perfil a lo largo de dos vueltas. La resolución nominal del temporizador es **4 µs**. El firmware acepta entre 2 y 60 posiciones CKP por vuelta y RPM entre 100 y 1000, sujetas al rango del perfil. No se transmiten pulsos individuales por USB.

El sketch exige `hello` antes de otros comandos. `close_session` apaga el LED y termina la sesión de inmediato. Si pasan más de dos segundos sin comandos válidos, deja D8/D9 en alta impedancia, apaga el LED, borra el perfil y termina la sesión. Un mensaje JSON corrupto o demasiado largo hace lo mismo. El watchdog del microcontrolador reinicia si el lazo principal deja de progresar. Cerrar COM3 puede reiniciar el Uno mediante DTR; el timeout cubre los casos en que no ocurra.

## Compilar y cargar en Windows

Desde la raíz del repositorio, con el entorno de PlatformIO instalado en `.tools/pio-venv`:

```powershell
$env:PLATFORMIO_CORE_DIR = (Resolve-Path '.tools').Path + '\platformio'
& '.\.tools\pio-venv\Scripts\pio.exe' run -d firmware\bench-controller -e uno
& '.\.tools\pio-venv\Scripts\pio.exe' run -d firmware\bench-controller -e uno -t upload --upload-port COM3
& '.\.tools\pio-venv\Scripts\python.exe' scripts\uno-smoke.py --port COM3
```

La prueba predeterminada usa el LED integrado y el protocolo; carga el perfil y ajusta RPM sin iniciar D8/D9. `--exercise-outputs` envía inicio y parada CKP/CMP a D8/D9; usarla **solo con la placa desconectada de ECU y otros circuitos**. Una respuesta serial correcta no mide frecuencia, jitter, fase ni voltaje; eso queda para validación instrumental.

## Límites

- Salidas D8/D9 son GPIO de 5 V sin acondicionamiento, aislamiento ni protección para automoción. No conectar a una ECU.
- La implementación soporta polaridad `active-high`; rechaza perfiles fuera de sus límites. La UI solo ofrece el perfil sintético actual.
- El botón **Desconectar Arduino** envía `close_session`; si la ventana se cierra sin esa orden, el timeout apaga el LED.
- La app ya integra una prueba USB del LED. Sus controles de generación física CKP/CMP siguen deshabilitados.
