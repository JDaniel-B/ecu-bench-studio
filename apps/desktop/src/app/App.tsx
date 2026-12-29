import { Button } from '@heroui/react';
import {
  parseBenchProfile,
  type BenchProfile,
  type BenchDevice,
  type ConnectionState,
  type GenerationStatus,
  type SignalGeneratorTransport,
} from '@ecu-bench/bench-domain';
import {
  availableProfiles,
  syntheticCkpCmpProfile,
} from '@ecu-bench/vehicle-profiles';
import { isTauri } from '@tauri-apps/api/core';
import { useEffect, useState, type CSSProperties } from 'react';
import {
  installUnoFirmware,
  listUnoPorts,
  SerialDeviceTransport,
} from '../features/device-connection/SerialDeviceTransport';
import { SimulatedDeviceTransport } from '../features/device-connection/SimulatedDeviceTransport';
import { SignalOscillogram } from './SignalOscillogram';
import { FourCylinderPreview } from './FourCylinderPreview';
import { ProfileLibrarySelector } from './ProfileLibrarySelector';
import { SignalProfileEditor } from './SignalProfileEditor';

const CUSTOM_PROFILE_STORAGE = 'ecu-bench-studio.custom-profiles.v1';

function loadCustomProfiles(): BenchProfile[] {
  try {
    const stored = JSON.parse(
      window.localStorage.getItem(CUSTOM_PROFILE_STORAGE) ?? '[]',
    ) as unknown[];
    return stored.flatMap((value) => {
      const parsed = parseBenchProfile(value);
      return parsed.id.startsWith('custom-') ? [parsed] : [];
    });
  } catch {
    return [];
  }
}

