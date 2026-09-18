# ADR 0004 — Firmware nuevo en Arduino Uno

Estado: aprobado por el usuario el 2026-09-17; la verificación física se registra por separado.

## Contexto

El usuario indicó que el código anterior está guardado en otra carpeta y autorizó expresamente borrar y reprogramar este Uno para las pruebas. Windows enumera el dispositivo en COM3 con VID `2341` y PID `0043`. La revisión impresa y el texto del chip no se han confirmado visualmente; la firma AVR debe comprobarse antes de cargar.

## Decisión

La decisión de conservación de [ADR 0002](0002-preservacion-firmware.md) queda reemplazada desde esta autorización. Crear un firmware nuevo con PlatformIO para el Uno clásico (`ATmega328P`, 16 MHz). Usar el perfil **sintético** 8-1 y el protocolo v1; no declarar equivalencia con el programa anterior. Una carga por bootloader reemplaza el sketch actual. No modificar fuses ni lock bits.

El LED integrado indica sesión válida después de `hello`. La ausencia de comandos durante dos segundos apaga el LED y deja D8/D9 en alta impedancia. Como el ATmega328P del Uno se comunica por un puente USB-serial, cerrar la aplicación no proporciona por sí mismo una señal de desconexión al sketch; el timeout es el respaldo. La futura app real deberá enviar keepalive y `stop_generation` al cerrar.

La primera prueba física será con solo USB. D8 (CKP) y D9 (CMP) no se conectan a una ECU. Antes de activar las salidas, confirmar que no haya circuito externo conectado.
