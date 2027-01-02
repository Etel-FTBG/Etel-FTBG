# Coming Soon gate for all companies

One master switch. When it is ON, the public sees a Coming Soon page. These people skip it:
- the admin and chosen EtelId members (they get a signed pass cookie when they sign in to EtelId),
- chosen IP addresses (exact or like `196.188.0.0/16`),
- chosen devices (the admin makes a device link once, opens it on that device, and that browser gets a pass).

EtelId itself is never closed: people must be able to sign in.

## Steps (we build it in three safe steps)
1. **Step 1 (done, PR 1020): the engine and the settings panel. Nothing is closed yet.** Files: `EtelGroup/php/coming_soon.php`, `EtelGroup/php/data/.htaccess`, `EtelId/includes/class-etelid-soon.php`, the panel in Etel-ID > Settings. The switch is OFF by default.
2. **Step 2 (this change): the gate is now enforced on Delivery / Ride / Driver / Courier (the API `delivery/api/boot.php` answers 503 `coming_soon` to the public) and the Coming Soon page covers every web page that loads `etel-langs.js` (all systems).** New files: `EtelGroup/api/soon_status.php`, `EtelGroup/js/etel-soon.js`. `etel-langs.js` loads the script; its `?v=` went 11 -> 12 on every page.
3. **Step 3 (this change): the same gate on the APIs / pages of Pay, Taxi, Gebeya, Madeya and Etel AI.**

## Install step 1 (provider A, File Manager)
1. Upload `EtelGroup/php/coming_soon.php` and `EtelGroup/php/data/.htaccess` (make the folder `EtelGroup/php/data` if it is not there; it must be writable, 755).
2. Upload the plugin files in `EtelId/wp-content/plugins/etel-id-v3/` (`etel-id.php`, `includes/class-etelid-soon.php`, `admin/class-etelid-admin.php`, `admin/views/settings.php`).
3. Open Etel-ID > Settings: the new panel "Coming Soon (all companies)" is at the bottom. Leave it OFF until step 2 is live.

## Safety
- Fails open: if the settings file is missing or broken, the site stays open.
- Emergency OFF without signing in: create an empty file `EtelGroup/php/data/SOON_OFF` (or set `ETEL_SOON_OFF=1`). Delete the file to switch it back.
- The settings file is `coming_soon.data.php`: it starts with a line that answers 404 if someone opens it in a browser. Device codes are stored as hashes; the code is shown once.
- Phone networks in Ethiopia share IP addresses between many people: use IPs only for the office. Devices and members are the better way.
- A pass cookie belongs to one name (ethelmarket.com, etel.et, id.etel.et are separate). Open the device link on the name you use.
- "Sign everyone out of the pass" makes a new secret: every pass stops working.

## Step 2 details
- Open always: EtelId (sign-in), `privacy`, `terms`, `cookie-policy`, `delete-account` pages (Play Store needs them), the health actions `ping`, `db_ping`, `version_check`, `session_ping`, cron scripts, payment callbacks and the Telegram webhook (they are separate files, not the API router).
- Not yet closed: the APIs of Pay, Taxi, Gebeya, Madeya, ERP (step 3). Their web pages already show the Coming Soon page.
- The page script is the public-facing screen; the API gate is the real protection of the data.
- Admins: sign in to EtelId first (on the same web address), then open the admin page. That sets the pass. Or keep your office IP / your device link.
- Test it: switch ON in Etel-ID > Settings, open the site in a private window (you see Coming Soon), then open your device link in the normal window (you pass).

## Step 3 details
- Gated now: Etel Pay API (`Etel.Pay/wallet/api/v2_verify.php`, open: `ep_ping`), Etel Taxi API (`EtelTaxi/api/boot.php`), Madeya API and page (`EtelMadeya/api/index.php`, `EtelMadeya/index.php`), Etel AI chat (`EtelAi/api/chat.php`), Gebeya shop (`EtelGebeya/public/index.php`; payment callbacks `/payments/` and `/install` stay open).
- NOT gated on purpose: the separate server-to-server files (NFC charge / check wallet / member lists, Chapa and Telebirr callbacks, cron scripts, updater files), the Group API (public marketing data), EtelERP (Frappe, its own login).
- Internal calls keep working: a request with the `X-Etel-Service-Key` header, or from this same server / localhost, is let through (the target system still checks its own key). This also covers Etel AI calling the Delivery API.
- Config files (`Etel.Pay/wallet/api/config.php`, `EtelTaxi/api/config.php`) are NOT touched: they hold the real secrets on the server.

