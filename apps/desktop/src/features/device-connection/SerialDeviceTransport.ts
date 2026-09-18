import {
  BenchDeviceSchema,
  GenerationStatusSchema,
  type BenchDevice,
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

export async function listUnoPorts(): Promise<PortCandidate[]> {
  return invoke<PortCandidate[]>('list_uno_ports');
}

/** Phase 4 hardware check: only handshake, status and session LED are exposed. */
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
    try {
      return GenerationStatusSchema.parse(await invoke('status_uno'));
    } catch (error) {
      this.state = 'error';
      throw error;
    }
  }

  async loadProfile(): Promise<void> {
    throw new Error(
      'La generación física se habilitará después de la prueba eléctrica',
    );
  }

  async setRpm(): Promise<void> {
    throw new Error(
      'La generación física se habilitará después de la prueba eléctrica',
    );
  }

  async startGeneration(): Promise<void> {
    throw new Error(
      'La generación física se habilitará después de la prueba eléctrica',
    );
  }

  async stopGeneration(): Promise<void> {
    throw new Error(
      'La generación física se habilitará después de la prueba eléctrica',
    );
  }
}
