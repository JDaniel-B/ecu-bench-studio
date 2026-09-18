import { Button } from '@heroui/react';
import {
  simulateSignalCycle,
  type BenchDevice,
  type ConnectionState,
  type GenerationStatus,
  type SignalGeneratorTransport,
} from '@ecu-bench/bench-domain';
import { syntheticCkpCmpProfile } from '@ecu-bench/vehicle-profiles';
import { isTauri } from '@tauri-apps/api/core';
import { useEffect, useState } from 'react';
import {
  listUnoPorts,
  SerialDeviceTransport,
} from '../features/device-connection/SerialDeviceTransport';
import { SimulatedDeviceTransport } from '../features/device-connection/SimulatedDeviceTransport';

export function App() {
  const [transport, setTransport] = useState<SignalGeneratorTransport>(
    () => new SimulatedDeviceTransport(),
  );
  const [mode, setMode] = useState<'simulated' | 'serial'>('simulated');
  const [ports, setPorts] = useState<
    { portName: string; displayName: string }[]
  >([]);
  const [selectedPort, setSelectedPort] = useState('');
  const [connectionState, setConnectionState] = useState<ConnectionState>(
    transport.getConnectionState(),
  );
  const [device, setDevice] = useState<BenchDevice | null>(null);
  const [generation, setGeneration] = useState<GenerationStatus | null>(null);
  const [rpm, setRpm] = useState('600');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const native = isTauri();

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
    const timer = window.setInterval(() => {
      transport.ping().catch((reason) => {
        if (!active || transport.getConnectionState() === 'disconnected')
          return;
        window.clearInterval(timer);
        setError(`Se perdió la conexión: ${String(reason)}`);
        setDevice(null);
        setGeneration(null);
        setConnectionState('error');
      });
    }, 500);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [mode, connectionState, transport]);

  async function run(
    action: () => Promise<void>,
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
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
      if (activeTransport.getConnectionState() !== 'connected') {
        setDevice(null);
        setGeneration(null);
      }
    } finally {
      setConnectionState(activeTransport.getConnectionState());
      setBusy(false);
    }
  }

  async function toggleConnection() {
    if (mode === 'serial' && connectionState !== 'connected') {
      if (!selectedPort) {
        setError('No se encontró un Arduino Uno compatible');
        return;
      }
      const real = new SerialDeviceTransport(selectedPort);
      setTransport(real);
      await run(async () => setDevice(await real.connect()), real);
      return;
    }
    await run(async () => {
      if (connectionState === 'connected') {
        await transport.disconnect();
        setDevice(null);
      } else {
        setDevice(await transport.connect());
      }
    });
  }

  async function loadProfile() {
    await run(() => transport.loadProfile(syntheticCkpCmpProfile));
  }

  async function applyRpm() {
    const value = Number(rpm);
    if (
      !Number.isInteger(value) ||
      value < syntheticCkpCmpProfile.rpmRange.minimum ||
      value > syntheticCkpCmpProfile.rpmRange.maximum
    ) {
      setError(
        `Introduce RPM enteras entre ${syntheticCkpCmpProfile.rpmRange.minimum} y ${syntheticCkpCmpProfile.rpmRange.maximum}`,
      );
      return;
    }
    await run(() => transport.setRpm(value));
  }

  const connected = connectionState === 'connected';
  const preview = generation?.requestedRpm
    ? simulateSignalCycle(syntheticCkpCmpProfile, generation.requestedRpm)
    : null;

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
        <div className="nav-item active">
          <span className="nav-glyph">◉</span> Banco
        </div>
        <div className="nav-item muted">
          <span className="nav-glyph">⌁</span> SignalLab
        </div>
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
            BANCO <span>/</span> VISTA GENERAL
          </div>
          <div className="mode-tag">
            <span className="mode-dot" />{' '}
            {mode === 'serial' ? 'MODO ARDUINO USB' : 'MODO SIMULADO'}
          </div>
        </header>

        <section className="hero" aria-labelledby="page-title">
          <div className="eyebrow">SIGNALLAB / CKP + CMP</div>
          <h1 id="page-title">Tu banco, bajo control.</h1>
          <p>
            {mode === 'serial'
              ? 'Comprueba la conexión USB real mediante el LED integrado del Arduino Uno.'
              : 'Prueba el flujo CKP/CMP con un perfil sintético y un dispositivo simulado.'}
          </p>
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
                    onChange={(event) => setSelectedPort(event.target.value)}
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
              <span className={connected ? 'orb-core online' : 'orb-core'} />
            </div>
            <div className="device-details">
              <div className="device-caption">CONTROLADOR ACTIVO</div>
              <h2>{device?.displayName ?? 'Sin dispositivo conectado'}</h2>
              <div className="status-line">
                <span
                  className={connected ? 'status-light online' : 'status-light'}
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
                desconectar. La app envía comandos de sesión, sin activar D8/D9.
              </p>
            )}
          </article>

          <article className="panel signal-panel">
            <div className="panel-heading">
              <span>02 / GENERACIÓN DE SEÑAL</span>
              <span className="panel-symbol">⌁</span>
            </div>
            <div className="signal-empty" aria-hidden="true">
              <span />
              <span />
              <span />
            </div>
            <div className="signal-copy">
              <div className="device-caption">CKP / CMP</div>
              <h2>
                {generation?.state === 'running'
                  ? 'Señal simulada activa'
                  : 'Sin señal activa'}
              </h2>
              <p>
                Perfil sintético 8-1: CKP de 8 posiciones con una ausente y CMP
                de dos vueltas. No representa un vehículo real.
              </p>
            </div>
            {mode === 'simulated' ? (
              <div className="signal-controls">
                <Button
                  onPress={loadProfile}
                  isDisabled={
                    !connected || busy || generation?.state === 'running'
                  }
                >
                  Cargar perfil sintético
                </Button>
                <label htmlFor="rpm-input">RPM solicitadas (100–1000)</label>
                <input
                  id="rpm-input"
                  type="number"
                  min="100"
                  max="1000"
                  step="1"
                  value={rpm}
                  onChange={(event) => setRpm(event.target.value)}
                  disabled={!connected || busy || !generation?.profileId}
                />
                <Button
                  onPress={applyRpm}
                  isDisabled={!connected || busy || !generation?.profileId}
                >
                  Aplicar RPM
                </Button>
                <Button
                  onPress={() => run(() => transport.startGeneration())}
                  isDisabled={
                    !connected ||
                    busy ||
                    generation?.requestedRpm === null ||
                    !generation?.profileId ||
                    generation.state === 'running'
                  }
                >
                  Iniciar simulación
                </Button>
                <Button
                  onPress={() => run(() => transport.stopGeneration())}
                  isDisabled={
                    !connected || busy || generation?.state !== 'running'
                  }
                >
                  Detener simulación
                </Button>
              </div>
            ) : (
              <p className="hardware-note">
                La generación física CKP/CMP espera una prueba eléctrica sin
                ECU.
              </p>
            )}
            {preview && (
              <div
                className="signal-preview"
                aria-label="Vista lógica simulada de CKP y CMP"
              >
                <div>
                  CKP:{' '}
                  {preview
                    .map((slot) => (slot.ckpActive ? '▮' : '·'))
                    .join(' ')}
                </div>
                <div>
                  CMP:{' '}
                  {preview
                    .map((slot) => (slot.cmpActive ? '▮' : '·'))
                    .join(' ')}
                </div>
                <small>
                  Dos vueltas ideales · {generation?.requestedRpm} RPM · sin
                  medición física
                </small>
              </div>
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
                ? `SIMULACIÓN ACTIVA · ${generation.requestedRpm} RPM`
                : `ESTADO SEGURO · ${generation?.state === 'profile-loaded' ? 'PERFIL CARGADO' : 'DETENIDO'}`}
            </div>
          </article>
        </section>

        <footer className="workspace-footer">
          <span>ECU BENCH STUDIO</span>
          <span>
            {mode === 'serial'
              ? 'ARDUINO USB · PRUEBA DE LED Y PROTOCOLO'
              : 'SIMULACIÓN LOCAL · SIN HARDWARE CONECTADO'}
          </span>
        </footer>
      </main>
    </div>
  );
}