export function App() {
  const native = isTauri();
  const [view, setView] = useState<'bench' | 'studio'>('bench');
  const [transport, setTransport] = useState<SignalGeneratorTransport>(
    () => new SimulatedDeviceTransport(),
  );
  const [mode, setMode] = useState<'simulated' | 'serial'>(() =>
    native ? 'serial' : 'simulated',
  );
  const [ports, setPorts] = useState<
    { portName: string; displayName: string }[]
  >([]);
  const [selectedPort, setSelectedPort] = useState('');
  const [connectionState, setConnectionState] = useState<ConnectionState>(
    transport.getConnectionState(),
  );
  const [device, setDevice] = useState<BenchDevice | null>(null);
  const [generation, setGeneration] = useState<GenerationStatus | null>(null);
  const [selectedProfileId, setSelectedProfileId] = useState<string>(
    syntheticCkpCmpProfile.id,
  );
  const [customProfiles, setCustomProfiles] =
    useState<BenchProfile[]>(loadCustomProfiles);
  const [rpm, setRpm] = useState('600');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pinsFree, setPinsFree] = useState(false);
  const [animatePreview, setAnimatePreview] = useState(false);
  const [events, setEvents] = useState<string[]>([]);
  const [firmwareCandidatePort, setFirmwareCandidatePort] = useState<
    string | null
  >(null);
  const [firmwareStatus, setFirmwareStatus] = useState<string | null>(null);
  const profiles: readonly BenchProfile[] = [
    ...availableProfiles,
    ...customProfiles,
  ];
  const selectedProfile: BenchProfile =
    profiles.find((profile) => profile.id === selectedProfileId) ??
    syntheticCkpCmpProfile;

  function record(message: string) {
    const stamp = new Date().toLocaleTimeString('es-GT', { hour12: false });
    setEvents((previous) =>
      [`${stamp} · ${message}`, ...previous].slice(0, 12),
    );
  }

  useEffect(() => {
    if (mode !== 'serial') return;
    let active = true;
    listUnoPorts()
      .then((found) => {
        if (!active) return;
        setPorts(found);
        setSelectedPort((current) =>
          found.some((port) => port.portName === current)
            ? current
            : (found[0]?.portName ?? ''),
        );
        if (found.length === 1 && connectionState === 'disconnected')
          void connectSerialPort(found[0].portName);
      })
      .catch((reason) => {
        if (active) setError(String(reason));
      });
    return () => {
      active = false;
    };
  }, [mode]);

  useEffect(() => {
    if (mode !== 'serial' || connectionState !== 'connected') return;
    if (!(transport instanceof SerialDeviceTransport)) return;
    let active = true;
    let pingPending = false;
    const timer = window.setInterval(() => {
      if (pingPending) return;
      pingPending = true;
      transport
        .ping()
        .catch((reason) => {
          if (!active || transport.getConnectionState() === 'disconnected')
            return;
          window.clearInterval(timer);
          setError(`Se perdió la conexión: ${String(reason)}`);
          setDevice(null);
          setGeneration(null);
          setPinsFree(false);
          setConnectionState('error');
          record('Conexión USB perdida');
        })
        .finally(() => {
          pingPending = false;
        });
    }, 500);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [mode, connectionState, transport]);

  async function run(
    action: () => Promise<void>,
    description: string,
    activeTransport: SignalGeneratorTransport = transport,
  ) {
    setBusy(true);
    setError(null);
    try {
      await action();
      setGeneration(
        activeTransport.getConnectionState() === 'connected'
          ? await activeTransport.getStatus()
          : null,
      );
      record(description);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
      record(
        `Error: ${reason instanceof Error ? reason.message : String(reason)}`,
      );
      if (activeTransport.getConnectionState() !== 'connected') {
        setDevice(null);
        setGeneration(null);
        setPinsFree(false);
      }
    } finally {
      setConnectionState(activeTransport.getConnectionState());
      setBusy(false);
    }
  }

  async function connectSerialPort(portName: string) {
    const real = new SerialDeviceTransport(portName);
    setTransport(real);
    setBusy(true);
    setError(null);
    setFirmwareStatus(null);
    try {
      const connectedDevice = await real.connect();
      setDevice(connectedDevice);
      setGeneration(await real.getStatus());
      setConnectionState('connected');
      setFirmwareCandidatePort(null);
      record(`Arduino conectado automáticamente en ${portName}`);
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : String(reason);
      setDevice(null);
      setGeneration(null);
      setConnectionState('error');
      if (message.startsWith('FIRMWARE_INCOMPATIBLE:')) {
        setFirmwareCandidatePort(portName);
        setError(null);
        record(`Arduino detectado en ${portName}; requiere firmware ECU Bench`);
      } else {
        setError(message);
        record(`Error de conexión: ${message}`);
      }
    } finally {
      setBusy(false);
    }
  }

  async function prepareArduino() {
    if (!firmwareCandidatePort) return;
    const portName = firmwareCandidatePort;
    setBusy(true);
    setError(null);
    setFirmwareStatus('Instalando y verificando firmware…');
    try {
      const result = await installUnoFirmware(portName);
      if (!result.verified) throw new Error('El firmware no quedó verificado');
      setFirmwareStatus(
        `Firmware ${result.firmwareVersion} instalado y verificado (${result.bytesWritten} bytes). Reconectando…`,
      );
      record(`Firmware ${result.firmwareVersion} instalado en ${portName}`);
      setFirmwareCandidatePort(null);
      setBusy(false);
      await connectSerialPort(portName);
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : String(reason);
      setError(message);
      setFirmwareStatus(null);
      record(`Error al preparar el Arduino: ${message}`);
    } finally {
      setBusy(false);
    }
  }

  async function toggleConnection() {
    if (mode === 'serial' && connectionState !== 'connected') {
      if (!selectedPort) {
        setError('No se encontró un Arduino Uno compatible');
        return;
      }
      await connectSerialPort(selectedPort);
      return;
    }
    await run(
      async () => {
        if (connectionState === 'connected') {
          await transport.disconnect();
          setDevice(null);
          setPinsFree(false);
        } else {
          setDevice(await transport.connect());
        }
      },
      connected ? 'Dispositivo desconectado' : 'Simulador conectado',
    );
  }

  async function loadProfile() {
    if (
      mode === 'serial' &&
      selectedProfile.executionPolicy === 'visual-reference-only'
    ) {
      setError('Este patrón es solo una referencia visual aproximada');
      return;
    }
    await run(
      () => transport.loadProfile(selectedProfile),
      `Perfil ${selectedProfile.displayName} cargado`,
    );
  }

  async function applyRpm() {
    const value = Number(rpm);
    if (
      !Number.isInteger(value) ||
      value < selectedProfile.rpmRange.minimum ||
      value > selectedProfile.rpmRange.maximum
    ) {
      setError(
        `Introduce RPM enteras entre ${selectedProfile.rpmRange.minimum} y ${selectedProfile.rpmRange.maximum}`,
      );
      return;
    }
    await run(() => transport.setRpm(value), `${value} RPM aplicadas`);
  }

  const connected = connectionState === 'connected';
  const draftRpm = Number(rpm);
  const previewRpm =
    Number.isInteger(draftRpm) &&
    draftRpm >= selectedProfile.rpmRange.minimum &&
    draftRpm <= selectedProfile.rpmRange.maximum
      ? draftRpm
      : (generation?.requestedRpm ?? 600);
  const profileLoaded = generation?.profileId === selectedProfile.id;
  const previewPending =
    !profileLoaded || generation?.requestedRpm !== previewRpm;
  const running = generation?.state === 'running';
  const serialOutputBlocked =
    mode === 'serial' &&
    selectedProfile.executionPolicy === 'visual-reference-only';

  function saveCustomProfile(profile: BenchProfile) {
    setCustomProfiles((current) => {
      const next = [
        ...current.filter((item) => item.id !== profile.id),
        profile,
      ];
      window.localStorage.setItem(CUSTOM_PROFILE_STORAGE, JSON.stringify(next));
      return next;
    });
    setSelectedProfileId(profile.id);
    setError(null);
    record(`Señal personalizada ${profile.displayName} guardada`);
  }

  useEffect(() => {
    setAnimatePreview(running);
  }, [running]);

  return (
    <div className="app-shell">
      <aside className="sidebar" aria-label="Navegación principal">
        <div className="brand-mark" aria-hidden="true">
          <span />
        </div>
        <div className="brand-title">
          ECU <strong>BENCH</strong>
          <br />
          STUDIO
        </div>
        <div className="sidebar-divider" />
        <button
          type="button"
          className={view === 'bench' ? 'nav-item active' : 'nav-item'}
          onClick={() => setView('bench')}
        >
          <span className="nav-glyph">◉</span> Banco
        </button>
        <button
          type="button"
          className={view === 'studio' ? 'nav-item active' : 'nav-item'}
          onClick={() => setView('studio')}
        >
          <span className="nav-glyph">⌁</span> Creador
        </button>
        <div className="sidebar-spacer" />
        <div className="sidebar-note">
          ENTORNO DE TRABAJO
          <br />
          <strong>{mode === 'serial' ? 'ARDUINO USB' : 'SIMULACIÓN'}</strong>
        </div>
      </aside>

      <main className="workspace">
        <header className="topbar">
          <div className="breadcrumb">
            {view === 'bench' ? 'BANCO' : 'CREADOR'} <span>/</span>{' '}
            {view === 'bench' ? 'VISTA GENERAL' : 'SEÑALES PERSONALIZADAS'}
          </div>
          <div className="mode-tag">
            <span className="mode-dot" />{' '}
            {mode === 'serial' ? 'MODO ARDUINO USB' : 'MODO SIMULADO'}
          </div>
        </header>

        {view === 'bench' && (
          <div className="view-stack">
            <section className="hero" aria-labelledby="page-title">
              <div className="eyebrow">SIGNALLAB / CKP + CMP</div>
              <h1 id="page-title">Banco de señales CKP / CMP</h1>
              <p>
                {mode === 'serial'
                  ? 'Controla el Uno por USB y compara la configuración solicitada con un oscilograma calculado.'
                  : 'Explora patrones y ajusta RPM en el simulador antes de usar el Arduino.'}
              </p>
            </section>

            <section className="dashboard-strip" aria-label="Resumen del banco">
              <div className="dashboard-metric rpm-metric">
                <div
                  className="rpm-dial"
                  style={
                    {
                      '--rpm-angle': `${Math.round(((previewRpm - 100) / 900) * 270)}deg`,
                    } as CSSProperties
                  }
                >
                  <div className="rpm-dial-inner">
                    <strong>{previewRpm}</strong>
                    <span>RPM {previewPending ? 'PREVIA' : 'APLICADA'}</span>
                  </div>
                </div>
                <div>
                  <span className="metric-label">TACÓMETRO</span>
                  <strong>Velocidad solicitada</strong>
                  <small>
                    {previewPending
                      ? 'Ajusta y pulsa Aplicar RPM'
                      : 'Valor confirmado por el controlador'}
                  </small>
                </div>
              </div>
              <div className="dashboard-metric">
                <span className="metric-label">ESTADO DE SALIDA</span>
                <strong className={running ? 'metric-live' : ''}>
                  {running ? 'Generación activa' : 'Detenida'}
                </strong>
                <small>
                  {mode === 'serial'
                    ? 'Estado informado por el Uno · señal no medida'
                    : 'Estado del simulador'}
                </small>
              </div>
              <div className="dashboard-metric">
                <span className="metric-label">REFERENCIA DE SINCRONÍA</span>
                <strong>
                  {profileLoaded ? 'Patrón cargado' : 'Sin perfil aplicado'}
                </strong>
                <small>La sincronía eléctrica requiere una captura real.</small>
              </div>
            </section>

            <section className="panel-grid" aria-label="Estado del banco">
              <article className="panel device-panel">
                <div className="panel-heading">
                  <span>01 / DISPOSITIVO</span>
                  <span className="panel-symbol">⌘</span>
                </div>
                <div className="connection-selector">
                  <label htmlFor="connection-mode">Modo de conexión</label>
                  <select
                    id="connection-mode"
                    value={mode}
                    disabled={connected || busy}
                    onChange={(event) => {
                      const next = event.target.value as 'simulated' | 'serial';
                      setMode(next);
                      setConnectionState('disconnected');
                      setDevice(null);
                      setGeneration(null);
                      setPinsFree(false);
                      setError(null);
                      if (next === 'simulated')
                        setTransport(new SimulatedDeviceTransport());
                    }}
                  >
                    <option value="simulated">Simulador</option>
                    {native && <option value="serial">Arduino Uno USB</option>}
                  </select>
                  {mode === 'serial' && (
                    <>
                      <label htmlFor="serial-port">Puerto del Arduino</label>
                      <select
                        id="serial-port"
                        value={selectedPort}
                        disabled={connected || busy}
                        onChange={(event) =>
                          setSelectedPort(event.target.value)
                        }
                      >
                        {ports.length === 0 && (
                          <option value="">Sin Uno detectado</option>
                        )}
                        {ports.map((port) => (
                          <option key={port.portName} value={port.portName}>
                            {port.displayName}
                          </option>
                        ))}
                      </select>
                    </>
                  )}
                </div>
                <div className="device-orb" aria-hidden="true">
                  <span
                    className={connected ? 'orb-core online' : 'orb-core'}
                  />
                </div>
                <div className="device-details">
                  <div className="device-caption">CONTROLADOR ACTIVO</div>
                  <h2>{device?.displayName ?? 'Sin dispositivo conectado'}</h2>
                  {device?.firmwareVersion && (
                    <div className="firmware-label">
                      Firmware {device.firmwareVersion}
                    </div>
                  )}
                  <div className="status-line">
                    <span
                      className={
                        connected ? 'status-light online' : 'status-light'
                      }
                    />
                    <span>{connected ? 'Conectado' : 'Desconectado'}</span>
                    <span className="status-separator">·</span>
                    <span>{mode === 'serial' ? selectedPort : 'Simulado'}</span>
                  </div>
                </div>
                <Button
                  className="connection-button"
                  onPress={toggleConnection}
                  isDisabled={busy}
                >
                  {connected
                    ? mode === 'serial'
                      ? 'Desconectar Arduino'
                      : 'Desconectar simulador'
                    : mode === 'serial'
                      ? 'Conectar Arduino'
                      : 'Conectar simulador'}
                </Button>
                {mode === 'serial' && (
                  <p className="hardware-note">
                    El LED integrado se enciende al conectar y se apaga al
                    desconectar. Al iniciar la señal, D8 genera CKP, D9 CMP A y
                    D10 CMP B.
                  </p>
                )}
                {firmwareCandidatePort && (
                  <div
                    className="firmware-consent"
                    role="dialog"
                    aria-labelledby="firmware-consent-title"
                    aria-modal="true"
                  >
                    <span>ARDUINO UNO DETECTADO</span>
                    <h3 id="firmware-consent-title">
                      ¿Preparar este Arduino para ECU Bench Studio?
                    </h3>
                    <p>
                      La placa de {firmwareCandidatePort} no tiene el firmware
                      compatible. Al continuar se reemplazará el programa actual
                      por ECU Bench Uno 0.4.0 y se verificará la memoria
                      escrita.
                    </p>
                    <div>
                      <Button onPress={prepareArduino} isDisabled={busy}>
                        Sí, instalar firmware
                      </Button>
                      <Button
                        onPress={() => {
                          setFirmwareCandidatePort(null);
                          setConnectionState('disconnected');
                          setFirmwareStatus(null);
                          record('Preparación del Arduino cancelada');
                        }}
                        isDisabled={busy}
                      >
                        Cancelar
                      </Button>
                    </div>
                  </div>
                )}
                {firmwareStatus && (
                  <p className="firmware-progress" role="status">
                    {firmwareStatus}
                  </p>
                )}
              </article>

              <article className="panel signal-panel">
                <div className="panel-heading">
                  <span>02 / GENERACIÓN DE SEÑAL</span>
                  <span className="panel-symbol">⌁</span>
                </div>
                <div className="signal-copy">
                  <div className="device-caption">PERFIL DE SEÑAL</div>
                  <h2>
                    {generation?.state === 'running'
                      ? mode === 'serial'
                        ? 'Generación solicitada al Uno'
                        : 'Señal simulada activa'
                      : 'Sin señal activa'}
                  </h2>
                  <p>
                    {selectedProfile.displayName}.{' '}
                    {selectedProfile.validationStatus === 'experimental'
                      ? 'Ejemplo experimental deducido de un sketch; no verificado en un vehículo.'
                      : 'Patrón sintético de demostración; no representa un vehículo real.'}
                  </p>
                </div>
                <div className="signal-controls">
                  <ProfileLibrarySelector
                    profiles={profiles}
                    selectedProfile={selectedProfile}
                    disabled={busy || running}
                    onSelect={(profileId) => {
                      setSelectedProfileId(profileId);
                      setError(null);
                    }}
                  />
                  <Button
                    onPress={loadProfile}
                    isDisabled={
                      !connected ||
                      busy ||
                      generation?.state === 'running' ||
                      serialOutputBlocked
                    }
                  >
                    Cargar perfil
                  </Button>
                  <label htmlFor="rpm-input">
                    RPM de banco ({selectedProfile.rpmRange.minimum}–
                    {selectedProfile.rpmRange.maximum})
                  </label>
                  <input
                    className="rpm-slider"
                    aria-label="Ajustar RPM"
                    type="range"
                    min={selectedProfile.rpmRange.minimum}
                    max={selectedProfile.rpmRange.maximum}
                    step="10"
                    value={previewRpm}
                    onChange={(event) => setRpm(event.target.value)}
                  />
                  <input
                    id="rpm-input"
                    type="number"
                    min={selectedProfile.rpmRange.minimum}
                    max={selectedProfile.rpmRange.maximum}
                    step="1"
                    value={rpm}
                    onChange={(event) => setRpm(event.target.value)}
                    disabled={busy}
                  />
                  <Button
                    onPress={applyRpm}
                    isDisabled={!connected || busy || !profileLoaded}
                  >
                    Aplicar RPM
                  </Button>
                  <Button
                    onPress={() =>
                      run(
                        () => transport.startGeneration(),
                        'Generación iniciada',
                      )
                    }
                    isDisabled={
                      !connected ||
                      busy ||
                      generation?.requestedRpm === null ||
                      !profileLoaded ||
                      generation.state === 'running' ||
                      previewPending ||
                      (mode === 'serial' && !pinsFree)
                    }
                  >
                    {mode === 'serial' ? 'Iniciar señal' : 'Iniciar simulación'}
                  </Button>
                  <Button
                    onPress={() =>
                      run(
                        () => transport.stopGeneration(),
                        'Generación detenida',
                      )
                    }
                    isDisabled={
                      !connected || busy || generation?.state !== 'running'
                    }
                  >
                    {mode === 'serial' ? 'Detener señal' : 'Detener simulación'}
                  </Button>
                </div>
                {mode === 'serial' && (
                  <label className="output-confirmation">
                    <input
                      type="checkbox"
                      checked={pinsFree}
                      onChange={(event) => setPinsFree(event.target.checked)}
                      disabled={
                        !connected || busy || generation?.state === 'running'
                      }
                    />
                    Confirmo que D8, D9 y D10 están libres y no hay una ECU
                    conectada.
                  </label>
                )}
                {'kind' in selectedProfile.signalProfile &&
                  selectedProfile.signalProfile.kind === 'timed-units' && (
                    <p className="assumption-note">
                      Hipótesis de banco: 1 repetición del sketch ={' '}
                      {selectedProfile.signalProfile.cycleRevolutions} vuelta.
                      D6 del sketch se asigna a D8 del Uno
                      {selectedProfile.requiredCapabilities.cmpGenerator
                        ? '; D5 se asigna a D9.'
                        : '; D9 permanece bajo.'}{' '}
                      La variable RPM original era un retardo en µs; aquí se
                      reescala la forma del patrón. No conectar a una ECU.
                    </p>
                  )}
                {selectedProfile.executionPolicy ===
                  'visual-reference-only' && (
                  <p className="assumption-note">
                    Referencia visual aproximada: puede editarse y compararse,
                    pero no puede cargarse al Arduino.
                  </p>
                )}
                {error && (
                  <p role="alert" className="error-message">
                    {error}
                  </p>
                )}
                <div className="signal-footer">
                  <span
                    className={
                      generation?.state === 'running'
                        ? 'status-light online'
                        : 'status-light'
                    }
                  />
                  {generation?.state === 'running'
                    ? `${mode === 'serial' ? 'GENERACIÓN ACTIVA' : 'SIMULACIÓN ACTIVA'} · ${generation.requestedRpm} RPM`
                    : `ESTADO SEGURO · ${generation?.state === 'profile-loaded' ? 'PERFIL CARGADO' : 'DETENIDO'}`}
                </div>
              </article>
            </section>

            <SignalOscillogram
              profile={selectedProfile}
              rpm={previewRpm}
              running={running && profileLoaded}
              pending={previewPending}
              animated={animatePreview}
              onToggleAnimation={() => setAnimatePreview((current) => !current)}
            />

            <FourCylinderPreview rpm={previewRpm} animated={animatePreview} />

            <section className="diagnostic-panel" aria-label="Diagnósticos">
              <div className="panel-heading">
                <span>03 / DIAGNÓSTICOS</span>
                <span>{events.length} EVENTOS</span>
              </div>
              <div className="diagnostic-list" role="log">
                {events.length === 0 ? (
                  <p>Aún no hay acciones registradas en esta sesión.</p>
                ) : (
                  events.map((entry, index) => (
                    <p key={`${entry}-${index}`}>{entry}</p>
                  ))
                )}
              </div>
            </section>
          </div>
        )}

        {view === 'studio' && (
          <section className="studio-view">
            <section
              className="hero studio-hero"
              aria-labelledby="studio-title"
            >
              <div className="eyebrow">SIGNALLAB / EDITOR VISUAL</div>
              <h1 id="studio-title">Creador de señales</h1>
              <p>
                Diseña CKP y hasta dos CMP punto por punto, observa el resultado
                en vivo y guarda el perfil en tu biblioteca local.
              </p>
            </section>

            <section className="saved-signals" aria-label="Señales guardadas">
              <div>
                <span className="metric-label">BIBLIOTECA PERSONAL</span>
                <strong>{customProfiles.length} señales guardadas</strong>
              </div>
              <div className="saved-signal-list">
                {customProfiles.length === 0 ? (
                  <span>Aún no hay señales personalizadas.</span>
                ) : (
                  customProfiles.map((profile) => (
                    <button
                      type="button"
                      key={profile.id}
                      className={
                        selectedProfile.id === profile.id ? 'selected' : ''
                      }
                      onClick={() => setSelectedProfileId(profile.id)}
                    >
                      {profile.displayName}
                    </button>
                  ))
                )}
              </div>
            </section>

            <SignalProfileEditor
              onSave={saveCustomProfile}
              initialProfile={
                selectedProfile.id.startsWith('custom-')
                  ? selectedProfile
                  : undefined
              }
            />
          </section>
        )}

        <footer className="workspace-footer">
          <span>ECU BENCH STUDIO</span>
          <span>
            {mode === 'serial'
              ? 'ARDUINO USB · PATRONES DE BANCO · SIN MEDICIÓN FÍSICA'
              : 'SIMULACIÓN LOCAL · VISTAS CALCULADAS'}
          </span>
        </footer>
      </main>
    </div>
  );
}
