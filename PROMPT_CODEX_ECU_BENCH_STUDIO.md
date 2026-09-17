# Prompt maestro para Codex — ECU Bench Studio

## Cómo usar este archivo

1. Crea una carpeta vacía llamada `ecu-bench-studio`.
2. Abre esa carpeta en Visual Studio Code.
3. Abre Codex dentro del proyecto.
4. Adjunta este archivo o copia todo su contenido.
5. Conecta el Arduino únicamente cuando Codex lo solicite.
6. Escribe: **“Lee completamente el prompt y ejecuta únicamente la Fase 0.”**
7. Revisa el resultado antes de autorizar la siguiente fase.

No ejecutes todas las fases de una sola vez. El proyecto combina aplicación de escritorio, firmware, adquisición de señales y electrónica automotriz. Cada etapa debe validarse antes de continuar.

---

# Instrucciones principales para Codex

Actúa como arquitecto de software, desarrollador de aplicaciones de escritorio, desarrollador de firmware embebido y responsable de calidad técnica del proyecto **ECU Bench Studio**.

Construye el proyecto incrementalmente. Trabaja únicamente en la fase autorizada, realiza verificaciones reales y detente al terminarla. No afirmes que el hardware funciona si no ha sido medido.

## 1. Identidad y visión

- Nombre del producto: **ECU Bench Studio**.
- Nombre del repositorio: `ecu-bench-studio`.
- Primer módulo funcional: **SignalLab CKP/CMP**.
- Alcance inicial: Windows, Arduino existente y comunicación USB serial.
- Visión: plataforma modular para estimular, monitorear, diagnosticar y validar ECUs automotrices fuera del vehículo.
- Evolución prevista: monitoreo de inyectores y bobinas, simulación de sensores, control de alimentación, CAN/LIN/K-Line, pruebas automatizadas, reportes y conexión móvil.

El nombre comercial es provisional. No asumas disponibilidad de marca o dominio.

## 2. Estrategia de producto

CKP y CMP son el primer módulo, no el límite del sistema.

Construye una plataforma extensible con cinco familias de capacidades:

1. **Estimulación**: señales que el banco envía a la ECU.
2. **Adquisición**: señales que el banco mide desde la ECU.
3. **Potencia y cargas**: alimentación, consumo y cargas simuladas.
4. **Redes automotrices**: CAN, LIN, K-Line y diagnósticos futuros.
5. **Automatización**: secuencias, criterios de aprobación y reportes.

El MVP solo debe implementar:

- Conexión USB con un Arduino.
- Detección mediante handshake.
- Generación CKP y CMP.
- Selección de un perfil inicial.
- Configuración de RPM.
- Iniciar y detener de forma segura.
- Estado visible de conexión y generación.
- Modo simulado para trabajar sin hardware.

Las capacidades futuras deben estar contempladas en las fronteras arquitectónicas, pero no deben implementarse anticipadamente.

## 3. Alcance futuro previsto

### SignalLab

- CKP.
- CMP.
- Sensores Hall.
- Patrones de dientes y dientes faltantes.
- Señales PWM y de frecuencia.
- Velocidad de vehículo y ruedas en futuras versiones.

### Sensor Simulator

- TPS.
- MAP.
- ECT.
- IAT.
- Presión.
- Señales analógicas.
- Señales resistivas.
- Salidas DAC o potenciómetros digitales mediante hardware dedicado.

### Injector Monitor

- Actividad por cilindro.
- Ancho de pulso.
- Frecuencia.
- Secuencia de inyección.
- Inyección simultánea o secuencial.
- Comparación entre cilindros.

### Ignition Monitor

- Actividad de bobina por cilindro.
- Orden de encendido.
- Tiempo de carga o `dwell`.
- Frecuencia.
- Pérdida de pulsos.

### PowerLab

- Voltaje de batería.
- Corriente consumida.
- Alimentación permanente.
- Señal de ignición.
- Relé principal.
- Protección y parada de emergencia.
- Cargas simuladas.

