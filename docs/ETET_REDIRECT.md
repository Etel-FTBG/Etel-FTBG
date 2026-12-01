# ethelmarket.com pages -> etel.et (page-only redirect) - 1 Dec 2026

Goal: people and search engines who open the PUBLIC PAGES of ethelmarket.com land on etel.et. Nothing else moves: the apps, EtelId, NFC cards, QR codes, the API and every POST keep working on ethelmarket.com.

## What is redirected (only these, only GET and HEAD)
`/` (the home page), `index.html`, `privacy.html`, `terms.html`, `cookie-policy.html`, `portfolio.html`. The query part is kept (`/?lang=am` -> `https://etel.et/?lang=am`).

## What is NEVER redirected
`/EtelId/` (NFC taps, QR verify pages, sign-in, wp-json, wp-admin), `/delivery/`, `/Etel.Pay/`, `/EtelTaxi/`, `/EtelGebeya/`, `/Etel-Madeya/`, `/EtelMadeya/`, `/EtelAi/`, `/EtelGroup/api/`, `robots.txt`, `sitemap.xml`, any `.php`, any `.apk`, any POST. (A 301 on a POST turns it into a GET and breaks the app.)

## Steps (Dagi)
1. Back up `public_html/.htaccess`.
2. Add this block at the TOP of `public_html/.htaccess`, under `RewriteEngine On` (it stays a **302** for the first week, so it can be undone without browsers remembering it):
```apache
# --- ethelmarket.com public pages -> etel.et (GET / HEAD only) ---
RewriteCond %{HTTP_HOST} ^(www\.)?ethelmarket\.com$ [NC]
RewriteCond %{REQUEST_METHOD} ^(GET|HEAD)$
RewriteRule ^(index\.html|privacy\.html|terms\.html|cookie-policy\.html|portfolio\.html)?$ https://etel.et/$1 [R=302,L]
```
3. Clear SpeedyCache. Test in a private window:
   - `https://ethelmarket.com/` goes to `https://etel.et/`
   - `https://ethelmarket.com/privacy.html` goes to `https://etel.et/privacy.html`
   - `https://ethelmarket.com/EtelId/login/` STAYS on ethelmarket.com
   - `https://ethelmarket.com/delivery/ride/` STAYS on ethelmarket.com
   - `https://ethelmarket.com/robots.txt` opens, no redirect
   - the Rider / Driver / Customer apps and a NFC card tap still work
4. After a week with no problems, change `R=302` to `R=301` (permanent). Then in Google Search Console use "Change of address" from ethelmarket.com to etel.et (both properties must be verified).
Roll-back: remove the block (a 302 is not remembered by browsers).

## Why not more
The ETEL app and printed NFC cards / QR codes use ethelmarket.com addresses; they are fixed in plastic and in installed apps. They stay on that name for as long as they exist.
