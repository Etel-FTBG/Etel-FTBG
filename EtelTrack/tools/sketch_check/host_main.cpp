// Runs the real tracker sketch on a computer against a fake modem, a fake GPS and a fake clock.
// Usage: sketch_host <unix_time_start> <seconds> <outage_from> <outage_to> [button_second ...]
// Each button_second is a 2 second press of the emergency button (needs -DPIN_SOS=<pin>).
// Story (seconds from the start): 0-20 GPS has no fix | 20-140 driving north at 40 km/h | 140- standing still.
// The mobile network is down between outage_from and outage_to (points must wait in memory and arrive later).
#include "../../device/etel_track_tracker.ino"
#include <cmath>

int main(int argc, char** argv) {
  long t0 = argc > 1 ? atol(argv[1]) : (long)time(nullptr) - 400;
  int total = argc > 2 ? atoi(argv[2]) : 260;
  int out_from = argc > 3 ? atoi(argv[3]) : -1, out_to = argc > 4 ? atoi(argv[4]) : -1;
  if (PIN_SOS >= 0) { g_pin[PIN_SOS] = HIGH; }   // button not pressed
  setup();
  double lat = 7.0500, lng = 38.4700;
  for (long ms = 1000; ms < (long)total * 1000; ms += 50) {
    g_millis = 1000 + (unsigned long)ms;
    double sec = ms / 1000.0;
    g_gps.unix_time = (time_t)(t0 + (long)sec);
    g_gps.valid = sec >= 20;
    bool driving = sec >= 20 && sec < 140;
    g_gps.kmph = driving ? 40.0 : 0.0;
    g_gps.course = 0;
    if (driving) { lat = 7.0500 + (sec - 20) * (40.0 / 3.6) / 111320.0; }   // north at 40 km/h
    g_gps.lat = lat; g_gps.lng = lng;
    g_net_up = !(out_from >= 0 && sec >= out_from && sec < out_to);
    if (!g_net_up) { g_gprs = false; }
    if (PIN_SOS >= 0) {
      g_pin[PIN_SOS] = HIGH;
      for (int i = 5; i < argc; i++) { double at = atof(argv[i]); if (sec >= at && sec < at + 2) { g_pin[PIN_SOS] = LOW; } }
    }
    loop();
  }
  printf("END nbuf=%d restarts=%d http_calls=%d http_fail=%d\n", nbuf, g_restarts, g_http_calls, g_http_fail);
  return 0;
}
