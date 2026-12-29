# Rebuild the five phone apps (TWA) with the new logo (23 Dec 2026)

Dagi (23 Dec 2026): the apps downloaded from the master page etel.et still show the OLD logo.

## What I found (read-only; I downloaded the files from ethelmarket.com/delivery/apk/ and opened them)
| File on the server (`/delivery/apk/`) | Built | Icon inside |
|---|---|---|
| `ኢE_Delivery.apk`, `ኢE_Ride.apk`, `ኢE_Driver.apk`, `ኢE_Courier.apk`, `ኢE_Service.apk` | 16 Aug 2026 | OLD green and gold emblems ("ETEL DELIVERY", "ETEL RIDE", ...) |
| `ኢE_Etel.apk` (the main ETEL app, Expo) | 28 Nov 2026 | NEW group logo |

- The logo of a phone app is **inside the APK file**. A website change never reaches an installed app. The five apps were built with PWABuilder on 16 Aug, before the new logo (27 Nov), so they carry the old emblems.
- The website already serves the NEW logos: the live icons are byte for byte the same as the repo (Delivery, Ride and Driver share the transport logo; Courier and Service have their own). Nothing in the code needs to change. **The five apps must be built again and uploaded again.**
- The five apps are signed with ONE key. Its SHA-256 fingerprint is `9A:AA:22:60:82:CB:C4:E2:93:39:EC:66:F4:0B:60:D3:35:05:0B:8A:A3:22:9A:29:AA:D5:B8:D2:1C:49:59:3B`. The same fingerprint is in `/.well-known/assetlinks.json` (that is what hides the address bar). Packages: `com.etel.delivery`, `com.etel.ride`, `com.etel.driver`, `com.etel.courier`, `com.etel.service`. Current version: code 1, name 1.0.0.0.

## Steps (Dagi), one app at a time. Do Driver first and test it.
1. Open https://www.pwabuilder.com and paste the app address:
   - Delivery: `https://ethelmarket.com/delivery/`
   - Ride: `https://ethelmarket.com/delivery/ride/`
   - Driver: `https://ethelmarket.com/delivery/driver/`
   - Courier: `https://ethelmarket.com/delivery/courier/`
   - Service: `https://ethelmarket.com/delivery/servicegiver.html`
2. Package for Android. Keep the same **Package ID** as above. Set **App version 2** and **Version code 2** (it must be higher than 1, or the phone will not update the old app).
3. **Signing key: choose "Use mine"** and upload the `signing.keystore` from your FIRST package (the zip you got in August; the passwords and alias are in `signing-key-info.txt` in that zip). Do NOT choose "Create new". A new key means: the phone says "App not installed" over the old app (people must uninstall first) and the address bar shows again until the new fingerprint is added to `assetlinks.json`.
4. Download. In the zip use the signed **.apk** (`app-release-signed.apk`), not the `.aab`.
5. Rename it to the exact old name (`ኢE_Driver.apk`, ...) and upload it to `public_html/delivery/apk/`, replacing the old file. Clear the cache.
6. Tell Claude. I download the files from the server and check the icon, the package, the version and the signing fingerprint.

If the first package or its key file is lost: tell Claude. Then the plan is a new key, the new fingerprint added to `assetlinks.json`, and a note to users to uninstall first.

## Also seen
- `ኢE_Etel.apk` (the file the master page offers) is the 28 Nov build. The in-app updater reads `/delivery/app/version.json` and `/delivery/app/etel.apk` (4 Dec build, 1.7.0, code 18). They are two different files. Upload the same newest build to both if you want them to match.
- The five apps open `https://ethelmarket.com/...` addresses. That is fine; the apps do not need the short names to show the new logo.

## Service page manifest (23 Dec 2026)
- `servicegiver.html` had no manifest link, so `core.js` (pwaInit) added the DELIVERY manifest (`manifest.php`) to it. PWABuilder and "Install app" on the Service page therefore got the Delivery name, start page and logo. Now the page links `manifest-service.json` (before `core.js`), so PWABuilder finds the Service manifest by itself. Still type the Manifest URL and Icon URLs from the table when you build, to be safe.
- `sw.js` cache `etel-v444` (the service worker keeps a copy of `servicegiver.html`). Guard `check_service_manifest.py`, browser test `tests/ui_service_manifest.js`.
- The old installed Service web app (not the phone app) keeps its old manifest until the person opens the page online once and the cache updates.

## The 26 Dec 2026 rebuild opens "ethelmarket.comhttps" (found 29 Dec 2026)
Dagi's Courier app shows "This site can't be reached ... ethelmarket.comhttps" (DNS_PROBE_FINISHED_NXDOMAIN) and does not open.

- I downloaded the five APKs from `ethelmarket.com/delivery/apk/` (all modified 26 Dec 2026) and read the launch address inside each (`resources.arsc`).
- **Courier, Ride, Driver and Service are broken.** Each has the launch address `https://ethelmarket.comhttps://ethelmarket.com/delivery/<app>/?source=pwa`, for example `https://ethelmarket.comhttps://ethelmarket.com/delivery/courier/?source=pwa`. That is the Host (`https://ethelmarket.com`) with a FULL address glued behind it, so the phone looks for a site called `ethelmarket.comhttps`.
- **Delivery is fine**: its launch address is `https://ethelmarket.com/delivery/login.html`.
- The website, `assetlinks.json` and the manifests are fine and need no change. The mistake is inside the PWABuilder settings of the 26 Dec build: a full address was typed in the **Start URL** box.

### Fix: rebuild Courier, Ride, Driver and Service (same keystore, higher version code)
In PWABuilder (Package for stores > Android > Options) the two boxes must hold exactly:

| App | Host (no https://) | Start URL (a path that starts with /) |
|---|---|---|
| Courier | `ethelmarket.com` | `/delivery/courier/?source=pwa` |
| Ride | `ethelmarket.com` | `/delivery/ride/?source=pwa` |
| Driver | `ethelmarket.com` | `/delivery/driver/?source=pwa` |
| Service | `ethelmarket.com` | `/delivery/servicegiver.html?source=pwa` |
| Delivery (ok today) | `ethelmarket.com` | `/delivery/login.html` |

- Use the same `signing.keystore` as before and a version code higher than the broken build.
- Upload each new APK to `public_html/delivery/apk/` with the same file name. Tell Claude; I download it and read the launch address before anyone installs it. It must be one address that starts `https://ethelmarket.com/delivery/` and contains `https` only once.
- Apps already installed from the broken build only get fixed by installing the new APK over them (same key). Uninstall is not needed.
- Not tested: installing the APKs on a phone.

