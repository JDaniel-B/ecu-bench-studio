import { fireEvent, render, screen } from '@testing-library/react';
import { parseBenchProfile } from '@ecu-bench/bench-domain';
import { describe, expect, it, vi } from 'vitest';
import { SignalProfileEditor } from './SignalProfileEditor';

describe('custom signal profile editor', () => {
  it('creates CKP with two independently ranged CMP channels', () => {
    const onSave = vi.fn();
    render(<SignalProfileEditor onSave={onSave} />);
    fireEvent.change(screen.getByLabelText('Cantidad de CMP'), {
      target: { value: '2' },
    });
    fireEvent.change(screen.getByLabelText('CMP B alto desde-hasta'), {
      target: { value: '12-16, 28-30' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: 'Guardar y previsualizar' }),
    );
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'custom-senal-personalizada',
        requiredCapabilities: expect.objectContaining({ cmpChannels: 2 }),
        signalProfile: expect.objectContaining({
          kind: 'editable-units',
          cmpChannels: [
            { id: 'cmp-a', highRanges: [[4, 8]] },
            {
              id: 'cmp-b',
              highRanges: [
                [12, 16],
                [28, 30],
              ],
            },
          ],
        }),
      }),
    );
    expect(
      screen.getByText(/Guardada en la biblioteca local/),
    ).toBeInTheDocument();
  });

  it('creates CKP rise and fall intervals instead of tooth pulses', () => {
    const onSave = vi.fn();
    render(<SignalProfileEditor onSave={onSave} />);
    fireEvent.change(screen.getByLabelText('Forma de CKP'), {
      target: { value: 'ranges' },
    });
    fireEvent.change(screen.getByLabelText('CKP alto desde-hasta'), {
      target: { value: '1-4, 8-10' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: 'Guardar y previsualizar' }),
    );

    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        signalProfile: expect.objectContaining({
          ckpHighRanges: [
            [1, 4],
            [8, 10],
          ],
        }),
      }),
    );
  });

  it('loads and updates a saved custom profile without changing its id', () => {
    const onSave = vi.fn();
    const saved = parseBenchProfile({
      schemaVersion: 1,
      id: 'custom-saved-pattern',
      displayName: 'Patrón guardado',
      profileKind: 'ckp-cmp',
      intendedUse: 'isolated-bench-only',
      executionPolicy: 'isolated-digital-bench',
      validationStatus: 'synthetic',
      provenance: {
        sourceType: 'synthetic',
        description: 'Patrón local',
        evidenceRefs: [],
      },
      requiredCapabilities: {
        ckpGenerator: true,
        cmpGenerator: true,
        cmpChannels: 1,
      },
      rpmRange: { minimum: 100, maximum: 1000 },
      signalProfile: {
        kind: 'editable-units',
        cycleUnits: 12,
        cycleRevolutions: 2,
        ckpHighRanges: [[1, 4]],
        cmpChannels: [{ id: 'cmp-a', highRanges: [[6, 9]] }],
      },
    });
    render(<SignalProfileEditor onSave={onSave} initialProfile={saved} />);

    expect(screen.getByLabelText('CKP alto desde-hasta')).toHaveValue('1-4');
    fireEvent.change(screen.getByLabelText('CKP alto desde-hasta'), {
      target: { value: '2-5' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: 'Actualizar y previsualizar' }),
    );
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'custom-saved-pattern',
        signalProfile: expect.objectContaining({ ckpHighRanges: [[2, 5]] }),
      }),
    );
  });

  it('edits CKP and CMP directly from the graphical grid', () => {
    const onSave = vi.fn();
    render(<SignalProfileEditor onSave={onSave} />);

    fireEvent.click(screen.getByRole('button', { name: 'CKP punto 0 alto' }));
    fireEvent.click(screen.getByRole('button', { name: 'CMP A punto 0 bajo' }));
    expect(screen.getByLabelText('Posiciones CKP ausentes')).toHaveValue(
      '0,28,29',
    );
    expect(screen.getByLabelText('CMP A alto desde-hasta')).toHaveValue(
      '0-1, 4-8',
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Guardar y previsualizar' }),
    );

    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        signalProfile: expect.objectContaining({
          ckpInactiveUnitIndices: [0, 28, 29],
          cmpChannels: [
            {
              id: 'cmp-a',
              highRanges: [
                [0, 1],
                [4, 8],
              ],
            },
          ],
        }),
      }),
    );
  });
});