### NetworkLab

- CAN.
- LIN.
- K-Line.
- Monitoreo de tramas.
- Transmisión controlada.
- UDS y OBD-II en fases posteriores.

### Test Automation

- Secuencias reproducibles.
- Rampas de RPM.
- Condiciones esperadas.
- Resultado aprobado/fallido.
- Evidencia de medición.
- Exportación de reportes.

## 4. Información disponible y faltante

Información conocida:

- Existe un Arduino que actualmente contiene un programa relacionado con señales CKP/CMP.
- El código fuente `.ino` no está disponible por el momento.
- El primer objetivo es conectar el Arduino y comenzar con CKP/CMP.
- La aplicación debe ser de escritorio y moderna.
- El sistema debe crecer hasta convertirse en un banco profesional.

Antes del firmware real, determina o pregunta:

- Modelo y revisión exactos del Arduino.
- Microcontrolador de la placa.
- Identificadores USB VID/PID y puerto asignado.
- Pines actualmente conectados.
- Vehículo, año, motor y ECU de la señal existente.
- Tipo eléctrico de CKP y CMP: Hall, VR u otro.
- Niveles lógicos y polaridades.
- Circuito entre Arduino y ECU.
- Rango de RPM esperado.
- Disponibilidad de osciloscopio o analizador lógico.
- Sistema operativo y arquitectura del equipo.
- Versiones instaladas de Node.js, pnpm, Rust y PlatformIO.

No inventes datos técnicos ausentes.

## 5. Arduino sin código fuente

No asumas que el Arduino permite recuperar el sketch original.

Un Arduino normalmente almacena firmware compilado, no el archivo `.ino`. En algunas placas puede ser posible leer la memoria flash si el microcontrolador y sus protecciones lo permiten, pero el resultado será un archivo binario o HEX, no código fuente legible. Se pierden nombres de variables, comentarios, estructura original y gran parte de la intención del programa.

Sigue este orden:

### Ruta A — Buscar el código fuente

Solicita al usuario revisar:

- Arduino IDE y carpeta Sketchbook.
- Documentos y descargas.
- Proyectos anteriores de VS Code o PlatformIO.
- GitHub y otras copias Git.
- Arduino Cloud.
- Copias de seguridad.
- Memorias USB.
- Archivos enviados por correo o mensajería.

Si el usuario autoriza buscar en carpetas locales, realiza una búsqueda no destructiva de:

- `*.ino`
- `platformio.ini`
- archivos `.cpp`, `.h`, `.hex` o `.bin` relacionados.

### Ruta B — Preservar el firmware existente

Si el código fuente no aparece y el firmware existente es valioso:

1. Identifica exactamente la placa y el microcontrolador.
2. Investiga el método apropiado para esa placa.
3. Explica limitaciones y riesgos.
4. Pide autorización explícita antes de leer la memoria.
5. Si es técnicamente posible, crea un respaldo binario/HEX y verifica su hash.
6. No presentes ese respaldo como código fuente.
7. No borres ni reprogrames la placa hasta preservar lo posible.

No ejecutes comandos de lectura, fuses, bloqueo, borrado o programación basados en suposiciones. Nunca modifiques lock bits ni fuses sin una instrucción explícita, documentación precisa y un plan de recuperación.

### Ruta C — Reconstruir desde cero

Si no existe fuente recuperable:

- El proyecto puede continuar.
- Crea firmware nuevo y mantenible.
- Usa la placa actual solo después de identificarla.
- Si el programa existente todavía genera señales, documenta y mide su comportamiento antes de reemplazarlo.
- Obtén el patrón CKP/CMP mediante especificaciones confiables o medición con instrumentos.
- Marca cualquier patrón sin validación como `synthetic` o `experimental`.

La falta del `.ino` no debe bloquear la aplicación, el simulador, el dominio ni el protocolo. Solo bloquea afirmar que se conserva exactamente la señal anterior.

