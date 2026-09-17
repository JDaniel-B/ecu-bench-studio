import { Button } from '@heroui/react';
import type { BenchDevice, ConnectionState } from '@ecu-bench/bench-domain';
import { useState } from 'react';
import { SimulatedDeviceTransport } from '../features/device-connection/SimulatedDeviceTransport';

export function App() {
  const [transport] = useState(() => new SimulatedDeviceTransport());
  const [connectionState, setConnectionState] = useState<ConnectionState>(
    transport.getConnectionState(),
  );
  const [device, setDevice] = useState<BenchDevice | null>(null);

  async function toggleConnection() {
    if (connectionState === 'connected') {
      await transport.disconnect();
      setDevice(null);
    } else {
      setDevice(await transport.connect());
    }
    setConnectionState(transport.getConnectionState());
  }

  const connected = connectionState === 'connected';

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
            Prepara el espacio de trabajo y comprueba el flujo de conexión con
            un dispositivo simulado.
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
            <Button className="connection-button" onPress={toggleConnection}>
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
              <h2>Sin señal activa</h2>
              <p>
                El banco está detenido. Los controles de generación estarán
                disponibles cuando se configure un perfil.
              </p>
            </div>
            <div className="signal-footer">
              <span className="status-light" /> ESTADO SEGURO · DETENIDO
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
