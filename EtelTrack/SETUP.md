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
**Then delete `setup.html` from the server.**

## 5. Sign in and prepare
Open `https://track.etel.et/`. Under **Team** add agencies (for example Traffic Police, Health Bureau) and people. A person tied to one agency sees only that agency's vehicles. Under **Vehicles** add each vehicle: you get a tracker code and a key for the tracker. To show the system before real trackers exist, press **Start demo fleet** (12 simulated vehicles; one button removes them).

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