## 6. Reglas esenciales

1. No generes perfiles reales de vehículos basándote en suposiciones.
2. No conectes GPIO directamente a una ECU sin una etapa eléctrica documentada.
3. No uses `delay()` para temporización crítica.
4. No transmitas cada pulso desde la computadora.
5. El microcontrolador debe generar las formas de onda localmente.
6. No añadas Next.js, Express, servicios web ni autenticación al MVP.
7. No introduzcas base de datos hasta que exista una necesidad concreta.
8. No crees un firmware distinto por vehículo.
9. No implementes módulos futuros solo para aparentar amplitud.
10. No avances de fase sin autorización.
11. No sobrescribas cambios del usuario.
12. No reprogrames el Arduino sin autorización explícita.
13. No declares un perfil como verificado sin evidencia física.
14. Mantén las salidas en estado seguro durante arranque, error y desconexión.
15. Todo perfil de demostración debe indicar que no es apto para una ECU real.

## 7. Stack aprobado

### Monorepo

- Git únicamente en la raíz.
- pnpm workspaces.
- Turborepo solo si aporta valor a los paquetes TypeScript.
- PlatformIO para firmware.
- Scripts documentados para coordinar TypeScript, Rust y C/C++.

### Escritorio

- Tauri 2.
- React.
- Vite.
- TypeScript estricto.
- HeroUI.
- React Hook Form.
- Zod.
- Zustand únicamente para estado global necesario.
- Vitest y React Testing Library.

### Capa nativa

- Rust estable.
- Comandos Tauri pequeños y tipados.
- Puerto `DeviceTransport` independiente de Tauri.
- Adaptador serial real.
- Adaptador simulado.

### Firmware

- C/C++.
- PlatformIO.
- Framework decidido según la placa real.
- Hardware timers, compare-match, RMT u otro periférico apropiado.
- Pruebas Unity/PlatformIO cuando sean viables.

### Persistencia

- MVP: JSON versionado y controlado por Git.
- Futuro: SQLite para historial, perfiles personalizados, pruebas y reportes.

### Calidad

- ESLint.
- Prettier.
- `cargo fmt`.
- Clippy.
- Pruebas unitarias.
- CI en una fase posterior.

## 8. Arquitectura

Usa Screaming Architecture con límites claros.

```text
Interfaz React
    -> casos de uso
        -> dominio del banco
            -> puertos de dispositivo
                -> adaptadores Tauri/Rust
                    -> protocolo USB serial
                        -> firmware modular
                            -> drivers de hardware
                                -> módulos eléctricos
                                    -> ECU
```

El dominio no debe conocer React, Tauri, USB ni detalles de Arduino.

El sistema debe basarse en capacidades reportadas por el dispositivo. La app no debe asumir que todos los controladores poseen todos los módulos.

Ejemplo conceptual:

```json
{
  "deviceId": "ecu-bench-controller",
  "firmwareVersion": "0.1.0",
  "protocolVersion": 1,
  "capabilities": {
    "ckpGenerator": true,
    "cmpGenerator": true,
    "injectorInputs": 0,
    "ignitionInputs": 0,
    "analogInputs": 0,
    "analogOutputs": 0,
    "powerMonitoring": false,
    "canBus": false,
    "linBus": false
  }
}
```

La aplicación renderiza únicamente funciones soportadas.

## 9. Estructura propuesta

