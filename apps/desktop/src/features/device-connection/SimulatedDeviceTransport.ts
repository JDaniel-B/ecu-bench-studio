import type {
  BenchDevice,
  ConnectionState,
  DeviceTransport,
} from '@ecu-bench/bench-domain';

const simulatedDevice: BenchDevice = {
  id: 'signal-lab-simulator',
  displayName: 'SignalLab Simulator',
  mode: 'simulated',
  capabilities: {
    ckpGenerator: false,
    cmpGenerator: false,
  },
};

export class SimulatedDeviceTransport implements DeviceTransport {
  private state: ConnectionState = 'disconnected';

  async connect(): Promise<BenchDevice> {
    this.state = 'connected';
    return simulatedDevice;
  }

  async disconnect(): Promise<void> {
    this.state = 'disconnected';
  }

  getConnectionState(): ConnectionState {
    return this.state;
  }
}
