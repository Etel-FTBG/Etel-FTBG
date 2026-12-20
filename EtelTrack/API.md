# Etel Track API v1 (read only)

Base: `https://track.etel.et/api/v1.php` . Header `X-Api-Key: etk_...` (or `Authorization: Bearer etk_...`). 120 calls a minute per key.
Make a key in Etel Track, menu Integrations (admins). A key sees only its agency (a national key sees all).

| Call | Answer |
|---|---|
| `?r=vehicles` | all vehicles: id, plate, label, type, status, lat, lng, speed, heading, ignition, battery, odometer_km, last_ts |
| `?r=vehicle&id=5` | one vehicle |
| `?r=positions&id=5&from=UNIX&to=UNIX&limit=1000` | route points (max 7 days, 5000 points) |
| `?r=trips&id=5&days=7` | trips: start/end time, km, max speed, start/end zone |
| `?r=alerts&since=UNIX&limit=100` | recent alerts |

Answers: `{"success":true,"data":{...},"v":1}` or `{"success":false,"message":"..."}` with HTTP 401, 404, 429.

## Webhooks

Etel Track POSTs JSON to your https address for each new alert:

```json
{"event":"alert","time":1760000000,"data":{"type":"speed","severity":"warning","message":"HB-1 at 95 km/h (limit 60)","vehicle_id":5,"plate":"HB-1","lat":7.06,"lng":38.47,"ts":1760000000}}
```

Headers: `X-Etel-Event: alert` and `X-Etel-Signature: sha256=<hex>`, where hex = HMAC-SHA256(raw body, your webhook secret).
Answer with any 2xx. A failed delivery is tried 3 times. A `ping` event is sent by the Test button.

Check the signature (PHP): `hash_equals('sha256=' . hash_hmac('sha256', $rawBody, $secret), $_SERVER['HTTP_X_ETEL_SIGNATURE'])`
