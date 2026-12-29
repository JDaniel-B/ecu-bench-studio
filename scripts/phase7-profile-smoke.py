"""Exercise all supported bench patterns over USB without claiming pin measurements."""

import json
import time
from datetime import datetime, timezone
from pathlib import Path

import serial
from serial.tools import list_ports


ROOT = Path(__file__).resolve().parents[1]
PROFILE_DIR = ROOT / "packages/vehicle-profiles/profiles"
EVIDENCE_DIR = ROOT / "docs/evidence"
PORT = "COM3"


def send(link: serial.Serial, sequence: int, command: str, payload: dict) -> dict:
    request_id = f"phase7-{sequence}"
    frame = {
        "protocolVersion": 1,
        "requestId": request_id,
        "command": command,
        "payload": payload,
    }
    encoded = (json.dumps(frame, separators=(",", ":")) + "\n").encode("utf-8")
    if len(encoded) > 512:
        raise RuntimeError(f"{command} exceeds 512-byte frame limit")
    link.write(encoded)
    raw = link.readline()
    if not raw:
        raise RuntimeError(f"No response to {command}")
    response = json.loads(raw)
    if response.get("requestId") != request_id or response.get("protocolVersion") != 1:
        raise RuntimeError(f"Mismatched response: {response}")
    return response


def main() -> None:
    port = next((item for item in list_ports.comports() if item.device.upper() == PORT), None)
    if port is None or (port.vid, port.pid) != (0x2341, 0x0043):
        raise SystemExit("Authorized Uno not found on COM3")
    evidence = {
        "kind": "usb-command-validation-not-pin-measurement",
        "startedAtUtc": datetime.now(timezone.utc).isoformat(),
        "port": PORT,
        "checks": [],
    }
    sequence = 0

    with serial.Serial(PORT, 115200, timeout=1, write_timeout=1) as link:
        time.sleep(2.2)
        link.reset_input_buffer()

        def ok(command: str, payload: dict | None = None) -> dict:
            nonlocal sequence
            sequence += 1
            response = send(link, sequence, command, payload or {})
            if response.get("status") != "ok":
                raise RuntimeError(f"{command} failed: {response}")
            return response["data"]

        try:
            hello = ok("hello")
            if hello["deviceId"] != "ecu-bench-uno" or hello["firmwareVersion"] != "0.2.0":
                raise RuntimeError(f"Unexpected firmware: {hello}")
            evidence["firmwareVersion"] = hello["firmwareVersion"]
            for name in (
                "synthetic-ckp-cmp.json",
                "aveo-sketch-example.json",
                "g4js-sketch-example.json",
            ):
                profile = json.loads((PROFILE_DIR / name).read_text(encoding="utf-8"))
                payload = {
                    "profileId": profile["id"],
                    "rpmRange": profile["rpmRange"],
                    "signalProfile": profile["signalProfile"],
                }
                loaded = ok("load_signal_profile", payload)
                if loaded["state"] != "profile-loaded" or loaded["profileId"] != profile["id"]:
                    raise RuntimeError(f"Profile load mismatch: {loaded}")
                for rpm in (100, 600, 1000):
                    configured = ok("set_rpm", {"rpm": rpm})
                    started = ok("start_generation")
                    time.sleep(0.12)
                    running = ok("get_status")
                    stopped = ok("stop_generation")
                    if configured["requestedRpm"] != rpm or started["state"] != "running" or running["state"] != "running" or stopped["state"] != "profile-loaded":
                        raise RuntimeError(f"State mismatch for {profile['id']} at {rpm} RPM")
                    evidence["checks"].append({
                        "profileId": profile["id"], "rpm": rpm,
                        "configured": configured, "running": running,
                        "stopped": stopped, "result": "pass",
                    })
            # The last loaded profile is G4JS; exercise an RPM change while active.
            ok("set_rpm", {"rpm": 600})
            ok("start_generation")
            changed = ok("set_rpm", {"rpm": 900})
            observed = ok("get_status")
            stopped = ok("stop_generation")
            if changed["requestedRpm"] != 900 or observed["state"] != "running" or observed["requestedRpm"] != 900 or stopped["state"] != "profile-loaded":
                raise RuntimeError("Live RPM change was not accepted")
            evidence["checks"].append({
                "check": "rpm-change-while-running", "profileId": "g4js-sketch-example",
                "fromRpm": 600, "toRpm": 900, "runningStatus": observed,
                "stoppedStatus": stopped, "result": "pass",
            })
            closed = ok("close_session")
            if closed["state"] != "idle":
                raise RuntimeError(f"Close failed: {closed}")
            evidence["result"] = "pass"
        finally:
            try:
                ok("stop_generation")
                ok("close_session")
            except (serial.SerialException, RuntimeError, KeyError, ValueError):
                pass
            evidence["finishedAtUtc"] = datetime.now(timezone.utc).isoformat()
            EVIDENCE_DIR.mkdir(parents=True, exist_ok=True)
            output = EVIDENCE_DIR / f"phase7-profiles-{datetime.now(timezone.utc):%Y%m%d-%H%M%S}.json"
            output.write_text(json.dumps(evidence, indent=2) + "\n", encoding="utf-8")
            print(output)
            print(evidence.get("result", "incomplete"))


if __name__ == "__main__":
    main()
