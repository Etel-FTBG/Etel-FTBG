# Phone apps (TWA) for Agent, Equb and Investor (31 Dec 2026)

Dagi asked for the Agent, Equb and Investor apps on the phone like the other five (Delivery, Ride, Driver, Courier, Service).
A TWA is the website in full screen. Sign-in, updates and everything else come from the website: a website change never needs a new APK.
Only the name and the icon are inside the APK. The APK is built in PWABuilder (the same way as the other five), with the SAME signing key.

## What is ready in the repository (uploaded with the zip)
| | Agent | Equb | Investor |
|---|---|---|---|
| Package ID (can never change) | `com.etel.agent` | `com.etel.equb` | `com.etel.investor` |
| App address | `https://ethelmarket.com/delivery/agent/` | `https://ethelmarket.com/delivery/equb/` | `https://ethelmarket.com/delivery/investor/` |
| Manifest | already there | new `manifest.webmanifest` | new `manifest.webmanifest` |
| Icons 192 / 512 / maskable | already there | new | new |
| Offline shell (service worker) | already there | new `sw.js` | new `sw.js` |
| `assetlinks.json` entry | added | added | added |

`/.well-known/assetlinks.json` now lists all EIGHT apps with the one Etel signing key
(`9A:AA:22:60:82:CB:C4:E2:93:39:EC:66:F4:0B:60:D3:35:05:0B:8A:A3:22:9A:29:AA:D5:B8:D2:1C:49:59:3B`). It tells Android that the app and the website belong together;
without it the app shows the browser address bar.

## Before building (Dagi)
1. Upload the files from the zip (keep a `.bak` first), including `.well-known/assetlinks.json` to `public_html/.well-known/` (show hidden files in cPanel).
2. Open https://ethelmarket.com/.well-known/assetlinks.json : you must see `com.etel.agent`, `com.etel.equb` and `com.etel.investor` (and the five old ones).
3. Open the three manifests and see text (not a 404):
   `https://ethelmarket.com/delivery/agent/manifest.webmanifest`, `.../delivery/equb/manifest.webmanifest`, `.../delivery/investor/manifest.webmanifest`.
Tell Claude after step 3 and I check them from outside.

## Build (pwabuilder.com), one app at a time. Start with Agent.
Paste the app address > Package for stores > Android > All settings:

| Box | Agent | Equb | Investor |
|---|---|---|---|
| Package ID | `com.etel.agent` | `com.etel.equb` | `com.etel.investor` |
| App name / Short name | `Etel Agent` | `Etel Equb` | `Etel Investor` |
| App version / Version code | `1.0.0` / `1` | `1.0.0` / `1` | `1.0.0` / `1` |
| Host (no https://) | `ethelmarket.com` | `ethelmarket.com` | `ethelmarket.com` |
| **Start URL (a path, starts with /)** | `/delivery/agent/?source=pwa` | `/delivery/equb/?source=pwa` | `/delivery/investor/?source=pwa` |
| Manifest URL | `https://ethelmarket.com/delivery/agent/manifest.webmanifest` | `https://ethelmarket.com/delivery/equb/manifest.webmanifest` | `https://ethelmarket.com/delivery/investor/manifest.webmanifest` |
| Icon URL | `https://ethelmarket.com/delivery/icons/agent-icon-512.png` | `https://ethelmarket.com/delivery/icons/equb-icon-512.png` | `https://ethelmarket.com/delivery/icons/investor-icon-512.png` |
| Maskable icon URL | `https://ethelmarket.com/delivery/icons/agent-icon-512-maskable.png` | `https://ethelmarket.com/delivery/icons/equb-icon-512-maskable.png` | `https://ethelmarket.com/delivery/icons/investor-icon-512-maskable.png` |
| Theme / Background colour | `#0a0703` | `#08050a` | `#08050a` |
| Signing key | **Use mine** | **Use mine** | **Use mine** |

- **Signing key = "Use mine": the same `signing.keystore` as the first five apps** (passwords and alias are in `signing-key-info.txt` of the first package). "Create new" would give a different key: the address bar would stay and the app would not match `assetlinks.json`.
- **Start URL: type only the path** (`/delivery/agent/?source=pwa`). A full address there makes an app that does not open (the Courier, Ride, Driver and Service build of 26 Dec had this mistake).
- Download the zip. Use the signed **.apk** (`app-release-signed.apk`) for phones; the **.aab** is for Google Play.

## After building
1. Rename the APK to `ኢE_Agent.apk`, `ኢE_Equb.apk`, `ኢE_Investor.apk` and upload it to `public_html/delivery/apk/` (same place as the other five). Keep the zip and the keystore.
2. Tell Claude. I download each file, read the launch address inside it (it must be ONE address starting `https://ethelmarket.com/delivery/...`), the package id, the version and the signing fingerprint.
3. Install on one phone: it must open full screen with NO address bar. Sign in with the Etel-ID.
4. Only then I add the three apps to the download page on etel.et (I will not add a download button for a file that does not exist).

## What I could not do
- Build the APKs: PWABuilder and the signing key are yours. Nothing here installs an app on a phone.
- The Equb and Investor icons are made from the 180 px emblems already on the site (`equb-apple-touch-icon.png`, `investor-apple-touch-icon.png`), so the 512 px picture is slightly soft. Send the original high resolution emblems (same style as `agent-icon-512.png`) and I swap them: the Google Play listing icon looks best sharp.
- Equb and Investor pages keep their old look (they are not part of the premium redesign); this step only makes them installable.
- Google Play listings (texts, screenshots) are a separate step (see `docs/play-store-listings.md`).
