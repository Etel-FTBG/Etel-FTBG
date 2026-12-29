# Etel Track - setup on cPanel (about 10 minutes)

Etel Track is a vehicle tracking control room for government fleets. It runs on its own address (for example `https://track.etel.et/`, on server B) with its own database, and does not touch any other Etel system. It also works in a folder such as `ethelmarket.com/EtelTrack/`: all its links are relative.

## 1. Make the database
cPanel > MySQL Databases: make a database, a user, give the user ALL privileges. Write down the names and the password.

## 2. Upload the files
Make the subdomain (cPanel > Domains) with its own document root, turn on the free SSL certificate (AutoSSL), then upload the contents of this folder into that document root (keep the folder structure). Do NOT upload `tests/` or `tools/`.

## 3. Make api/config.php
Copy `api/config.sample.php` to `api/config.php` and fill in the database name, user and password. Set `TRK_SETUP_KEY` to a long random text (12+ characters). Never share `config.php`.

## 4. Create the first admin
Open `https://track.etel.et/setup.html`. Enter the setup key, your name, email and a password (10+ characters). This creates the tables and the first national admin. It works only once.
**Then delete `setup.html` from the server.** While it is still there, national admins see a red line at the top of the app.

## 5. Sign in and prepare
Open `https://track.etel.et/`. Under **Team** add agencies (for example Traffic Police, Health Bureau) and people. A person tied to one agency sees only that agency's vehicles. Under **Vehicles** add each vehicle: you get a tracker code and a key for the tracker. To show the system before real trackers exist, press **Start demo fleet** (12 simulated vehicles; one button removes them).

## Roles
- **Viewer**: map, replay, reports.
- **Officer**: also acknowledges alerts and draws zones.
- **Admin**: also vehicles, people, keys. A national admin (no agency) also sees the Audit log and agencies.

## What to know
- Positions refresh every 5 seconds in the browser. No cron job is needed.
- Old GPS points are deleted after `TRK_KEEP_DAYS` (default 90).
- With "Stay signed in on this device" (ticked at first) a sign-in lasts 30 days, also after the page is closed. Without it: 12 hours, and it ends when the tab closes. Change the days with `TRK_REMEMBER_DAYS` in `config.php` (0 switches the choice off).
- "Sign out" ends it. A lost phone: change the person's password in Team, or use "Sign out all other devices" in My security.
- Ten wrong passwords in 10 minutes block the sign-in for a while.
- Map pictures come from OpenStreetMap and Esri (needs internet in the browser). For heavy government use, get a paid tile service or Google Maps and change `js/map.js`.
- Amharic labels are a first draft. A native reader must check them.
- Tracker side: see `DEVICE_API.md`.

## Tests (developers)
    node EtelTrack/tests/api_test.js     # server rules, roles, device flow (needs php)
    node EtelTrack/tests/ui_test.js      # browser test with screenshots (needs playwright)

## Upgrading to Phase 1 (driver and vehicle profiles)

Upload the changed files over the old ones (keep your `api/config.php`). Nothing else to do: the first time someone opens Drivers or a profile, the new tables and columns are made by themselves. Hard refresh the page (Ctrl+F5).

The demo fleet made before this upgrade has no drivers. To get demo drivers: Vehicles, Remove demo fleet, then Start demo fleet.

## Sign in with EtelID (Phase 2)

EtelID stays on server A. Etel Track on server B asks EtelID "is this EtelID and password right?" and EtelID answers. The password is never stored in Etel Track. A person can enter only if an administrator linked their EtelID in Team (deny by default).

**1. Make a key for Etel Track only.** In the browser console (F12) run the same snippet as for the setup key, with 40 characters, and keep the result private. Never paste it in chat.

**2. EtelID side (server A, File Manager).** Edit `public_html/EtelId/wp-config.php`. Look for a line `define('ETELID_SERVICE_KEYS'`.
- If it exists, add one more entry inside the list.
- If it does not exist, add this above the line `That's all, stop editing!`:

    define('ETELID_SERVICE_KEYS', '[{"app":"track","key":"YOUR-KEY","scopes":["authenticate","resolve"]}]');

