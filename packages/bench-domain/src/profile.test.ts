import { describe, expect, it } from 'vitest';
import {
  BenchProfileSchema,
  DeviceCapabilitiesSchema,
  checkProfileCompatibility,
  parseBenchProfile,
} from './index';

function makeSyntheticProfile() {
  return {
    schemaVersion: 1,
    id: 'synthetic-test-pattern',
    displayName: 'Synthetic test pattern',
    profileKind: 'ckp-cmp',
    intendedUse: 'simulation-only',
    validationStatus: 'synthetic',
    provenance: {
      sourceType: 'synthetic',
      description: 'Software test data only',
      evidenceRefs: [],
    },
    requiredCapabilities: {
      ckpGenerator: true,
      cmpGenerator: true,
    },
    rpmRange: { minimum: 100, maximum: 1000 },
    signalProfile: {
      ckp: {
        slotsPerRevolution: 8,
        missingSlotIndices: [7],
        polarity: 'active-high',
      },
      cmp: {
        cycleRevolutions: 2,
        highSlotIndices: [2],
        polarity: 'active-high',
      },
    },
  };
}

describe('versioned CKP/CMP profile validation', () => {
  it('accepts a synthetic profile without vehicle claims', () => {
    expect(BenchProfileSchema.safeParse(makeSyntheticProfile()).success).toBe(
      true,
    );
  });

  it('also permits a CKP wheel without missing slots', () => {
    const fullWheel = makeSyntheticProfile();
    fullWheel.signalProfile.ckp.missingSlotIndices = [];
    expect(BenchProfileSchema.safeParse(fullWheel).success).toBe(true);
  });

  it('rejects incompatible schema versions and unknown fields', () => {
    expect(
      BenchProfileSchema.safeParse({
        ...makeSyntheticProfile(),
        schemaVersion: 2,
      }).success,
    ).toBe(false);
    expect(
      BenchProfileSchema.safeParse({
        ...makeSyntheticProfile(),
        inventedField: true,
      }).success,
    ).toBe(false);
  });

  it('rejects impossible slot positions and RPM ranges', () => {
    const duplicateCkp = makeSyntheticProfile();
    duplicateCkp.signalProfile.ckp.missingSlotIndices = [7, 7];
    expect(BenchProfileSchema.safeParse(duplicateCkp).success).toBe(false);

    const outsideCmp = makeSyntheticProfile();
    outsideCmp.signalProfile.cmp.highSlotIndices = [16];
    expect(BenchProfileSchema.safeParse(outsideCmp).success).toBe(false);

    const reversedRpm = makeSyntheticProfile();
    reversedRpm.rpmRange = { minimum: 1000, maximum: 100 };
    expect(BenchProfileSchema.safeParse(reversedRpm).success).toBe(false);
  });

  it('does not allow a synthetic profile to claim a vehicle or verification', () => {
    const claimedVehicle = {
      ...makeSyntheticProfile(),
      vehicle: {
        make: 'Example',
        model: 'Example',
        year: 2020,
        engine: 'Example',
        ecu: 'Example',
        identificationStatus: 'user-reported',
      },
    };
    expect(BenchProfileSchema.safeParse(claimedVehicle).success).toBe(false);

    const unsupportedVerification = {
      ...makeSyntheticProfile(),
      validationStatus: 'verified',
      provenance: {
        sourceType: 'measured',
        description: 'No measurement reference supplied',
        evidenceRefs: [],
      },
    };
    expect(BenchProfileSchema.safeParse(unsupportedVerification).success).toBe(
      false,
    );

    const relabeledSynthetic = {
      ...makeSyntheticProfile(),
      validationStatus: 'experimental',
    };
    expect(BenchProfileSchema.safeParse(relabeledSynthetic).success).toBe(
      false,
    );
  });

  it('rejects timed patterns with repeated or out-of-range unit indices', () => {
    const timed = {
      ...makeSyntheticProfile(),
      id: 'documented-example',
      intendedUse: 'isolated-bench-only',
      validationStatus: 'experimental',
      provenance: {
        sourceType: 'documented',
        description: 'Sketch example without physical capture',
        evidenceRefs: ['docs/legacy-sketch-analysis.md'],
      },
      signalProfile: {
        kind: 'timed-units',
        cycleUnits: 21,
        cycleRevolutions: 1,
        ckp: { mode: 'level-on', highUnitIndices: [1, 1] },
        cmpHighUnitIndices: [0],
      },
    };
    expect(BenchProfileSchema.safeParse(timed).success).toBe(false);
    timed.signalProfile.ckp.highUnitIndices = [1, 21];
    expect(BenchProfileSchema.safeParse(timed).success).toBe(false);
    timed.signalProfile.ckp.highUnitIndices = [1, 2];
    expect(BenchProfileSchema.safeParse(timed).success).toBe(true);
  });
});

describe('profile and device capability compatibility', () => {
  const profile = parseBenchProfile(makeSyntheticProfile());

  it('requires generators to report an RPM range', () => {
    expect(
      DeviceCapabilitiesSchema.safeParse({
        ckpGenerator: true,
        cmpGenerator: true,
      }).success,
    ).toBe(false);
  });

  it('accepts both generators with a covering RPM range', () => {
    const capabilities = DeviceCapabilitiesSchema.parse({
      ckpGenerator: true,
      cmpGenerator: true,
      supportedRpmRange: { minimum: 50, maximum: 1500 },
    });
    expect(checkProfileCompatibility(profile, capabilities)).toEqual({
      compatible: true,
      issues: [],
    });
  });

  it('reports missing generators and insufficient RPM range', () => {
    const capabilities = DeviceCapabilitiesSchema.parse({
      ckpGenerator: true,
      cmpGenerator: false,
      supportedRpmRange: { minimum: 200, maximum: 900 },
    });
    expect(checkProfileCompatibility(profile, capabilities)).toEqual({
      compatible: false,
      issues: ['cmp-generator-unavailable', 'rpm-range-insufficient'],
    });
  });

  it('rejects the current connection-only simulator', () => {
    const capabilities = DeviceCapabilitiesSchema.parse({
      ckpGenerator: false,
      cmpGenerator: false,
    });
    expect(checkProfileCompatibility(profile, capabilities)).toEqual({
      compatible: false,
      issues: [
        'ckp-generator-unavailable',
        'cmp-generator-unavailable',
        'rpm-range-unavailable',
      ],
    });
  });
});
