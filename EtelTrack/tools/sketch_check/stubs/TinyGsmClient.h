#pragma once
#include "Arduino.h"
// A pretend modem. The mobile network is up or down as the test says (g_net_up).
class TinyGsm {
 public:
  TinyGsm(HardwareSerial&) {}
  bool restart() { g_restarts++; return true; }
  bool isNetworkConnected() { return g_net_up; }
  bool isGprsConnected() { return g_gprs && g_net_up; }
  bool waitForNetwork(unsigned long ms) { if (g_net_up) { return true; } g_millis += ms; return false; }
  bool gprsConnect(const char*) { if (g_net_up) { g_gprs = true; return true; } return false; }
  bool gprsDisconnect() { g_gprs = false; return true; }
};
class TinyGsmClient { public: TinyGsmClient(TinyGsm&) {} };
typedef TinyGsmClient TinyGsmClientSecure;
