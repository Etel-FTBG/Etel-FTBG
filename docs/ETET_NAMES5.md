# Five new names: driver, staff, agent, equb, admin .etel.et (20 Dec 2026)

Goal (Dagi): `driver.etel.et` (Driver app), `staff.etel.et` (staff sign-in), `agent.etel.et` (Agent app), `equb.etel.et` (Equb), `admin.etel.et` (admin sign-in).
Same way as ride / delivery / pay / gas (`docs/ETET_SHORT.md`): the name stays in the address bar, no redirect, same web folder `public_html`.

| Name | Front door (internal) | Files are looked up in |
|---|---|---|
| driver.etel.et | /delivery/driver/ | delivery/driver, then delivery |
| agent.etel.et | /delivery/agent/ | delivery/agent, then delivery |
| equb.etel.et | /delivery/equb/ | delivery/equb, then delivery |
| staff.etel.et | /delivery/admin-login (the staff and admin sign-in page) | delivery |
| admin.etel.et | /delivery/admin-login (the same page for now) | delivery |

Dagi chose (20 Dec 2026): staff.etel.et opens the staff sign-in page. admin.etel.et should show the admin sign-in and, after ONE login, let the person choose which admin to open. That "Which admin?" screen is a LATER step (it needs the list of admin systems and how each one accepts the login). Until then admin.etel.et opens the same sign-in page as staff.etel.et.

The long addresses keep working on every name (`agent.etel.et/delivery/agent/`, `ethelmarket.com/delivery/agent/`), so installed apps and old links keep opening.

## Steps (Dagi) - ONE name at a time. Start with agent, test it, then the next.
1. **DNS** (provider B, Zone Editor, zone etel.et): add an A record for the name (`agent`, then `equb`, `staff`, `admin`, `driver`) -> `91.204.209.38` (same IP as the other names). Roll-back: delete it.
2. **Provider A (greyhound) cPanel -> Domains -> Create A New Domain**: the name, untick "Share document root", Document Root = `public_html` (the same folder as the main site, NOT a sub folder). Save.
3. **Certificate**: ask provider A to run AutoSSL for the name (it needs the DNS from step 1 to be live; wait some minutes).
4. **wp-config.php** (backup first): add the name to the hosts list of the EtelId block (same list as in `docs/ETET_SUBDOMAINS.md` step 4), so the "Forgot password?" link `/EtelId/reset-password/` on the sign-in page also works on `staff` and `admin`. Needed for staff and admin; the other three do not need it.
5. **Upload three files** to `public_html` (make a copy of each first): `robots.php`, `short-hosts.php`, `sitemap.php`. They make these names private for search engines: `robots.txt` says `Disallow: /` and there is no sitemap.
6. **public_html/.htaccess**: make a copy first (`.htaccess.bakN`). Paste the block below at the END of the file (after the `# gas.etel.et` part). For the first test paste ONLY the `# agent.etel.et` part, save, test. Then add the next name.
7. Clear SpeedyCache / LiteSpeed cache. Test in a private window (below).

