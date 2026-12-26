/*
  ETEL TRACK - tracker sketch for:  ESP32-CAM (AI-Thinker) + SIM800L (or SIM7600/A7670) + GY-NEO6MV2 GPS

  STATUS: the program logic is tested on a computer (tools/sketch_check: fake modem and GPS talking to the real
  server code). It has NOT been run on real hardware yet. Read device/HARDWARE.md first (wiring and bench test).

  Arduino IDE: board "AI Thinker ESP32-CAM". Libraries (Library Manager): TinyGSM, ArduinoHttpClient, TinyGPSPlus.
  The ESP32-CAM has no USB: upload with a USB-to-serial (FTDI) adapter or the ESP32-CAM-MB base, GPIO0 to GND while uploading.

  What it does: reads the GPS. Every few seconds (fast while driving, slow while parked) it saves a point.
  It sends the saved points to https://track.etel.et/api/device.php in one request. No signal: points wait in memory
  (last 120, about 30 minutes of driving) and are sent together later. The LED tells you what is happening (HARDWARE.md).
  Emergency button: sent at once, with or without a GPS fix, and tried again every 5 seconds until the server answers OK.
  A waiting emergency is kept in memory only: it is lost if the tracker loses power.
*/

// ---------- SETTINGS: change these ----------
#define MODEM_IS_SIM800   1        // 1 = SIM800L (2G, plain http only)   0 = SIM7600 / A7670 (4G, https)

#ifndef APN
#define APN         "internet"                 // Ethio telecom data APN: check with your SIM
#endif
#ifndef HOST
#define HOST        "track.etel.et"            // your server
#endif
#ifndef DEVICE_ID
#define DEVICE_ID   "TRK-00001"                // tracker code from the Vehicles page
#endif
#ifndef DEVICE_KEY
#define DEVICE_KEY  "PASTE_THE_24_CHARACTER_KEY"   // secret key (shown once when the vehicle is made). Never share it.
#endif
#ifndef DEVICE_PATH
#define DEVICE_PATH "/api/device.php"
#endif

#define SEND_MOVING_SEC   10       // while driving (10 s gives the best driving score)
#define SEND_IDLE_SEC     30       // engine on, standing still (only with the ignition wire)
#define SEND_PARKED_SEC   120      // parked: saves mobile data and database space
#define MAX_BUFFER        120      // points kept when there is no network
#define BATCH_SIZE        30       // points per request (the server accepts up to 100)

// Pins on the ESP32-CAM header (see HARDWARE.md). -1 switches a feature off.
#define PIN_GPS_RX        13       // GPS module TX  -> this pin
#define PIN_MOD_RX        14       // SIM800L TXD    -> this pin
#define PIN_MOD_TX        15       // SIM800L RXD    <- this pin
#define PIN_LED           2        // status LED (with a 220 ohm resistor) to GND
#define PIN_IGNITION      -1       // 16 when the ignition wire is connected through the divider; -1 = guess from speed
#ifndef PIN_SOS
#define PIN_SOS           -1       // emergency button to GND (needs a free pin; -1 = off)
#endif
// --------------------------------------------

#if MODEM_IS_SIM800
  #define TINY_GSM_MODEM_SIM800
  #define MODEM_BAUD 9600
  #define HOST_PORT  80            // SIM800L cannot do modern https. See HARDWARE.md before using it outside the bench.
  #define USE_TLS    0
#else
  #define TINY_GSM_MODEM_SIM7600
  #define MODEM_BAUD 115200
  #define HOST_PORT  443
  #define USE_TLS    1
#endif
#ifdef TEST_HOST_PORT              // computer test only
  #undef HOST_PORT
  #define HOST_PORT TEST_HOST_PORT
  #undef USE_TLS
  #define USE_TLS 0
#endif

#include <TinyGsmClient.h>
#include <ArduinoHttpClient.h>
#include <TinyGPSPlus.h>
#include <time.h>

HardwareSerial SerialGPS(2);
HardwareSerial SerialMod(1);
TinyGsm modem(SerialMod);
TinyGPSPlus gps;
#if USE_TLS
  TinyGsmClientSecure net(modem);
#else
  TinyGsmClient net(modem);
