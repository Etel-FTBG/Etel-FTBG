# etel.et - phase 1: the same site on a second domain (29 Nov 2026)

Goal: when you open **https://etel.et** you see the whole Etel site (master page, EtelId, Delivery, Pay, Ai, Gebeya ...), and you STAY on etel.et.
**ethelmarket.com keeps working exactly as today** (the ETEL app, printed NFC cards and QR codes, old links, installed apps). No redirect yet.

## What the code does now (this PR)
- Links, scripts and API calls are root-relative (`/EtelId/...`) so they follow the domain the visitor is on. Only SEO lines (canonical, hreflang, og:, JSON-LD, sitemap) still say ethelmarket.com.
- The CORS lists, the Content-Security-Policy lists and the Etel Pay force-HTTPS rule also accept `etel.et` and `www.etel.et`.
- CI check `delivery/tests/ci/check_domain_agnostic.py` stops new absolute links from coming back.
- Server-to-server calls (Delivery -> EtelId, Madeya -> EtelId ...) still use ethelmarket.com. That is fine because it is the same server.

## What Dagi does on the server (in this order)
1. **Buy etel.et** (and `www`). Keep `ethelgroup.et` and `ethelride.com` for later redirects.
2. **cPanel -> Domains**: add `etel.et` as an ALIAS (parked domain) of ethelmarket.com, so it uses the same `public_html`. Do not make a second folder.
3. **DNS**: point etel.et (A record or the host's nameservers) to the same server. In cPanel run **AutoSSL** so etel.et and www.etel.et get a certificate. Wait until https://etel.et opens without a warning.
4. **WordPress (EtelId at /EtelId)**: WordPress redirects every address to its saved "site address" (ethelmarket.com). First read **EtelId admin -> Settings -> General** (WordPress address and Site address). Then add this to `public_html/EtelId/wp-config.php` above the line "That's all, stop editing" (never commit wp-config.php):
```php
$etel_hosts = array('etel.et', 'www.etel.et', 'ethelmarket.com', 'www.ethelmarket.com');
if (isset($_SERVER['HTTP_HOST']) && in_array(strtolower($_SERVER['HTTP_HOST']), $etel_hosts, true)) {
    define('WP_HOME',    'https://' . strtolower($_SERVER['HTTP_HOST']) . '/EtelId');
    define('WP_SITEURL', 'https://' . strtolower($_SERVER['HTTP_HOST']) . '/EtelId');
}
```
   (If the saved address is not `.../EtelId`, use the same path as the saved one.)
5. **Clear caches**: SpeedyCache -> Clear cache (and LiteSpeed if used).
6. **Test on https://etel.et**: master page; Apply and Sign in on EtelId; Delivery customer and login; Etel Pay login; Etel Ai; Gebeya; the language picker; the tab icon. The address bar must stay on etel.et everywhere.
7. Sign-in is per domain: a person signed in on ethelmarket.com must sign in again on etel.et. Face/fingerprint (passkeys) must be registered again on etel.et. Installed apps (PWA) on ethelmarket.com stay as they are; etel.et is a new install.
8. **Do NOT redirect ethelmarket.com to etel.et yet** and do not change canonical / sitemap. That is phase 2.

## id.etel.et or etel.et/EtelId?
| | etel.et/EtelId (a folder) | id.etel.et (a subdomain) |
|---|---|---|
| What it is | a folder inside the same site | its own site name |
| Today | how EtelId works now | new set-up |
| Login cookie and saved language | shared with the other pages (same origin) | NOT shared automatically (needs cookie domain `.etel.et` and more code) |
| Certificate | the same one | one more (AutoSSL or a wildcard) |
| Passkeys (face / fingerprint) | work on etel.et | work only if registered for id.etel.et (or the parent domain) |
| Work needed | none, phase 1 | a new folder or alias for /EtelId, WordPress address change, CORS and CSP, cookie changes, tests of every sign-in |
| Look | `etel.et/EtelId` | short and clean: `id.etel.et` |
| Safety | same origin as the other apps | separate origin: a bug in another app cannot read EtelId's browser data |

Advice: **phase 1 uses the folder** (`etel.et/EtelId`). Later, when everything runs well on etel.et, add `id.etel.et` as a second name for the same EtelId folder, test it, and make it the official address.

## Phase 2 (later, only after phase 1 works)
- Make etel.et the main address: canonical, hreflang, og:, JSON-LD, sitemap, robots, emails, Telegram and SMS links, the ETEL app base address (over the air).
- 301 redirects from ethelmarket.com to etel.et, but keep the old links for printed NFC cards and QR codes for years.
- Optional subdomains: id, delivery, pay, market, ai (cookies for `.etel.et`, CORS, CSP, certificates).

## UPDATE 29 Nov 2026 - etel.et has its OWN hosting (provider B), so the master page is built there first
Dagi bought etel.et with a small hosting account (cPanel at `warners.hostns.io`). ethelmarket.com stays on provider A. So:
- **Do NOT point etel.et to provider A.** Leave the A / www records in the Zone Editor of provider B as they are (they already point to B).
- The master page runs on B as a small static site built from this repo: `python3 tools/etet/build_master_site.py <folder> --zip` (or use the zip Claude sends). It contains the master page, the privacy / terms / cookie pages, the favicon, robots, sitemap, `.htaccess` and the language files.
- Links to the other systems (Delivery, EtelId, Pay, Ai, Gebeya, Taxi, Madeya) point to https://ethelmarket.com/... (they stay on provider A for now). The company list, page texts, member count, launch sign-up and the contact form are read from / sent to https://ethelmarket.com. Its `EtelGroup/api/boot.php` now answers the origin etel.et for the public actions only.
- Steps on B: cPanel -> File Manager -> `public_html` of etel.et -> remove the default page, upload the zip, Extract. Then SSL/TLS Status -> Run AutoSSL. Then open https://etel.et.
- Steps on A: upload the changed files (`EtelGroup/api/boot.php` and the legal pages). Clear SpeedyCache.
- EtelId "on etel.et": because etel.et is on another hosting, `etel.et/EtelId` cannot be a folder of the same site. The way is `id.etel.et`: in the Zone Editor of B add an A record `id` -> the IP of provider A, add `id.etel.et` in provider A's cPanel (share the EtelId folder), AutoSSL, then the WordPress address. That is the next step, after the master page works.
- The steps for an alias on provider A (above) are only needed if etel.et is later moved to provider A.

> EtelId on its own name: see `docs/ETET_ID.md` (the wp-config.php block of step 4 above is replaced by the one there).
