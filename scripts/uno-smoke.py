"""USB serial smoke test for the authorized ECU Bench Uno firmware.

Default mode exercises the onboard LED and protocol only. The optional output
test toggles D8/D9 and must only be used with the board isolated from an ECU.
"""

import argparse
import json
import time

import serial
from serial.tools import list_ports


def request(link: serial.Serial, request_id: str, command: str, payload: dict) -> dict:
    frame = {
        "protocolVersion": 1,
        "requestId": request_id,
        "command": command,
        "payload": payload,
    }
    encoded = (json.dumps(frame, separators=(",", ":")) + "\n").encode("ascii")
    assert len(encoded) <= 512
    link.write(encoded)
    raw = link.readline()
    if not raw:
        raise RuntimeError(f"No response to {command}")
    response = json.loads(raw)
    if response.get("requestId") != request_id or response.get("protocolVersion") != 1:
        raise RuntimeError(f"Response correlation failed: {response}")
    return response


def ok(link: serial.Serial, request_id: str, command: str, payload: dict) -> dict:
    response = request(link, request_id, command, payload)
    if response.get("status") != "ok":
        raise RuntimeError(f"{command} failed: {response}")
    return response["data"]


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--port", default="COM3")
    parser.add_argument("--exercise-outputs", action="store_true")
    args = parser.parse_args()

    port = next((item for item in list_ports.comports() if item.device.upper() == args.port.upper()), None)
    if port is None or (port.vid, port.pid) != (0x2341, 0x0043):
        raise SystemExit(f"Expected authorized Uno VID 2341/PID 0043 at {args.port}")
    print(f"Found {port.device}: VID={port.vid:04X} PID={port.pid:04X}")

    with serial.Serial(args.port, 115200, timeout=2, write_timeout=2) as link:
        time.sleep(2.2)  # The Uno bootloader resets after opening the port.
        link.reset_input_buffer()
        hello = ok(link, "smoke-1", "hello", {})
        if hello["deviceId"] != "ecu-bench-uno" or hello["protocolVersion"] != 1:
            raise RuntimeError(f"Unexpected firmware identity: {hello}")
        print("Handshake OK; built-in LED should now be ON")
        print(f"Capabilities: {hello['capabilities']}")
        for index in range(4):
            time.sleep(0.5)
            ok(link, f"keepalive-{index}", "ping", {})

        payload = {
            "profileId": "synthetic-ckp-cmp-8-1",
            "rpmRange": {"minimum": 100, "maximum": 1000},
            "signalProfile": {
                "ckp": {"slotsPerRevolution": 8, "missingSlotIndices": [7], "polarity": "active-high"},
                "cmp": {"cycleRevolutions": 2, "highSlotIndices": [2], "polarity": "active-high"},
            },
        }
        assert ok(link, "smoke-2", "load_signal_profile", payload)["state"] == "profile-loaded"
        assert ok(link, "smoke-3", "set_rpm", {"rpm": 600})["requestedRpm"] == 600
        print("Profile and RPM configuration OK; D8/D9 are still inactive")

        if args.exercise_outputs:
            assert ok(link, "smoke-4", "start_generation", {})["state"] == "running"
            time.sleep(0.5)
            assert ok(link, "smoke-5", "stop_generation", {})["state"] == "profile-loaded"
            print("CKP/CMP start and stop commands OK; physical timing requires instruments")

        time.sleep(2.3)
        timed_out = request(link, "smoke-timeout", "get_status", {})
        if timed_out.get("status") != "error" or timed_out["error"]["code"] != "INVALID_STATE":
            raise RuntimeError(f"Session did not expire: {timed_out}")
        print("Session timeout OK; built-in LED should now be OFF")
        ok(link, "smoke-reconnect", "hello", {})
        closed = ok(link, "smoke-close", "close_session", {})
        if closed["state"] != "idle":
            raise RuntimeError(f"Session did not close: {closed}")
        print("Explicit close OK; built-in LED should now be OFF immediately")


if __name__ == "__main__":
    main()
