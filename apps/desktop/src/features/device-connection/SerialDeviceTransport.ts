import {
  BenchDeviceSchema,
  GenerationStatusSchema,
  parseBenchProfile,
  type BenchDevice,
  type BenchProfile,
  type ConnectionState,
  type GenerationStatus,
  type SignalGeneratorTransport,
} from '@ecu-bench/bench-domain';
import { invoke } from '@tauri-apps/api/core';

interface PortCandidate {
  portName: string;
  displayName: string;
}

interface HelloPayload {
  deviceId: string;
  displayName: string;
  firmwareVersion: string;
  protocolVersion: number;
  capabilities: unknown;
}

export interface FirmwareInstallResult {
  firmwareVersion: string;
  bytesWritten: number;
  verified: boolean;
}

function encodeBitset(units: number, activeIndices: Set<number>): string {
  return Array.from({ length: Math.ceil(units / 4) }, (_, nibbleIndex) => {
    let nibble = 0;
    for (let bit = 0; bit < 4; bit += 1) {
      if (activeIndices.has(nibbleIndex * 4 + bit)) nibble |= 1 << bit;
    }
    return nibble.toString(16);
  }).join('');
}

export function toUnoSignalProfile(profile: BenchProfile['signalProfile']) {
  if (!('kind' in profile) || profile.kind !== 'editable-units') return profile;
  const indicesFromRanges = (ranges: [number, number][]) => {
    const active = new Set<number>();
    ranges.forEach(([start, end]) => {
      for (let index = start; index < end; index += 1) active.add(index);
    });
    return active;
  };
  const ckp = profile.ckpHighRanges
    ? indicesFromRanges(profile.ckpHighRanges)
    : new Set(
        Array.from({ length: profile.cycleUnits }, (_, index) => index).filter(
          (index) => !profile.ckpInactiveUnitIndices?.includes(index),
        ),
      );
  const channelBits = (id: 'cmp-a' | 'cmp-b') => {
    const active = new Set<number>();
    profile.cmpChannels
      .find((channel) => channel.id === id)
      ?.highRanges.forEach(([start, end]) => {
        for (let index = start; index < end; index += 1) active.add(index);
      });
    return encodeBitset(profile.cycleUnits, active);
  };
  return {
    kind: 'bitset-v1',
    cycleUnits: profile.cycleUnits,
    cycleRevolutions: profile.cycleRevolutions,
    ckpPulse: profile.ckpHighRanges === undefined,
    ckpBits: encodeBitset(profile.cycleUnits, ckp),
    cmpABits: channelBits('cmp-a'),
    cmpBBits: channelBits('cmp-b'),
  };
}

export async function listUnoPorts(): Promise<PortCandidate[]> {
  return invoke<PortCandidate[]>('list_uno_ports');
}

export async function installUnoFirmware(
  portName: string,
): Promise<FirmwareInstallResult> {
  return invoke<FirmwareInstallResult>('install_uno_firmware', { portName });
}

/** USB transport for the authorized Uno firmware and protocol v1. */
export class SerialDeviceTransport implements SignalGeneratorTransport {
  private state: ConnectionState = 'disconnected';

  constructor(private readonly portName: string) {}

  async connect(): Promise<BenchDevice> {
    this.state = 'connecting';
    try {
      const hello = await invoke<HelloPayload>('connect_uno', {
        portName: this.portName,
      });
      const device = BenchDeviceSchema.parse({
        id: hello.deviceId,
        displayName: hello.displayName,
        mode: 'serial',
        firmwareVersion: hello.firmwareVersion,
        capabilities: hello.capabilities,
      });
      this.state = 'connected';
      return device;
    } catch (error) {
      this.state = 'error';
      throw error;
    }
  }

  async disconnect(): Promise<void> {
    this.state = 'disconnected';
    await invoke('disconnect_uno');
  }

  getConnectionState(): ConnectionState {
    return this.state;
  }

  async ping(): Promise<void> {
    try {
      await invoke('ping_uno');
    } catch (error) {
      if (this.state === 'connected') this.state = 'error';
      throw error;
    }
  }

  async getStatus(): Promise<GenerationStatus> {
    return this.command('status_uno');
  }

  private async command(
    name: string,
    args?: Record<string, unknown>,
  ): Promise<GenerationStatus> {
    if (this.state !== 'connected') throw new Error('Arduino desconectado');
    try {
      return GenerationStatusSchema.parse(await invoke(name, args));
    } catch (error) {
      if (!String(error).startsWith('Arduino:')) this.state = 'error';
      throw error;
    }
  }

  async loadProfile(profile: BenchProfile): Promise<void> {
    const validated = parseBenchProfile(profile);
    await this.command('load_uno_profile', {
      payload: {
        profileId: validated.id,
        rpmRange: validated.rpmRange,
        signalProfile: toUnoSignalProfile(validated.signalProfile),
      },
    });
  }

  async setRpm(rpm: number): Promise<void> {
    if (!Number.isInteger(rpm) || rpm < 100 || rpm > 1000)
      throw new RangeError('RPM fuera del rango 100–1000 del Uno');
    await this.command('set_uno_rpm', { rpm });
  }

  async startGeneration(): Promise<void> {
    await this.command('start_uno_generation');
  }

  async stopGeneration(): Promise<void> {
    await this.command('stop_uno_generation');
  }
}