```apache
# --- etel.et names for staff and apps: the name stays in the address bar (no redirect) ---
# driver.etel.et (the driver app; looked up in delivery/driver, then delivery)
RewriteCond %{HTTP_HOST} ^driver\.etel\.et$ [NC]
RewriteRule ^$ /delivery/driver/ [L]
RewriteCond %{HTTP_HOST} ^driver\.etel\.et$ [NC]
RewriteCond %{DOCUMENT_ROOT}/delivery/driver/$1.html -f
RewriteRule ^([^.]+)\.html$ /$1 [R=302,L]
RewriteCond %{HTTP_HOST} ^driver\.etel\.et$ [NC]
RewriteCond %{DOCUMENT_ROOT}/delivery/$1.html -f
RewriteRule ^([^.]+)\.html$ /$1 [R=302,L]
RewriteCond %{HTTP_HOST} ^driver\.etel\.et$ [NC]
RewriteCond %{DOCUMENT_ROOT}/delivery/driver/$1 -f
RewriteRule ^(.+)$ /delivery/driver/$1 [L]
RewriteCond %{HTTP_HOST} ^driver\.etel\.et$ [NC]
RewriteCond %{DOCUMENT_ROOT}/delivery/$1 -f
RewriteRule ^(.+)$ /delivery/$1 [L]
RewriteCond %{HTTP_HOST} ^driver\.etel\.et$ [NC]
RewriteCond %{DOCUMENT_ROOT}/delivery/driver/$1.html -f
RewriteRule ^([^.]+)$ /delivery/driver/$1 [L]
RewriteCond %{HTTP_HOST} ^driver\.etel\.et$ [NC]
RewriteCond %{DOCUMENT_ROOT}/delivery/$1.html -f
RewriteRule ^([^.]+)$ /delivery/$1 [L]
RewriteCond %{HTTP_HOST} ^driver\.etel\.et$ [NC]
RewriteCond %{DOCUMENT_ROOT}/delivery/driver/$1 -d
RewriteRule ^(.+/)$ /delivery/driver/$1 [L]
RewriteCond %{HTTP_HOST} ^driver\.etel\.et$ [NC]
RewriteCond %{DOCUMENT_ROOT}/delivery/$1 -d
RewriteRule ^(.+/)$ /delivery/$1 [L]
# agent.etel.et (the agent app; looked up in delivery/agent, then delivery)
RewriteCond %{HTTP_HOST} ^agent\.etel\.et$ [NC]
RewriteRule ^$ /delivery/agent/ [L]
RewriteCond %{HTTP_HOST} ^agent\.etel\.et$ [NC]
RewriteCond %{DOCUMENT_ROOT}/delivery/agent/$1.html -f
RewriteRule ^([^.]+)\.html$ /$1 [R=302,L]
RewriteCond %{HTTP_HOST} ^agent\.etel\.et$ [NC]
RewriteCond %{DOCUMENT_ROOT}/delivery/$1.html -f
RewriteRule ^([^.]+)\.html$ /$1 [R=302,L]
RewriteCond %{HTTP_HOST} ^agent\.etel\.et$ [NC]
RewriteCond %{DOCUMENT_ROOT}/delivery/agent/$1 -f
RewriteRule ^(.+)$ /delivery/agent/$1 [L]
RewriteCond %{HTTP_HOST} ^agent\.etel\.et$ [NC]
RewriteCond %{DOCUMENT_ROOT}/delivery/$1 -f
RewriteRule ^(.+)$ /delivery/$1 [L]
RewriteCond %{HTTP_HOST} ^agent\.etel\.et$ [NC]
RewriteCond %{DOCUMENT_ROOT}/delivery/agent/$1.html -f
RewriteRule ^([^.]+)$ /delivery/agent/$1 [L]
RewriteCond %{HTTP_HOST} ^agent\.etel\.et$ [NC]
RewriteCond %{DOCUMENT_ROOT}/delivery/$1.html -f
RewriteRule ^([^.]+)$ /delivery/$1 [L]
RewriteCond %{HTTP_HOST} ^agent\.etel\.et$ [NC]
RewriteCond %{DOCUMENT_ROOT}/delivery/agent/$1 -d
RewriteRule ^(.+/)$ /delivery/agent/$1 [L]
RewriteCond %{HTTP_HOST} ^agent\.etel\.et$ [NC]
RewriteCond %{DOCUMENT_ROOT}/delivery/$1 -d
RewriteRule ^(.+/)$ /delivery/$1 [L]
# equb.etel.et (the equb app; looked up in delivery/equb, then delivery)
RewriteCond %{HTTP_HOST} ^equb\.etel\.et$ [NC]
RewriteRule ^$ /delivery/equb/ [L]
RewriteCond %{HTTP_HOST} ^equb\.etel\.et$ [NC]
RewriteCond %{DOCUMENT_ROOT}/delivery/equb/$1.html -f
RewriteRule ^([^.]+)\.html$ /$1 [R=302,L]
RewriteCond %{HTTP_HOST} ^equb\.etel\.et$ [NC]
RewriteCond %{DOCUMENT_ROOT}/delivery/$1.html -f
RewriteRule ^([^.]+)\.html$ /$1 [R=302,L]
RewriteCond %{HTTP_HOST} ^equb\.etel\.et$ [NC]
RewriteCond %{DOCUMENT_ROOT}/delivery/equb/$1 -f
RewriteRule ^(.+)$ /delivery/equb/$1 [L]
RewriteCond %{HTTP_HOST} ^equb\.etel\.et$ [NC]
RewriteCond %{DOCUMENT_ROOT}/delivery/$1 -f
RewriteRule ^(.+)$ /delivery/$1 [L]
RewriteCond %{HTTP_HOST} ^equb\.etel\.et$ [NC]
RewriteCond %{DOCUMENT_ROOT}/delivery/equb/$1.html -f
RewriteRule ^([^.]+)$ /delivery/equb/$1 [L]
RewriteCond %{HTTP_HOST} ^equb\.etel\.et$ [NC]
RewriteCond %{DOCUMENT_ROOT}/delivery/$1.html -f
RewriteRule ^([^.]+)$ /delivery/$1 [L]
RewriteCond %{HTTP_HOST} ^equb\.etel\.et$ [NC]
RewriteCond %{DOCUMENT_ROOT}/delivery/equb/$1 -d
RewriteRule ^(.+/)$ /delivery/equb/$1 [L]
RewriteCond %{HTTP_HOST} ^equb\.etel\.et$ [NC]
RewriteCond %{DOCUMENT_ROOT}/delivery/$1 -d
RewriteRule ^(.+/)$ /delivery/$1 [L]
# staff.etel.et (the staff / admin sign-in page; looked up in delivery)
RewriteCond %{HTTP_HOST} ^staff\.etel\.et$ [NC]
RewriteRule ^$ /delivery/admin-login [L]
RewriteCond %{HTTP_HOST} ^staff\.etel\.et$ [NC]
RewriteCond %{DOCUMENT_ROOT}/delivery/$1.html -f
RewriteRule ^([^.]+)\.html$ /$1 [R=302,L]
RewriteCond %{HTTP_HOST} ^staff\.etel\.et$ [NC]
RewriteCond %{DOCUMENT_ROOT}/delivery/$1 -f
RewriteRule ^(.+)$ /delivery/$1 [L]
RewriteCond %{HTTP_HOST} ^staff\.etel\.et$ [NC]
RewriteCond %{DOCUMENT_ROOT}/delivery/$1.html -f
RewriteRule ^([^.]+)$ /delivery/$1 [L]
RewriteCond %{HTTP_HOST} ^staff\.etel\.et$ [NC]
RewriteCond %{DOCUMENT_ROOT}/delivery/$1 -d
RewriteRule ^(.+/)$ /delivery/$1 [L]
# admin.etel.et (the staff / admin sign-in page; looked up in delivery)
RewriteCond %{HTTP_HOST} ^admin\.etel\.et$ [NC]
RewriteRule ^$ /delivery/admin-login [L]
RewriteCond %{HTTP_HOST} ^admin\.etel\.et$ [NC]
RewriteCond %{DOCUMENT_ROOT}/delivery/$1.html -f
RewriteRule ^([^.]+)\.html$ /$1 [R=302,L]
RewriteCond %{HTTP_HOST} ^admin\.etel\.et$ [NC]
RewriteCond %{DOCUMENT_ROOT}/delivery/$1 -f
RewriteRule ^(.+)$ /delivery/$1 [L]
RewriteCond %{HTTP_HOST} ^admin\.etel\.et$ [NC]
RewriteCond %{DOCUMENT_ROOT}/delivery/$1.html -f
RewriteRule ^([^.]+)$ /delivery/$1 [L]
RewriteCond %{HTTP_HOST} ^admin\.etel\.et$ [NC]
RewriteCond %{DOCUMENT_ROOT}/delivery/$1 -d
RewriteRule ^(.+/)$ /delivery/$1 [L]
```

