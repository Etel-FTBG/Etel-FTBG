# etel.et phase 2 (1 Dec 2026): etel.et is the main address

State before: etel.et is an alias of the main hosting on provider A (same folder as ethelmarket.com). id.etel.et is EtelId. Both have valid certificates.

## Step 1 (this change): search engines and share cards read etel.et
- `EtelGroup/index.html`, `terms.html`, `privacy.html`, `cookie-policy.html`, `portfolio.html`: canonical, hreflang, og:url, og:image, twitter:image and JSON-LD urls now name `https://etel.et`. JSON-LD sameAs lists etel.et, id.etel.et AND ethelmarket.com (the old name stays linked to the same company).
- `sitemap.xml` lists etel.et addresses; `robots.txt` points at `https://etel.et/sitemap.xml`.
- Visible brand text on the Group page (eyebrow, footers, contact "website", EtelId host) says etel.et / id.etel.et. The contact e-mail stays `info@ethelmarket.com` (mail has not moved). The text boxes that the admin edits (`data-sc`) keep what is saved in the database; edit them in the Group admin if they still say ethelmarket.com.
- Not changed on purpose: the legal text in the body of terms / privacy / cookie pages (it names ethelmarket.com as the service). Please have it reviewed before changing a legal text.
- Search Console: add `https://etel.et/` as a property, send `https://etel.et/sitemap.xml`. Keep the ethelmarket.com property.
- Check `check_etet_seo.py`.

## Step 2 (later, only when you say so): 301 from ethelmarket.com to etel.et for PAGES only
Never redirect these (the apps, NFC cards and QR codes use ethelmarket.com): `/EtelId/`, `/delivery/`, `/Etel.Pay/`, `/EtelTaxi/`, `/EtelGebeya/`, `/EtelMadeya/`, `/EtelAi/`, `/EtelGroup/api/`, any POST, any `.php`, `.apk`, `.json`. A 301 on a POST turns it into a GET and breaks the app.
Safe rule for the root `.htaccess` (top of the file, before WordPress rules), only the public pages:
```apache
RewriteEngine On
RewriteCond %{HTTP_HOST} ^(www\.)?ethelmarket\.com$ [NC]
RewriteCond %{REQUEST_METHOD} ^(GET|HEAD)$
RewriteRule ^(index\.html|privacy\.html|terms\.html|cookie-policy\.html|portfolio\.html)?$ https://etel.et/$1 [R=301,L]
```
Test in a private window: `https://ethelmarket.com/privacy.html` goes to `https://etel.et/privacy.html`; `https://ethelmarket.com/EtelId/login/` stays; the apps still open. Roll-back: remove the block.

## Step 3 (later): the apps and EtelId
- ETEL app and Telegram webhook addresses keep ethelmarket.com until a new app build is out. The server accepts both names, so nothing breaks.
- `ETELID_SITES_ROOT` in wp-config can move to `https://etel.et` when you want the sibling links to use etel.et.
- Make id.etel.et the official EtelId address: 301 from ethelmarket.com/EtelId (NFC cards need a test first).

## robots.txt answers 403 (1 Dec 2026)
`https://etel.et/robots.txt` and `https://ethelmarket.com/robots.txt` answered "403 Forbidden" from LiteSpeed although the file is in `public_html` with 0644 and there is no `.htaccess` there. `sitemap.xml` works. So the host refuses `.txt` files (or this name) in its own settings.
1. Test: copy `robots.txt` to `robots-test.txt` and open it. 403 too = all `.txt` files are blocked (the PHP fallback should work). Opens = only the name is blocked (ask the host).
2. Ask provider A to allow `robots.txt`.
3. Fallback if they cannot: upload `robots.php` to `public_html/` and create `public_html/.htaccess` with exactly:
```apache
RewriteEngine On
RewriteRule ^robots\.txt$ robots.php [L]
```
`robots.php` prints the rules of `robots.txt` (one source), so edit only `robots.txt`. Open `https://etel.et/robots.php` first: it must show the rules. Then `https://etel.et/robots.txt`. Roll-back: delete the `.htaccess`.

## Short app addresses in the Group page (1 Dec 2026)
The contact area of the Group page has an "Apps" row with ride.etel.et, delivery.etel.et, pay.etel.et and gas.etel.et, and the JSON-LD sameAs names them. They are NOT in `sitemap.xml` on purpose: each one 302-redirects to its app and is behind Coming Soon, and a sitemap should list final public pages on its own host. If a app page should be indexed one day, list its final address (for example `https://ride.etel.et/delivery/ride/`) and verify a Domain property for etel.et in Search Console.
