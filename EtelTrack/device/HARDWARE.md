# Etel Track tracker: parts, wiring and bench test

For: ESP32-CAM (AI-Thinker) + SIM800L + GY-NEO6MV2 GPS (the parts photo). Program: `etel_track_tracker.ino`.
Status: the program logic is checked on a computer (see the end). **Nothing here has run on real hardware yet.** Pin facts come from the public board documents: check them against your own board (clones differ).

## 1. What each part does

| Part | Job | Note |
|---|---|---|
| ESP32-CAM | the brain | no USB: you need a USB-to-serial adapter (see section 2). The camera is not used yet |
| SIM800L | sends data over the mobile network | **2G only, no modern https** (section 6) |
| GY-NEO6MV2 + ceramic antenna | GPS position | antenna must see the sky |
| LM2596 x2 | turn car 12 V into 4.0 V (SIM800L) and 5.0 V (ESP32-CAM, GPS) | set the voltages first (section 4) |
| 1000 uF capacitor | helps the SIM800L when it sends (big power bursts) | as close to the SIM800L as possible, long leg to +, stripe to GND |
| 1N4007 diode | in series with the 12 V input: wrong-way connection cannot burn the board | (a second 1N4007 across the relay coil, later) |
| Relay + 2N2222 + resistors | engine cut | **not used in this version.** Do not wire it yet |
| LED + 220 ohm resistor | status light | GPIO2 -> 220 ohm -> LED long leg; LED short leg -> GND |
| Buzzer, I2C module, breadboard, KF301 terminal | spare / bench use | breadboard is fine for the bench, not for the car |

## 2. Parts you still need (not in the photo)

- **USB-to-serial adapter, 3.3 V logic** (FTDI / CP2102 / CH340), or the **ESP32-CAM-MB** base. Without it you cannot load the program.
- **Fuse holder + 2 A fuse** on the 12 V wire, and a **TVS diode** (SMBJ24A or P6KE24A) across the 12 V input. Car power has spikes that destroy the LM2596 (limit 40 V).
- **SIM card** with a data plan, PIN code switched off, and a phone that proves it works.
- **Resistors 33 k and 10 k** for the ignition wire (only if you want ignition sensing).
- Multimeter, 12 V supply or car battery, jumper wires, a box.
- Later: a 4G module (SIM7600 or A7670) is the safer choice (section 6).

## 3. Wiring

Pins used on the ESP32-CAM header (these avoid the pins the board needs for starting, the camera flash and the PSRAM chip):

| From | To | Pin |
|---|---|---|
| GPS TX | ESP32-CAM | **GPIO13** |
| SIM800L TXD | ESP32-CAM | **GPIO14** |
| SIM800L RXD | ESP32-CAM | **GPIO15** |
| LED (through 220 ohm) | ESP32-CAM | **GPIO2** |
| Ignition (optional) | ESP32-CAM | GPIO16, set `PIN_IGNITION 16` in the sketch |
| all GND | | joined together: LM2596, ESP32-CAM, SIM800L, GPS |

Power:

    car +12 V -> fuse -> 1N4007 (stripe toward the board) -> LM2596 #1 IN+ and LM2596 #2 IN+   (TVS across IN+ and GND)
    car GND ----------------------------------------------> both LM2596 IN-
    LM2596 #1 OUT (set to 4.0 V) -> SIM800L VCC, with the 1000 uF capacitor across VCC and GND
    LM2596 #2 OUT (set to 5.0 V) -> ESP32-CAM 5V pin and GPS VCC

Notes:
- GPS module: VCC to the 5 V rail (it has its own regulator), GND, TX to GPIO13. Its RX is not connected.
- SIM800L: it must **not** get 5 V (dead module). 4.0 V and a short thick wire. The 3.3 V signals of the ESP32 can go straight to RXD (commonly done). Put the helical antenna on the antenna pad (or the u.FL connector, whichever your module has).
- Do not use the ESP32-CAM 5 V pin and the USB-serial adapter 5 V at the same time. For uploading, power the board from the adapter only.
- Ignition (optional): 12 V from a wire that is on only when the key is on -> **33 k** -> GPIO16, and **10 k** from GPIO16 to GND (gives about 2.8 V at 12 V). Never connect 12 V straight to a pin.
- GPIO16 is tied to the camera's PSRAM chip on some boards. If the board does not start with it connected, leave the ignition off (`PIN_IGNITION -1`): the server then guesses engine on from speed.
- GPIO0 must stay free (GND only while uploading). GPIO12 and GPIO15 must not be pulled high at start. GPIO4 is the very bright white flash LED: leave it alone.

