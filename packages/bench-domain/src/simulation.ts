import type { BenchProfile } from './profile';

export interface SimulatedSignalSlot {
  revolution: number;
  slot: number;
  startMicroseconds: number;
  ckpActive: boolean;
  cmpActive: boolean;
}

/** Logical slot activity over one two-revolution cycle, with ideal timing. */
export function simulateSignalCycle(
  profile: BenchProfile,
  rpm: number,
): SimulatedSignalSlot[] {
  if (
    !Number.isInteger(rpm) ||
    rpm < profile.rpmRange.minimum ||
    rpm > profile.rpmRange.maximum
  ) {
    throw new RangeError('RPM is outside the profile range');
  }
  const { ckp, cmp } = profile.signalProfile;
  const slotDuration = 60_000_000 / (rpm * ckp.slotsPerRevolution);
  const slots = ckp.slotsPerRevolution * cmp.cycleRevolutions;
  return Array.from({ length: slots }, (_, index) => ({
    revolution: Math.floor(index / ckp.slotsPerRevolution) + 1,
    slot: index % ckp.slotsPerRevolution,
    startMicroseconds: index * slotDuration,
    ckpActive: !ckp.missingSlotIndices.includes(index % ckp.slotsPerRevolution),
    cmpActive: cmp.highSlotIndices.includes(index),
  }));
}
