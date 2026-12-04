# Sitemap and robots for the four short app names (audit Phase 3, 4 Dec 2026)

Problem (Manus audit): `ride.etel.et/robots.txt` showed the etel.et rules and pointed at `https://etel.et/sitemap.xml`, and `ride.etel.et/sitemap.xml` had no sitemap of its own. A sitemap may list only addresses on its own name, so each short name now answers with its own `robots.txt` and `sitemap.xml`. `etel.et` and `ethelmarket.com` are not changed.

| Name | Pages in its sitemap (final addresses) |
|---|---|
| ride.etel.et | / |
| delivery.etel.et | /customer, /index, /install, /terms, /privacy (the front address / is a 302 to /customer, so the final page is listed) |
| pay.etel.et | / (the sign-in page) |
| gas.etel.et | / |

Each name keeps admin, API, driver, courier, upload and tracking places out of search (`Disallow` lines). The one list is `short-hosts.php`; change pages or Disallow lines only there.

## Files (all in `public_html`, provider A)
- `short-hosts.php` (new), `sitemap.php` (new), `robots.php` (changed: it now looks at the name; any other name prints `robots.txt` exactly as before).

## Steps (Dagi)
1. Make a `.htaccess.bakN` copy of `public_html/.htaccess`, and a copy of `robots.php`.
2. Upload `short-hosts.php`, `sitemap.php`, `robots.php` to `public_html`.
3. In `public_html/.htaccess` add these two lines directly under `RewriteRule ^robots\.txt$ robots.php [L]` (line 2), before `# gas.etel.et`:
```apache
RewriteCond %{HTTP_HOST} ^(ride|delivery|gas|pay)\.etel\.et$ [NC]
RewriteRule ^sitemap\.xml$ sitemap.php [L]
```
4. Clear SpeedyCache. Test in a private window: `https://ride.etel.et/robots.txt` ends with `Sitemap: https://ride.etel.et/sitemap.xml`; `https://ride.etel.et/sitemap.xml` lists `https://ride.etel.et/`. Same for delivery, pay and gas. `https://etel.et/robots.txt` and `https://etel.et/sitemap.xml` look as before (4 pages).
5. Search Console: the four names are covered only by a Domain property for etel.et (DNS check at provider B). Then send each `https://<name>.etel.et/sitemap.xml`.

## Roll-back
Delete the two `.htaccess` lines (or put the `.bakN` copy back) and the old `robots.php`. Nothing else depends on the new files.

## Honest note
NOT run on Apache or LiteSpeed. The PHP files were run on the command line with each host name (`check_short_sitemaps.py`). Whether the host serves `robots.txt` through `robots.php` was already settled in `docs/ETET_PHASE2.md`. The sitemaps only help once the pages are live and not blocked by Coming Soon.
