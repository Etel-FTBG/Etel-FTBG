// The "world" the sketch lives in when it runs on a computer: a clock, a GPS, a mobile network.
#pragma once
#include <cstdint>
#include <ctime>
inline unsigned long g_millis = 0;
inline bool g_net_up = true;       // mobile network available
inline bool g_gprs = false;
inline int g_restarts = 0;
inline int g_pin[64] = {0};
inline int g_led_changes = 0;
inline int g_http_calls = 0, g_http_fail = 0;
struct HostGps { bool valid = false; double lat = 0, lng = 0, kmph = 0, course = 0; time_t unix_time = 0; };
inline HostGps g_gps;
