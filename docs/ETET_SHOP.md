# shop.etel.et: the Market on its own short name (5 Dec 2026)

Goal (Dagi): the Market (EtelGebeya) opens at `https://shop.etel.et/` and stays `shop.etel.et` in the address bar, like gas, pay, delivery and ride (`docs/ETET_SHORT.md`).

How: the name serves the Market IN PLACE (an internal rewrite, no redirect). Everything on the name that is not another app is handed to the folder `EtelGebeya/`, whose own `.htaccess` then sends unknown addresses to the Market's front controller. The old address `ethelmarket.com/EtelGebeya/` keeps working exactly as before.

## What changed in the code (4 files, plus robots)
| File | Change |
|---|---|
| `EtelGebeya/config/app.php` | On host `shop.etel.et` the Market's address (`app.url`) is `https://shop.etel.et`, even if the live `.env` says `APP_URL=...ethelmarket.com...`. Every other host is unchanged. All links, scripts, images and redirects are built from it. |
| `EtelGebeya/public/index.php` | With no base folder (shop.etel.et), a leading `/EtelGebeya` is cut from the address, so old links such as `/EtelGebeya/account` still work on the new name. |
| `EtelGebeya/app/Views/storefront/checkout.php` | The Etel Pay call is the same-origin path `/Etel.Pay/wallet/api/v2_verify.php` (was a full `https://ethelmarket.com/...` address). The Market's security header only allows `'self'`, and from shop.etel.et the old address is another site. The same path works on both names. |
| `EtelGebeya/api/config.php` | `SITE_URL` is `https://shop.etel.et` on that host, so the admin panel sign-in does not jump back to ethelmarket.com (it would lose the sign-in: sessions are kept per name). |
| `short-hosts.php` | `shop.etel.et` gets its own robots.txt (private Market places kept out). The sitemap is the Market's own `/sitemap.xml`, so the `.htaccess` sitemap rule does NOT include this name. |

## Steps (Dagi): ONE app at a time, test each before the next
1. **DNS** (provider B, `warners.hostns.io`): add an A record `shop` -> `91.204.209.38` (the same address as ride, gas, pay and delivery).
2. **Provider A** (greyhound, account ethelmfz): add `shop.etel.et` as a domain with document root `public_html`, then run AutoSSL. Wait until `https://shop.etel.et/` shows a lock (any page, even an error).
3. Upload the changed files from the zip, each with a `.bak5` copy first: `EtelGebeya/config/app.php`, `EtelGebeya/public/index.php`, `EtelGebeya/app/Views/storefront/checkout.php`, `EtelGebeya/api/config.php`, and `short-hosts.php` (in `public_html`). Test that `https://ethelmarket.com/EtelGebeya/` still opens, and log in once.
4. `public_html/.htaccess`: make a `.htaccess.bakN` copy, then paste the block below at the END of the file (or upload the whole file from the zip). Clear SpeedyCache / LiteSpeed cache.
5. Google Cloud: add `https://shop.etel.et/*` to the HTTP referrers of the Google Maps key (the address picker needs it).
6. Test in a private window (below).

```apache
# shop.etel.et (the Market): the name stays in the address bar
RewriteCond %{HTTP_HOST} ^shop\.etel\.et$ [NC]
RewriteCond %{REQUEST_URI} !^/(EtelGebeya|Etel\.Pay|EtelGroup|EtelId|EtelAi|\.well-known)(/|$)
RewriteRule ^(.*)$ /EtelGebeya/$1 [L]
```
Why the exceptions: `/EtelGebeya/...` (old links, uploads) goes straight to its folder; `/Etel.Pay/...` is the checkout payment call; `/EtelGroup/...`, `/EtelId/...` and `/EtelAi/...` are shared pages and scripts of the Group; `/.well-known/` must stay open for the certificate (AutoSSL) renewal.

## Test (private window, shop.etel.et)
- `https://shop.etel.et/` shows the Market home page and the address bar stays `shop.etel.et`.
- A product page, a category, search, the language switch, and a click on any link: the name does not change to ethelmarket.com.
- Images and styles load (no broken pictures).
- `https://shop.etel.et/robots.txt` shows the Market rules and `Sitemap: https://shop.etel.et/sitemap.xml`; that sitemap opens and lists `https://shop.etel.et/...` addresses.
- Log in, add to cart, open checkout (the wallet step must reach Etel Pay), then the admin at `https://shop.etel.et/admin`.
- `https://ethelmarket.com/EtelGebeya/` and `https://shop.etel.et/EtelGebeya/account` still open.

## NEVER changed
Other apps and names (ride, delivery, pay, gas, id, etel.et, ethelmarket.com) and the Market's database and `.env`. No redirect and no 301 anywhere in this change. The old address `ethelmarket.com/EtelGebeya/` is NOT redirected yet: that is a second, separate change after the tests above pass (same narrow 302 style as `docs/ETET_OLD_ADDRESSES.md`).

## Known, on purpose
- Sign-in is kept per name: people sign in again on shop.etel.et.
- A few picture paths are written as `/EtelGebeya/public/uploads/...`; they still work on shop.etel.et (the first exception above).
- Payment-provider return links are built from the Market's address, so they now return to shop.etel.et. Check the provider's allowed return addresses if it has such a list.

## Roll-back
Remove the 4 lines from `public_html/.htaccess` (or restore the `.htaccess.bakN` copy). The name then stops serving the Market. The code changes are harmless on ethelmarket.com (they only act on the host `shop.etel.et`, apart from the same-origin payment path, which works on both).

## Not tested
NOT run on Apache or LiteSpeed (not available where this was built), not run on the live site or a phone. What was checked: the rule text and its path mapping (a script), the host check in `config/app.php`, the prefix cut in `public/index.php` and the `SITE_URL` line (real PHP), robots.txt for the name, and that every mapped target exists in the repo.
