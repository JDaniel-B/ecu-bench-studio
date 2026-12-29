import { render, screen } from '@testing-library/react';
import { parseBenchProfile } from '@ecu-bench/bench-domain';
import {
  aveoSketchProfile,
  g4jsSketchProfile,
  syntheticCkpCmpProfile,
} from '@ecu-bench/vehicle-profiles';
import { describe, expect, it } from 'vitest';
import { SignalOscillogram } from './SignalOscillogram';

describe('calculated CKP/CMP oscillogram', () => {
  it('shows two revolutions at the selected RPM and marks both missing teeth', () => {
    const { container } = render(
      <SignalOscillogram
        profile={syntheticCkpCmpProfile}
        rpm={600}
        running={false}
      />,
    );

    expect(
      screen.getByText('VISTA CALCULADA · SIN CAPTURA FÍSICA'),
    ).toBeInTheDocument();
    expect(screen.getByText('200 ms')).toBeInTheDocument();
    expect(container.querySelectorAll('.scope-missing')).toHaveLength(2);
    expect(container.querySelectorAll('.scope-trace')).toHaveLength(2);
  });

  it('renders both legacy examples with their distinct missing-unit behavior', () => {
    const { container, rerender } = render(
      <SignalOscillogram
        profile={aveoSketchProfile}
        rpm={600}
        running={false}
      />,
    );
    expect(container.querySelectorAll('.scope-missing')).toHaveLength(2);
    expect(screen.getByText('100 ms')).toBeInTheDocument();
    rerender(
      <SignalOscillogram
        profile={g4jsSketchProfile}
        rpm={1000}
        running={false}
      />,
    );
    expect(container.querySelectorAll('.scope-missing')).toHaveLength(0);
    expect(screen.getByText('60 ms')).toBeInTheDocument();
    expect(screen.getByText(/D5 origen → D9 Uno/)).toBeInTheDocument();
  });

  it('labels the animated sweep as illustrative and scales it with RPM', () => {
    const { container, rerender } = render(
      <SignalOscillogram
        profile={aveoSketchProfile}
        rpm={600}
        running={false}
        animated={true}
      />,
    );
    expect(container.querySelector('.scope-sweep')).toBeInTheDocument();
    expect(screen.getByText(/Barrido ilustrativo a 1\/6/)).toBeInTheDocument();
    expect(
      Number.parseFloat(
        (
          container.querySelector('.scope') as HTMLElement
        ).style.getPropertyValue('--sweep-duration'),
      ),
    ).toBeCloseTo(0.6);

    rerender(
      <SignalOscillogram
        profile={aveoSketchProfile}
        rpm={1000}
        running={false}
        animated={false}
      />,
    );
    expect(container.querySelector('.scope-sweep')).not.toBeInTheDocument();
  });

  it('keeps an empty second CMP channel visible for editing', () => {
    const profile = parseBenchProfile({
      schemaVersion: 1,
      id: 'custom-three-channel-test',
      displayName: 'Tres canales',
      profileKind: 'ckp-cmp',
      intendedUse: 'isolated-bench-only',
      executionPolicy: 'isolated-digital-bench',
      validationStatus: 'synthetic',
      provenance: {
        sourceType: 'synthetic',
        description: 'Fixture del oscilograma',
        evidenceRefs: [],
      },
      requiredCapabilities: {
        ckpGenerator: true,
        cmpGenerator: true,
        cmpChannels: 2,
      },
      rpmRange: { minimum: 100, maximum: 1000 },
      signalProfile: {
        kind: 'editable-units',
        cycleUnits: 8,
        cycleRevolutions: 2,
        ckpInactiveUnitIndices: [3],
        cmpChannels: [
          { id: 'cmp-a', highRanges: [[1, 3]] },
          { id: 'cmp-b', highRanges: [] },
        ],
      },
    });
    const { container } = render(
      <SignalOscillogram profile={profile} rpm={600} running={false} />,
    );

    expect(container.querySelectorAll('.scope-trace')).toHaveLength(3);
    expect(screen.getByText(/CH3 CMP B/)).toBeInTheDocument();
  });
});
