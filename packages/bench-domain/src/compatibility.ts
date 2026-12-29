import type { DeviceCapabilities } from './device';
import type { BenchProfile } from './profile';

export type CompatibilityIssueCode =
  | 'ckp-generator-unavailable'
  | 'cmp-generator-unavailable'
  | 'cmp-channel-count-insufficient'
  | 'rpm-range-unavailable'
  | 'rpm-range-insufficient';

export interface CompatibilityResult {
  compatible: boolean;
  issues: CompatibilityIssueCode[];
}

export function checkProfileCompatibility(
  profile: BenchProfile,
  capabilities: DeviceCapabilities,
): CompatibilityResult {
  const issues: CompatibilityIssueCode[] = [];

  if (profile.requiredCapabilities.ckpGenerator && !capabilities.ckpGenerator) {
    issues.push('ckp-generator-unavailable');
  }
  if (profile.requiredCapabilities.cmpGenerator && !capabilities.cmpGenerator) {
    issues.push('cmp-generator-unavailable');
  }
  const requiredCmpChannels =
    profile.requiredCapabilities.cmpChannels ??
    (profile.requiredCapabilities.cmpGenerator ? 1 : 0);
  const availableCmpChannels =
    capabilities.cmpChannelCount ?? (capabilities.cmpGenerator ? 1 : 0);
  if (capabilities.cmpGenerator && requiredCmpChannels > availableCmpChannels) {
    issues.push('cmp-channel-count-insufficient');
  }
  if (!capabilities.supportedRpmRange) {
    issues.push('rpm-range-unavailable');
  } else if (
    capabilities.supportedRpmRange.minimum > profile.rpmRange.minimum ||
    capabilities.supportedRpmRange.maximum < profile.rpmRange.maximum
  ) {
    issues.push('rpm-range-insufficient');
  }

  return { compatible: issues.length === 0, issues };
}
