# How the ETEL app gets updates

Most changes reach phones **without a new APK**:

1. A change is merged to `main`.
2. The workflow `publish-update.yml` publishes it to the `preview` channel (you can also run it by hand:
   Expo website > Workflows > Run workflow > `publish-update.yml`).
3. Phones download it in the background on the next app start. A gold bar "A new version is ready" appears; one tap on
   **Update** restarts into it.

## When a new APK is still needed
Over-the-air updates can only change JavaScript, screens, text and images. A **new build** is needed when a change touches
native code or the app's shell: a new native library, new permissions, the app icon, name or splash, or the Kotlin
overlay module. When that happens, bump `runtimeVersion` in `app.base.json` (for example "1" to "2") in the same change.
Phones on the old APK keep running their last compatible update until they install the new APK.

## 1.7.1 (28 Dec 2026): coloured icon on every phone
Phones with Android 13 "Themed icons" repainted the ETEL icon as a flat grey shape because the adaptive icon had a monochrome layer. 1.7.1 removes that layer
(`android.adaptiveIcon.monochromeImage`), so the normal coloured icon is always shown. The small notification icon still uses `android-icon-monochrome.png` (that is a
different thing). This is an icon change, so it needs a **new APK**, but `runtimeVersion` stays "1" on purpose (the JavaScript is the same, so old and new APKs keep getting the same updates). After building, upload the APK and update
`delivery/app/version.json` (versionCode, versionName, sha256, sizeBytes) so the in-app updater offers it.

## Channels
- `preview` builds (the APK you install for testing) read the `preview` channel.
- `production` builds (Play Store) read the `production` channel.
