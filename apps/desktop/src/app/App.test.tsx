import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from './App';

describe('simulated bench connection', () => {
  it('shows simulation mode and connects and disconnects without hardware', async () => {
    render(<App />);

    expect(screen.getByText('MODO SIMULADO')).toBeInTheDocument();
    expect(screen.getByText('Sin dispositivo conectado')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Conectar simulador' }));
    expect(await screen.findByText('SignalLab Simulator')).toBeInTheDocument();
    expect(screen.getByText('Sin señal activa')).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: 'Cargar perfil sintético' }),
    );
    expect(
      await screen.findByText(/ESTADO SEGURO · PERFIL CARGADO/),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Aplicar RPM' }));
    expect(
      await screen.findByLabelText('Vista lógica simulada de CKP y CMP'),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Iniciar simulación' }));
    expect(
      await screen.findByText('Señal simulada activa'),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Detener simulación' }));
    expect(await screen.findByText('Sin señal activa')).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: 'Desconectar simulador' }),
    );
    expect(
      await screen.findByText('Sin dispositivo conectado'),
    ).toBeInTheDocument();
  });
});
