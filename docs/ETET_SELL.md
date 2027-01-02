# sell.etel.et: "Sell on ETEL" for restaurants and shops

Goal (Dagi): like other delivery companies, a separate address where a business joins. `https://sell.etel.et/` shows the page and the address stays `sell.etel.et`.

"Register your business" opens `apply.html?job=business`. A new shop registers itself there (name, phone, password, business name, kind, area): no Etel-ID needed. It is "pending" and hidden from customers until an admin presses Verify in Admin > Service givers. The owner can add papers, menu and hours meanwhile, and signs in later with phone and password. A signed-in customer still applies with their Etel-ID. A phone number that already has an account is refused.

The phone number is not checked by SMS: look at it before you press Verify.

## Files
- `delivery/sell.html`, `delivery/css/sell.css`, `delivery/js/sell.js` (new)
- `delivery/js/apply.js`, `delivery/apply.html` (`?job=business` opens the business form, also after sign-in)
- `short-hosts.php` (in `public_html`): robots.txt and sitemap.xml for the name

The page also opens without the new name at `https://delivery.etel.et/sell`. Test it there first.

## Steps (Dagi)
1. Upload the files from the zip. Test `https://delivery.etel.et/sell`.
2. **DNS** (provider B): add an A record `sell` -> `91.204.209.38` (same as ride, pay, shop).
3. **Provider A** cPanel: add the domain `sell.etel.et` with document root `public_html` (not a sub folder), then run AutoSSL.
4. **wp-config.php** (copy first): add `'sell.etel.et'` to the EtelId hosts list, next to `'delivery.etel.et'`.
5. **public_html/.htaccess** (make a `.htaccess.bakN` copy first): paste this block at the END. Clear SpeedyCache / LiteSpeed cache.
```apache
# --- sell.etel.et (Sell on ETEL): the name stays in the address bar ---
RewriteCond %{HTTP_HOST} ^sell\.etel\.et$ [NC]
RewriteRule ^sitemap\.xml$ sitemap.php [L]
RewriteCond %{HTTP_HOST} ^sell\.etel\.et$ [NC]
RewriteRule ^$ /delivery/sell [L]
RewriteCond %{HTTP_HOST} ^sell\.etel\.et$ [NC]
RewriteCond %{DOCUMENT_ROOT}/delivery/$1.html -f
RewriteRule ^([^.]+)\.html$ /$1 [R=302,L]
RewriteCond %{HTTP_HOST} ^sell\.etel\.et$ [NC]
RewriteCond %{DOCUMENT_ROOT}/delivery/$1 -f
RewriteRule ^(.+)$ /delivery/$1 [L]
RewriteCond %{HTTP_HOST} ^sell\.etel\.et$ [NC]
RewriteCond %{DOCUMENT_ROOT}/delivery/$1.html -f
RewriteRule ^([^.]+)$ /delivery/$1 [L]
RewriteCond %{HTTP_HOST} ^sell\.etel\.et$ [NC]
RewriteCond %{DOCUMENT_ROOT}/delivery/$1 -d
RewriteRule ^(.+/)$ /delivery/$1 [L]
```
6. Google Cloud: add `https://sell.etel.et/*` to the Google Maps key referrers (the business app uses the map).
7. Test in a private window.

## Test
- `https://sell.etel.et/` shows "Sell your food and goods on ETEL" and the address stays.
- The button top right changes English and Amharic.
- "Register your business" > fill the form with a NEW phone number > "Waiting for approval". Admin > Service givers shows it as "Waiting verification".
- Sign out, then sign in with that phone and password: the business app opens.
- "I already have a shop: sign in" opens sign in; a shop owner reaches the business app.
- `https://sell.etel.et/robots.txt` ends with `Sitemap: https://sell.etel.et/sitemap.xml`.
- `https://delivery.etel.et/` and `https://etel.et/` are unchanged.

## Good to know
- People sign in again on this name (sign-ins are kept per name).
- The Amharic is a draft: a native speaker should check it.
- If Coming Soon is on, visitors without the pass do not see the page.

## Roll-back
Remove the block from `.htaccess` (or restore the `.htaccess.bakN` copy). The new files do nothing on other names.

## Honest note
The address block was run on Apache 2.4 with the repo's `delivery/.htaccess` (PHP off, forced HTTPS off in the test copy): the page, files, sign-in, apply and shop pages answered under sell.etel.et. NOT run on LiteSpeed, on the live site or on a real phone.
