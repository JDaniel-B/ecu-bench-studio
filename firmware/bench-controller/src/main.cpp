#include <Arduino.h>
#include <ArduinoJson.h>
#include <avr/wdt.h>

#include "SignalEngine.h"

namespace {
constexpr uint32_t SESSION_TIMEOUT_MS = 2000;
char input[512];
uint16_t inputLength = 0;
bool overlong = false;
bool sessionActive = false;
bool profileLoaded = false;
bool faulted = false;
uint16_t requestedRpm = 0;
uint16_t profileMinRpm = 0;
uint16_t profileMaxRpm = 0;
char profileId[65] = {};
uint32_t lastContactMs = 0;

void safeStop(bool error) {
  SignalEngine::stop();
  digitalWrite(LED_BUILTIN, LOW);
  sessionActive = false;
  profileLoaded = false;
  requestedRpm = 0;
  profileId[0] = '\0';
  faulted = error;
}

bool validId(const char* id) {
  if (!id) return false;
  const size_t length = strlen(id);
  if (length == 0 || length > 64) return false;
  for (size_t index = 0; index < length; ++index) {
    const char ch = id[index];
    if (!((ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') ||
          (ch >= '0' && ch <= '9') || ch == '.' || ch == '_' || ch == '-')) return false;
  }
  return true;
}

void responsePrefix(const char* id) {
  Serial.print(F("{\"protocolVersion\":1,\"requestId\":\""));
  Serial.print(id);
  Serial.print(F("\","));
}

void sendError(const char* id, const __FlashStringHelper* code,
               const __FlashStringHelper* message) {
  responsePrefix(id);
  Serial.print(F("\"status\":\"error\",\"error\":{\"code\":\""));
  Serial.print(code);
  Serial.print(F("\",\"message\":\""));
  Serial.print(message);
  Serial.println(F("\"}}"));
}

void sendStatus(const char* id) {
  responsePrefix(id);
  Serial.print(F("\"status\":\"ok\",\"data\":{\"state\":\""));
  Serial.print(faulted ? F("error") : SignalEngine::running() ? F("running")
                        : profileLoaded ? F("profile-loaded") : F("idle"));
  Serial.print(F("\",\"profileId\":"));
  if (profileLoaded) {
    Serial.print('"');
    Serial.print(profileId);
    Serial.print('"');
  } else {
    Serial.print(F("null"));
  }
  Serial.print(F(",\"requestedRpm\":"));
  if (requestedRpm) Serial.print(requestedRpm);
  else Serial.print(F("null"));
  Serial.println(F("}}"));
}

void sendInfo(const char* id, bool hello) {
  responsePrefix(id);
  Serial.print(F("\"status\":\"ok\",\"data\":{\"deviceId\":\"ecu-bench-uno\",\"displayName\":\"ECU Bench Uno\",\"firmwareVersion\":\"0.1.0\""));
  if (hello) {
    Serial.print(F(",\"protocolVersion\":1,\"capabilities\":{\"ckpGenerator\":true,\"cmpGenerator\":true,\"supportedRpmRange\":{\"minimum\":100,\"maximum\":1000}}"));
  }
  Serial.println(F("}}"));
}

void sendCapabilities(const char* id) {
  responsePrefix(id);
  Serial.println(F("\"status\":\"ok\",\"data\":{\"ckpGenerator\":true,\"cmpGenerator\":true,\"supportedRpmRange\":{\"minimum\":100,\"maximum\":1000}}}"));
}

bool integerInRange(JsonVariantConst value, int minimum, int maximum) {
  return value.is<int>() && value.as<int>() >= minimum && value.as<int>() <= maximum;
}

bool loadProfile(JsonObjectConst payload) {
  if (payload.size() != 3 || !payload["profileId"].is<const char*>() ||
      !payload["rpmRange"].is<JsonObjectConst>() ||
      !payload["signalProfile"].is<JsonObjectConst>()) return false;
  const char* id = payload["profileId"];
  if (!validId(id)) return false;
  JsonObjectConst range = payload["rpmRange"];
  if (range.size() != 2 || !integerInRange(range["minimum"], 100, 1000) ||
      !integerInRange(range["maximum"], 100, 1000)) return false;
  const uint16_t minimum = range["minimum"];
  const uint16_t maximum = range["maximum"];
  if (minimum > maximum) return false;

  JsonObjectConst signal = payload["signalProfile"];
  if (signal.size() != 2 || !signal["ckp"].is<JsonObjectConst>() ||
      !signal["cmp"].is<JsonObjectConst>()) return false;
  JsonObjectConst ckp = signal["ckp"];
  JsonObjectConst cmp = signal["cmp"];
  if (ckp.size() != 3 || cmp.size() != 3 ||
      !integerInRange(ckp["slotsPerRevolution"], 2, SignalConfig::MAX_SLOTS) ||
      !ckp["missingSlotIndices"].is<JsonArrayConst>() ||
      !cmp["highSlotIndices"].is<JsonArrayConst>() ||
      !integerInRange(cmp["cycleRevolutions"], 2, 2) ||
      strcmp(ckp["polarity"] | "", "active-high") != 0 ||
      strcmp(cmp["polarity"] | "", "active-high") != 0) return false;

  SignalConfig config;
  config.slotsPerRevolution = ckp["slotsPerRevolution"];
  JsonArrayConst missing = ckp["missingSlotIndices"];
  if (missing.size() >= config.slotsPerRevolution) return false;
  for (JsonVariantConst value : missing) {
    if (!integerInRange(value, 0, config.slotsPerRevolution - 1)) return false;
    const uint8_t index = value.as<uint8_t>();
    const uint8_t mask = _BV(index % 8);
    if (config.missing[index / 8] & mask) return false;
    config.missing[index / 8] |= mask;
  }
  JsonArrayConst highs = cmp["highSlotIndices"];
  if (highs.size() == 0) return false;
  for (JsonVariantConst value : highs) {
    if (!integerInRange(value, 0, config.slotsPerRevolution * 2 - 1)) return false;
    const uint8_t index = value.as<uint8_t>();
    const uint8_t mask = _BV(index % 8);
    if (config.cmpHigh[index / 8] & mask) return false;
    config.cmpHigh[index / 8] |= mask;
  }

  SignalEngine::configure(config);
  strcpy(profileId, id);
  profileMinRpm = minimum;
  profileMaxRpm = maximum;
  requestedRpm = 0;
  profileLoaded = true;
  faulted = false;
  return true;
}

void handleLine() {
  // Zero-copy parsing keeps the input strings in `input`; 384 bytes cover the
  // tokens of the supported profile while leaving stack space on the 2 KB Uno.
  StaticJsonDocument<384> document;
  const DeserializationError error = deserializeJson(document, input);
  if (error) {
    safeStop(true);
    sendError("unavailable", F("MALFORMED_JSON"), F("Invalid JSON"));
    return;
  }
  JsonObjectConst request = document.as<JsonObjectConst>();
  const char* rawId = request["requestId"].as<const char*>();
  const bool requestIdValid = validId(rawId);
  const char* id = requestIdValid ? rawId : "unavailable";
  if (request["protocolVersion"].is<int>() && request["protocolVersion"].as<int>() != 1) {
    safeStop(true);
    sendError(id, F("UNSUPPORTED_PROTOCOL"), F("Unsupported protocol version"));
    return;
  }
  if (request.size() != 4 || !integerInRange(request["protocolVersion"], 1, 1) ||
      !request["command"].is<const char*>() || !request["payload"].is<JsonObjectConst>() ||
      !requestIdValid) {
    safeStop(true);
    sendError(id, F("INVALID_MESSAGE"), F("Invalid request"));
    return;
  }
  const char* command = request["command"];
  JsonObjectConst payload = request["payload"];
  if (strcmp(command, "hello") == 0) {
    if (payload.size() != 0) {
      safeStop(true);
      sendError(id, F("INVALID_MESSAGE"), F("Payload must be empty"));
      return;
    }
    safeStop(false);
    sessionActive = true;
    lastContactMs = millis();
    digitalWrite(LED_BUILTIN, HIGH);
    sendInfo(id, true);
    return;
  }
  if (!sessionActive) {
    sendError(id, F("INVALID_STATE"), F("Send hello first"));
    return;
  }
  lastContactMs = millis();
  if (strcmp(command, "load_signal_profile") == 0) {
    if (SignalEngine::running()) {
      sendError(id, F("INVALID_STATE"), F("Stop generation first"));
    } else if (!loadProfile(payload)) {
      sendError(id, F("INVALID_PROFILE"), F("Unsupported profile"));
    } else sendStatus(id);
  } else if (strcmp(command, "set_rpm") == 0) {
    if (!profileLoaded) {
      sendError(id, F("INVALID_STATE"), F("Load a profile first"));
    } else if (payload.size() != 1 || !integerInRange(payload["rpm"], profileMinRpm, profileMaxRpm) ||
               !SignalEngine::setRpm(payload["rpm"].as<uint16_t>())) {
      sendError(id, F("INVALID_RPM"), F("RPM outside supported range"));
    } else {
      requestedRpm = payload["rpm"];
      sendStatus(id);
    }
  } else if (strcmp(command, "start_generation") == 0) {
    if (payload.size() != 0) {
      sendError(id, F("INVALID_MESSAGE"), F("Payload must be empty"));
    } else if (!profileLoaded || requestedRpm == 0) {
      sendError(id, F("INVALID_STATE"), F("Load profile and RPM first"));
    } else if (!SignalEngine::running() && !SignalEngine::start()) {
      safeStop(true);
      sendError(id, F("INTERNAL_ERROR"), F("Timer could not start"));
    } else sendStatus(id);
  } else if (strcmp(command, "stop_generation") == 0) {
    if (payload.size() != 0) sendError(id, F("INVALID_MESSAGE"), F("Payload must be empty"));
    else {
      SignalEngine::stop();
      sendStatus(id);
    }
  } else if (strcmp(command, "close_session") == 0) {
    if (payload.size() != 0) sendError(id, F("INVALID_MESSAGE"), F("Payload must be empty"));
    else {
      safeStop(false);
      sendStatus(id);
    }
  } else if (strcmp(command, "get_status") == 0) {
    if (payload.size() != 0) sendError(id, F("INVALID_MESSAGE"), F("Payload must be empty"));
    else sendStatus(id);
  } else if (strcmp(command, "get_device_info") == 0) {
    if (payload.size() != 0) sendError(id, F("INVALID_MESSAGE"), F("Payload must be empty"));
    else sendInfo(id, false);
  } else if (strcmp(command, "get_capabilities") == 0) {
    if (payload.size() != 0) sendError(id, F("INVALID_MESSAGE"), F("Payload must be empty"));
    else sendCapabilities(id);
  } else if (strcmp(command, "ping") == 0) {
    if (payload.size() != 0) sendError(id, F("INVALID_MESSAGE"), F("Payload must be empty"));
    else {
      responsePrefix(id);
      Serial.println(F("\"status\":\"ok\",\"data\":{\"alive\":true}}"));
    }
  } else sendError(id, F("UNKNOWN_COMMAND"), F("Unknown command"));
}
}  // namespace

void setup() {
  pinMode(LED_BUILTIN, OUTPUT);
  digitalWrite(LED_BUILTIN, LOW);
  SignalEngine::begin();
  Serial.begin(115200);
  wdt_enable(WDTO_1S);
}

void loop() {
  wdt_reset();
  if (sessionActive && millis() - lastContactMs > SESSION_TIMEOUT_MS) safeStop(false);
  while (Serial.available() > 0) {
    const char ch = static_cast<char>(Serial.read());
    if (ch == '\n') {
      if (overlong) {
        safeStop(true);
        sendError("unavailable", F("MESSAGE_TOO_LARGE"), F("Frame exceeds 512 bytes"));
      } else {
        if (inputLength > 0 && input[inputLength - 1] == '\r') --inputLength;
        input[inputLength] = '\0';
        handleLine();
      }
      inputLength = 0;
      overlong = false;
    } else if (!overlong) {
      if (inputLength < sizeof(input) - 1) input[inputLength++] = ch;
      else {
        overlong = true;
        safeStop(true);
      }
    }
    wdt_reset();
  }
}
