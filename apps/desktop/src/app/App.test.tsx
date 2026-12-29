import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from './App';

describe('simulated bench connection', () => {
  it('separates the bench from the visual signal creator', () => {
    render(<App />);
    expect(
      screen.getByRole('heading', { name: 'Banco de señales CKP / CMP' }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Creador/ }));
    expect(
      screen.getByRole('heading', { name: 'Creador de señales' }),
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText('Editor gráfico de señal'),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Conectar simulador' }),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Banco/ }));
    expect(
      screen.getByRole('button', { name: 'Conectar simulador' }),
    ).toBeInTheDocument();
  });

  it('shows simulation mode and connects and disconnects without hardware', async () => {
    render(<App />);

    expect(screen.getByText('MODO SIMULADO')).toBeInTheDocument();
    expect(screen.getByText('Sin dispositivo conectado')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Conectar simulador' }));
    expect(await screen.findByText('SignalLab Simulator')).toBeInTheDocument();
    expect(screen.getByText('Sin señal activa')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Cargar perfil' }));
    expect(
      await screen.findByText(/ESTADO SEGURO · PERFIL CARGADO/),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Aplicar RPM' }));
    expect(
      await screen.findByLabelText('Oscilograma ideal calculado de CKP y CMP'),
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

  it('previews a sketch pattern as RPM changes before applying it', async () => {
    render(<App />);
    fireEvent.change(screen.getByLabelText('Biblioteca'), {
      target: { value: 'vehicles' },
    });
    fireEvent.change(screen.getByLabelText('Marca'), {
      target: { value: 'Kia' },
    });
    expect(screen.getByText(/Hipótesis de banco/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Ajustar RPM'), {
      target: { value: '1000' },
    });
    expect(screen.getByText('60 ms')).toBeInTheDocument();
    expect(screen.getByText('RPM/PERFIL EN VISTA PREVIA')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Conectar simulador' }));
    expect(await screen.findByText('SignalLab Simulator')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cargar perfil' }));
    expect(await screen.findByText(/PERFIL CARGADO/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Aplicar RPM' }));
    expect(await screen.findByText(/1000 RPM aplicadas/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Iniciar simulación' }));
    expect(
      await screen.findByText('Señal simulada activa'),
    ).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Ajustar RPM'), {
      target: { value: '900' },
    });
    expect(screen.getByText('67 ms')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Aplicar RPM' }));
    expect(await screen.findByText(/900 RPM aplicadas/)).toBeInTheDocument();
    expect(screen.getByText('Señal simulada activa')).toBeInTheDocument();
  });
});
