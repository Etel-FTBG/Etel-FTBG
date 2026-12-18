/*
  ETEL TRACK - example tracker sketch  (ESP32 + GPS module + GSM/4G modem)

  STATUS: example written from the server's API. NOT yet run on real hardware.
  Treat it as a starting point and test it with the simulator and a bench setup first.

  Libraries (Arduino Library Manager): TinyGSM, ArduinoHttpClient, TinyGPSPlus
  Wiring (change the pins below to match your board):
    GPS  TX -> GPIO 4 (ESP32 RX2)     GPS RX -> GPIO 2
    Modem TX -> GPIO 16 (ESP32 RX1)   Modem RX -> GPIO 17
  Modem choice: SIM7600 / A7670 can use HTTPS (recommended).
                SIM800L cannot do modern HTTPS: it needs plain HTTP (see DEVICE_API.md).

  What it does: every few seconds, if the GPS has a fix, send one point to
  https://YOUR-SITE/EtelTrack/api/device.php . If there is no network, points are kept in memory
  (last 60) and sent together later as one batch.
*/

#define TINY_GSM_MODEM_SIM7600          // SIM7600/A7670: use this. For SIM800L use TINY_GSM_MODEM_SIM800
#include <TinyGsmClient.h>
#include <ArduinoHttpClient.h>
#include <TinyGPSPlus.h>

// ---------- SETTINGS: change these ----------
const char APN[]        = "internet";                 // Ethio telecom APN: check with your SIM
const char HOST[]       = "ethelmarket.com";          // your server
const int  PORT         = 443;                        // 443 = HTTPS, 80 = plain HTTP
const char PATH[]       = "/EtelTrack/api/device.php";
const char DEVICE_ID[]  = "TRK-00001";                // from the Vehicles page
const char DEVICE_KEY[] = "PASTE_THE_24_CHARACTER_KEY";
const int  SEND_MOVING_SEC = 15;                      // while driving
const int  SEND_PARKED_SEC = 120;                     // while parked (saves data and database space)
const int  PIN_IGNITION = 34;                         // optional: wire the ignition (12 V via divider) to this pin, or -1
const int  PIN_SOS      = 35;                         // optional: emergency button to this pin (active LOW), or -1
// --------------------------------------------

HardwareSerial SerialGPS(2);
HardwareSerial SerialMod(1);
TinyGsm modem(SerialMod);
TinyGPSPlus gps;

struct Point { uint32_t ts; double lat, lng; float spd; int hdg; int ign; int sos; };
Point buf[60]; int nbuf = 0;
unsigned long lastSend = 0;

#if PORT == 443
  TinyGsmClientSecure net(modem);
#else
  TinyGsmClient net(modem);
#endif
HttpClient http(net, HOST, PORT);

void connectNet() {
  if (modem.isNetworkConnected() && modem.isGprsConnected()) return;
  modem.waitForNetwork(20000L);
  modem.gprsConnect(APN);
}

bool postBatch() {
  // JSON batch: {"id":..,"key":..,"points":[{ts,lat,lng,spd,hdg,ign,sos},...]}
  String j = String("{\"id\":\"") + DEVICE_ID + "\",\"key\":\"" + DEVICE_KEY + "\",\"points\":[";
  for (int i = 0; i < nbuf; i++) {
    if (i) j += ",";
    j += "{\"ts\":" + String(buf[i].ts) + ",\"lat\":" + String(buf[i].lat, 6) + ",\"lng\":" + String(buf[i].lng, 6) +
         ",\"spd\":" + String(buf[i].spd, 1) + ",\"hdg\":" + String(buf[i].hdg) + ",\"ign\":" + String(buf[i].ign) +
         ",\"sos\":" + String(buf[i].sos) + "}";
  }
  j += "]}";
  http.beginRequest();
  http.post(PATH, "application/json", j);
  http.endRequest();
  int code = http.responseStatusCode();
  String body = http.responseBody();         // "OK,<server unix time>"
  return code == 200 && body.startsWith("OK");
}

void setup() {
  Serial.begin(115200);
  SerialGPS.begin(9600, SERIAL_8N1, 4, 2);
  SerialMod.begin(115200, SERIAL_8N1, 16, 17);
  if (PIN_SOS >= 0) pinMode(PIN_SOS, INPUT_PULLUP);
  if (PIN_IGNITION >= 0) pinMode(PIN_IGNITION, INPUT);
  modem.restart();
  connectNet();
}

void loop() {
  while (SerialGPS.available()) gps.encode(SerialGPS.read());

  bool fix = gps.location.isValid() && gps.location.age() < 3000;
  bool moving = fix && gps.speed.kmph() >= 3;
  bool sos = (PIN_SOS >= 0) && digitalRead(PIN_SOS) == LOW;
  unsigned long interval = (moving || sos ? SEND_MOVING_SEC : SEND_PARKED_SEC) * 1000UL;

  if (fix && gps.date.isValid() && gps.time.isValid() && millis() - lastSend >= interval) {
    lastSend = millis();
    // Unix time from the GPS clock (always correct, no RTC needed)
    struct tm t = {};
    t.tm_year = gps.date.year() - 1900; t.tm_mon = gps.date.month() - 1; t.tm_mday = gps.date.day();
    t.tm_hour = gps.time.hour(); t.tm_min = gps.time.minute(); t.tm_sec = gps.time.second();
    uint32_t ts = (uint32_t)mktime(&t);       // the ESP32 runs in UTC, so this is a UTC unix time

    if (nbuf < 60) {
      buf[nbuf++] = { ts, gps.location.lat(), gps.location.lng(), (float)gps.speed.kmph(), (int)gps.course.deg(),
                      PIN_IGNITION >= 0 ? (digitalRead(PIN_IGNITION) ? 1 : 0) : (moving ? 1 : 0), sos ? 1 : 0 };
    }
    connectNet();
    if (modem.isGprsConnected() && postBatch()) nbuf = 0;   // sent: clear the buffer; failed: keep and retry
  }
}