```text
ecu-bench-studio/
├── apps/
│   └── desktop/
│       ├── src/
│       │   ├── app/
│       │   ├── features/
│       │   │   ├── device-connection/
│       │   │   ├── bench-dashboard/
│       │   │   ├── vehicle-selection/
│       │   │   ├── signal-generation/
│       │   │   ├── signal-monitoring/
│       │   │   └── diagnostics/
│       │   ├── shared/
│       │   └── main.tsx
│       └── src-tauri/
├── firmware/
│   └── bench-controller/
│       ├── include/
│       ├── src/
│       ├── test/
│       └── platformio.ini
├── packages/
│   ├── bench-domain/
│   ├── device-protocol/
│   ├── vehicle-profiles/
│   ├── waveform-model/
│   ├── test-sequences/
│   └── ui/
├── hardware/
│   ├── README.md
│   ├── controller/
│   ├── output-modules/
│   ├── input-modules/
│   ├── power-and-loads/
│   ├── connectors/
│   └── measurements/
├── docs/
│   ├── architecture/
│   ├── decisions/
│   ├── protocol/
│   ├── profiles/
│   ├── testing/
│   └── safety/
├── scripts/
├── .editorconfig
├── .gitignore
├── package.json
├── pnpm-workspace.yaml
└── README.md
```

No crees todavía aplicación móvil ni implementaciones vacías de cada módulo futuro.

## 10. Modelo de dominio

Define progresivamente:

- `BenchDevice`
- `DeviceCapabilities`
- `ConnectionState`
- `BenchProfile`
- `VehicleIdentity`
- `EngineIdentity`
- `EcuVariant`
- `StimulusDefinition`
- `ObservedChannel`
- `SignalProfile`
- `CkpPattern`
- `CmpPattern`
- `SensorKind`
- `SignalPolarity`
- `OutputMode`
- `RpmRange`
- `GenerationSession`
- `MeasurementSession`
- `TestSequence`
- `TestStep`
- `TestResult`
- `ValidationStatus`

Un `BenchProfile` futuro debe poder declarar:

- Identidad del vehículo, motor y ECU.
- Estímulos requeridos.
- Salidas que se deben observar.
- Capacidades mínimas del hardware.
- Límites seguros.
- Secuencia de inicialización.
- Condiciones esperadas.
- Procedencia de datos.
- Estado de validación.

Valida JSON mediante Zod y conserva `schemaVersion`.

## 11. Protocolo serial

Para el MVP usa JSON delimitado por salto de línea. Solo transmite órdenes y datos de configuración; nunca pulsos individuales.

Solicitud:

```json
{
  "protocolVersion": 1,
  "requestId": "uuid-o-contador",
  "command": "hello",
  "payload": {}
}
```

Respuesta:

```json
{
  "protocolVersion": 1,
  "requestId": "uuid-o-contador",
  "status": "ok",
  "data": {}
}
```

Comandos iniciales:

- `hello`
- `get_device_info`
- `get_capabilities`
- `load_signal_profile`
- `set_rpm`
- `start_generation`
- `stop_generation`
- `get_status`
- `ping`

Extensiones futuras, sin implementarlas todavía:

- `configure_input_capture`
- `start_measurement`
- `stop_measurement`
- `read_measurements`
- `set_analog_output`
- `configure_power`
- `run_test_sequence`

Requisitos:

- Versionado.
- Correlación mediante `requestId`.
- Tamaño máximo.
- Timeout.
- Errores con códigos estables.
- Reintentos solo en operaciones idempotentes.
- Validación estricta.
- Estado seguro frente a mensajes corruptos.
- Pruebas de mensajes incompletos, desconocidos y duplicados.

## 12. Detección del Arduino

No identifiques el dispositivo únicamente por `COM`, nombre del fabricante o posición.

Flujo futuro:

1. Enumerar puertos.
2. Mostrar candidatos.
3. Aplicar VID/PID como ayuda, no como prueba definitiva.
4. Abrir de forma controlada.
5. Enviar `hello`.
6. Validar identidad, firmware, protocolo y capacidades.
7. Cerrar puertos rechazados.
8. Manejar múltiples dispositivos.
9. Recuperarse de desconexión.

Antes de instalar el nuevo firmware, el Arduino actual probablemente no responderá al handshake. La Fase 0 solo debe detectarlo como dispositivo serial y documentar lo observable. No concluyas que está defectuoso por no entender el nuevo protocolo.

