# Coming Soon gate for all companies

One master switch. When it is ON, the public sees a Coming Soon page. These people skip it:
- the admin and chosen EtelId members (they get a signed pass cookie when they sign in to EtelId),
- chosen IP addresses (exact or like `196.188.0.0/16`),
- chosen devices (the admin makes a device link once, opens it on that device, and that browser gets a pass).

EtelId itself is never closed: people must be able to sign in.

## Steps (we build it in three safe steps)
1. **Step 1 (this change): the engine and the settings panel. Nothing is closed yet.** Files: `EtelGroup/php/coming_soon.php`, `EtelGroup/php/data/.htaccess`, `EtelId/includes/class-etelid-soon.php`, the panel in Etel-ID > Settings. The switch is OFF by default.
2. Step 2: the gate on Delivery / Ride / Driver (API answers "coming soon" to the public) and the Coming Soon page for web pages (one small script, loaded by `etel-langs.js`).
3. Step 3: the same gate on Pay, Taxi, Gebeya, Madeya, ERP and the Group pages.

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
