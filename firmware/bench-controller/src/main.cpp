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
  Serial.print(F("\"status\":\"ok\",\"data\":{\"deviceId\":\"ecu-bench-uno\",\"displayName\":\"ECU Bench Uno\",\"firmwareVersion\":\"0.4.0\""));
  if (hello) {
    Serial.print(F(",\"protocolVersion\":1,\"capabilities\":{\"ckpGenerator\":true,\"cmpGenerator\":true,\"cmpChannelCount\":2,\"supportedRpmRange\":{\"minimum\":100,\"maximum\":1000}}"));
  }
  Serial.println(F("}}"));
}

void sendCapabilities(const char* id) {
  responsePrefix(id);
  Serial.println(F("\"status\":\"ok\",\"data\":{\"ckpGenerator\":true,\"cmpGenerator\":true,\"cmpChannelCount\":2,\"supportedRpmRange\":{\"minimum\":100,\"maximum\":1000}}}"));
}

bool integerInRange(JsonVariantConst value, int minimum, int maximum) {
  return value.is<int>() && value.as<int>() >= minimum && value.as<int>() <= maximum;
}

bool decodeBitset(const char* encoded, uint8_t units, uint8_t* target) {
  if (!encoded || strlen(encoded) != static_cast<size_t>((units + 3) / 4))
    return false;
  for (uint8_t nibbleIndex = 0; encoded[nibbleIndex] != '\0'; ++nibbleIndex) {
    const char ch = encoded[nibbleIndex];
    uint8_t nibble;
    if (ch >= '0' && ch <= '9') nibble = ch - '0';
    else if (ch >= 'a' && ch <= 'f') nibble = ch - 'a' + 10;
    else return false;
    for (uint8_t bit = 0; bit < 4; ++bit) {
      const uint8_t index = nibbleIndex * 4 + bit;
      if (index < units && (nibble & _BV(bit)))
        target[index / 8] |= _BV(index % 8);
    }
  }
  return true;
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
  SignalConfig config;
  if (strcmp(signal["kind"] | "", "bitset-v1") == 0) {
    if (signal.size() != 7 ||
        !integerInRange(signal["cycleUnits"], 4, SignalConfig::MAX_SLOTS) ||
        !integerInRange(signal["cycleRevolutions"], 1, 2) ||
        !signal["ckpPulse"].is<bool>() ||
        !signal["ckpBits"].is<const char*>() ||
        !signal["cmpABits"].is<const char*>() ||
        !signal["cmpBBits"].is<const char*>()) return false;
    config.cycleUnits = signal["cycleUnits"];
    config.cycleRevolutions = signal["cycleRevolutions"];
    config.pulseCkp = signal["ckpPulse"].as<bool>();
    if (!decodeBitset(signal["ckpBits"], config.cycleUnits, config.ckpHigh) ||
        !decodeBitset(signal["cmpABits"], config.cycleUnits, config.cmpHigh) ||
        !decodeBitset(signal["cmpBBits"], config.cycleUnits, config.cmp2High))
      return false;
  } else if (signal.containsKey("kind")) {
    if (signal.size() != 5 || strcmp(signal["kind"] | "", "timed-units") != 0 ||
        !integerInRange(signal["cycleUnits"], 2, SignalConfig::MAX_SLOTS) ||
        !integerInRange(signal["cycleRevolutions"], 1, 2) ||
        !signal["ckp"].is<JsonObjectConst>() ||
        !signal["cmpHighUnitIndices"].is<JsonArrayConst>()) return false;
    config.cycleUnits = signal["cycleUnits"];
    config.cycleRevolutions = signal["cycleRevolutions"];
    JsonObjectConst ckp = signal["ckp"];
    if (ckp.size() != 2 || !ckp["mode"].is<const char*>()) return false;
    const char* mode = ckp["mode"];
    const bool pulse = strcmp(mode, "pulse-except") == 0;
    if (!pulse && strcmp(mode, "level-on") != 0) return false;
    const char* key = pulse ? "inactiveUnitIndices" : "highUnitIndices";
    if (!ckp[key].is<JsonArrayConst>()) return false;
    config.pulseCkp = pulse;
    if (pulse) {
      for (uint8_t index = 0; index < config.cycleUnits; ++index)
        config.ckpHigh[index / 8] |= _BV(index % 8);
    }
    uint8_t seen[(SignalConfig::MAX_SLOTS + 7) / 8] = {};
    JsonArrayConst indices = ckp[key];
    if (pulse && indices.size() >= config.cycleUnits) return false;
    if (!pulse && indices.size() == 0) return false;
    for (JsonVariantConst value : indices) {
      if (!integerInRange(value, 0, config.cycleUnits - 1)) return false;
      const uint8_t index = value.as<uint8_t>();
      const uint8_t mask = _BV(index % 8);
      if (seen[index / 8] & mask) return false;
      seen[index / 8] |= mask;
      if (pulse) config.ckpHigh[index / 8] &= ~mask;
      else config.ckpHigh[index / 8] |= mask;
    }
    JsonArrayConst cmpIndices = signal["cmpHighUnitIndices"];
    for (JsonVariantConst value : cmpIndices) {
      if (!integerInRange(value, 0, config.cycleUnits - 1)) return false;
      const uint8_t index = value.as<uint8_t>();
      const uint8_t mask = _BV(index % 8);
      if (config.cmpHigh[index / 8] & mask) return false;
      config.cmpHigh[index / 8] |= mask;
    }
  } else {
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
    const uint8_t slotsPerRevolution = ckp["slotsPerRevolution"];
    config.cycleUnits = slotsPerRevolution * 2;
    config.cycleRevolutions = 2;
    for (uint8_t index = 0; index < config.cycleUnits; ++index)
      config.ckpHigh[index / 8] |= _BV(index % 8);
    JsonArrayConst missing = ckp["missingSlotIndices"];
    if (missing.size() >= slotsPerRevolution) return false;
    uint8_t seen[(SignalConfig::MAX_SLOTS + 7) / 8] = {};
    for (JsonVariantConst value : missing) {
      if (!integerInRange(value, 0, slotsPerRevolution - 1)) return false;
      const uint8_t index = value.as<uint8_t>();
      const uint8_t mask = _BV(index % 8);
      if (seen[index / 8] & mask) return false;
      seen[index / 8] |= mask;
      config.ckpHigh[index / 8] &= ~mask;
      const uint8_t second = index + slotsPerRevolution;
      config.ckpHigh[second / 8] &= ~_BV(second % 8);
    }
    JsonArrayConst highs = cmp["highSlotIndices"];
    if (highs.size() == 0) return false;
    for (JsonVariantConst value : highs) {
      if (!integerInRange(value, 0, config.cycleUnits - 1)) return false;
      const uint8_t index = value.as<uint8_t>();
      const uint8_t mask = _BV(index % 8);
      if (config.cmpHigh[index / 8] & mask) return false;
      config.cmpHigh[index / 8] |= mask;
    }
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
  // Zero-copy parsing keeps strings in `input`. Editable profiles add two
  // compact CMP range lists, so the token pool is larger than firmware 0.2.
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
