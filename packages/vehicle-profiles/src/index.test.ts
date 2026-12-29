import { describe, expect, it } from 'vitest';
import {
  aveoSketchProfile,
  g4jsSketchProfile,
  infinitiFx35ReferenceProfile,
  syntheticCkpCmpProfile,
} from './index';

describe('checked-in synthetic profile', () => {
  it('is versioned, simulation-only and does not identify a vehicle', () => {
    expect(syntheticCkpCmpProfile.schemaVersion).toBe(1);
    expect(syntheticCkpCmpProfile.validationStatus).toBe('synthetic');
    expect(syntheticCkpCmpProfile.intendedUse).toBe('simulation-only');
    expect(syntheticCkpCmpProfile.vehicle).toBeUndefined();
    expect(syntheticCkpCmpProfile.provenance.evidenceRefs).toEqual([]);
  });

  it('allows the approximate Infiniti diagram on an isolated digital bench', () => {
    expect(infinitiFx35ReferenceProfile.vehicle?.engine).toBe('VQ35DE');
    expect(infinitiFx35ReferenceProfile.executionPolicy).toBe(
      'isolated-digital-bench',
    );
    expect('kind' in infinitiFx35ReferenceProfile.signalProfile).toBe(true);
    if (!('kind' in infinitiFx35ReferenceProfile.signalProfile))
      throw new Error('Expected editable profile');
    expect(infinitiFx35ReferenceProfile.signalProfile.kind).toBe(
      'editable-units',
    );
  });
});

describe('vehicle library metadata', () => {
  it('keeps user supplied vehicle associations explicitly unverified', () => {
    expect(aveoSketchProfile.vehicle).toEqual({
      make: 'Chevrolet',
      model: 'Aveo',
      year: 2004,
      identificationStatus: 'user-reported',
    });
    expect(g4jsSketchProfile.vehicle).toEqual({
      make: 'Kia',
      model: 'Sportage',
      year: 2005,
      identificationStatus: 'user-reported',
    });
    expect(g4jsSketchProfile.vehicle?.engine).toBeUndefined();
  });
});
