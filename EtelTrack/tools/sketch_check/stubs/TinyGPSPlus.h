#pragma once
#include "Arduino.h"
// The GPS state comes from the host world (g_gps). Real NMEA parsing belongs to the TinyGPSPlus library.
class TinyGPSPlus {
 public:
  struct Loc { bool isValid() { return g_gps.valid; } unsigned long age() { return g_gps.valid ? 500 : 99999; } double lat() { return g_gps.lat; } double lng() { return g_gps.lng; } } location;
  struct Spd { double kmph() { return g_gps.kmph; } } speed;
  struct Crs { double deg() { return g_gps.course; } } course;
  struct Dt { bool isValid() { return g_gps.valid; }
    int year() { struct tm t; time_t x = g_gps.unix_time; gmtime_r(&x, &t); return t.tm_year + 1900; }
    int month() { struct tm t; time_t x = g_gps.unix_time; gmtime_r(&x, &t); return t.tm_mon + 1; }
    int day() { struct tm t; time_t x = g_gps.unix_time; gmtime_r(&x, &t); return t.tm_mday; } } date;
  struct Tm { bool isValid() { return g_gps.valid; }
    int hour() { struct tm t; time_t x = g_gps.unix_time; gmtime_r(&x, &t); return t.tm_hour; }
    int minute() { struct tm t; time_t x = g_gps.unix_time; gmtime_r(&x, &t); return t.tm_min; }
    int second() { struct tm t; time_t x = g_gps.unix_time; gmtime_r(&x, &t); return t.tm_sec; } } time;
  bool encode(int) { return false; }
};
