import type { BenchProfile } from './profile';

export interface SimulatedSignalSlot {
  revolution: number;
  slot: number;
  startMicroseconds: number;
  ckpActive: boolean;
  ckpSecondHalfActive: boolean;
  cmpActive: boolean;
  cmp2Active: boolean;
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
  const signal = profile.signalProfile;
  if ('kind' in signal && signal.kind === 'editable-units') {
    const duration =
      (60_000_000 * signal.cycleRevolutions) / (rpm * signal.cycleUnits);
    const cmpA = signal.cmpChannels.find((channel) => channel.id === 'cmp-a');
    const cmpB = signal.cmpChannels.find((channel) => channel.id === 'cmp-b');
    const active = (ranges: [number, number][] | undefined, index: number) =>
      ranges?.some(([start, end]) => index >= start && index < end) ?? false;
    const ckpUsesRanges = signal.ckpHighRanges !== undefined;
    return Array.from({ length: signal.cycleUnits }, (_, index) => ({
      revolution:
        Math.floor((index * signal.cycleRevolutions) / signal.cycleUnits) + 1,
      slot: index,
      startMicroseconds: index * duration,
      ckpActive: ckpUsesRanges
        ? active(signal.ckpHighRanges, index)
        : !signal.ckpInactiveUnitIndices?.includes(index),
      ckpSecondHalfActive: ckpUsesRanges && active(signal.ckpHighRanges, index),
      cmpActive: active(cmpA?.highRanges, index),
      cmp2Active: active(cmpB?.highRanges, index),
    }));
  }
  if ('kind' in signal) {
    const duration =
      (60_000_000 * signal.cycleRevolutions) / (rpm * signal.cycleUnits);
    return Array.from({ length: signal.cycleUnits }, (_, index) => {
      const ckpActive =
        signal.ckp.mode === 'pulse-except'
          ? !signal.ckp.inactiveUnitIndices.includes(index)
          : signal.ckp.highUnitIndices.includes(index);
      return {
        revolution:
          Math.floor((index * signal.cycleRevolutions) / signal.cycleUnits) + 1,
        slot: index,
        startMicroseconds: index * duration,
        ckpActive,
        ckpSecondHalfActive: signal.ckp.mode === 'level-on' && ckpActive,
        cmpActive: signal.cmpHighUnitIndices.includes(index),
        cmp2Active: false,
      };
    });
  }
  const { ckp, cmp } = signal;
  const slotDuration = 60_000_000 / (rpm * ckp.slotsPerRevolution);
  const slots = ckp.slotsPerRevolution * cmp.cycleRevolutions;
  return Array.from({ length: slots }, (_, index) => ({
    revolution: Math.floor(index / ckp.slotsPerRevolution) + 1,
    slot: index % ckp.slotsPerRevolution,
    startMicroseconds: index * slotDuration,
    ckpActive: !ckp.missingSlotIndices.includes(index % ckp.slotsPerRevolution),
    ckpSecondHalfActive: false,
    cmpActive: cmp.highSlotIndices.includes(index),
    cmp2Active: false,
  }));
}