#endif
HttpClient http(net, HOST, HOST_PORT);

struct Point { uint32_t ts; double lat, lng; float spd; int hdg; int ign; int sos; };
Point buf[MAX_BUFFER]; int nbuf = 0;
unsigned long lastSave = 0, lastTry = 0, lastOkMs = 0;
uint32_t lastTs = 0;
int failures = 0;
bool lastSendOk = false;
bool lastSos = false;
Point sosPt; bool sosWaiting = false;      // an emergency that the server has not confirmed yet
unsigned long sosMs = 0, sosTry = 0;
uint32_t clockTs = 0; unsigned long clockMs = 0;   // the last time we learned from the GPS or the server

uint32_t nowTs() { return clockTs ? clockTs + (uint32_t)((millis() - clockMs) / 1000UL) : 0; }   // 0 = not known yet

// ---------- status LED ----------
// no GPS fix: fast blink | fix but not sent yet: double blink | all good: one short blink every 3 s | sending: on
void ledStatus(bool fix) {
  if (PIN_LED < 0) return;
  unsigned long t = millis();
  bool on;
  if (!fix) on = (t / 150) % 2;
  else if (!lastSendOk) { unsigned long p = t % 2000; on = (p < 120) || (p > 300 && p < 420); }
  else on = (t % 3000) < 100;
  digitalWrite(PIN_LED, on ? HIGH : LOW);
}

// ---------- network ----------
bool connectNet() {
  if (modem.isNetworkConnected() && modem.isGprsConnected()) return true;
  if (!modem.waitForNetwork(20000L)) return false;
  return modem.gprsConnect(APN);
}

String pointJson(const Point& p) {
  return String("{\"ts\":") + String(p.ts) + ",\"lat\":" + String(p.lat, 6) + ",\"lng\":" + String(p.lng, 6) +
         ",\"spd\":" + String(p.spd, 1) + ",\"hdg\":" + String(p.hdg) + ",\"ign\":" + String(p.ign) +
         ",\"sos\":" + String(p.sos) + "}";
}

// One request. Returns 1 = saved (200 OK), 0 = the server found no valid point in it (422), -1 = not delivered.
int postPoints(const String& points) {
  String j = String("{\"id\":\"") + DEVICE_ID + "\",\"key\":\"" + DEVICE_KEY + "\",\"points\":[" + points + "]}";
  http.setHttpResponseTimeout(15000);
  int err = http.post(DEVICE_PATH, "application/json", j);
  if (err != 0) { http.stop(); return -1; }
  int code = http.responseStatusCode();
  String body = http.responseBody();          // "OK,<server unix time>"
  http.stop();
  Serial.print("server: "); Serial.print(code); Serial.print(" "); Serial.println(body);
  if (code == 403) { Serial.println("WRONG tracker code or key"); }
  if (code == 200 && body.startsWith("OK")) {
    long t = atol(body.c_str() + 3);
    if (t > 0) { clockTs = (uint32_t)t; clockMs = millis(); }
    return 1;
  }
  return code == 422 ? 0 : -1;
}

// Send the oldest points (up to BATCH_SIZE). 422 is dropped too, or it would block the queue forever.
bool postBatch(int n) {
  String points;
  for (int i = 0; i < n; i++) {
    if (i) points += ",";
    points += pointJson(buf[i]);
  }
  return postPoints(points) >= 0;
}

// The emergency goes alone, before the waiting points. It stays until the server answers OK.
void sendSos() {
  if (sosPt.ts == 0 && clockTs) { sosPt.ts = nowTs() - (uint32_t)((millis() - sosMs) / 1000UL); }   // time of the press
  if (connectNet() && postPoints(pointJson(sosPt)) == 1) { sosWaiting = false; failures = 0; Serial.println("emergency delivered"); return; }
  failures++;
}

void dropFirst(int n) {
  for (int i = n; i < nbuf; i++) buf[i - n] = buf[i];
  nbuf -= n;
}

