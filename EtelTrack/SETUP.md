# Etel Track - setup on cPanel (about 10 minutes)

Etel Track is a vehicle tracking control room for government fleets. It lives in its own folder, `EtelTrack/`, and does not touch any other Etel system.

## 1. Make the database
cPanel > MySQL Databases: make a database, a user, give the user ALL privileges. Write down the names and the password.

## 2. Upload the files
Upload the contents of this folder to `public_html/EtelTrack/` (keep the folder structure). Do NOT upload `tests/` or `tools/`.

## 3. Make api/config.php
Copy `api/config.sample.php` to `api/config.php` and fill in the database name, user and password. Set `TRK_SETUP_KEY` to a long random text (12+ characters). Never share `config.php`.

## 4. Create the first admin
Open `https://YOUR-SITE/EtelTrack/setup.html`. Enter the setup key, your name, email and a password (10+ characters). This creates the tables and the first national admin. It works only once.
**Then delete `setup.html` from the server.**

## 5. Sign in and prepare
Open `https://YOUR-SITE/EtelTrack/`. Under **Team** add agencies (for example Traffic Police, Health Bureau) and people. A person tied to one agency sees only that agency's vehicles. Under **Vehicles** add each vehicle: you get a tracker code and a key for the tracker. To show the system before real trackers exist, press **Start demo fleet** (12 simulated vehicles; one button removes them).

## Roles
- **Viewer**: map, replay, reports.
- **Officer**: also acknowledges alerts and draws zones.
- **Admin**: also vehicles, people, keys. A national admin (no agency) also sees the Audit log and agencies.

## What to know
- Positions refresh every 5 seconds in the browser. No cron job is needed.
- Old GPS points are deleted after `TRK_KEEP_DAYS` (default 90).
- Sign-in lasts 12 hours and ends when the browser tab closes. Ten wrong passwords in 10 minutes block the sign-in for a while.
- Map pictures come from OpenStreetMap and Esri (needs internet in the browser). For heavy government use, get a paid tile service or Google Maps and change `js/map.js`.
- Amharic labels are a first draft. A native reader must check them.
- Tracker side: see `DEVICE_API.md`.

## Tests (developers)
    node EtelTrack/tests/api_test.js     # server rules, roles, device flow (needs php)
    node EtelTrack/tests/ui_test.js      # browser test with screenshots (needs playwright)
