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

export const ToothSignalProfileSchema = z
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

const uniqueUnitIndices = (indices: number[], units: number) =>
  indices.every((index) => index < units) &&
  new Set(indices).size === indices.length;

export const TimedSignalProfileSchema = z
  .strictObject({
    kind: z.literal('timed-units'),
    cycleUnits: z.number().int().min(2).max(60),
    // Until a crank reference is measured, this is an explicit bench assumption.
    cycleRevolutions: z.union([z.literal(1), z.literal(2)]),
    ckp: z.discriminatedUnion('mode', [
      z.strictObject({
        mode: z.literal('pulse-except'),
        inactiveUnitIndices: z.array(slotIndex),
      }),
      z.strictObject({
        mode: z.literal('level-on'),
        highUnitIndices: z.array(slotIndex).min(1),
      }),
    ]),
    cmpHighUnitIndices: z.array(slotIndex),
  })
  .refine(
    ({ cycleUnits, ckp, cmpHighUnitIndices }) =>
      uniqueUnitIndices(
        ckp.mode === 'pulse-except'
          ? ckp.inactiveUnitIndices
          : ckp.highUnitIndices,
        cycleUnits,
      ) &&
      uniqueUnitIndices(cmpHighUnitIndices, cycleUnits) &&
      (ckp.mode !== 'pulse-except' ||
        ckp.inactiveUnitIndices.length < cycleUnits),
    { message: 'Timed pattern indices must be unique and within the cycle' },
  );

const HighRangeSchema = z
  .tuple([slotIndex, z.number().int().positive()])
  .refine(([start, end]) => start < end, {
    message: 'A high range must end after it starts',
  });

const EditableCmpChannelSchema = z.strictObject({
  id: z.enum(['cmp-a', 'cmp-b']),
  highRanges: z.array(HighRangeSchema),
});

export const EditableSignalProfileSchema = z
  .strictObject({
    kind: z.literal('editable-units'),
    cycleUnits: z.number().int().min(4).max(60),
    cycleRevolutions: z.union([z.literal(1), z.literal(2)]),
    ckpInactiveUnitIndices: z.array(slotIndex).optional(),
    ckpHighRanges: z.array(HighRangeSchema).optional(),
    cmpChannels: z.array(EditableCmpChannelSchema).max(2),
  })
  .refine(
    ({ ckpInactiveUnitIndices, ckpHighRanges }) =>
      (ckpInactiveUnitIndices === undefined) !== (ckpHighRanges === undefined),
    {
      message: 'Choose either CKP missing positions or CKP high ranges',
      path: ['ckpInactiveUnitIndices'],
    },
  )
  .refine(
    ({ cycleUnits, ckpInactiveUnitIndices, ckpHighRanges }) =>
      (ckpInactiveUnitIndices === undefined ||
        (uniqueUnitIndices(ckpInactiveUnitIndices, cycleUnits) &&
          ckpInactiveUnitIndices.length < cycleUnits)) &&
      (ckpHighRanges === undefined ||
        ckpHighRanges.every(([, end]) => end <= cycleUnits)),
    {
      message: 'CKP positions and ranges must lie within the cycle',
      path: ['ckpHighRanges'],
    },
  )
  .refine(
    ({ cycleUnits, cmpChannels }) =>
      new Set(cmpChannels.map((channel) => channel.id)).size ===
        cmpChannels.length &&
      cmpChannels.every((channel) =>
        channel.highRanges.every(([, end]) => end <= cycleUnits),
      ),
    {
      message: 'CMP channels and ranges must be unique and within the cycle',
      path: ['cmpChannels'],
    },
  );

export const SignalProfileSchema = z.union([
  ToothSignalProfileSchema,
  TimedSignalProfileSchema,
  EditableSignalProfileSchema,
]);

export const VehicleIdentitySchema = z.strictObject({
  make: z.string().min(1),
  model: z.string().min(1),
  year: z.number().int().positive(),
  engine: z.string().min(1).optional(),
  ecu: z.string().min(1).optional(),
  identificationStatus: z.enum(['user-reported', 'documented', 'verified']),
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
    intendedUse: z.enum(['simulation-only', 'isolated-bench-only']),
    executionPolicy: z
      .enum(['visual-reference-only', 'isolated-digital-bench'])
      .optional(),
    validationStatus: ValidationStatusSchema,
    provenance: ProfileProvenanceSchema,
    vehicle: VehicleIdentitySchema.optional(),
    requiredCapabilities: z.strictObject({
      ckpGenerator: z.literal(true),
      cmpGenerator: z.boolean(),
      cmpChannels: z.number().int().min(0).max(2).optional(),
    }),
    rpmRange: RpmRangeSchema,
    signalProfile: SignalProfileSchema,
  })
  .refine(
    (profile) =>
      profile.requiredCapabilities.cmpGenerator ||
      ('kind' in profile.signalProfile &&
        (profile.signalProfile.kind === 'timed-units'
          ? profile.signalProfile.cmpHighUnitIndices.length === 0
          : profile.signalProfile.cmpChannels.length === 0)),
    {
      message: 'CMP activity requires a CMP generator',
      path: ['requiredCapabilities', 'cmpGenerator'],
    },
  )
  .refine(
    (profile) =>
      !('kind' in profile.signalProfile) ||
      profile.signalProfile.kind !== 'editable-units' ||
      (profile.requiredCapabilities.cmpChannels ??
        profile.signalProfile.cmpChannels.length) ===
        profile.signalProfile.cmpChannels.length,
    {
      message: 'Editable profile CMP capability count must match its channels',
      path: ['requiredCapabilities', 'cmpChannels'],
    },
  )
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
export type EditableSignalProfile = z.infer<typeof EditableSignalProfileSchema>;
export type VehicleIdentity = z.infer<typeof VehicleIdentitySchema>;
export type ValidationStatus = z.infer<typeof ValidationStatusSchema>;
export type BenchProfile = z.infer<typeof BenchProfileSchema>;

export function parseBenchProfile(input: unknown): BenchProfile {
  return BenchProfileSchema.parse(input);
}
