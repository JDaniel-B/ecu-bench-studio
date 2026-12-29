import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { invoke } from '@tauri-apps/api/core';
import { describe, expect, it, vi } from 'vitest';
import { App } from './App';

const mockStatus = vi.hoisted(() => ({
  state: 'idle',
  profileId: null as string | null,
  requestedRpm: null as number | null,
}));

vi.mock('@tauri-apps/api/core', () => ({
  isTauri: () => true,
  invoke: vi.fn(async (command: string, args?: Record<string, unknown>) => {
    switch (command) {
      case 'list_uno_ports':
        return [{ portName: 'COM3', displayName: 'Arduino Uno (COM3)' }];
      case 'connect_uno':
        return {
          deviceId: 'ecu-bench-uno',
          displayName: 'ECU Bench Uno',
          firmwareVersion: '0.4.0',
          protocolVersion: 1,
          capabilities: {
            ckpGenerator: true,
            cmpGenerator: true,
            cmpChannelCount: 2,
            supportedRpmRange: { minimum: 100, maximum: 1000 },
          },
        };
      case 'status_uno':
        return { ...mockStatus };
      case 'load_uno_profile':
        mockStatus.state = 'profile-loaded';
        mockStatus.profileId = (
          args?.payload as { profileId: string }
        ).profileId;
        mockStatus.requestedRpm = null;
        return { ...mockStatus };
      case 'set_uno_rpm':
        mockStatus.requestedRpm = args?.rpm as number;
        return { ...mockStatus };
      case 'start_uno_generation':
        mockStatus.state = 'running';
        return { ...mockStatus };
      case 'stop_uno_generation':
        mockStatus.state = 'profile-loaded';
        return { ...mockStatus };
      case 'disconnect_uno':
      case 'ping_uno':
        return undefined;
      default:
        throw new Error(`Unexpected command ${command}`);
    }
  }),
}));

describe('Arduino USB connection button', () => {
  it('sends profile, RPM, start and stop to the Uno and closes the session', async () => {
    mockStatus.state = 'idle';
    mockStatus.profileId = null;
    mockStatus.requestedRpm = null;
    render(<App />);
    fireEvent.change(screen.getByLabelText('Modo de conexión'), {
      target: { value: 'serial' },
    });
    expect(await screen.findByText('Arduino Uno (COM3)')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Conectar Arduino' }));
    expect(await screen.findByText('ECU Bench Uno')).toBeInTheDocument();
    expect(invoke).toHaveBeenCalledWith('connect_uno', { portName: 'COM3' });
    expect(screen.getByText('MODO ARDUINO USB')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cargar perfil' }));
    await waitFor(() =>
      expect(invoke).toHaveBeenCalledWith(
        'load_uno_profile',
        expect.objectContaining({
          payload: expect.objectContaining({
            profileId: 'synthetic-ckp-cmp-8-1',
          }),
        }),
      ),
    );
    expect(await screen.findByText(/PERFIL CARGADO/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Aplicar RPM' }));
    await waitFor(() =>
      expect(invoke).toHaveBeenCalledWith('set_uno_rpm', { rpm: 600 }),
    );
    const start = screen.getByRole('button', { name: 'Iniciar señal' });
    expect(start).toBeDisabled();
    fireEvent.click(
      screen.getByLabelText(/Confirmo que D8, D9 y D10 están libres/),
    );
    await waitFor(() => expect(start).toBeEnabled());
    fireEvent.click(start);
    await waitFor(() =>
      expect(invoke).toHaveBeenCalledWith('start_uno_generation', undefined),
    );
    expect(
      await screen.findByText('Generación solicitada al Uno'),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Detener señal' }));
    await waitFor(() =>
      expect(invoke).toHaveBeenCalledWith('stop_uno_generation', undefined),
    );
    expect(await screen.findByText('Sin señal activa')).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', { name: 'Desconectar Arduino' }),
    );
    expect(
      await screen.findByText('Sin dispositivo conectado'),
    ).toBeInTheDocument();
    expect(invoke).toHaveBeenCalledWith('disconnect_uno');
  });

  it('sends the experimental timed G4JS profile and updated RPM to Tauri', async () => {
    mockStatus.state = 'idle';
    mockStatus.profileId = null;
    mockStatus.requestedRpm = null;
    render(<App />);
    fireEvent.change(screen.getByLabelText('Modo de conexión'), {
      target: { value: 'serial' },
    });
    expect(await screen.findByText('Arduino Uno (COM3)')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Biblioteca'), {
      target: { value: 'vehicles' },
    });
    fireEvent.change(screen.getByLabelText('Marca'), {
      target: { value: 'Kia' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Conectar Arduino' }));
    expect(await screen.findByText('ECU Bench Uno')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cargar perfil' }));
    await waitFor(() =>
      expect(invoke).toHaveBeenCalledWith(
        'load_uno_profile',
        expect.objectContaining({
          payload: expect.objectContaining({
            profileId: 'g4js-sketch-example',
            signalProfile: expect.objectContaining({
              kind: 'timed-units',
              cycleUnits: 21,
            }),
          }),
        }),
      ),
    );
    expect(await screen.findByText(/PERFIL CARGADO/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Ajustar RPM'), {
      target: { value: '900' },
    });
    expect(screen.getByText('67 ms')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Aplicar RPM' }));
    await waitFor(() =>
      expect(invoke).toHaveBeenCalledWith('set_uno_rpm', { rpm: 900 }),
    );
  });

  it('loads the approximate Infiniti profile as an isolated bench bitset', async () => {
    mockStatus.state = 'idle';
    mockStatus.profileId = null;
    mockStatus.requestedRpm = null;
    render(<App />);
    fireEvent.change(screen.getByLabelText(/Modo de conexi/), {
      target: { value: 'serial' },
    });
    expect(await screen.findByText('Arduino Uno (COM3)')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Biblioteca'), {
      target: { value: 'vehicles' },
    });
    fireEvent.change(screen.getByLabelText('Marca'), {
      target: { value: 'Infiniti' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Conectar Arduino' }));
    expect(await screen.findByText('ECU Bench Uno')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cargar perfil' }));

    await waitFor(() =>
      expect(invoke).toHaveBeenCalledWith(
        'load_uno_profile',
        expect.objectContaining({
          payload: expect.objectContaining({
            profileId: 'infiniti-fx35-pbib3459e-reference',
            signalProfile: expect.objectContaining({
              kind: 'bitset-v1',
              cycleUnits: 60,
              ckpPulse: true,
            }),
          }),
        }),
      ),
    );
  });
});
