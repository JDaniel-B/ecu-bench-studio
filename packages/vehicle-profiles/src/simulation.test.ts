import { simulateSignalCycle } from '@ecu-bench/bench-domain';
import { describe, expect, it } from 'vitest';
import { syntheticCkpCmpProfile } from './index';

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
