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
      screen.getByRole('button', { name: 'Desconectar simulador' }),
    );
    expect(
      await screen.findByText('Sin dispositivo conectado'),
    ).toBeInTheDocument();
  });
});
