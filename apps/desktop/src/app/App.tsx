import { Button } from '@heroui/react';
import {
  simulateSignalCycle,
  type BenchDevice,
  type ConnectionState,
  type GenerationStatus,
} from '@ecu-bench/bench-domain';
import { syntheticCkpCmpProfile } from '@ecu-bench/vehicle-profiles';
import { useState } from 'react';
import { SimulatedDeviceTransport } from '../features/device-connection/SimulatedDeviceTransport';

export function App() {
  const [transport] = useState(() => new SimulatedDeviceTransport());
  const [connectionState, setConnectionState] = useState<ConnectionState>(
    transport.getConnectionState(),
  );
  const [device, setDevice] = useState<BenchDevice | null>(null);
  const [generation, setGeneration] = useState<GenerationStatus | null>(null);
  const [rpm, setRpm] = useState('600');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
      setGeneration(
        transport.getConnectionState() === 'connected'
          ? await transport.getStatus()
          : null,
      );
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Ocurrió un error');
      if (transport.getConnectionState() !== 'connected') {
        setDevice(null);
        setGeneration(null);
      }
    } finally {
      setConnectionState(transport.getConnectionState());
      setBusy(false);
    }
  }

  async function toggleConnection() {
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
          <strong>SIMULACIÓN</strong>
        </div>
      </aside>

      <main className="workspace">
        <header className="topbar">
          <div className="breadcrumb">
            BANCO <span>/</span> VISTA GENERAL
          </div>
          <div className="mode-tag">
            <span className="mode-dot" /> MODO SIMULADO
          </div>
        </header>

        <section className="hero" aria-labelledby="page-title">
          <div className="eyebrow">SIGNALLAB / CKP + CMP</div>
          <h1 id="page-title">Tu banco, bajo control.</h1>
          <p>
            Prueba el flujo CKP/CMP con un perfil sintético y un dispositivo
            simulado.
          </p>
        </section>

        <section className="panel-grid" aria-label="Estado del banco">
          <article className="panel device-panel">
            <div className="panel-heading">
              <span>01 / DISPOSITIVO</span>
              <span className="panel-symbol">⌘</span>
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
                <span>Simulado</span>
              </div>
            </div>
            <Button
              className="connection-button"
              onPress={toggleConnection}
              isDisabled={busy}
            >
              {connected ? 'Desconectar simulador' : 'Conectar simulador'}
            </Button>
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
          <span>SIMULACIÓN LOCAL · SIN HARDWARE CONECTADO</span>
        </footer>
      </main>
    </div>
  );
}