## The Coming Soon screen (sunrise over the lake, 2 Jan 2027)
- `EtelGroup/js/etel-soon-ui.js` draws the same look as the launch poster and video: night sky, the sun rising behind Tabor hill, light moving on the lake, the group emblem, "Coming soon to Hawassa" in Amharic and English, the message from Settings, two call buttons (0961 159 999, 0989 184 444) for drivers and couriers, and a "Member sign in" link. It replaces the gold-rays screen of 1 Dec 2026. "Reduce motion" shows the finished picture, still.
- Register button and call buttons: registration stays open while the gate is ON (see below). The call buttons are for people who want help.
- `EtelGroup/js/etel-soon.js` decides and loads the screen only when needed (`etel-soon-ui.js?v=3`); if the screen file cannot load, a plain gold-and-blue screen is shown. Server pages (Gebeya, Madeya) use the same screen through `window.__ETEL_SOON_FORCE`.
- No video is downloaded: the picture is CSS and one small SVG. It uses the emblem `EtelGroup/icons/brand/etel-group-master.webp` (fallback `icon-512.png`) and the site's own fonts in `delivery/fonts/`, so it works under every page's CSP.
- Test: `NODE_PATH=$(npm root -g) node delivery/tests/ui_coming_soon.js` (local, not in CI).

## Registration stays open (2 Jan 2027)
- A new Driver, Courier or Service Giver can register while the gate is ON, on the web (`apply.html`) and from the ETEL app's "Become ..." cards. No app update is needed.
- The Delivery API lets only the actions in `delivery/api/lib/soon_signup.php` through for the public: Etel-ID sign-in, the `work_apply_*` forms, the map key, languages and the app's version check. Everything else stays closed.
- The sign-in page is not covered when it is opened to register (`login.html?apply=1` or `?role=driver|courier|service_giver`).
- After sending, the form says "Application sent" and shows no button into the closed apps. The office approves in Admin as usual.
- NOT open while the gate is ON: the Courier, Driver and Business apps themselves, so a shop can not yet add papers or a menu. Agent sign-up is not open either.
- Tests: `php delivery/tests/soon_signup_unit.php`, `node delivery/tests/ui_soon_signup.js` (local).

## Madeya: the live folder is `Etel-Madeya` (1 Dec 2026)
The live Madeya is `public_html/Etel-Madeya/` (the repo folder is `EtelMadeya`; the server also has an older `EtelMadeya` copy). The Coming Soon gate lines are in `index.php` and `api/index.php`: upload them to `Etel-Madeya/` too (compare dates and sizes with the live files first, and back up). Then gas.etel.et and /Etel-Madeya/ are closed to strangers.

## Registration: Etel-ID first

`delivery/apply.html` for a signed-out person shows "First: your Etel-ID" (`delivery/js/apply-start.js`).
"Create my Etel-ID" opens `/EtelId/apply/?next=delivery&state=..&return=..`: only the Full Registration (a quick Etel-ID is
limited to Ride). The success screen has "Continue: choose your work", which goes through the EtelID hand-off
(`EtelID_SSO`, app `delivery-join`) back to the apply page; `work_apply_sso` swaps the one-time code for a Delivery
sign-in (same checks as `etelid_login`). The action is in `lib/soon_signup.php`, so it works while Coming Soon is on.
If Etel-ID requires a verified phone and SMS does not work, the page says so: verify it by hand in the console (Members).

The Coming Soon screen also asks everyone to get an Etel-ID ("Bigger things, gifts and benefits are coming"). The ETEL app shows
the same above its sign-in card (`Etel-Driver-App/src/components/JoinCard.tsx`).
