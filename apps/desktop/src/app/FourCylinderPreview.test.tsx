import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { FourCylinderPreview } from './FourCylinderPreview';

describe('generic four cylinder visual reference', () => {
  it('changes its theoretical cycle with RPM without claiming measured activity', () => {
    const { container, rerender } = render(
      <FourCylinderPreview rpm={600} animated={true} />,
    );

    expect(screen.getByText('SIMULACIÓN ILUSTRATIVA')).toBeInTheDocument();
    expect(
      screen.getByText(/No indican orden de encendido/),
    ).toBeInTheDocument();
    expect(screen.getByText(/ciclo teórico 200 ms/)).toBeInTheDocument();
    expect(
      container.querySelectorAll('.cylinder-marker.animated'),
    ).toHaveLength(4);

    rerender(<FourCylinderPreview rpm={1000} animated={false} />);
    expect(screen.getByText(/ciclo teórico 120 ms/)).toBeInTheDocument();
    expect(
      container.querySelectorAll('.cylinder-marker.animated'),
    ).toHaveLength(0);
  });
});
