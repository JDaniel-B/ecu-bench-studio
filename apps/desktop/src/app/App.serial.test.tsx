import { fireEvent, render, screen } from '@testing-library/react';
import { invoke } from '@tauri-apps/api/core';
import { describe, expect, it, vi } from 'vitest';
import { App } from './App';

vi.mock('@tauri-apps/api/core', () => ({
  isTauri: () => true,
  invoke: vi.fn(async (command: string) => {
    switch (command) {
      case 'list_uno_ports':
        return [{ portName: 'COM3', displayName: 'Arduino Uno (COM3)' }];
      case 'connect_uno':
        return {
          deviceId: 'ecu-bench-uno',
          displayName: 'ECU Bench Uno',
          firmwareVersion: '0.1.0',
          protocolVersion: 1,
          capabilities: {
            ckpGenerator: true,
            cmpGenerator: true,
            supportedRpmRange: { minimum: 100, maximum: 1000 },
          },
        };
      case 'status_uno':
        return { state: 'idle', profileId: null, requestedRpm: null };
      case 'disconnect_uno':
      case 'ping_uno':
        return undefined;
      default:
        throw new Error(`Unexpected command ${command}`);
    }
  }),
}));

describe('Arduino USB connection button', () => {
  it('selects COM3, handshakes and explicitly closes the LED session', async () => {
    render(<App />);
    fireEvent.change(screen.getByLabelText('Modo de conexión'), {
      target: { value: 'serial' },
    });
    expect(await screen.findByText('Arduino Uno (COM3)')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Conectar Arduino' }));
    expect(await screen.findByText('ECU Bench Uno')).toBeInTheDocument();
    expect(invoke).toHaveBeenCalledWith('connect_uno', { portName: 'COM3' });
    expect(screen.getByText('MODO ARDUINO USB')).toBeInTheDocument();
    expect(
      screen.getByText(/La generación física CKP\/CMP espera/),
    ).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', { name: 'Desconectar Arduino' }),
    );
    expect(
      await screen.findByText('Sin dispositivo conectado'),
    ).toBeInTheDocument();
    expect(invoke).toHaveBeenCalledWith('disconnect_uno');
  });
});
