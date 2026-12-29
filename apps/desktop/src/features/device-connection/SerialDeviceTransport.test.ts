import { parseBenchProfile } from '@ecu-bench/bench-domain';
import { describe, expect, it } from 'vitest';
import { toUnoSignalProfile } from './SerialDeviceTransport';

describe('editable profile wire encoding', () => {
  it('packs CKP and two CMP channels into compact Uno bitsets', () => {
    const profile = parseBenchProfile({
      schemaVersion: 1,
      id: 'custom-wire-test',
      displayName: 'Wire test',
      profileKind: 'ckp-cmp',
      intendedUse: 'isolated-bench-only',
      executionPolicy: 'isolated-digital-bench',
      validationStatus: 'synthetic',
      provenance: {
        sourceType: 'synthetic',
        description: 'Test only',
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
        ckpInactiveUnitIndices: [6, 7],
        cmpChannels: [
          { id: 'cmp-a', highRanges: [[1, 3]] },
          { id: 'cmp-b', highRanges: [[4, 6]] },
        ],
      },
    });
    expect(toUnoSignalProfile(profile.signalProfile)).toEqual({
      kind: 'bitset-v1',
      cycleUnits: 8,
      cycleRevolutions: 2,
      ckpPulse: true,
      ckpBits: 'f3',
      cmpABits: '60',
      cmpBBits: '03',
    });
  });

  it('encodes editable CKP high ranges as continuous levels', () => {
    const profile = parseBenchProfile({
      schemaVersion: 1,
      id: 'custom-ckp-ranges',
      displayName: 'CKP ranges',
      profileKind: 'ckp-cmp',
      intendedUse: 'isolated-bench-only',
      executionPolicy: 'isolated-digital-bench',
      validationStatus: 'synthetic',
      provenance: {
        sourceType: 'synthetic',
        description: 'Test only',
        evidenceRefs: [],
      },
      requiredCapabilities: {
        ckpGenerator: true,
        cmpGenerator: false,
        cmpChannels: 0,
      },
      rpmRange: { minimum: 100, maximum: 1000 },
      signalProfile: {
        kind: 'editable-units',
        cycleUnits: 8,
        cycleRevolutions: 1,
        ckpHighRanges: [
          [1, 3],
          [6, 8],
        ],
        cmpChannels: [],
      },
    });

    expect(toUnoSignalProfile(profile.signalProfile)).toEqual({
      kind: 'bitset-v1',
      cycleUnits: 8,
      cycleRevolutions: 1,
      ckpPulse: false,
      ckpBits: '6c',
      cmpABits: '00',
      cmpBBits: '00',
    });
  });
});
