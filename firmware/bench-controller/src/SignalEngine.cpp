#include "SignalEngine.h"

#include <avr/interrupt.h>

namespace {
SignalConfig activeConfig;
volatile uint16_t halfSlotTicks = 0;
volatile uint8_t slotIndex = 0;
volatile bool firstHalf = true;
volatile bool isRunning = false;
constexpr uint8_t CKP_BIT = PB0;  // D8
constexpr uint8_t CMP_BIT = PB1;  // D9
constexpr uint8_t CMP2_BIT = PB2;  // D10
}  // namespace

void SignalEngine::begin() {
  stop();
}

void SignalEngine::configure(const SignalConfig& config) {
  stop();
  activeConfig = config;
  halfSlotTicks = 0;
}

bool SignalEngine::setRpm(uint16_t rpm) {
  if (activeConfig.cycleUnits < 2 || rpm < 100 || rpm > 1000) return false;
  const uint32_t divisor = static_cast<uint32_t>(rpm) * activeConfig.cycleUnits * 2UL;
  const uint32_t ticks = (F_CPU / 64UL) * 60UL * activeConfig.cycleRevolutions / divisor;
  if (ticks < 50 || ticks > 65535UL) return false;
  noInterrupts();
  halfSlotTicks = static_cast<uint16_t>(ticks);
  interrupts();
  return true;
}

bool SignalEngine::start() {
  if (activeConfig.cycleUnits < 2 || halfSlotTicks == 0) return false;
  noInterrupts();
  slotIndex = 0;
  firstHalf = true;
  PORTB &= ~(_BV(CKP_BIT) | _BV(CMP_BIT) | _BV(CMP2_BIT));
  DDRB |= _BV(CKP_BIT) | _BV(CMP_BIT) | _BV(CMP2_BIT);
  updatePins(0, true);
  TCCR1A = 0;
  TCCR1B = 0;
  TCNT1 = 0;
  OCR1A = halfSlotTicks - 1;
  TIFR1 = _BV(OCF1A);
  TIMSK1 = _BV(OCIE1A);
  TCCR1B = _BV(WGM12) | _BV(CS11) | _BV(CS10);  // CTC, prescaler 64
  isRunning = true;
  interrupts();
  return true;
}

void SignalEngine::stop() {
  noInterrupts();
  TIMSK1 = 0;
  TCCR1B = 0;
  PORTB &= ~(_BV(CKP_BIT) | _BV(CMP_BIT) | _BV(CMP2_BIT));
  DDRB &= ~(_BV(CKP_BIT) | _BV(CMP_BIT) | _BV(CMP2_BIT));
  isRunning = false;
  interrupts();
}

bool SignalEngine::running() {
  noInterrupts();
  const bool value = isRunning;
  interrupts();
  return value;
}

bool SignalEngine::bitIsSet(const uint8_t* bits, uint8_t index) {
  return bits[index / 8] & _BV(index % 8);
}

void SignalEngine::updatePins(uint8_t slot, bool isFirstHalf) {
  const bool ckpHigh = bitIsSet(activeConfig.ckpHigh, slot) &&
                       (!activeConfig.pulseCkp || isFirstHalf);
  const bool cmpHigh = bitIsSet(activeConfig.cmpHigh, slot);
  const bool cmp2High = bitIsSet(activeConfig.cmp2High, slot);
  uint8_t port =
      PORTB & ~(_BV(CKP_BIT) | _BV(CMP_BIT) | _BV(CMP2_BIT));
  if (ckpHigh) port |= _BV(CKP_BIT);
  if (cmpHigh) port |= _BV(CMP_BIT);
  if (cmp2High) port |= _BV(CMP2_BIT);
  PORTB = port;
}

void SignalEngine::onCompare() {
  if (firstHalf) {
    firstHalf = false;
    updatePins(slotIndex, false);
  } else {
    firstHalf = true;
    const uint8_t next = slotIndex + 1;
    slotIndex = next >= activeConfig.cycleUnits ? 0 : next;
    updatePins(slotIndex, true);
  }
  OCR1A = halfSlotTicks - 1;
}

ISR(TIMER1_COMPA_vect) { SignalEngine::onCompare(); }
