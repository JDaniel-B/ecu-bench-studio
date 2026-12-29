import {
  type DeviceCapabilities,
  type GenerationStatus,
} from '@ecu-bench/bench-domain';
import {
  bestEffortRequestId,
  decodeRequestLine,
  encodeResponse,
  ProtocolError,
  PROTOCOL_VERSION,
  type ProtocolErrorCode,
  type ProtocolRequest,
  type ProtocolResponse,
} from '@ecu-bench/device-protocol';

export const simulatedCapabilities: DeviceCapabilities = {
  ckpGenerator: true,
  cmpGenerator: true,
  cmpChannelCount: 2,
  supportedRpmRange: { minimum: 100, maximum: 5000 },
};

const deviceInfo = {
  deviceId: 'signal-lab-simulator',
  displayName: 'SignalLab Simulator',
  firmwareVersion: 'simulator-1.0.0',
};

type LoadedProfile = Extract<
  ProtocolRequest,
  { command: 'load_signal_profile' }
>['payload'];

export class SimulatedController {
  private profile: LoadedProfile | null = null;
  private rpm: number | null = null;
  private running = false;
  private cached = new Map<string, { request: string; response: string }>();

  reset(): void {
    this.profile = null;
    this.rpm = null;
    this.running = false;
    this.cached.clear();
  }

  getStatus(): GenerationStatus {
    return {
      state: this.running
        ? 'running'
        : this.profile
          ? 'profile-loaded'
          : 'idle',
      profileId: this.profile?.profileId ?? null,
      requestedRpm: this.rpm,
    };
  }

  handleLine(line: string): string {
    let request: ProtocolRequest;
    try {
      request = decodeRequestLine(line);
    } catch (error) {
      const protocolError =
        error instanceof ProtocolError
          ? error
          : new ProtocolError('INTERNAL_ERROR', 'Unexpected protocol error');
      return this.failure(
        bestEffortRequestId(line),
        protocolError.code,
        protocolError.message,
      );
    }

    const previous = this.cached.get(request.requestId);
    if (previous) {
      return previous.request === line
        ? previous.response
        : this.failure(
            request.requestId,
            'DUPLICATE_REQUEST',
            'Request ID was already used',
          );
    }

    let response: string;
    try {
      response = encodeResponse({
        protocolVersion: PROTOCOL_VERSION,
        requestId: request.requestId,
        status: 'ok',
        data: this.dispatch(request),
      });
    } catch (error) {
      const protocolError =
        error instanceof ProtocolError
          ? error
          : new ProtocolError('INTERNAL_ERROR', 'Simulator command failed');
      response = this.failure(
        request.requestId,
        protocolError.code,
        protocolError.message,
      );
    }
    if (this.cached.size >= 64)
      this.cached.delete(this.cached.keys().next().value!);
    this.cached.set(request.requestId, { request: line, response });
    return response;
  }

  private failure(
    requestId: string,
    code: ProtocolErrorCode,
    message: string,
  ): string {
    const response: ProtocolResponse = {
      protocolVersion: PROTOCOL_VERSION,
      requestId,
      status: 'error',
      error: { code, message },
    };
    return encodeResponse(response);
  }

  private dispatch(request: ProtocolRequest): unknown {
    switch (request.command) {
      case 'hello':
        return {
          ...deviceInfo,
          protocolVersion: PROTOCOL_VERSION,
          capabilities: simulatedCapabilities,
        };
      case 'get_device_info':
        return deviceInfo;
      case 'get_capabilities':
        return simulatedCapabilities;
      case 'ping':
        return { alive: true };
      case 'get_status':
        return this.getStatus();
      case 'load_signal_profile': {
        if (this.running)
          throw new ProtocolError(
            'INVALID_STATE',
            'Stop generation before loading a profile',
          );
        const range = request.payload.rpmRange;
        const supported = simulatedCapabilities.supportedRpmRange!;
        if (
          range.minimum < supported.minimum ||
          range.maximum > supported.maximum
        ) {
          throw new ProtocolError(
            'CAPABILITY_UNAVAILABLE',
            'Profile RPM range is not supported',
          );
        }
        this.profile = request.payload;
        this.rpm = null;
        return this.getStatus();
      }
      case 'set_rpm': {
        if (!this.profile)
          throw new ProtocolError('INVALID_STATE', 'Load a profile first');
        const { minimum, maximum } = this.profile.rpmRange;
        if (request.payload.rpm < minimum || request.payload.rpm > maximum) {
          throw new ProtocolError(
            'INVALID_RPM',
            `RPM must be between ${minimum} and ${maximum}`,
          );
        }
        this.rpm = request.payload.rpm;
        return this.getStatus();
      }
      case 'start_generation':
        if (!this.profile || this.rpm === null)
          throw new ProtocolError(
            'INVALID_STATE',
            'Load a profile and set RPM first',
          );
        this.running = true;
        return this.getStatus();
      case 'stop_generation':
        this.running = false;
        return this.getStatus();
      case 'close_session':
        this.reset();
        return this.getStatus();
    }
  }
}
