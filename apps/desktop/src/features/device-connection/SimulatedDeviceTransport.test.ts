import { syntheticCkpCmpProfile } from '@ecu-bench/vehicle-profiles';
import {
  decodeResponseLine,
  encodeRequest,
  PROTOCOL_VERSION,
  ProtocolError,
} from '@ecu-bench/device-protocol';
import { describe, expect, it } from 'vitest';
import { SimulatedController } from './SimulatedController';
import { SimulatedDeviceTransport } from './SimulatedDeviceTransport';

describe('simulated CKP/CMP controller', () => {
  it('loads a profile, sets RPM, starts, stops and clears state on disconnect', async () => {
    const transport = new SimulatedDeviceTransport();
    const device = await transport.connect();
    expect(device.capabilities.ckpGenerator).toBe(true);
    expect(device.capabilities.cmpGenerator).toBe(true);
    await transport.loadProfile(syntheticCkpCmpProfile);
    expect((await transport.getStatus()).state).toBe('profile-loaded');
    await transport.setRpm(600);
    await transport.startGeneration();
    expect(await transport.getStatus()).toEqual({
      state: 'running',
      profileId: syntheticCkpCmpProfile.id,
      requestedRpm: 600,
    });
    await expect(
      transport.loadProfile(syntheticCkpCmpProfile),
    ).rejects.toMatchObject({ code: 'INVALID_STATE' });
    await transport.stopGeneration();
    expect((await transport.getStatus()).state).toBe('profile-loaded');
    await transport.disconnect();
    expect(transport.getConnectionState()).toBe('disconnected');
    await transport.connect();
    expect(await transport.getStatus()).toEqual({
      state: 'idle',
      profileId: null,
      requestedRpm: null,
    });
  });

  it('rejects bad command ordering and out-of-range RPM', async () => {
    const transport = new SimulatedDeviceTransport();
    await transport.connect();
    await expect(transport.startGeneration()).rejects.toMatchObject({
      code: 'INVALID_STATE',
    });
    await transport.loadProfile(syntheticCkpCmpProfile);
    await expect(transport.setRpm(1500)).rejects.toMatchObject({
      code: 'INVALID_RPM',
    });
    expect((await transport.getStatus()).requestedRpm).toBeNull();
  });

  it.each(['timeout', 'disconnect', 'error'] as const)(
    'safely resets on %s',
    async (fault) => {
      const transport = new SimulatedDeviceTransport(1);
      await transport.connect();
      await transport.loadProfile(syntheticCkpCmpProfile);
      await transport.setRpm(600);
      await transport.startGeneration();
      transport.injectNextFault(fault);
      await expect(transport.getStatus()).rejects.toBeInstanceOf(ProtocolError);
      expect(transport.getConnectionState()).toBe(
        fault === 'disconnect' ? 'disconnected' : 'error',
      );
      await transport.connect();
      expect((await transport.getStatus()).state).toBe('idle');
    },
  );

  it('caches duplicate request IDs without repeating a command', () => {
    const controller = new SimulatedController();
    const request = encodeRequest({
      protocolVersion: PROTOCOL_VERSION,
      requestId: 'one',
      command: 'ping',
      payload: {},
    });
    expect(controller.handleLine(request)).toBe(controller.handleLine(request));
    const conflict = encodeRequest({
      protocolVersion: PROTOCOL_VERSION,
      requestId: 'one',
      command: 'get_status',
      payload: {},
    });
    const response = decodeResponseLine(controller.handleLine(conflict));
    expect(response.status).toBe('error');
    if (response.status === 'error')
      expect(response.error.code).toBe('DUPLICATE_REQUEST');
  });
});