The `scopes` mean this key can only check a sign-in and look an EtelID up. It cannot change anything in EtelID. Optional: add `"ips":["<server B IP>"]` so the key works only from server B.

**3. Etel Track side (server B).** In `api/config.php` add:

    define('TRK_ETELID_KEY', 'YOUR-KEY');

**4. Link people.** Team > Add person (or Edit): type the EtelID, press **Check**, choose the role and agency, Save. An EtelID-only person needs no email or password.

**5. Test.** On the sign-in page press **Sign in with EtelID**. If the button is missing, `TRK_ETELID_KEY` is empty or shorter than 24 characters.

If EtelID says the key is not valid, check that both keys are exactly the same and that server B can reach `https://ethelmarket.com` (cPanel hosts sometimes block outgoing calls; ask the host).

## Alerts to people and PDF reports (Phase 3)

Every alert (speeding, emergency button, zone, offline, low battery, back online) can be sent to a person by **Telegram** and/or **email**. A PDF fleet report can be downloaded, emailed on request, or emailed every Monday morning.

How it works: an alert is written to a waiting list. A small worker, `api/cron.php`, sends the waiting list every minute. It also raises the "stopped reporting" alert when nobody has the map open.

**1. Cron job (needed for everything below).** cPanel > Cron Jobs > "Once Per Minute" and add this command (change `etelet` and the folder to yours):

    /usr/local/bin/php /home/etelet/track.etel.et/api/cron.php

Use the PHP path cPanel shows next to the box if it is different. Without this job alerts are queued but never sent.

To see that it works: wait 2 minutes, sign in as a national admin and open **My security**. The card **System check** shows the last run of the job and the last good backup, with a red line when the job has not run for 5 minutes.

**2. Email, from your own mailbox (recommended).** Plain server mail often lands in spam or never arrives. A real mailbox on your domain is much better.
- cPanel > **Email Accounts** > Create. Example `alerts@etel.et`, a strong password (keep it private, never in chat).
- Next to the new mailbox press **Connect Devices**. Under "Mail Client Manual Settings" copy the **Outgoing Server** name and the **SSL port (465)**.
- In `api/config.php` add:

      define('TRK_SMTP_HOST', 'mail.etel.et');
      define('TRK_SMTP_PORT', 465);
      define('TRK_SMTP_SECURE', 'ssl');
      define('TRK_SMTP_USER', 'alerts@etel.et');
      define('TRK_SMTP_PASS', 'THE-MAILBOX-PASSWORD');

- Notifications now shows "Emails are sent from alerts@etel.et". Press **Send test message**.
- If the test says `SMTP: cannot connect` or a certificate error, try the server's own host name from the Connect Devices box instead of `mail.etel.et`, or ask the host. As a last resort add `define('TRK_SMTP_NOVERIFY', true);` (it skips the certificate name check; it is safe only when the host is the same server).
- Also check **Email Deliverability** in cPanel. It should show SPF and DKIM as valid for the domain (press Repair if not).
- Without these lines Etel Track falls back to plain server mail (`TRK_MAIL_FROM`).

**3. Telegram.** In Telegram open **@BotFather**, send `/newbot`, choose a name, and copy the token it gives you. In `api/config.php` add:

    define('TRK_TG_TOKEN', 'THE-TOKEN-FROM-BOTFATHER');

Never paste the token in chat. If it ever leaks, send `/revoke` to BotFather and make a new one. Server B must be able to reach `https://api.telegram.org`.

**4. Each person.** Sign in, open **Notifications** in the menu. For Telegram press **Connect Telegram**, send the code to the bot, press **I sent it**. Tick what you want, choose which alerts, press **Save**, then **Send test message**. A person with only an EtelID (no email) needs an administrator to add an email in Team before email works.

**5. Who gets what.** A person gets alerts only for vehicles they may see: a national person gets all, an agency person only their agency's.

