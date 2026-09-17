import {
  MAX_FRAME_BYTES,
  PROTOCOL_VERSION,
  ProtocolErrorCodeSchema,
  RequestIdSchema,
  RequestSchema,
  ResponseSchema,
  type ProtocolErrorCode,
  type ProtocolRequest,
  type ProtocolResponse,
} from './messages';

const encoder = new TextEncoder();

export class ProtocolError extends Error {
  constructor(
    public readonly code: ProtocolErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'ProtocolError';
  }
}

function parseJsonLine(line: string): unknown {
  if (encoder.encode(line).length > MAX_FRAME_BYTES) {
    throw new ProtocolError(
      'MESSAGE_TOO_LARGE',
      'Serial frame exceeds the byte limit',
    );
  }
  if (!line.endsWith('\n')) {
    throw new ProtocolError(
      'INCOMPLETE_MESSAGE',
      'Serial frame has no line terminator',
    );
  }
  const body = line.slice(0, -1).replace(/\r$/, '');
  if (body.includes('\n')) {
    throw new ProtocolError(
      'INVALID_MESSAGE',
      'Serial frame contains multiple lines',
    );
  }
  try {
    return JSON.parse(body) as unknown;
  } catch {
    throw new ProtocolError('MALFORMED_JSON', 'Serial frame is not valid JSON');
  }
}

function encodeJsonLine(value: unknown): string {
  const line = `${JSON.stringify(value)}\n`;
  if (encoder.encode(line).length > MAX_FRAME_BYTES) {
    throw new ProtocolError(
      'MESSAGE_TOO_LARGE',
      'Serial frame exceeds the byte limit',
    );
  }
  return line;
}

export function encodeRequest(request: ProtocolRequest): string {
  return encodeJsonLine(RequestSchema.parse(request));
}

export function decodeRequestLine(line: string): ProtocolRequest {
  const value = parseJsonLine(line);
  if (typeof value !== 'object' || value === null) {
    throw new ProtocolError('INVALID_MESSAGE', 'Request must be an object');
  }
  if (
    'protocolVersion' in value &&
    value.protocolVersion !== PROTOCOL_VERSION
  ) {
    throw new ProtocolError(
      'UNSUPPORTED_PROTOCOL',
      'Unsupported protocol version',
    );
  }
  if ('command' in value && typeof value.command === 'string') {
    const commands = RequestSchema.options.map(
      (option) => option.shape.command.value,
    );
    if (!commands.includes(value.command as (typeof commands)[number])) {
      throw new ProtocolError('UNKNOWN_COMMAND', 'Unknown command');
    }
  }
  const parsed = RequestSchema.safeParse(value);
  if (!parsed.success) {
    throw new ProtocolError(
      'INVALID_MESSAGE',
      'Request does not match the command schema',
    );
  }
  return parsed.data;
}

export function encodeResponse(response: ProtocolResponse): string {
  return encodeJsonLine(ResponseSchema.parse(response));
}

export function decodeResponseLine(line: string): ProtocolResponse {
  const value = parseJsonLine(line);
  const parsed = ResponseSchema.safeParse(value);
  if (!parsed.success) {
    throw new ProtocolError(
      'INVALID_RESPONSE',
      'Response does not match the schema',
    );
  }
  return parsed.data;
}

export function bestEffortRequestId(line: string): string {
  try {
    const value = parseJsonLine(line);
    if (typeof value === 'object' && value !== null && 'requestId' in value) {
      const parsed = RequestIdSchema.safeParse(value.requestId);
      if (parsed.success) return parsed.data;
    }
  } catch {
    // Corrupt frames cannot reliably carry a request ID.
  }
  return 'unavailable';
}

export function isProtocolErrorCode(
  value: unknown,
): value is ProtocolErrorCode {
  return ProtocolErrorCodeSchema.safeParse(value).success;
}
