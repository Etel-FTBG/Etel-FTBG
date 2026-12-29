# Etel Track: 10-minute demo for a government customer

For: Dagi. Plain words, real screens. Read it once, then use it as your notes.
Rule of the demo: **show it working, say it simply, never promise what is not built.**

## 1. Before the demo (do this the day before)

The menu: Live map, Alerts, Fleet, Replay, Reports, Manage. **Vehicles** is under Fleet (Manage vehicles) or Manage. **Zones**, **Team**, **Audit log**, **My security** and **My alerts** (Telegram and email, before called Notifications) are under Manage. On a phone, Manage is the **More** tab.

| Check | How |
|---|---|
| Latest files are on server B | Phases 1 to 7 and the vehicle pictures are uploaded, Ctrl+F5 done |
| Sign in works on the machine you will present with | Use EtelID or email. Have your two-step phone ready (My security) |
| Demo fleet is running | Vehicles page, button **Start demo fleet** (12 simulated vehicles). It starts fresh: remove it and start it again the morning of the demo |
| Vehicles only move while the Live map is open | Open the Live map 1 minute before you start, and keep that tab open |
| Telegram is connected on YOUR phone | Notifications page, status Connected. Press **Send test message** once: it must arrive |
| Mobile data or Wi-Fi works | The map pictures need internet. Have a phone hotspot as a backup |
| Second device ready | Your phone, to open the share link and show Telegram |
| Backup plan | Screenshots of the 6 key screens in a folder (in case the internet fails) |
| Do NOT show | Setup pages, config files, the cPanel, passwords |

**Say honestly at the start:** "These 12 vehicles are a simulation of Hawassa traffic, so I can show every feature today. For a real pilot we put trackers in your vehicles."

## 2. The story (10 minutes)

### 0:00 to 0:45. The problem (talk, no screen)
> "Today you do not know where your vehicles are, how fast they drive, or whether the driver's papers are valid, until something goes wrong. Etel Track shows all of it on one screen, in real time, and tells you when something is wrong."

### 0:45 to 2:30. Live map (menu: Live map)
1. Show the map: "12 vehicles, every kind: ambulances, buses, patrol cars, a motorbike." Point at the pictures: green = moving.
2. Click the filter buttons (Moving, Parked, Offline). "At a glance: who is moving, who is parked, who lost signal."
3. Click one vehicle (an ambulance). Show speed, driver, battery, today's distance. Press **Follow**: the map follows it.
4. Type a plate in the search box.
> "Every number here is live. This ambulance is at 57 km/h and its driver is Selam."

### 2:30 to 4:00. Alerts that reach people (menu: Alerts, then your phone)
1. Open **Alerts**: speeding (a vehicle over its limit), a vehicle entering a zone, low tracker battery.
2. Open **Zones**: "I draw a zone on the map, for example the city centre. When a vehicle crosses the border, the system tells you."
3. Show your phone: the same alert arrived on **Telegram**. (If nothing new arrives, press **Send test message** on Notifications and show that.)
> "The control room does not need to watch the map all day. The system calls you."

### 4:00 to 5:30. Replay and trips (menu: Replay, or vehicle profile)
1. Replay: choose a vehicle. The day shows as trips; press one trip, then press play. "Every second of the route is kept."
2. Open the vehicle profile: **Trips** card (start, end, distance, top speed) and **Driving score** (over the limit, harsh braking).
> "If there is a complaint or an accident, you can prove where the vehicle was. The score shows which drivers need training." 
Say: "The score is worked out from GPS speed. A sensor in the vehicle makes it more exact."

### 5:30 to 6:30. Drivers, papers and service (menu: Drivers)
1. The **Papers that need attention** box: licence, insurance, annual inspection (Bolo), road tax. Some are expired on purpose in the demo.
2. A vehicle profile: **Service reminders** (oil, tyres) by distance and days, with the odometer.
> "No more expired insurance. The system warns 14 days before."

### 6:30 to 7:30. Reports (menu: Reports)
1. Show the answer at the top (the last 7 days), then the days and "Needs attention". Press **Download PDF**: a clean report per vehicle (distance, stops, speeding, alerts). Open it.
> "Your director gets this on paper or by email." (Only say "by email every Monday" if the email setup on server B is finished.)

### 7:30 to 8:30. Share a vehicle (vehicle profile, button Share)
1. Press **Share**, choose 1 hour, **Make link**, press **Telegram**, send it to your phone.
2. On your phone open the link: a map with that one vehicle, no sign-in. Back on the computer press **Stop link**; reload the phone: "This link has ended."
> "You can show a minister or a customer where one vehicle is, for one hour, without giving them access to anything else."

### 8:30 to 9:30. Control and security (menus: Team, My security, Audit log)
1. **Team**: roles (viewer, officer, admin) and agencies: "The health office sees only its own vehicles."
2. **Audit log**: "Every action is recorded, and also who looked at a driver's profile or a vehicle's route."
3. **My security**: two-step login with an authenticator app, nightly backups, and the rules for how long data is kept.
4. Mention: sign in with **EtelID**. An API and webhooks exist so other government systems can connect.
> "Vehicle locations are sensitive. Access is by person, recorded, and protected by a second code."

### 9:30 to 10:00. Close
> "This is ready for a pilot: 5 to 10 of your vehicles, 30 to 60 days, real trackers. You tell us what you would like to see on the screens, and we measure the result together."

## 3. Questions you will get, and honest answers

| Question | Answer |
|---|---|
| Does it work with real trackers? | Yes by design: our own tracker (ESP32 + GPS + SIM) and many other brands through a free server called Traccar. **Say plainly: the first real hardware test is still ahead of us**, and a pilot is that test. |
| How exact is the position? | GPS: normally within a few metres in the open, worse between tall buildings. |
| What if the vehicle has no mobile signal? | The tracker keeps its points and sends them when the signal returns. The history has no hole. |
| Where is the data stored? | On Etel's server today. We can move it to a server you choose. (Do not name a country or data centre unless you have checked.) |
| How many vehicles can it handle? | A pilot of a few dozen on the current hosting. A national rollout needs a bigger server, which is normal. |
| Can we cut the engine remotely? | Not built yet. It is a planned feature with safety rules (never while moving). |
| Is there an app? | It installs on a phone from the browser like an app. A store app can come later. |
| Amharic? | The menus have an Amharic version being reviewed by a native speaker. |
| SMS alerts? Cameras? | Planned, not built yet. Telegram and email work today. |
| What does it cost? | Decide this before the meeting (trackers, SIM data, hosting, support). Do not invent a price in the room. |
| What if you disappear? | Backups are made every night and can be downloaded; the customer can keep a copy. |

## 4. Never say
- "Fully tested with real vehicles" (not yet).
- "Works for the whole country today."
- Prices, dates or numbers you have not decided.
- That email reports work, unless the email setup on server B is done and a test mail arrived.

## 5. If something goes wrong
| Problem | What to do |
|---|---|
| Map picture is empty or grey | Internet is slow. Switch to the phone hotspot, or say "the map pictures come from the internet" and carry on with the list and panels |
| Vehicles do not move | The Live map tab was closed. Open the Live map and wait 10 seconds |
| No new Telegram message | Use **Send test message** |
| Sign-in problem | Use the screenshots folder and tell the story from them |

## 6. After the demo: next steps to offer
1. Choose 5 to 10 vehicles for a pilot.
2. Choose the tracker (4G module recommended; ready-made trackers through Traccar are also possible).
3. Agree who sees what (agencies and roles) and the alert rules (speed limits, zones).
4. Agree the 30 to 60 day review date and what success means (for example fewer speeding events, no expired papers).