// Called now and then: send what is waiting. Failing for a long time restarts the modem.
void trySend() {
  if (nbuf == 0) return;
  if (!connectNet()) { failures++; lastSendOk = false; }
  else {
    int n = nbuf < BATCH_SIZE ? nbuf : BATCH_SIZE;
    if (postBatch(n)) { dropFirst(n); failures = 0; lastSendOk = true; lastOkMs = millis(); }
    else { failures++; lastSendOk = false; }
  }
  if (failures == 6) { Serial.println("no luck: reconnecting"); modem.gprsDisconnect(); }
  if (failures >= 18) { Serial.println("no luck: restarting the modem"); modem.restart(); failures = 0; }
}

// ---------- GPS ----------
uint32_t gpsUnixTime() {
  struct tm t = {};
  t.tm_year = gps.date.year() - 1900; t.tm_mon = gps.date.month() - 1; t.tm_mday = gps.date.day();
  t.tm_hour = gps.time.hour(); t.tm_min = gps.time.minute(); t.tm_sec = gps.time.second();
  return (uint32_t)mktime(&t);                // the ESP32 runs in UTC, so this is a UTC unix time
}

void setup() {
  Serial.begin(115200);                       // USB-serial adapter, only for testing at the bench
  if (PIN_LED >= 0) pinMode(PIN_LED, OUTPUT);
  if (PIN_SOS >= 0) pinMode(PIN_SOS, INPUT_PULLUP);
  if (PIN_IGNITION >= 0) pinMode(PIN_IGNITION, INPUT);
  SerialGPS.setRxBufferSize(1024);
  SerialGPS.begin(9600, SERIAL_8N1, PIN_GPS_RX, -1);
  SerialMod.setRxBufferSize(1024);
  SerialMod.begin(MODEM_BAUD, SERIAL_8N1, PIN_MOD_RX, PIN_MOD_TX);
  delay(1000);
  Serial.println("Etel Track tracker starting");
  modem.restart();
  Serial.println(connectNet() ? "network ready" : "no network yet (will keep trying)");
}

void loop() {
  while (SerialGPS.available()) gps.encode(SerialGPS.read());

  bool fix = gps.location.isValid() && gps.location.age() < 3000 && gps.date.isValid() && gps.time.isValid();
  double kmh = fix ? gps.speed.kmph() : 0;
  bool moving = fix && kmh >= 3;
  bool sos = (PIN_SOS >= 0) && digitalRead(PIN_SOS) == LOW;
  bool ignOn = (PIN_IGNITION >= 0) ? (digitalRead(PIN_IGNITION) == HIGH) : moving;
  unsigned long sec = (moving || sos) ? SEND_MOVING_SEC : (ignOn ? SEND_IDLE_SEC : SEND_PARKED_SEC);
  bool sosEdge = sos && !lastSos; lastSos = sos;
  if (fix) { clockTs = gpsUnixTime(); clockMs = millis(); }

  // Emergency: remember the press, with the position only when there is a fix
  if (sosEdge && !sosWaiting) {
    sosPt = { nowTs(), fix ? gps.location.lat() : 0, fix ? gps.location.lng() : 0, (float)kmh, fix ? (int)gps.course.deg() : 0, ignOn ? 1 : 0, 1 };
    sosWaiting = true; sosMs = millis(); sosTry = 0;
  }
  if (sosWaiting && (sosTry == 0 || millis() - sosTry >= 5000UL)) { sosTry = millis(); sendSos(); }

  // Save a point
  if (fix && (lastSave == 0 || millis() - lastSave >= sec * 1000UL)) {
    uint32_t ts = gpsUnixTime();
    if (ts != lastTs) {                       // never two points in the same second
      lastSave = millis(); lastTs = ts;
      if (nbuf >= MAX_BUFFER) dropFirst(1);   // memory full: forget the oldest
      buf[nbuf++] = { ts, gps.location.lat(), gps.location.lng(), (float)kmh, (int)gps.course.deg(), ignOn ? 1 : 0, 0 };
      lastTry = 0;                            // send soon
    }
  }
  // Send. Retry about every 10 s while something is waiting.
  unsigned long wait = (nbuf >= BATCH_SIZE && lastSendOk) ? 0UL : 10000UL;   // a backlog is sent without pause while it works
  if (nbuf > 0 && (lastTry == 0 || millis() - lastTry >= wait)) {
    lastTry = millis();
    trySend();
  }
  ledStatus(fix);
}
