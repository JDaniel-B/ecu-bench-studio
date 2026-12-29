import { z } from 'zod';
import { RpmRangeSchema } from './common';
import type { BenchProfile } from './profile';

export const ConnectionStateSchema = z.enum([
  'disconnected',
  'connecting',
  'connected',
  'error',
]);

export const GenerationStateSchema = z.enum([
  'idle',
  'profile-loaded',
  'running',
  'error',
]);

export const DeviceCapabilitiesSchema = z
  .strictObject({
    ckpGenerator: z.boolean(),
    cmpGenerator: z.boolean(),
    cmpChannelCount: z.number().int().min(0).max(2).optional(),
    supportedRpmRange: RpmRangeSchema.optional(),
  })
  .refine(
    (capabilities) =>
      (!capabilities.ckpGenerator && !capabilities.cmpGenerator) ||
      capabilities.supportedRpmRange !== undefined,
    {
      message: 'A generator must report its supported RPM range',
      path: ['supportedRpmRange'],
    },
  );

export const BenchDeviceSchema = z.strictObject({
  id: z.string().min(1),
  displayName: z.string().min(1),
  mode: z.enum(['simulated', 'serial']),
  firmwareVersion: z.string().min(1).optional(),
  capabilities: DeviceCapabilitiesSchema,
});

export const GenerationStatusSchema = z.strictObject({
  state: GenerationStateSchema,
  profileId: z.string().min(1).nullable(),
  requestedRpm: z.number().int().positive().nullable(),
});

export type ConnectionState = z.infer<typeof ConnectionStateSchema>;
export type GenerationState = z.infer<typeof GenerationStateSchema>;
export type DeviceCapabilities = z.infer<typeof DeviceCapabilitiesSchema>;
export type BenchDevice = z.infer<typeof BenchDeviceSchema>;
export type GenerationStatus = z.infer<typeof GenerationStatusSchema>;

export interface DeviceTransport {
  connect(): Promise<BenchDevice>;
  disconnect(): Promise<void>;
  getConnectionState(): ConnectionState;
}

export interface SignalGeneratorTransport extends DeviceTransport {
  loadProfile(profile: BenchProfile): Promise<void>;
  setRpm(rpm: number): Promise<void>;
  startGeneration(): Promise<void>;
  stopGeneration(): Promise<void>;
  getStatus(): Promise<GenerationStatus>;
}
