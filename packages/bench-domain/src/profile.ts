import { z } from 'zod';
import { RpmRangeSchema } from './common';

const slotIndex = z.number().int().nonnegative();
const SignalPolaritySchema = z.enum(['active-high', 'active-low']);

export const CkpPatternSchema = z
  .strictObject({
    slotsPerRevolution: z.number().int().min(2).max(360),
    missingSlotIndices: z.array(slotIndex),
    polarity: SignalPolaritySchema,
  })
  .refine(
    ({ slotsPerRevolution, missingSlotIndices }) =>
      missingSlotIndices.length < slotsPerRevolution &&
      missingSlotIndices.every((slot) => slot < slotsPerRevolution) &&
      new Set(missingSlotIndices).size === missingSlotIndices.length,
    {
      message: 'Missing CKP slots must be unique and within one revolution',
      path: ['missingSlotIndices'],
    },
  );

export const CmpPatternSchema = z
  .strictObject({
    cycleRevolutions: z.literal(2),
    highSlotIndices: z.array(slotIndex).min(1),
    polarity: SignalPolaritySchema,
  })
  .refine(
    ({ highSlotIndices }) =>
      new Set(highSlotIndices).size === highSlotIndices.length,
    {
      message: 'CMP slots must be unique',
      path: ['highSlotIndices'],
    },
  );

export const SignalProfileSchema = z
  .strictObject({
    ckp: CkpPatternSchema,
    cmp: CmpPatternSchema,
  })
  .refine(
    ({ ckp, cmp }) =>
      cmp.highSlotIndices.every(
        (slot) => slot < ckp.slotsPerRevolution * cmp.cycleRevolutions,
      ),
    {
      message: 'CMP slots must lie within the two-revolution cycle',
      path: ['cmp', 'highSlotIndices'],
    },
  );

export const VehicleIdentitySchema = z.strictObject({
  make: z.string().min(1),
  model: z.string().min(1),
  year: z.number().int().positive(),
  engine: z.string().min(1),
  ecu: z.string().min(1),
});

export const ValidationStatusSchema = z.enum([
  'synthetic',
  'experimental',
  'verified',
]);

export const ProfileProvenanceSchema = z.strictObject({
  sourceType: z.enum(['synthetic', 'documented', 'measured']),
  description: z.string().min(1),
  evidenceRefs: z.array(z.string().min(1)),
});

export const BenchProfileSchema = z
  .strictObject({
    schemaVersion: z.literal(1),
    id: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
    displayName: z.string().min(1),
    profileKind: z.literal('ckp-cmp'),
    intendedUse: z.literal('simulation-only'),
    validationStatus: ValidationStatusSchema,
    provenance: ProfileProvenanceSchema,
    vehicle: VehicleIdentitySchema.optional(),
    requiredCapabilities: z.strictObject({
      ckpGenerator: z.literal(true),
      cmpGenerator: z.literal(true),
    }),
    rpmRange: RpmRangeSchema,
    signalProfile: SignalProfileSchema,
  })
  .refine(
    (profile) =>
      profile.provenance.sourceType !== 'synthetic' ||
      (profile.validationStatus === 'synthetic' &&
        profile.vehicle === undefined &&
        profile.provenance.evidenceRefs.length === 0),
    {
      message:
        'Synthetic sources must remain synthetic and claim no vehicle or physical evidence',
      path: ['validationStatus'],
    },
  )
  .refine(
    (profile) =>
      profile.validationStatus !== 'synthetic' ||
      profile.provenance.sourceType === 'synthetic',
    {
      message: 'Synthetic status requires a synthetic source',
      path: ['provenance', 'sourceType'],
    },
  )
  .refine(
    (profile) =>
      profile.validationStatus !== 'verified' ||
      (profile.provenance.sourceType === 'measured' &&
        profile.provenance.evidenceRefs.length > 0),
    {
      message: 'Verified profiles require measurement evidence',
      path: ['validationStatus'],
    },
  );

export type CkpPattern = z.infer<typeof CkpPatternSchema>;
export type CmpPattern = z.infer<typeof CmpPatternSchema>;
export type SignalProfile = z.infer<typeof SignalProfileSchema>;
export type VehicleIdentity = z.infer<typeof VehicleIdentitySchema>;
export type ValidationStatus = z.infer<typeof ValidationStatusSchema>;
export type BenchProfile = z.infer<typeof BenchProfileSchema>;

export function parseBenchProfile(input: unknown): BenchProfile {
  return BenchProfileSchema.parse(input);
}
