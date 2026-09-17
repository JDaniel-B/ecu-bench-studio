import { describe, expect, it } from 'vitest';
import { syntheticCkpCmpProfile } from './index';

describe('checked-in synthetic profile', () => {
  it('is versioned, simulation-only and does not identify a vehicle', () => {
    expect(syntheticCkpCmpProfile.schemaVersion).toBe(1);
    expect(syntheticCkpCmpProfile.validationStatus).toBe('synthetic');
    expect(syntheticCkpCmpProfile.intendedUse).toBe('simulation-only');
    expect(syntheticCkpCmpProfile.vehicle).toBeUndefined();
    expect(syntheticCkpCmpProfile.provenance.evidenceRefs).toEqual([]);
  });
});
