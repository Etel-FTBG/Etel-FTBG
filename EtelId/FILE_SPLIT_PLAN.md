# EtelId file split plan (rule: every file under about 30KB)

Sizes after I0 (bytes): portal.php 168K, apply-form.php 78K (now 20K + apply-core.js, apply-photos.js, apply-flow.js, etelid-apply.css), nfc-profile.php 60K (now 15K + nfc-tap.js, nfc-premium.css), auth-page.php 56K, portal-main.js 68K.
No file grew in I0. Split while restyling, one step at a time, never bigger:

| Step | Split |
|------|-------|
| I0 | Portal root variables and top styles moved to `public/css/etelid-portal-base.css`. New shared `etelid-base.css`. |
| I1 (done) | `auth-page.php` (56K) is now a 5K shell + `templates/auth/` (login, signup-1..3) + `public/js/auth-core|passkey|signup|camera.js`. |
| I2 (done) | `templates/portal/home.php` (Home) + `includes/class-etelid-card.php` (one card component) + `etelid-card2.css`, `etelid-home.css`. The old tiles sit under "More tools" in `portal.php` until I3-I5 move them. |
| I3 (done) | `templates/portal/mycard.php` + `portal-card.js` (views, flip, Save to phone) + `etelid-mycard.css`; `print-page.php` 10.8K -> 4.6K with `etelid-print2.css` + `print-card.js`. |
| I4 (done) | `templates/portal/security.php` + `portal-security.js` + `etelid-security.css` + `includes/class-etelid-devices.php`. |
| I5 (done) | `templates/portal/profile.php` + `etelid-profile.css` + `includes/class-etelid-privacy.php` (read-only table, checked against the code). `profile-update.php` (38K, the edit form) is split in a later step. |
| I6 (done) | `templates/portal/apps.php` + `etelid-apps.css` + `includes/class-etelid-access.php`. |
| I7 (done) | `verify.php` 31K -> 4.6K (+ `etelid-verify2.css`, `verify-lookup.js`); `portal/emergency.php` + `portal-emerg.js` replace the old emergency card; `EtelID_Card::faces()` for the NFC tap. `nfc-profile.php` (60K) is split later. |
| I8 (done) | new `class-etelid-card-block.php` (5.8K), `portal/lost.php`, `portal-lost.js`, `etelid-lost.css`; no big file grew. |
| I9 (done) | new `etelid-desktop.css` (3.9K); `home.php` +2 column wrappers; the old "hide the menu on desktop" rule is removed from `etelid-home.css`. No big file grew. |
| any | `portal-main.js` -> `portal-*.js` by feature (nfc, admin tools, profile, 2FA, fayda). |
