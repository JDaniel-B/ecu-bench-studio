import { z } from 'zod';
import { RpmRangeSchema } from './common';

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
  capabilities: DeviceCapabilitiesSchema,
});

export type ConnectionState = z.infer<typeof ConnectionStateSchema>;
export type GenerationState = z.infer<typeof GenerationStateSchema>;
export type DeviceCapabilities = z.infer<typeof DeviceCapabilitiesSchema>;
export type BenchDevice = z.infer<typeof BenchDeviceSchema>;

export interface DeviceTransport {
  connect(): Promise<BenchDevice>;
  disconnect(): Promise<void>;
  getConnectionState(): ConnectionState;
}