**6. Upgrading an older install.** Upload the files. The new tables are made automatically the first time someone opens Notifications or the cron job runs.

## Trips, service reminders and driving score (Phase 4)

Nothing to set up. Upload the files and press Ctrl+F5. The new tables and columns are created by themselves the first time someone opens a vehicle or driver profile.

- **Service reminders** (oil, tyres, inspection...) are checked by the same cron job as Phase 3, every 10 minutes. A reminder that is coming up or due raises an alert, and goes to Telegram and email like other alerts. Expiring papers (14 days before) also raise one alert.
- **Odometer** is counted from GPS distance. Use the Set button on the vehicle profile to type the real dashboard reading.
- **Driving score** is worked out from GPS speed: time over the limit, and harsh braking or acceleration estimated from speed change between points. It needs 5 km of driving. For best results the tracker should send a point every 5 to 10 seconds. A real accelerometer gives better results (later).
- **Trips** start when the vehicle moves and end after 5 minutes standing still. The Replay button opens that trip on the map.

## Other tracker brands through Traccar, and sensors (Phase 5)

Our own Arduino tracker keeps working as before. To also show trackers from other makers (Teltonika, Concox, Queclink, Coban, Ruptela and 200+ more) you need a **Traccar** server (free, traccar.org). The trackers talk to Traccar; Traccar forwards every position to Etel Track.

1. Make a long random key (24+ characters) and put it in `api/config.php`: `define('TRK_TRACCAR_KEY', 'YOUR_KEY');` Never share it.
2. In Traccar's `traccar.xml` add:
   - `forward.enable` = `true`
   - `forward.json` = `true`
   - `forward.url` = `https://track.etel.et/api/traccar.php?key=YOUR_KEY`
3. In Etel Track open the vehicle profile, press Edit, and type the tracker's IMEI (the Traccar "identifier") in **Tracker ID**. A position from a tracker that has no vehicle is refused.
4. Vehicles page, button **Other tracker brands** shows this guide and whether the link is on.

**Sensors.** If the tracker sends them, the vehicle profile shows fuel level, temperature, external power and door, with a 24 hour graph. Alerts: fuel drops 15 points or more within 30 minutes (possible theft), external power is cut, temperature above the limit set in the vehicle profile, door opened while parked. Our own tracker can send `fuel`, `temp`, `pwr` and `door` on `device.php`.

Traccar itself needs its own small server (a VPS or a computer that stays on). It cannot run on normal cPanel hosting. Upgrade of an old database is automatic.

## Share links, API, webhooks and the app (Phase 6)

Nothing to set up. Upload the files, press Ctrl+F5. New tables are made by themselves.

- **Share location.** Vehicle profile, button **Share** (officers and admins). Choose 1 hour to 7 days. The link opens `share.html` and shows only that vehicle on a map (plate, position, speed, last hour of route). No driver, phone or papers. The link is shown only once; stop it any time in the same window or under Integrations.
- **API keys.** Menu **Integrations** (admins). A key gives read-only access to vehicles, positions, trips and alerts through `api/v1.php`. An agency admin's key only sees that agency. Keys are shown once; delete a key to stop it. 120 calls a minute per key.
- **Webhooks.** Integrations, New webhook. Every new alert is sent as signed JSON to your https address (checks: https only, public addresses only). Keep the secret; the header `X-Etel-Signature` is `sha256=` plus the HMAC-SHA256 of the body. Sending happens in the same cron job as Telegram and email, so keep the cron job running every minute. Failed sends are tried 3 times.
- **App (PWA).** The browser offers "Install app" (also a button in the menu). It needs https, which track.etel.et has. After an update that changes `sw.js` or `offline.html`, raise `CACHE` in `sw.js`. The app never stores positions or tokens offline; with no network it shows a friendly "No connection" page.

## Hardening: two-step login, backups, data rules (Phase 7)

Upload the files and press Ctrl+F5. Old databases upgrade by themselves (new columns and a table) the first time someone signs in.

