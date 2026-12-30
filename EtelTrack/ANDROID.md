# Etel Track on Android (TWA)

The app is the website in full screen, built with PWABuilder, like the other Etel apps. Sign-in, updates and
everything else come from the website; a website change never needs a new APK. Only the name and icon are inside the APK.

## Before building
1. Upload `.well-known/assetlinks.json` to the folder of track.etel.et (show hidden files in cPanel).
2. Open https://track.etel.et/.well-known/assetlinks.json : you must see `com.etel.track`.
3. Upload the new icons and `manifest.webmanifest`, then open https://track.etel.et/manifest.webmanifest .

## Build (pwabuilder.com)
Paste `https://track.etel.et/` > Package for stores > Android > All settings:

| Box | Type this |
|---|---|
| Package ID | `com.etel.track` (it can never change later) |
| App name / Short name | `Etel Track` |
| App version / Version code | `1.0.0` / `1` |
| Host | `track.etel.et` (no https://) |
| Start URL | `/index.html?source=pwa` (a path, starts with /) |
| Manifest URL | `https://track.etel.et/manifest.webmanifest` |
| Icon URL | `https://track.etel.et/icons/icon-512.png` |
| Maskable icon URL | `https://track.etel.et/icons/icon-512-maskable.png` |
| Theme / Background colour | `#061230` |
| Signing key | **Use mine**: the same `signing.keystore` as the other Etel apps |

A full address in the Start URL box makes an app that does not open. "Create new" key makes the address bar stay.

## After building
Keep the zip and the keystore. Install `app-release-signed.apk` on one phone. The `.aab` file is for Google Play.

## What the app does not do
It does **not** ring when it is closed or the screen is off. Alarms sound only while Etel Track is open. Keep the
Telegram and email messages on, and use an open screen in the control room.
