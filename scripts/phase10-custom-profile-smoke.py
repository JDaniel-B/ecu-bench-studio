"""Validate firmware 0.4 editable profiles and optionally exercise isolated outputs."""

import argparse
import json
import time
from datetime import datetime, timezone
from pathlib import Path

import serial
from serial.tools import list_ports


ROOT = Path(__file__).resolve().parents[1]
EVIDENCE_DIR = ROOT / "docs/evidence"
PORT = "COM3"


def encode_bits(units: int, active: set[int]) -> str:
    encoded = []
    for start in range(0, units, 4):
        nibble = sum(1 << bit for bit in range(4) if start + bit in active)
        encoded.append(f"{nibble:x}")
    return "".join(encoded)


def send(link: serial.Serial, sequence: int, command: str, payload: dict) -> dict:
    request_id = f"phase10-{sequence}"
    frame = {
        "protocolVersion": 1,
        "requestId": request_id,
        "command": command,
        "payload": payload,
    }
    encoded = (json.dumps(frame, separators=(",", ":")) + "\n").encode()
    if len(encoded) > 512:
        raise RuntimeError("Frame exceeds the firmware limit")
    link.write(encoded)
    response = json.loads(link.readline())
    if response.get("requestId") != request_id or response.get("status") != "ok":
        raise RuntimeError(f"Command failed: {response}")
    return response["data"]


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--port", default=PORT)
    parser.add_argument("--infiniti", action="store_true")
    parser.add_argument("--exercise-outputs", action="store_true")
    args = parser.parse_args()
    port_name = args.port.upper()
    port = next(
        (item for item in list_ports.comports() if item.device.upper() == port_name),
        None,
    )
    if port is None or (port.vid, port.pid) != (0x2341, 0x0043):
        raise SystemExit(f"Authorized Uno not found on {port_name}")
    evidence = {
        "kind": "usb-custom-profile-validation-not-pin-measurement",
        "startedAtUtc": datetime.now(timezone.utc).isoformat(),
        "port": port_name,
        "outputsStarted": False,
    }
    sequence = 0
    with serial.Serial(port_name, 115200, timeout=1, write_timeout=1) as link:
        time.sleep(2.2)
        link.reset_input_buffer()

        def request(command: str, payload: dict | None = None) -> dict:
            nonlocal sequence
            sequence += 1
            return send(link, sequence, command, payload or {})

        try:
            hello = request("hello")
            if hello["firmwareVersion"] != "0.4.0":
                raise RuntimeError(f"Unexpected firmware: {hello}")
            if hello["capabilities"].get("cmpChannelCount") != 2:
                raise RuntimeError(f"Missing CMP B capability: {hello}")
            profile = {
                "profileId": "custom-usb-smoke",
                "rpmRange": {"minimum": 100, "maximum": 1000},
                "signalProfile": {
                    "kind": "bitset-v1",
                    "cycleUnits": 8,
                    "cycleRevolutions": 2,
                    "ckpPulse": True,
                    "ckpBits": "f3",
                    "cmpABits": "60",
                    "cmpBBits": "03",
                },
            }
            if args.infiniti:
                source = json.loads(
                    (
                        ROOT
                        / "packages/vehicle-profiles/profiles/infiniti-fx35-pbib3459e-reference.json"
                    ).read_text(encoding="utf-8-sig")
                )
                signal = source["signalProfile"]
                units = signal["cycleUnits"]
                inactive = set(signal["ckpInactiveUnitIndices"])
                ckp = set(range(units)) - inactive
                cmp_a = set()
                for start, end in signal["cmpChannels"][0]["highRanges"]:
                    cmp_a.update(range(start, end))
                profile = {
                    "profileId": source["id"],
                    "rpmRange": source["rpmRange"],
                    "signalProfile": {
                        "kind": "bitset-v1",
                        "cycleUnits": units,
                        "cycleRevolutions": signal["cycleRevolutions"],
                        "ckpPulse": True,
                        "ckpBits": encode_bits(units, ckp),
                        "cmpABits": encode_bits(units, cmp_a),
                        "cmpBBits": encode_bits(units, set()),
                    },
                }
            loaded = request("load_signal_profile", profile)
            configured = request("set_rpm", {"rpm": 600})
            status = request("get_status")
            if loaded["profileId"] != profile["profileId"]:
                raise RuntimeError(f"Wrong loaded profile: {loaded}")
            if configured["requestedRpm"] != 600 or status["state"] != "profile-loaded":
                raise RuntimeError(f"Wrong configured state: {configured}, {status}")
            if args.exercise_outputs:
                started = request("start_generation")
                if started["state"] != "running":
                    raise RuntimeError(f"Start failed: {started}")
                evidence["outputsStarted"] = True
                time.sleep(0.5)
                stopped = request("stop_generation")
                if stopped["state"] != "profile-loaded":
                    raise RuntimeError(f"Stop failed: {stopped}")
                evidence["started"] = started
                evidence["stopped"] = stopped
            closed = request("close_session")
            if closed["state"] != "idle":
                raise RuntimeError(f"Close failed: {closed}")
            evidence.update(
                firmwareVersion=hello["firmwareVersion"],
                capabilities=hello["capabilities"],
                loaded=loaded,
                configured=configured,
                finalStatus=closed,
                result="pass",
            )
        finally:
            evidence["finishedAtUtc"] = datetime.now(timezone.utc).isoformat()
            EVIDENCE_DIR.mkdir(parents=True, exist_ok=True)
            output = EVIDENCE_DIR / (
                f"phase10-custom-profile-{datetime.now(timezone.utc):%Y%m%d-%H%M%S}.json"
            )
            output.write_text(json.dumps(evidence, indent=2) + "\n", encoding="utf-8")
            print(output)
            print(evidence.get("result", "incomplete"))


if __name__ == "__main__":
    main()
