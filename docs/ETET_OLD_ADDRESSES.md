# Old ethelmarket.com app addresses -> the new names (3 Dec 2026)

Goal (Dagi): someone who opens the OLD front address of an app on ethelmarket.com lands on the new short name. First version = **302** (temporary), so it can be undone.

| Old address (ethelmarket.com or www.) | Goes to |
|---|---|
| /delivery/ | https://delivery.etel.et/ |
| /delivery/ride/ | https://ride.etel.et/ |
| /Etel.Pay/ and /Etel.Pay/wallet/ | https://pay.etel.et/ |
| /Etel-Madeya/ | https://gas.etel.et/ |

## What is NEVER redirected (on purpose)
- Anything that is not the app's front address: pages like `/delivery/customer`, `login.html`, every file, the API, `sw.js`, manifests, uploads. Installed apps start on `login.html` or with `?source=pwa`, so they stay on ethelmarket.com and keep working.
- Any visit with `?source=pwa` in the address (the installed Ride, Driver, Courier and Service apps start like this).
- The Driver and Courier apps (`/delivery/driver/`, `/delivery/courier/`), Admin, Taxi, Market, EtelId, NFC and QR pages.
- Everything that is not a plain page visit: only GET and HEAD, and only when the browser says it is opening a page (`Sec-Fetch-Dest: document`). A service worker, the app code, the ETEL app and search engines do not send that, so they are not moved.

## Why the rule is inside each app folder
Each app folder has its own `.htaccess`; a rule in `public_html/.htaccess` is NOT run for requests inside those folders. So the same 5-line block is at the top of `delivery/.htaccess`, `Etel.Pay/.htaccess`, `Etel.Pay/wallet/.htaccess` and `EtelMadeya/.htaccess` (the live folder is `Etel-Madeya`).

## Files to upload (Dagi, provider A / greyhound), keep the folder paths
`delivery/.htaccess`, `Etel.Pay/.htaccess`, `Etel.Pay/wallet/.htaccess`, `Etel-Madeya/.htaccess` (this one is `EtelMadeya/.htaccess` in the zip). Make a copy of each live file first (`.htaccess.bak5`). Upload ONE app at a time, test, then the next. Clear SpeedyCache.

## Tests (private window)
- `https://ethelmarket.com/delivery/ride/` goes to `https://ride.etel.et/` (and `www.` the same).
- `https://ethelmarket.com/delivery/` goes to `https://delivery.etel.et/`; `/Etel.Pay/` goes to `https://pay.etel.et/`; `/Etel-Madeya/` goes to `https://gas.etel.et/`.
- `https://ethelmarket.com/delivery/ride/?source=pwa` STAYS on ethelmarket.com.
- `https://ethelmarket.com/delivery/customer` and `https://ethelmarket.com/Etel.Pay/wallet/login.html` STAY.
- An installed Ride / Driver / Courier / Pay app still opens.
- `ride.etel.et`, `delivery.etel.et`, `pay.etel.et`, `gas.etel.et` still open as before.

## Honest notes
- Roll-back: put the `.bak5` copy back (a 302 is not remembered by browsers).
- A sign-in is kept per address: someone who signed in on ethelmarket.com signs in again on the new name.
- Tested on a local Apache copy only (every case above, with and without the page header, POST, `source=pwa`). NOT run on LiteSpeed.
- After a week with no problems: 301 and the Search Console "Change of address" are separate, later steps (the redirect of the home page is in `docs/ETET_REDIRECT.md`).