## Tests (private window, for each name)
- `https://NAME.etel.et/` opens the right page and the address bar stays `https://NAME.etel.et/`.
- Sign in, open two or three screens, press reload on one of them: it still works.
- Pictures, fonts, icons load (no broken images). The sign-in answers (no "cannot reach server").
- `https://NAME.etel.et/robots.txt` says only `Disallow: /`.
- The old long address still opens (`https://NAME.etel.et/delivery/agent/`).
- `https://ethelmarket.com/`, `https://etel.et/`, `https://ride.etel.et/`, `https://delivery.etel.et/`, `https://pay.etel.et/` are unchanged.
- **driver.etel.et only:** sign in, slide to go online, accept a test job. The Driver app finds its API and files from the page address (see `js/etel-host-base.js`); the front page and every file it loads were checked, but the app was NOT run in a browser on this name. If anything stays dark or the slider does nothing, tell me; do NOT keep it live.
- **staff / admin only:** sign in with a staff account (two-step code if it is on); you land in Admin. "Forgot password?" opens the EtelID reset page.

## Good to know
- People sign in again on each new name (the browser keeps sign-ins per name). Installed phone apps keep their old paths.
- Nothing else is changed: the apps and the app menus still use the old addresses (`ride.etel.et/driver/`, `delivery.etel.et/agent/`, ...). Switching the links to the new names is a separate step; tell me when you want it.
- "Continue with EtelID" on the admin sign-in page needs the name in EtelID's list of allowed return addresses (EtelID plugin). That is NOT done here. Password sign-in works on both names.
- Staff and admin both get the full admin sign-in. Which panel each person sees still comes from their own staff role, as today.

## Roll-back
Remove that name's part of the block (each part starts with `# NAME.etel.et`). Nothing else changes on the server besides `.htaccess` (and the three small files, which only add the five names). Remove the domain in provider A and the DNS record if you want it gone.

## What was tested, honestly
- Run on a real Apache 2.4 here, over HTTPS, with the repo's own `delivery/.htaccess` and this block on top of the four existing names (`delivery/tests/etet_names_apache.py`, by hand). For each new name: the front door answers 200; EVERY file the front page links to loads (87 files for driver, 16 agent, 6 equb, 13 staff, 13 admin); `/api/boot.php`, `/js/core.js`, `/css/signin.css`, fonts, `sw.js` answer; `/admin-login.html` goes to `/admin-login` (302) and opens; the old long addresses still open; the four old names still answer the same.
- One real problem was found and fixed while testing: pointing the staff / admin front door at `admin-login.html` made the folder's own rule redirect it to `//delivery/admin-login` (301). The front door now points at `/delivery/admin-login` (no `.html`).
- NOT run on LiteSpeed or on the live site. NOT run in a browser on these names. `/EtelId/...` links need step 4 on the live site (EtelID is WordPress and was not part of the local test).

## The ETEL app (Android) must know every name
The ETEL app opens a page inside itself only when it knows the name. Any https `*.etel.et` page stays in the app, but only the names in `ETEL_HOSTS` (`Etel-Driver-App/src/hub/webGuard.ts`) get the person's Delivery sign-in. When a new name serves a Delivery or Ride app, add it there and to `tests/webGuard.test.js`.
