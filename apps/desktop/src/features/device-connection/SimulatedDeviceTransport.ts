import {
  checkProfileCompatibility,
  type BenchDevice,
  type BenchProfile,
  type ConnectionState,
  type GenerationStatus,
  type SignalGeneratorTransport,
} from '@ecu-bench/bench-domain';
import {
  decodeResponseLine,
  DEFAULT_TIMEOUT_MS,
  encodeRequest,
  parseResponseData,
  ProtocolError,
  PROTOCOL_VERSION,
  type CommandName,
  type ProtocolRequest,
  type ResponseDataMap,
} from '@ecu-bench/device-protocol';
import { SimulatedController } from './SimulatedController';

export type SimulatorFault = 'timeout' | 'disconnect' | 'error';

export class SimulatedDeviceTransport implements SignalGeneratorTransport {
  private state: ConnectionState = 'disconnected';
  private device: BenchDevice | null = null;
  private controller = new SimulatedController();
  private sequence = 0;
  private nextFault: SimulatorFault | null = null;

  constructor(private readonly timeoutMs = DEFAULT_TIMEOUT_MS) {}

  injectNextFault(fault: SimulatorFault): void {
    this.nextFault = fault;
  }

  async connect(): Promise<BenchDevice> {
    if (this.state === 'connected' && this.device) return this.device;
    this.state = 'connecting';
    try {
      const hello = await this.request('hello', {});
      this.device = {
        id: hello.deviceId,
        displayName: hello.displayName,
        mode: 'simulated',
        firmwareVersion: hello.firmwareVersion,
        capabilities: hello.capabilities,
      };
      this.state = 'connected';
      return this.device;
    } catch (error) {
      this.fail();
      throw error;
    }
  }

  async disconnect(): Promise<void> {
    this.controller.reset();
    this.device = null;
    this.state = 'disconnected';
  }

  getConnectionState(): ConnectionState {
    return this.state;
  }

  async loadProfile(profile: BenchProfile): Promise<void> {
    const device = this.requireDevice();
    const result = checkProfileCompatibility(profile, device.capabilities);
    if (!result.compatible)
      throw new ProtocolError(
        'CAPABILITY_UNAVAILABLE',
        result.issues.join(', '),
      );
    await this.request('load_signal_profile', {
      profileId: profile.id,
      rpmRange: profile.rpmRange,
      signalProfile: profile.signalProfile,
    });
  }

  async setRpm(rpm: number): Promise<void> {
    this.requireDevice();
    await this.request('set_rpm', { rpm });
  }

  async startGeneration(): Promise<void> {
    this.requireDevice();
    await this.request('start_generation', {});
  }

  async stopGeneration(): Promise<void> {
    this.requireDevice();
    await this.request('stop_generation', {});
  }

  async getStatus(): Promise<GenerationStatus> {
    this.requireDevice();
    return this.request('get_status', {});
  }

  private requireDevice(): BenchDevice {
    if (this.state !== 'connected' || !this.device)
      throw new ProtocolError('DISCONNECTED', 'Simulator is disconnected');
    return this.device;
  }

  private fail(): void {
    this.controller.reset();
    this.device = null;
    this.state = 'error';
  }

  private async request<C extends CommandName>(
    command: C,
    payload: Extract<ProtocolRequest, { command: C }>['payload'],
  ): Promise<ResponseDataMap[C]> {
    const requestId = `sim-${++this.sequence}`;
    const line = encodeRequest({
      protocolVersion: PROTOCOL_VERSION,
      requestId,
      command,
      payload,
    } as ProtocolRequest);
    const fault = this.nextFault;
    this.nextFault = null;
    if (fault === 'timeout') {
      await new Promise((resolve) => setTimeout(resolve, this.timeoutMs));
      this.fail();
      throw new ProtocolError('TIMEOUT', 'Simulator did not respond in time');
    }
    if (fault === 'disconnect') {
      await this.disconnect();
      throw new ProtocolError(
        'DISCONNECTED',
        'Simulator disconnected during request',
      );
    }
    if (fault === 'error') {
      this.fail();
      throw new ProtocolError('INTERNAL_ERROR', 'Simulated device error');
    }
    const response = decodeResponseLine(this.controller.handleLine(line));
    if (response.requestId !== requestId) {
      this.fail();
      throw new ProtocolError(
        'REQUEST_ID_MISMATCH',
        'Response request ID does not match',
      );
    }
    if (response.status === 'error')
      throw new ProtocolError(response.error.code, response.error.message);
    return parseResponseData(command, response.data);
  }
}
