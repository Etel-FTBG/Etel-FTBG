// Just enough of the Arduino world to run the tracker sketch on a computer (tools/sketch_check).
#pragma once
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <ctime>
#include <string>
#include "host_world.h"

#define HIGH 1
#define LOW 0
#define INPUT 0
#define OUTPUT 1
#define INPUT_PULLUP 2
#define SERIAL_8N1 0

inline unsigned long millis() { return g_millis; }
inline void delay(unsigned long ms) { g_millis += ms; }
inline void pinMode(int, int) {}
inline void digitalWrite(int p, int v) { if (p >= 0 && p < 64) { if (g_pin[p] != v) { g_led_changes++; } g_pin[p] = v; } }
inline int digitalRead(int p) { return (p >= 0 && p < 64) ? g_pin[p] : 0; }

class String {
 public:
  std::string s;
  String() {}
  String(const char* c) : s(c) {}
  String(const std::string& c) : s(c) {}
  String(int v) : s(std::to_string(v)) {}
  String(unsigned v) : s(std::to_string(v)) {}
  String(long v) : s(std::to_string(v)) {}
  String(unsigned long v) : s(std::to_string(v)) {}
  String(double v, int d = 2) { char b[64]; snprintf(b, sizeof b, "%.*f", d, v); s = b; }
  String(float v, int d = 2) { char b[64]; snprintf(b, sizeof b, "%.*f", d, (double)v); s = b; }
  String& operator+=(const String& o) { s += o.s; return *this; }
  String& operator+=(const char* o) { s += o; return *this; }
  bool startsWith(const char* p) const { return s.rfind(p, 0) == 0; }
  unsigned length() const { return (unsigned)s.size(); }
  const char* c_str() const { return s.c_str(); }
};
inline String operator+(const String& a, const String& b) { return String(a.s + b.s); }
inline String operator+(const String& a, const char* b) { return String(a.s + b); }
inline String operator+(const char* a, const String& b) { return String(std::string(a) + b.s); }

class HardwareSerial {
 public:
  int n;
  HardwareSerial(int num) : n(num) {}
  void begin(long, int = 0, int = -1, int = -1) {}
  void setRxBufferSize(int) {}
  int available() { return 0; }
  int read() { return -1; }
  void print(const char* c) { if (n == 0) fputs(c, stdout); }
  void print(const String& c) { if (n == 0) fputs(c.c_str(), stdout); }
  void print(int v) { if (n == 0) printf("%d", v); }
  void println(const char* c) { if (n == 0) printf("%s\n", c); }
  void println(const String& c) { if (n == 0) printf("%s\n", c.c_str()); }
  void println(int v) { if (n == 0) printf("%d\n", v); }
};
inline HardwareSerial Serial(0);
