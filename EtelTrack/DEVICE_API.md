# Etel Track - tracker (device) API

For the person building the tracker (Arduino / ESP32 / GSM module). The tracker sends its GPS position to the server over the internet. That is all.

## Address

    https://track.etel.et/api/device.php

Each vehicle has a **tracker code** (like `TRK-00001`) and a **secret key** (24 letters/numbers). The admin makes them on the Vehicles page. The key is shown once. Keep it secret: anyone with it can send fake positions for that vehicle.

## Send one point (simplest)

    GET device.php?id=TRK-00001&key=SECRET&lat=7.062100&lng=38.476300&spd=42.5&hdg=90&ign=1&bat=87

| Field | Meaning | Needed |
|---|---|---|
| id | tracker code | yes |
| key | secret key | yes |
| lat, lng | degrees, decimal, 6 places | yes |
| spd | speed in km/h | no (0) |
| hdg | heading in degrees 0-359 | no |
| ign | engine on = 1, off = 0 | no (guessed from speed) |
| bat | tracker battery 0-100 | no |
| sos | emergency button pressed = 1 | no |
| ts | unix time (UTC seconds) of the point | no (server time) |

Answer (plain text): `OK,<server unix time>` or `ERR,<reason>`. Add `&fmt=json` for JSON. The server time in the answer lets a tracker without a clock set itself.

## Send many saved points (when the vehicle was out of signal)

    POST device.php        Content-Type: application/json
    {"id":"TRK-00001","key":"SECRET","points":[
      {"ts":1766000000,"lat":7.0621,"lng":38.4763,"spd":30,"hdg":90,"ign":1},
      {"ts":1766000015,"lat":7.0623,"lng":38.4766,"spd":31,"hdg":90,"ign":1}
    ]}

Up to 100 points per call. Points older than 3 days are ignored. `ts` is required for saved points.

## Rules the server applies

- Wrong id or key: `403`. More than 30 wrong tries in 10 minutes from one address: `429`.
- `lat=0&lng=0` (no GPS fix) and out-of-range numbers are refused (`422`). Send only when the GPS has a fix.
- Two points with the same `ts` for one vehicle: the second is ignored.
- Alerts are made by the server: speed over the vehicle's limit, `sos=1`, battery 15% or less, crossing a zone border, and "offline" when nothing arrives for 5 minutes.

## How often to send (important for the database)

- Driving: every 10-15 seconds. Parked (engine off or speed under 3 km/h): every 1-2 minutes.
- At 15 s while driving, 8 hours a day: about 1,900 points per vehicle per day. 100 vehicles keep about 17 million points for 90 days. Shared hosting is fine for a pilot of a few dozen vehicles. A national rollout needs a proper server.

## HTTPS or HTTP

Use HTTPS. SIM7600, A7670, ESP32 and most modern modems can do it. A SIM800L cannot do modern HTTPS. For that modem the site must allow plain HTTP for `device.php` only (remove the forced-HTTPS rule for `api/device.php`). Plain HTTP shows the key on the network: use it for tests only, or replace the modem.

## Test without hardware

    node EtelTrack/tools/simulate_device.js https://track.etel.et TRK-00001 SECRET 5

or open this in a browser (it should answer `OK,...`):

    https://track.etel.et/api/device.php?id=TRK-00001&key=SECRET&lat=7.0621&lng=38.4763

The sketch for the ESP32-CAM + SIM800L + NEO-6M parts is `device/etel_track_tracker.ino`; wiring and the bench test are in `device/HARDWARE.md`. The program logic is checked on a computer (`tools/sketch_check/run.js`), not yet on real hardware.