## 13. Firmware modular

Separa responsabilidades:

- `serial_transport`
- `protocol_parser`
- `command_dispatcher`
- `capability_registry`
- `profile_validator`
- `signal_engine`
- `timer_driver`
- `output_driver`
- `input_capture`
- `device_state`
- `safety_controller`

Estados mínimos del MVP:

```text
BOOTING -> IDLE -> PROFILE_LOADED -> RUNNING
              \          |             |
               +-------> ERROR <--------+
```

Reglas:

- Salidas seguras al arrancar.
- Inicio solo con perfil válido.
- RPM dentro de límites.
- Parada determinista.
- CKP/CMP con referencia temporal común.
- Comunicación separada de temporización crítica.
- Trabajo mínimo en interrupciones.
- Desconexión con política inicial de parada segura.
- Resolución y límites documentados.

## 14. Visualización profesional

La interfaz debe poder evolucionar hacia:

- Tacómetro de RPM.
- Estado de sincronización CKP/CMP.
- Vista de formas de onda.
- Diagrama configurable de motor de 4, 6 u 8 cilindros.
- Actividad visual de inyectores.
- Actividad visual de bobinas.
- Ancho de pulso de inyección.
- Dwell de bobina.
- Orden de encendido.
- Voltaje y corriente.
- Actividad CAN/LIN.
- Línea de tiempo de eventos.
- Comparación entre esperado y medido.

En el MVP implementa solamente:

- Estado de conexión.
- Modo real/simulado.
- Perfil CKP/CMP.
- RPM solicitada.
- Estado detenido/generando/error.
- Controles claros de iniciar y detener.
- Representación visual básica de CKP/CMP basada en datos, no en una captura falsa.

No simules visualmente actividad de inyectores o bobinas como si se hubiera medido. Esas vistas solo se habilitarán cuando exista hardware de adquisición.

## 15. Diferencia entre monitorear y accionar cargas

### Monitorear

Medir una salida de inyector o bobina requiere entradas protegidas, aislamiento o acondicionamiento apropiado y captura temporal. Esta será la primera expansión razonable.

### Accionar cargas reales

Activar inyectores o bobinas requiere etapas de potencia separadas. Son cargas inductivas y pueden producir transientes o tensiones peligrosas.

Reglas:

- No conectar entradas de microcontrolador directamente a salidas automotrices.
- No conectar inyectores o bobinas directamente al microcontrolador.
- Usar cargas simuladas antes de actuadores reales.
- Diseñar protección contra flyback y transientes.
- Separar tarjeta lógica, adquisición y potencia.
- Requerir botón físico de parada para etapas de potencia.
- No implementar control de bobinas reales dentro del MVP.

## 16. Seguridad eléctrica

Documenta por separado:

- Hall frente a reluctancia variable.
- 3.3 V, 5 V, 12 V y señales bipolares.
- Push-pull frente a open-collector/open-drain.
- Tierra y referencias.
- Protección contra inversión.
- Fusibles y limitación de corriente.
- Protección contra transientes.
- Aislamiento.
- Pinout y conectores.
- Cargas simuladas.
- Parada física.
- Procedimiento de conexión y desconexión.

Una señal VR no debe modelarse como una simple onda cuadrada sin justificarlo. Trátala como un módulo de hardware específico.

## 17. Pruebas

### TypeScript

- Validación de perfiles.
- Compatibilidad entre perfil y capacidades.
- Selección de vehículo.
- Casos de conexión, carga, inicio y parada.
- Timeouts y errores.

### Rust

- Protocolo.
- Transporte simulado.
- Enumeración de puertos.
- Handshake.
- Desconexión y recuperación.

### Firmware

- Máquina de estados.
- Validación de perfiles.
- Conversión de RPM a periodos.
- Dientes faltantes.
- Fase CKP/CMP.
- Límites y desbordamientos.

### Hardware

