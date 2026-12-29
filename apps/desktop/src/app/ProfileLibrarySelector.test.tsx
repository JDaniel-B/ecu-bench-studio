import { fireEvent, render, screen } from '@testing-library/react';
import {
  availableProfiles,
  syntheticCkpCmpProfile,
} from '@ecu-bench/vehicle-profiles';
import { describe, expect, it, vi } from 'vitest';
import { ProfileLibrarySelector } from './ProfileLibrarySelector';

describe('vehicle profile library selector', () => {
  it('navigates from laboratory patterns to a vehicle by year and make', () => {
    const onSelect = vi.fn();
    const { rerender } = render(
      <ProfileLibrarySelector
        profiles={availableProfiles}
        selectedProfile={syntheticCkpCmpProfile}
        disabled={false}
        onSelect={onSelect}
      />,
    );

    fireEvent.change(screen.getByLabelText('Biblioteca'), {
      target: { value: 'vehicles' },
    });
    expect(onSelect).toHaveBeenLastCalledWith('aveo-sketch-example');

    rerender(
      <ProfileLibrarySelector
        profiles={availableProfiles}
        selectedProfile={availableProfiles[1]}
        disabled={false}
        onSelect={onSelect}
      />,
    );
    expect(screen.getByLabelText('Año')).toHaveValue('2004');
    expect(screen.getByLabelText('Marca')).toHaveValue('Chevrolet');
    expect(screen.getByLabelText('Modelo / serie')).toHaveValue('Aveo');
    expect(screen.getByText(/Motor: por confirmar/)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Marca'), {
      target: { value: 'Kia' },
    });
    expect(onSelect).toHaveBeenLastCalledWith('g4js-sketch-example');
  });
});