**Two-step login (authenticator app).** Menu **My security**. Each person can turn it on: scan the QR picture with Google Authenticator, Microsoft Authenticator, Aegis or 2FAS, type the 6-digit code, and save the 8 recovery codes (each works once). From then on sign-in asks for the code after the password. People who sign in with EtelID are covered by EtelID's own two-step login.
- A person who lost the phone: Team page, **Reset** next to their name (an admin does it). They are signed out everywhere and can set it up again. They can also use one recovery code.
- To make it **required**, add to `api/config.php`: `define('TRK_REQUIRE_2FA', 'admin');` (`'admin'`, `'officer'` = admins and officers, or `'all'`). A person who has not set it up yet can only open My security until they do. Start with `'admin'` and make sure the admins have their recovery codes first.

**Backups.** The cron job (every minute, already set up) makes a backup each night (02:00 to 06:00) and keeps the last 14 in `api/data/backups/` (a folder the web cannot open). Menu **My security** (national admins) shows them, **Back up now**, and **Download**.
- **Download a copy now and then and keep it somewhere else** (a different computer or drive). A backup on the same server is lost together with the server.
- To **encrypt** the backups add a long random key to `api/config.php`: `define('TRK_BACKUP_KEY', '16 or more random characters');` and keep that key safe: without it an encrypted backup cannot be opened.
- Each backup holds the people (password hashes and two-step secrets), vehicles, drivers, papers, zones, alerts, the audit log and 30 days of GPS history (`TRK_BACKUP_POSITIONS_DAYS`). It does not hold sign-in sessions.
- **Restore** (an emergency; it REPLACES the data with the backup). In cPanel open **Terminal** (or ask your host) and run:
  `php /home/ACCOUNT/track.etel.et/api/restore.php /home/ACCOUNT/track.etel.et/api/data/backups/FILE --yes`
  An encrypted backup needs the same `TRK_BACKUP_KEY` in `config.php`. The program refuses a changed, cut-short or wrongly keyed file and changes nothing in that case. Try a restore once on a test copy before you ever need it.

**How long data is kept** (deleted automatically at night): GPS history 90 days (`TRK_KEEP_DAYS`), alerts 365 (`TRK_KEEP_ALERTS_DAYS`), audit log 730 (`TRK_KEEP_AUDIT_DAYS`), driving score numbers 365 (`TRK_KEEP_DAILY_DAYS`). Values that are too small are ignored. My security shows the rules and the last clean-up.

**Who looked at what.** The Audit log now also records who opened a driver profile, a vehicle route (Replay) or a report (the same person and the same thing within 10 minutes is written once).

## The emergency screen

When a tracker sends the emergency button, every signed-in screen shows it on top of the page, with sound, until one officer or administrator presses **I am handling it**.

- **Sound:** a browser plays sound only after the page was touched once. After signing in this is already so. If a screen says "Sound is off", press **Turn on sound**.
- The control room screen must stay signed in (tick "Stay signed in on this device" there) and the computer must not sleep.
- To test without a tracker: add a test vehicle (Manage > Vehicles), keep its code and key, and open `https://YOUR-SITE/api/device.php?id=CODE&key=KEY&sos=1`. **This is a real alert: tell your team first.** Delete the test vehicle afterwards. The key stays in the browser history, so never do this with a real tracker's key.

## Alarms (both are off until you switch them on)

- **A vehicle that does not come back.** Zones > pencil (or a new zone) with a rule that alerts when a vehicle leaves > **If it does not come back** > Warn again after 5, 10, 15 or 30 minutes. First the normal warning; after that time a second warning; after the same time again a loud alarm on every screen until an officer presses **I am handling it**. It stops by itself when the vehicle is back. Each zone counts by itself.
- **Engine start and stop.** Fleet > open a vehicle > **Engine alarm**: off, always, or only between two hours. It needs a tracker connected to the ignition wire; without the wire no engine alarm comes.
- The every-minute job sends the Telegram and email messages and raises the second warning when nobody has the map open.
- Etel Track never sends anything to the vehicle: it cannot stop the engine or lock the doors.
