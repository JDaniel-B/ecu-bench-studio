import { simulateSignalCycle } from '@ecu-bench/bench-domain';
import { describe, expect, it } from 'vitest';
import {
  aveoSketchProfile,
  g4jsSketchProfile,
  syntheticCkpCmpProfile,
} from './index';

describe('synthetic CKP/CMP cycle', () => {
  it('places CKP gaps and CMP activity across two revolutions at ideal RPM timing', () => {
    const slots = simulateSignalCycle(syntheticCkpCmpProfile, 600);
    expect(slots).toHaveLength(16);
    expect(
      slots
        .filter((slot) => !slot.ckpActive)
        .map((slot) => [slot.revolution, slot.slot]),
    ).toEqual([
      [1, 7],
      [2, 7],
    ]);
    expect(
      slots
        .filter((slot) => slot.cmpActive)
        .map((slot) => [slot.revolution, slot.slot]),
    ).toEqual([[1, 2]]);
    expect(slots[1].startMicroseconds).toBe(12_500);
    expect(slots[8].startMicroseconds).toBe(100_000);
  });
});

describe('legacy sketch examples', () => {
  it('keeps the Aveo sketch at 57 pulses plus two inactive units per cycle', () => {
    const slots = simulateSignalCycle(aveoSketchProfile, 600);
    expect(slots).toHaveLength(59);
    expect(slots.filter((slot) => slot.ckpActive)).toHaveLength(57);
    expect(slots.filter((slot) => slot.cmpActive)).toHaveLength(0);
    expect(slots[58].startMicroseconds).toBeCloseTo((58 * 100_000) / 59);
  });

  it('preserves all D6/D5 levels of the 21-unit G4JS sketch cycle', () => {
    const slots = simulateSignalCycle(g4jsSketchProfile, 600);
    expect(slots).toHaveLength(21);
    expect(
      slots.flatMap((slot, index) => (slot.ckpActive ? [index] : [])),
    ).toEqual([1, 2, 6, 7, 11, 12, 17, 18]);
    expect(
      slots.flatMap((slot, index) => (slot.cmpActive ? [index] : [])),
    ).toEqual([0, 1, 2, 3, 4, 10, 11]);
    expect(slots.filter((slot) => slot.ckpSecondHalfActive)).toHaveLength(8);
  });
});
