# Fase 4 — Firmware nuevo para el Arduino Uno

Fecha: 2026-09-18. El usuario autorizó expresamente reemplazar el sketch anterior; indicó que conserva su código en otra carpeta. No se leyó esa carpeta ni se hizo respaldo de flash.

## Identificación y carga

- Windows: `USB Serial Device (COM3)`, VID `2341`, PID `0043`.
- Consulta previa con avrdude en modo solo lectura: firma `1E 95 0F`, compatible con ATmega328P.
- PlatformIO `atmelavr@5.3.0`, placa `uno`, framework Arduino, ArduinoJson `6.21.5`.
- Compilación: 11 794 bytes de flash y 1 175 bytes de RAM estática (57.4 % de 2 KB).
- Carga: avrdude escribió 11 794 bytes y verificó la flash por lectura. No se dieron órdenes para alterar fuses ni lock bits.

## Prueba efectuada

`scripts/uno-smoke.py --port COM3` abrió el puerto, recibió identidad `ecu-bench-uno` y capacidades CKP/CMP, cargó el perfil sintético y configuró 600 RPM sin iniciar las salidas, mantuvo la sesión con `ping`, comprobó que después de 2.3 segundos sin comandos se rechaza `get_status` con `INVALID_STATE`, y comprobó `close_session` con respuesta `idle`. Esta prueba ejercitó el LED como estado de sesión en el firmware, pero no incluyó observación óptica independiente del LED.

No se enviaron `start_generation` ni pulsos CKP/CMP durante esta prueba. D8/D9 permanecen en alta impedancia hasta `start_generation`. Falta confirmar que el Uno esté separado de cualquier ECU o circuito externo antes de activar esos pines. La frecuencia, fase, amplitud y jitter requieren instrumentos y pertenecen a la validación física.

## Archivos

- [`firmware/bench-controller`](../firmware/bench-controller/README.md): firmware, configuración de PlatformIO y límites de la placa.
- [`scripts/uno-smoke.py`](../scripts/uno-smoke.py): prueba de protocolo y LED; salida CKP/CMP solo con opción explícita `--exercise-outputs`.
- [ADR 0004](decisions/0004-reemplazo-firmware-uno.md): reemplazo autorizado del firmware anterior.
