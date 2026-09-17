import { describe, expect, it } from 'vitest';
import {
  decodeRequestLine,
  decodeResponseLine,
  encodeRequest,
  ProtocolError,
} from './codec';

describe('protocol v1 framing', () => {
  it('round trips a command with a request ID', () => {
    const request = {
      protocolVersion: 1,
      requestId: 'test-1',
      command: 'ping',
      payload: {},
    } as const;
    expect(decodeRequestLine(encodeRequest(request))).toEqual(request);
  });

  it('rejects malformed, incomplete, oversized and unsupported frames', () => {
    expect(() => decodeRequestLine('{')).toThrowError(ProtocolError);
    expect(() => decodeRequestLine('{bad}\n')).toThrowError(ProtocolError);
    expect(() => decodeRequestLine(`${'x'.repeat(512)}\n`)).toThrowError(
      ProtocolError,
    );
    expect(() =>
      decodeRequestLine(
        '{"protocolVersion":2,"requestId":"a","command":"ping","payload":{}}\n',
      ),
    ).toThrowError(ProtocolError);
  });

  it('rejects malformed responses', () => {
    expect(() =>
      decodeResponseLine(
        '{"protocolVersion":1,"requestId":"a","status":"ok"}\n',
      ),
    ).toThrowError(ProtocolError);
  });
});
