# EtelId on id.etel.et (29 Nov 2026)

Goal: EtelId (WordPress) also answers at **https://id.etel.et**. The old address **https://ethelmarket.com/EtelId/** keeps working (printed NFC cards, QR codes, the ETEL app, Telegram, old links).
The master page is on its own hosting (etel.et, provider B). EtelId stays on provider A (the main hosting); only its name changes. DNS of etel.et is in provider B's Zone Editor.

## What the code does (this PR)
- `etelid_sites_root()` (in `etel-id.php`) gives the address of the MAIN site (https://ethelmarket.com) when EtelId runs on an `*.etel.et` name. The links to Delivery, Pay, Ai, Gebeya, Madeya, the Group icons, the language file and the AI widget, and EtelId's calls to those systems, use it. Before, they used the address EtelId itself was opened on.
- The main site's CORS lists also accept `https://id.etel.et`.
- `tools/etet/build_master_site.py --id-host id.etel.et` builds the master page with the EtelId links pointing to id.etel.et. Use it after id.etel.et works.
- CI check `check_id_host.py`.

## What Dagi does (in this order)
1. **Provider A cPanel**: copy the **Shared IP Address** (home page, right side, "General Information").
2. **Provider B cPanel -> Zone Editor** (the one for etel.et): add an **A record**: name `id.etel.et.`, address = the IP from step 1, TTL 300. Do not change the other records.
3. **Upload** the EtelId zip Claude sends (it lands in `EtelId/wp-content/plugins/etel-id-v3/`) and the small zip for the main site. Clear SpeedyCache.
4. **Provider A cPanel -> Domains -> Create A New Domain**: domain `id.etel.et`. **Untick** "Share document root". Document root = the folder that holds `wp-config.php` and `wp-admin` of EtelId, that is `public_html/EtelId`. Submit.
5. **Provider A cPanel -> SSL/TLS Status -> Run AutoSSL** (after the A record reaches the server: check on dnschecker.org that `id.etel.et` shows the IP of provider A). Wait until `id.etel.et` shows a valid certificate.
6. **Back up** `public_html/EtelId/.htaccess` (copy it), then edit it: add this block at the very top, ABOVE `# BEGIN WordPress`:
```apache
# --- id.etel.et: WordPress sits at the root of this host name (29 Nov 2026) ---
<IfModule mod_rewrite.c>
RewriteEngine On
RewriteCond %{HTTP_HOST} ^id\.etel\.et$ [NC]
RewriteRule ^index\.php$ - [L]
RewriteCond %{HTTP_HOST} ^id\.etel\.et$ [NC]
RewriteCond %{REQUEST_FILENAME} !-f
RewriteCond %{REQUEST_FILENAME} !-d
RewriteRule . /index.php [L]
</IfModule>
# --- end id.etel.et ---
```
7. **Back up** `public_html/EtelId/wp-config.php`, then add this above the line `/* That's all, stop editing! */`. First read EtelId admin -> Settings -> General: if the saved WordPress Address is not `https://ethelmarket.com/EtelId`, use the path that is saved.
```php
$etel_host = isset($_SERVER['HTTP_HOST']) ? strtolower($_SERVER['HTTP_HOST']) : '';
if ($etel_host === 'id.etel.et') {
    define('WP_HOME',    'https://id.etel.et');
    define('WP_SITEURL', 'https://id.etel.et');
} elseif (in_array($etel_host, array('ethelmarket.com','www.ethelmarket.com','etel.et','www.etel.et'), true)) {
    define('WP_HOME',    'https://' . $etel_host . '/EtelId');
    define('WP_SITEURL', 'https://' . $etel_host . '/EtelId');
}
define('ETELID_SITES_ROOT', 'https://ethelmarket.com');   // change to https://etel.et when etel.et is served from provider A
```
8. **Clear the cache** (SpeedyCache) and test (below).
9. **Master page**: when id.etel.et works, Claude builds the master page again with `--id-host id.etel.et`; Dagi uploads it to provider B.

## Test list
On https://id.etel.et: the apply page, the sign-in page, sign in, the portal (cards, language button, tab icon), the admin console, the verify page of a card; the AI help button. The address bar must stay on id.etel.et.
On https://ethelmarket.com/EtelId/: the same pages still work as before.
A person signed in on one name is NOT signed in on the other (cookies are per name). Face / fingerprint sign-in must be registered again on id.etel.et (a passkey belongs to one name).

## Roll back
Remove the block from `.htaccess` and the block from `wp-config.php` (or put the backups back), remove `id.etel.et` in provider A's Domains, remove the `id` record in provider B's Zone Editor. Nothing else was changed.

## Later (phase 2)
Make id.etel.et the official address: 301 from ethelmarket.com/EtelId, change the saved WordPress Address, the ETEL app and Telegram webhook addresses, and the master page links (already possible with `--id-host`).

## id.etel.et front page (30 Nov 2026)
Opening `https://id.etel.et/` now stays on id.etel.et: it goes to `/portal/`, and a signed-out visitor goes on to `/login/`. (Code: `EtelID_Rewrite::redirect_id_root`; only host id.etel.et, only the front page.) It needs the wp-config block above.

## Simple route for etel.et (decided 30 Nov 2026)
etel.et becomes an alias of the main hosting on provider A (no data copy, nothing moves):
1. Provider A cPanel -> Domains -> add `etel.et` and `www.etel.et` with Share document root ticked (same folder as ethelmarket.com).
2. Provider B Zone Editor: change the `etel.et` and `www` A records to provider A's IP. Keep `id`, MX and mail records.
3. Ask hostns support to run AutoSSL for etel.et, www.etel.et and id.etel.et.
4. wp-config block above already lists etel.et. EtelId sibling links keep using ethelmarket.com until phase 2.
5. Test every system on both names. Old links, NFC cards and QR codes on ethelmarket.com keep working.
Note: the master page now on provider B is replaced by the main site once the A records change.
Phase 2: canonical / hreflang / og tags, sitemap, 301 from ethelmarket.com, ETEL app base URL.