## 4. Before you connect any module

1. Connect only the 12 V supply + fuse + diode + LM2596 boards. **Nothing else.**
2. With the multimeter, turn the LM2596 screw until #1 reads **4.00 V** and #2 reads **5.00 V**. (Turn slowly; the screw has many turns.)
3. Power off, then connect the modules.

## 5. Bench test, step by step

Do every step in order. Stop at the first step that fails.

| Step | What you do | You should see |
|---|---|---|
| 0 | Server check from a computer: `node EtelTrack/tools/simulate_device.js https://track.etel.et TRK-xxxxx KEY 5`. In Etel Track, add a vehicle (Vehicles page) first: the code and key are shown **once**. | Lines `200 OK,...` and the vehicle moving on the Live map |
| 0b | For the SIM800L: open `http://track.etel.et/api/device.php` (http, not https) in a browser | the text `ERR,missing id or key`. If the browser jumps to https, the SIM800L cannot connect (section 6) |
| 1 | Fill in `DEVICE_ID` and `DEVICE_KEY` in the sketch. Board "AI Thinker ESP32-CAM". Upload (GPIO0 to GND, press reset, upload, remove GPIO0 wire, press reset). Open the serial monitor at 115200. | `Etel Track tracker starting` |
| 2 | Add the GPS, put the antenna at a window or outside. | LED blinks fast. The GPS module's own LED starts blinking when it has a fix (first fix can take 5 to 15 minutes, later 30 seconds) |
| 3 | Add the SIM800L with the SIM card. | `network ready` in the monitor (up to a minute). If not: SIM PIN, airtime, 2G coverage, power (SIM800L reboots when the supply is weak) |
| 4 | Wait with a fix. | `server: 200 OK,...` and the LED blinks once every 3 seconds. The vehicle appears on the **Live map** |
| 5 | Walk or drive slowly outside with the tracker for 10 minutes. | A line on the map. Replay shows the walk. Speed is correct |
| 6 | Outage test: take off the SIM800L antenna for 2 minutes, put it back. | During the gap the LED double-blinks. After it, the missing points arrive together and the Replay line has no hole |
| 7 | Car test: power from the car, drive 30 minutes. | Trip in the Trips card, odometer grows, driving score appears after 5 km |
| 8 | Wrong key test (optional): change one letter of the key. | Monitor: `WRONG tracker code or key`. Nothing is lost: fix the key and the saved points go out |

Pass when steps 4 to 7 work. Write down what you saw (photos of the monitor and the Live map): this is what you show your friend and the customer.

## 6. Know this before you promise anything

- **SIM800L and https.** `track.etel.et` uses https. The SIM800L cannot do modern https. Options: (a) a **4G module (SIM7600 / A7670)** and https (recommended; set `MODEM_IS_SIM800 0`), or (b) allow plain http for `api/device.php` only. With plain http the secret key travels openly: bench tests only.
- **2G is being switched off** in many countries. Ask your operator how long 2G stays in your area.
- **Power drain.** The tracker never sleeps: about 60 to 80 mA from the car (1.5 to 2 Ah a day). On a vehicle that stays parked for weeks, the battery can go flat. Later we can add sleep.
- **Engine cut** is a safety matter (never while moving) and needs the relay wired through an existing car relay. It is a later feature.
- **Driving score** works best with a point every 10 seconds or faster (`SEND_MOVING_SEC`).
- **Heat:** the box in a hot car dashboard can reach 70 C. Keep the SIM800L and the capacitor away from direct sun.

## 7. LED meaning

| LED | Meaning |
|---|---|
| fast blinking | no GPS fix yet |
| two short blinks every 2 seconds | has a fix, points not sent yet (no network or wrong key) |
| one short blink every 3 seconds | all good |

## 8. What was tested without hardware

`node EtelTrack/tools/sketch_check/run.js` builds the real sketch on a computer with a fake modem, fake GPS and fake clock, and runs it against the real server code. It checks: no point before the GPS fix, 10-second spacing, the parked interval, points saved during a network outage arrive together and in order, the server odometer, and that a wrong key is reported and loses nothing. It does **not** test the GPS parser, the SIM800L, https, power or the antennas.
