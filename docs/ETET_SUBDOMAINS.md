# App addresses: ride.etel.et, delivery.etel.et, pay.etel.et, gas.etel.et (1 Dec 2026)

> 2 Dec 2026: Dagi wants the short address to STAY in the address bar (no redirect to the long path). The 302 front-door block below is replaced by `docs/ETET_SHORT.md` (remove these lines first).

Each name is a short address that lands on its app. All four use the SAME web folder as ethelmarket.com and etel.et (`public_html`), so every app, API, EtelId and every root-relative link keeps working on every name. Only the front door ("/") of each name is sent to its app.

| Name | Front door goes to |
|---|---|
| ride.etel.et | /delivery/ride/ (Rider app) |
| delivery.etel.et | /delivery/ (Delivery landing page) |
| pay.etel.et | /Etel.Pay/wallet/login.html (Etel Pay wallet) |
| gas.etel.et | /Etel-Madeya/ (Madeya gas queue; the live folder is `Etel-Madeya`, in the repo it is `EtelMadeya`) |

Why a redirect and not a hidden path rewrite: the Ride app loads `../js/...`; a hidden rewrite would break those. A redirect keeps every relative link right.

## Steps (Dagi) - do the four names one after the other, test the first one before the rest
1. **DNS** (provider B, Zone Editor, zone etel.et): add four A records `ride`, `delivery`, `pay`, `gas` -> `91.204.209.38` (same IP as the main site). Roll-back: delete them.
2. **Provider A cPanel -> Domains -> Create A New Domain**, for each name: untick "Share document root"; set Document Root to `public_html` (the same folder as the main site, NOT a sub folder). Save.
3. **Certificates**: ask provider A to run AutoSSL for the four names (it needs the DNS from step 1 to be live; wait some minutes).
4. **wp-config.php** (backup first): in the hosts list of the EtelId block add the four names, so EtelId also answers on them (the list becomes: `'ethelmarket.com','www.ethelmarket.com','etel.et','www.etel.et','ride.etel.et','delivery.etel.et','pay.etel.et','gas.etel.et'`). Clear SpeedyCache.
5. **public_html/.htaccess**: add this block under the two robots lines (keep the rest):
```apache
# --- etel.et app addresses: the front door of each name goes to its app ---
RewriteCond %{HTTP_HOST} ^ride\.etel\.et$ [NC]
RewriteRule ^$ /delivery/ride/ [R=302,L]
RewriteCond %{HTTP_HOST} ^delivery\.etel\.et$ [NC]
RewriteRule ^$ /delivery/ [R=302,L]
RewriteCond %{HTTP_HOST} ^pay\.etel\.et$ [NC]
RewriteRule ^$ /Etel.Pay/wallet/login.html [R=302,L]
RewriteCond %{HTTP_HOST} ^gas\.etel\.et$ [NC]
RewriteRule ^$ /Etel-Madeya/ [R=302,L]
```
6. **Test** (private window, with your pass): `https://ride.etel.et/` opens the Rider app and the address bar stays `ride.etel.et`; same for the other three. Then `https://ride.etel.et/EtelId/login/` opens EtelId. `https://ethelmarket.com/` and `https://etel.et/` are unchanged.
Roll-back: remove the block from `.htaccess`, remove the four domains in provider A, delete the four DNS records.

## Good to know
- People sign in again on each new name (the browser keeps sign-ins per name); face / fingerprint must be registered again too. The ETEL app, NFC cards and QR codes keep using ethelmarket.com and are not affected.
- Coming Soon: the pass cookie is now set for `.etel.et`, so ONE admin sign-in (or device link) on any etel.et name covers etel.et, www, id, ride, delivery, pay and gas. ethelmarket.com keeps its own pass.
- `etelid_sites_root()` now treats only `id.etel.et` as a name with its own web root; on the four app names (and etel.et) the sibling systems are next to EtelId.
- The service workers / PWA install keep their paths: install the app from the name you want people to use.

## Portal buttons use the short addresses (1 Dec 2026)
On the etel.et names (etel.et, id.etel.et, ride / delivery / pay / gas .etel.et) the portal buttons show the short addresses: Rider App -> `https://ride.etel.et/`, Customer App -> `https://delivery.etel.et/delivery/customer.html`, Driver App -> `https://delivery.etel.et/delivery/driver/`. The addresses saved in Etel-ID > Settings are NOT changed: the portal only shows the short form of the known ethelmarket.com app addresses (`etelid_short_app_url()`). On ethelmarket.com the buttons keep the old addresses, because a Coming Soon pass belongs to one name (a member who signs in at ethelmarket.com has a pass for ethelmarket.com only). Use the portal at https://etel.et/EtelId/portal/ from now on.
