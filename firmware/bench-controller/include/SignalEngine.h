#pragma once

#include <Arduino.h>

struct SignalConfig {
  static const uint8_t MAX_SLOTS = 60;
  uint8_t slotsPerRevolution = 0;
  uint8_t missing[(MAX_SLOTS + 7) / 8] = {};
  uint8_t cmpHigh[(MAX_SLOTS * 2 + 7) / 8] = {};
};

class SignalEngine {
 public:
  static void begin();
  static void configure(const SignalConfig& config);
  static bool setRpm(uint16_t rpm);
  static bool start();
  static void stop();
  static bool running();
  static void onCompare();

 private:
  static bool bitIsSet(const uint8_t* bits, uint8_t index);
  static void updatePins(uint8_t slot, bool firstHalf);
};