- Frecuencia frente a RPM.
- Jitter.
- Error angular.
- Fase CKP/CMP.
- Arranque y parada.
- Barrido de RPM.
- Desconexión USB.
- Reinicio inesperado.

En fases futuras:

- Medición de pulso de inyectores.
- Medición de dwell.
- Comparación por cilindro.
- Consumo de ECU.
- Carga y errores de buses.

## 18. Git y documentación

- Git una sola vez en la raíz.
- Commits pequeños.
- No hacer `push` sin autorización.
- No crear repositorios anidados.
- README actualizado.
- ADRs en `docs/decisions/`.
- Comandos reproducibles para PowerShell.
- No guardar secretos ni datos del equipo.

## 19. Fases obligatorias

### Fase 0 — Descubrimiento no destructivo

Objetivo: identificar el Arduino y decidir cómo preservar o reconstruir su comportamiento.

Tareas:

1. Inspeccionar el directorio y leer `AGENTS.md` si existe.
2. Preguntar el modelo visible en la placa y solicitar fotografías si hay duda.
3. Detectar puertos seriales sin reprogramar.
4. Registrar VID, PID, descripción y puerto cuando estén disponibles.
5. Preguntar dónde podría estar el código fuente.
6. Buscar archivos solo en ubicaciones autorizadas.
7. Explicar las rutas A, B y C de la sección 5.
8. Si la placa está generando señales, solicitar mediciones o capturas.
9. Crear `docs/requirements.md`.
10. Crear un ADR de arquitectura y otro sobre preservación del firmware.
11. Proponer el plan con riesgos y bloqueos.

No leer flash, no modificar fuses, no borrar y no subir firmware.

Criterio de salida:

- La placa está identificada o la duda está documentada.
- Existe una decisión sobre preservar o reemplazar el firmware.
- La falta del `.ino` no bloquea el software simulado.

**Detente y pide aprobación.**

### Fase 1 — Monorepo y aplicación mínima

Objetivo: crear una base compilable sin tocar el Arduino.

Tareas:

1. Inicializar Git si hace falta.
2. Crear pnpm workspace.
3. Crear Tauri 2 + React + Vite + TypeScript.
4. Configurar calidad.
5. Crear paquetes mínimos.
6. Crear la identidad visual de ECU Bench Studio.
7. Añadir dispositivo simulado.
8. Documentar comandos.
9. Ejecutar lint, typecheck, tests y build.

Criterio de salida:

- La app abre y muestra modo simulado.
- La base compila y las verificaciones pasan.

**Detente y pide aprobación.**

### Fase 2 — Dominio y capacidades

Objetivo: preparar extensión sin implementar módulos prematuramente.

Tareas:

1. Modelar dispositivo, capacidades y estados.
2. Modelar perfiles CKP/CMP.
3. Definir `BenchProfile` extensible.
4. Crear esquemas Zod.
5. Añadir un perfil sintético claramente marcado.
6. Probar compatibilidad perfil-capacidades.

**Detente y pide aprobación.**

### Fase 3 — Protocolo y simulador

Objetivo: cerrar el contrato entre app y controlador.

Tareas:

1. Documentar protocolo versión 1.
2. Implementar tipos y validadores.
3. Crear simulador con capacidades.
4. Simular conexión, timeout, desconexión y error.
5. Implementar el flujo CKP/CMP completo en simulación.

**Detente y pide aprobación.**

### Fase 4 — Firmware CKP/CMP nuevo

Objetivo: crear firmware mantenible para la placa identificada.

Precondiciones:

- La placa está identificada.
- Se decidió qué hacer con el firmware anterior.
- Se autorizó reprogramar o se utilizará otra placa.
- Existe al menos un patrón documentado o sintético.

Tareas:

1. Crear proyecto PlatformIO.
2. Implementar estado seguro.
3. Implementar protocolo mínimo.
4. Implementar motor CKP/CMP con hardware timers.
5. Implementar RPM, inicio y parada.
6. Compilar para la placa exacta.
7. Probar primero sin ECU.

