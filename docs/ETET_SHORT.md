# Short app addresses without a redirect: ride / delivery / pay / gas .etel.et (2 Dec 2026)

Goal (Dagi): `https://ride.etel.et/` stays `https://ride.etel.et/` in the address bar, not `.../delivery/ride/`. Same for delivery, pay and gas.

How: the name serves its app IN PLACE (an internal rewrite, no redirect). A file that is not found at the top is looked up inside the app folders (the Ride app loads `../js/...`, which a browser turns into `/js/...`; the rules map it back to `/delivery/js/...`). Everything is limited to the four host names, so ethelmarket.com, etel.et and id.etel.et are not touched. This replaces the older 302 front-door block of `docs/ETET_SUBDOMAINS.md` (that block must be REMOVED first, it would win over these rules).

| Name | Front door (internal) | Files are looked up in |
|---|---|---|
| ride.etel.et | /delivery/ride/ | delivery/ride, then delivery |
| delivery.etel.et | /delivery/ | delivery |
| pay.etel.et | /Etel.Pay/wallet/login.html | Etel.Pay/wallet, then Etel.Pay |
| gas.etel.et | /Etel-Madeya/ | Etel-Madeya |

The long addresses still work on every name (`ride.etel.et/delivery/ride/`, `pay.etel.et/Etel.Pay/wallet/wallet`), so old links and installed apps keep opening. On ride and delivery a click on `/x.html` shows the short `/x` (302).

## Steps (Dagi) - ONE name at a time: gas, then pay, then delivery, then ride. Test each before the next.
1. Prerequisite: the four names already open (DNS, domains, certificates were done in `docs/ETET_SUBDOMAINS.md`).
2. Provider A (greyhound) cPanel -> File Manager -> `public_html/.htaccess`. Make a copy first (`.htaccess.bak`).
3. DELETE the old front-door lines of the four names (the `RewriteCond ... ^ride\.etel\.et$` + `RewriteRule ^$ /delivery/ride/ [R=302,L]` pairs, 8 lines in all). Keep `RewriteEngine On` and the robots line.
4. Paste the block below under the robots line. For the first test paste ONLY the `# gas.etel.et` part, save, test. Then add the next name.
5. Clear SpeedyCache / LiteSpeed cache. Test in a private window (below).

