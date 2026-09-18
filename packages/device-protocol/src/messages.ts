import {
  DeviceCapabilitiesSchema,
  GenerationStatusSchema,
  RpmRangeSchema,
  SignalProfileSchema,
} from '@ecu-bench/bench-domain';
import { z } from 'zod';

export const PROTOCOL_VERSION = 1;
export const MAX_FRAME_BYTES = 512;
export const DEFAULT_TIMEOUT_MS = 1000;

export const RequestIdSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[A-Za-z0-9._-]+$/);
const emptyPayload = z.strictObject({});
const requestBase = {
  protocolVersion: z.literal(PROTOCOL_VERSION),
  requestId: RequestIdSchema,
};

export const LoadSignalProfilePayloadSchema = z.strictObject({
  profileId: z.string().min(1).max(64),
  rpmRange: RpmRangeSchema,
  signalProfile: SignalProfileSchema,
});

export const RequestSchema = z.discriminatedUnion('command', [
  z.strictObject({
    ...requestBase,
    command: z.literal('hello'),
    payload: emptyPayload,
  }),
  z.strictObject({
    ...requestBase,
    command: z.literal('get_device_info'),
    payload: emptyPayload,
  }),
  z.strictObject({
    ...requestBase,
    command: z.literal('get_capabilities'),
    payload: emptyPayload,
  }),
  z.strictObject({
    ...requestBase,
    command: z.literal('load_signal_profile'),
    payload: LoadSignalProfilePayloadSchema,
  }),
  z.strictObject({
    ...requestBase,
    command: z.literal('set_rpm'),
    payload: z.strictObject({ rpm: z.number().int().positive() }),
  }),
  z.strictObject({
    ...requestBase,
    command: z.literal('start_generation'),
    payload: emptyPayload,
  }),
  z.strictObject({
    ...requestBase,
    command: z.literal('stop_generation'),
    payload: emptyPayload,
  }),
  z.strictObject({
    ...requestBase,
    command: z.literal('close_session'),
    payload: emptyPayload,
  }),
  z.strictObject({
    ...requestBase,
    command: z.literal('get_status'),
    payload: emptyPayload,
  }),
  z.strictObject({
    ...requestBase,
    command: z.literal('ping'),
    payload: emptyPayload,
  }),
]);

export const ProtocolErrorCodeSchema = z.enum([
  'INCOMPLETE_MESSAGE',
  'MESSAGE_TOO_LARGE',
  'MALFORMED_JSON',
  'UNSUPPORTED_PROTOCOL',
  'UNKNOWN_COMMAND',
  'INVALID_MESSAGE',
  'INVALID_RESPONSE',
  'REQUEST_ID_MISMATCH',
  'DUPLICATE_REQUEST',
  'INVALID_STATE',
  'INVALID_PROFILE',
  'INVALID_RPM',
  'CAPABILITY_UNAVAILABLE',
  'TIMEOUT',
  'DISCONNECTED',
  'INTERNAL_ERROR',
]);

export const ResponseSchema = z.discriminatedUnion('status', [
  z.strictObject({
    protocolVersion: z.literal(PROTOCOL_VERSION),
    requestId: RequestIdSchema,
    status: z.literal('ok'),
    data: z.unknown(),
  }),
  z.strictObject({
    protocolVersion: z.literal(PROTOCOL_VERSION),
    requestId: RequestIdSchema,
    status: z.literal('error'),
    error: z.strictObject({
      code: ProtocolErrorCodeSchema,
      message: z.string().min(1),
    }),
  }),
]);

const DeviceInfoSchema = z.strictObject({
  deviceId: z.string().min(1),
  displayName: z.string().min(1),
  firmwareVersion: z.string().min(1),
});

export const ResponseDataSchemas = {
  hello: DeviceInfoSchema.extend({
    protocolVersion: z.literal(PROTOCOL_VERSION),
    capabilities: DeviceCapabilitiesSchema,
  }),
  get_device_info: DeviceInfoSchema,
  get_capabilities: DeviceCapabilitiesSchema,
  load_signal_profile: GenerationStatusSchema,
  set_rpm: GenerationStatusSchema,
  start_generation: GenerationStatusSchema,
  stop_generation: GenerationStatusSchema,
  close_session: GenerationStatusSchema,
  get_status: GenerationStatusSchema,
  ping: z.strictObject({ alive: z.literal(true) }),
} as const;

export type ProtocolRequest = z.infer<typeof RequestSchema>;
export type ProtocolResponse = z.infer<typeof ResponseSchema>;
export type ProtocolErrorCode = z.infer<typeof ProtocolErrorCodeSchema>;
export type CommandName = ProtocolRequest['command'];
export type ResponseDataMap = {
  [K in keyof typeof ResponseDataSchemas]: z.infer<
    (typeof ResponseDataSchemas)[K]
  >;
};

export function parseResponseData<C extends CommandName>(
  command: C,
  data: unknown,
): ResponseDataMap[C] {
  return ResponseDataSchemas[command].parse(data) as ResponseDataMap[C];
}
