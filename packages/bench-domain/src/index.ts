export type ConnectionState = 'disconnected' | 'connected';

export interface BenchDevice {
  id: string;
  displayName: string;
  mode: 'simulated';
}

export interface DeviceTransport {
  connect(): Promise<BenchDevice>;
  disconnect(): Promise<void>;
  getConnectionState(): ConnectionState;
}