```apache
# --- etel.et short addresses: the name stays in the address bar (no redirect) ---
# ride.etel.et
RewriteCond %{HTTP_HOST} ^ride\.etel\.et$ [NC]
RewriteRule ^$ /delivery/ride/ [L]
RewriteCond %{HTTP_HOST} ^ride\.etel\.et$ [NC]
RewriteCond %{DOCUMENT_ROOT}/delivery/ride/$1.html -f
RewriteRule ^([^.]+)\.html$ /$1 [R=302,L]
RewriteCond %{HTTP_HOST} ^ride\.etel\.et$ [NC]
RewriteCond %{DOCUMENT_ROOT}/delivery/$1.html -f
RewriteRule ^([^.]+)\.html$ /$1 [R=302,L]
RewriteCond %{HTTP_HOST} ^ride\.etel\.et$ [NC]
RewriteCond %{DOCUMENT_ROOT}/delivery/ride/$1 -f
RewriteRule ^(.+)$ /delivery/ride/$1 [L]
RewriteCond %{HTTP_HOST} ^ride\.etel\.et$ [NC]
RewriteCond %{DOCUMENT_ROOT}/delivery/$1 -f
RewriteRule ^(.+)$ /delivery/$1 [L]
RewriteCond %{HTTP_HOST} ^ride\.etel\.et$ [NC]
RewriteCond %{DOCUMENT_ROOT}/delivery/ride/$1.html -f
RewriteRule ^([^.]+)$ /delivery/ride/$1 [L]
RewriteCond %{HTTP_HOST} ^ride\.etel\.et$ [NC]
RewriteCond %{DOCUMENT_ROOT}/delivery/$1.html -f
RewriteRule ^([^.]+)$ /delivery/$1 [L]
RewriteCond %{HTTP_HOST} ^ride\.etel\.et$ [NC]
RewriteCond %{DOCUMENT_ROOT}/delivery/ride/$1 -d
RewriteRule ^(.+/)$ /delivery/ride/$1 [L]
RewriteCond %{HTTP_HOST} ^ride\.etel\.et$ [NC]
RewriteCond %{DOCUMENT_ROOT}/delivery/$1 -d
RewriteRule ^(.+/)$ /delivery/$1 [L]
# delivery.etel.et
RewriteCond %{HTTP_HOST} ^delivery\.etel\.et$ [NC]
RewriteRule ^$ /delivery/ [L]
RewriteCond %{HTTP_HOST} ^delivery\.etel\.et$ [NC]
RewriteCond %{DOCUMENT_ROOT}/delivery/$1.html -f
RewriteRule ^([^.]+)\.html$ /$1 [R=302,L]
RewriteCond %{HTTP_HOST} ^delivery\.etel\.et$ [NC]
RewriteCond %{DOCUMENT_ROOT}/delivery/$1 -f
RewriteRule ^(.+)$ /delivery/$1 [L]
RewriteCond %{HTTP_HOST} ^delivery\.etel\.et$ [NC]
RewriteCond %{DOCUMENT_ROOT}/delivery/$1.html -f
RewriteRule ^([^.]+)$ /delivery/$1 [L]
RewriteCond %{HTTP_HOST} ^delivery\.etel\.et$ [NC]
RewriteCond %{DOCUMENT_ROOT}/delivery/$1 -d
RewriteRule ^(.+/)$ /delivery/$1 [L]
# pay.etel.et
RewriteCond %{HTTP_HOST} ^pay\.etel\.et$ [NC]
RewriteRule ^$ /Etel.Pay/wallet/login.html [L]
RewriteCond %{HTTP_HOST} ^pay\.etel\.et$ [NC]
RewriteCond %{DOCUMENT_ROOT}/Etel.Pay/wallet/$1 -f
RewriteRule ^(.+)$ /Etel.Pay/wallet/$1 [L]
RewriteCond %{HTTP_HOST} ^pay\.etel\.et$ [NC]
RewriteCond %{DOCUMENT_ROOT}/Etel.Pay/$1 -f
RewriteRule ^(.+)$ /Etel.Pay/$1 [L]
RewriteCond %{HTTP_HOST} ^pay\.etel\.et$ [NC]
RewriteCond %{DOCUMENT_ROOT}/Etel.Pay/wallet/$1.html -f
RewriteRule ^([^.]+)$ /Etel.Pay/wallet/$1.html [L]
RewriteCond %{HTTP_HOST} ^pay\.etel\.et$ [NC]
RewriteCond %{DOCUMENT_ROOT}/Etel.Pay/$1.html -f
RewriteRule ^([^.]+)$ /Etel.Pay/$1.html [L]
RewriteCond %{HTTP_HOST} ^pay\.etel\.et$ [NC]
RewriteCond %{DOCUMENT_ROOT}/Etel.Pay/wallet/$1 -d
RewriteRule ^(.+/)$ /Etel.Pay/wallet/$1 [L]
RewriteCond %{HTTP_HOST} ^pay\.etel\.et$ [NC]
RewriteCond %{DOCUMENT_ROOT}/Etel.Pay/$1 -d
RewriteRule ^(.+/)$ /Etel.Pay/$1 [L]
# gas.etel.et
RewriteCond %{HTTP_HOST} ^gas\.etel\.et$ [NC]
RewriteRule ^$ /Etel-Madeya/ [L]
RewriteCond %{HTTP_HOST} ^gas\.etel\.et$ [NC]
RewriteCond %{DOCUMENT_ROOT}/Etel-Madeya/$1 -f
RewriteRule ^(.+)$ /Etel-Madeya/$1 [L]
RewriteCond %{HTTP_HOST} ^gas\.etel\.et$ [NC]
RewriteCond %{DOCUMENT_ROOT}/Etel-Madeya/$1.html -f
RewriteRule ^([^.]+)$ /Etel-Madeya/$1.html [L]
RewriteCond %{HTTP_HOST} ^gas\.etel\.et$ [NC]
RewriteCond %{DOCUMENT_ROOT}/Etel-Madeya/$1 -d
RewriteRule ^(.+/)$ /Etel-Madeya/$1 [L]
```

## Tests (private window, for each name)
- `https://NAME.etel.et/` opens the app and the address bar stays `https://NAME.etel.et/`.
- Sign in, open two or three screens, press reload on one of them: it still works.
- The app's pictures, fonts and map load (no broken images).
- `https://NAME.etel.et/` + the old long address still opens.
- `https://ethelmarket.com/` and `https://etel.et/` are unchanged; `https://id.etel.et/login/` works.
- Pay only: login, open Send and History, make a small test payment.
- Ride / Delivery: book a test ride or order; the live map and tracking update.
- Installed phone apps (home screen) still open; the ETEL app still opens.

## Roll-back
Remove that name's part of the block (each part starts with `# NAME.etel.et`) and, if you want the old behaviour, put its two old 302 lines back. Nothing is changed on the server besides `.htaccess`.

## What this does NOT do
- It does not redirect the old ethelmarket.com app addresses (separate step; each app folder has its own `.htaccess`, so a rule in the top file may not run there).
- Sign-ins are kept per name: people sign in again on each new name (face / fingerprint too).
- Tested on Apache with the repo's own `.htaccess` files (all four front doors, every file the front page loads, clean URLs, folders, API files, the other names untouched). It was NOT run on LiteSpeed or on the live site: that is what the per-name tests are for.
