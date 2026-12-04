# Audit Phase 4 (4 Dec 2026): Gas contact details and the Ride package link

## Gas (gas.etel.et): two different contact details
- Header and footer showed the admin-managed values (Admin > Settings; default `+251-467-34-64-41`, `ethelmarket@gmail.com`, `Addis Ababa, Ethiopia`).
- The About page was hard-coded in `EtelMadeya/assets/js/driver-app-r8.js` with a placeholder: `+251-911-000-000` and `info@etelmadeya.com`.
- Now `index.php` hands the three admin values to the script (`window.MADEYA_SITE`, JSON with the HEX flags) and the About page prints them (escaped). Change the contact once in Admin > Settings and header, footer and About all follow. If the hand-over is missing, the script falls back to the `config.php` defaults, never a placeholder.
- Left alone on purpose: `EtelMadeya/database.sql` still seeds old `phone`/`email` settings (not the `site_phone`/`site_email` keys the page reads) and the old docs (`README`, `QUICK_START` ...) mention the placeholder. Neither shows on the page.
- Upload: `EtelMadeya/index.php` and `EtelMadeya/assets/js/driver-app-r8.js` (live folder is `Etel-Madeya`). `.bak` copies first. Check: About page Contact Us shows the same phone and e-mail as the footer.

## Ride (ride.etel.et): the "Sending a package instead?" card
It linked `../customer.html`, which on `ride.etel.et` stayed under the ride name (two redirects, then the Delivery customer page on the Ride address). It now goes to `https://delivery.etel.et/customer`.
- Upload: `delivery/ride/index.html` and `delivery/sw.js` (cache `etel-v325`). Check: tap the card on `ride.etel.et`; the address bar says `delivery.etel.et/customer`.

## Tests and honesty
`check_audit_phase4.py` (CI) and `delivery/tests/ui_gas_about_contact.js` (Chromium, real files; not in CI; fails on the old script). NOT run on the live site, a real phone, or with a real database (the settings read was tested with fake values).