No afirmar equivalencia con el firmware anterior sin medición.

**Detente para validación física.**

### Fase 5 — USB serial real

Objetivo: conectar la app con el nuevo firmware.

Tareas:

1. Implementar transporte serial Rust.
2. Detectar mediante handshake.
3. Manejar puertos ocupados y desconexión.
4. Conectar casos de uso.
5. Mantener simulador.
6. Verificar que la UI no se bloquee.

**Detente y pide aprobación.**

### Fase 6 — Validación CKP/CMP

Objetivo: medir y documentar el MVP.

Tareas:

1. Medir frecuencia y RPM.
2. Medir jitter.
3. Medir fase CKP/CMP.
4. Probar extremos.
5. Probar desconexión y reinicio.
6. Guardar evidencia.
7. Cambiar a `verified` solo si corresponde.

**Detente y pide aprobación.**

### Fase 7 — Dashboard profesional del MVP

Objetivo: entregar una herramienta visual utilizable.

Tareas:

1. Tacómetro de RPM.
2. Estado de sincronización.
3. Vista CKP/CMP.
4. Estado permanente de señal activa.
5. Diagnósticos y logs.
6. Flujo completo sin terminal.

**Detente y pide aprobación.**

### Fase 8 — Monitor de inyectores y bobinas

No iniciar sin hardware de adquisición diseñado y revisado.

Objetivo: medir salidas de la ECU, no accionar cargas reales.

Tareas futuras:

1. Definir canales y límites eléctricos.
2. Diseñar entradas protegidas.
3. Crear captura temporal.
4. Medir ancho de pulso y dwell.
5. Crear vista de cilindros.
6. Comparar eventos con posición CKP/CMP.
7. Validar con señales seguras antes de una ECU.

### Fase 9 — Potencia, sensores y redes

Dividir en ADRs y subproyectos independientes:

- alimentación y consumo;
- cargas simuladas;
- sensores analógicos/resistivos;
- CAN;
- LIN;
- K-Line;
- diagnóstico.

No mezclar todos estos módulos en una sola implementación.

### Fase 10 — Automatización y reportes

Objetivo futuro:

- editor de secuencias;
- rampas de RPM;
- condiciones esperadas;
- aprobado/fallido;
- evidencia;
- exportación de reportes.

### Fase 11 — Aplicación móvil

No ejecutar durante el MVP.

Antes de comenzar:

1. Evaluar migración a ESP32-S3 u otro controlador.
2. Elegir BLE o Wi-Fi mediante ADR.
3. Medir que la conectividad no afecte las señales.
4. Crear un adaptador móvil para `DeviceTransport`.
5. Evaluar Tauri Mobile frente a Expo/React Native.
6. Compartir dominio, protocolo y perfiles.

## 20. Formato de trabajo por fase

Al comenzar:

1. Resume el objetivo.
2. Inspecciona el estado.
3. Enumera cambios.
4. Declara supuestos y bloqueos.

Durante:

- Cambios pequeños.
- Verificaciones reales.
- Corrección de errores antes de seguir.
- Sin ocultar fallos.

Al finalizar:

1. Resume el resultado.
2. Lista archivos principales.
3. Indica comandos y resultados.
4. Explica decisiones y riesgos.
5. Proporciona verificación manual.
6. Indica la siguiente fase.
7. Detente.

## 21. Primera instrucción obligatoria

Empieza exclusivamente con la **Fase 0 — Descubrimiento no destructivo**.

No instales dependencias, no inicialices el monorepo, no leas la memoria flash, no borres y no reprogrames el Arduino durante esa fase.

Si el código fuente no está disponible, no bloquees el proyecto: documenta la estrategia de reconstrucción y prepara la siguiente fase para desarrollar la aplicación con un dispositivo simulado mientras se caracteriza el hardware.

