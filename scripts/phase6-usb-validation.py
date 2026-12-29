"""Validate Uno command states at RPM limits; USB replies are not waveform measurements."""

import argparse
import json
import time
from datetime import datetime, timezone
from pathlib import Path

import serial
from serial.tools import list_ports


ROOT = Path(__file__).resolve().parents[1]
PROFILE_PATH = ROOT / "packages/vehicle-profiles/profiles/synthetic-ckp-cmp.json"
EVIDENCE_DIR = ROOT / "docs/evidence"


class Session:
    def __init__(self, port_name: str):
        self.link = serial.Serial(port_name, 115200, timeout=1, write_timeout=1)
        self.sequence = 0
        time.sleep(2.2)  # Opening the Uno serial bridge resets its bootloader.
        self.link.reset_input_buffer()

    def close(self):
        self.link.close()

    def send(self, command: str, payload: dict | None = None) -> dict:
        self.sequence += 1
        request_id = f"phase6-{self.sequence}"
        frame = {
            "protocolVersion": 1,
            "requestId": request_id,
            "command": command,
            "payload": payload or {},
        }
        encoded = (json.dumps(frame, separators=(",", ":")) + "\n").encode("ascii")
        if len(encoded) > 512:
            raise RuntimeError("Request exceeds the protocol limit")
        self.link.write(encoded)
        raw = self.link.readline()
        if not raw:
            raise RuntimeError(f"No response to {command}")
        response = json.loads(raw)
        if response.get("requestId") != request_id or response.get("protocolVersion") != 1:
            raise RuntimeError(f"Response correlation failed: {response}")
        return response

    def ok(self, command: str, payload: dict | None = None) -> dict:
        response = self.send(command, payload)
        if response.get("status") != "ok":
            raise RuntimeError(f"{command}: {response}")
        return response["data"]


def expect_state(session: Session, state: str) -> dict:
    status = session.ok("get_status")
    if status["state"] != state:
        raise RuntimeError(f"Expected {state}, received {status}")
    return status


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--port", default="COM3")
    args = parser.parse_args()
    candidate = next(
        (port for port in list_ports.comports() if port.device.upper() == args.port.upper()),
        None,
    )
    if candidate is None or (candidate.vid, candidate.pid) != (0x2341, 0x0043):
        raise SystemExit("The authorized Uno VID 2341/PID 0043 is not available")

    profile = json.loads(PROFILE_PATH.read_text(encoding="utf-8"))
    profile_payload = {
        "profileId": profile["id"],
        "rpmRange": profile["rpmRange"],
        "signalProfile": profile["signalProfile"],
    }
    evidence = {
        "kind": "usb-command-validation-not-pin-measurement",
        "startedAtUtc": datetime.now(timezone.utc).isoformat(),
        "port": candidate.device,
        "vid": candidate.vid,
        "pid": candidate.pid,
        "profileId": profile["id"],
        "checks": [],
    }
    session = Session(candidate.device)
    try:
        hello = session.ok("hello")
        if hello["deviceId"] != "ecu-bench-uno" or hello["protocolVersion"] != 1:
            raise RuntimeError(f"Unexpected firmware: {hello}")
        evidence["firmwareVersion"] = hello["firmwareVersion"]
        expect_state(session, "idle")
        session.ok("load_signal_profile", profile_payload)

        for rpm in (100, 600, 1000):
            configured = session.ok("set_rpm", {"rpm": rpm})
            if configured["requestedRpm"] != rpm:
                raise RuntimeError(f"RPM not accepted: {configured}")
            started = session.ok("start_generation")
            if started["state"] != "running":
                raise RuntimeError(f"Start not confirmed: {started}")
            # At 100 RPM, 1.3 s spans a full two-revolution ideal cycle.
            time.sleep(1.3 if rpm == 100 else 0.25)
            running = expect_state(session, "running")
            stopped = session.ok("stop_generation")
            if stopped["state"] != "profile-loaded":
                raise RuntimeError(f"Stop not confirmed: {stopped}")
            evidence["checks"].append(
                {"check": "rpm-start-stop", "requestedRpm": rpm, "runningStatus": running,
                 "stoppedStatus": stopped, "result": "pass"}
            )

        session.ok("set_rpm", {"rpm": 600})
        session.ok("start_generation")
        time.sleep(2.35)  # Beyond firmware's two-second keepalive timeout.
        expired = session.send("get_status")
        if expired.get("status") != "error" or expired["error"]["code"] != "INVALID_STATE":
            raise RuntimeError(f"Session did not expire: {expired}")
        evidence["checks"].append(
            {"check": "running-session-timeout", "response": expired, "result": "pass"}
        )
        session.ok("hello")
        expect_state(session, "idle")

        session.ok("load_signal_profile", profile_payload)
        session.ok("set_rpm", {"rpm": 600})
        session.ok("start_generation")
        session.close()  # Close without stop to exercise lost-host handling.
        time.sleep(2.4)
        session = Session(candidate.device)
        session.ok("hello")
        restarted = expect_state(session, "idle")
        evidence["checks"].append(
            {"check": "port-close-reopen", "statusAfterReopen": restarted, "result": "pass"}
        )
        closed = session.ok("close_session")
        if closed["state"] != "idle":
            raise RuntimeError(f"Close did not return idle: {closed}")
        evidence["checks"].append(
            {"check": "explicit-close", "status": closed, "result": "pass"}
        )
        evidence["result"] = "pass"
    finally:
        if session.link.is_open:
            try:
                session.ok("stop_generation")
                session.ok("close_session")
            except (serial.SerialException, RuntimeError, KeyError, ValueError):
                pass  # Firmware timeout remains the fallback if the port is lost.
            session.close()
        evidence["finishedAtUtc"] = datetime.now(timezone.utc).isoformat()
        EVIDENCE_DIR.mkdir(parents=True, exist_ok=True)
        output = EVIDENCE_DIR / f"phase6-usb-{datetime.now(timezone.utc):%Y%m%d-%H%M%S}.json"
        output.write_text(json.dumps(evidence, indent=2) + "\n", encoding="utf-8")
        print(output)
        print(evidence.get("result", "incomplete"))


if __name__ == "__main__":
    main()
