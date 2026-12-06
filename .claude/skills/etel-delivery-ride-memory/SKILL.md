---
name: 'etel-delivery-ride-memory'
description: 'Running project memory for the ETEL Delivery & Ride system (rider PWA delivery/ride, driver PWA delivery/driver, courier, customer, service-giver, admin, PHP API delivery/api) and for the ETEL marketing/office/brand-media work done around it (logos, Coming Soon poster/banner/video, the navy/gold/blue ETEL brand look and new group logo, office interior design and 3D renders, Pinterest/Windsor notes, Higgsfield usage). Use at the start of ANY new chat about Delivery & Ride, ETEL Ride, ETEL Driver, trip PIN, receipts, Bluetooth receipt printer, refresh button, hot areas, scheduled rides, admin 2FA, system health, cron, Etel Shield, idle sign-out, stream tickets, Ethiopia-only access, cron keys, System health card, courier live map and navigation, the Hawassa launch, marketing plan, user/driver guides, office design, 3D views, Higgsfield, Coming Soon posters or videos, or when the user says continue / what did we do / remember. Read together with etel-group-ops (conventions) and etel-audit-fix-workflow (deploy-and-verify loop).'
---

# ETEL Delivery & Ride - project memory (as of 2026-11-27; sections 0-10 are from Oct 2026, section 11 is the Nov 2026 launch stretch, section 12 is courier/customer polish plus security and cron work, PRs #899-#938, section 13 is #939-#963: courier choice, light default, premium Send a package, photo proof, address book, Express first)

This file is the memory of a very long working session. It does NOT replace `etel-group-ops`
(hosting/deploy conventions, EtelID root, ASCII rules) - read that too. This file records
*what has been built, decided, and left open*, so a new chat can continue without re-asking.

## 0. Who and how
- Owner: Dagi (dagmawidikasso16@gmail.com). Trial/demo phase, **no real customer money**.
- Style: wants things done, says "Continue to the next" / "Go" / "Check". Prefers short status
  and finished files. Hosting is shared cPanel, **no SSH**: Dagi uploads zips by hand.
- Git: develop on `claude/nice-sagan-zxlfhs`, commit, push, open a DRAFT PR, subscribe to PR
  activity. Dagi marks ready and merges. If the remote branch already has unmerged commits,
  stack on it (cherry-pick) instead of making a new branch. Never destructive git.
- Deliverable pattern: every code change ships as a zip with a top-level `delivery/` folder to
  extract into `public_html`. Never overwrite EtelGroup root files (root `admin.html`,
  `EtelGroup/api/boot.php`). Tell Dagi which zip to upload.
- Pronouns: use they/them for people unless stated.

## 1. Code conventions (Delivery & Ride)
- PHP is written PHP5-style and **ASCII-only** (PDO/MySQL). `boot.php` is the action dispatcher:
  every new API action must be added to its `case` lists. Settings live in `pricing_rules`
  key/value rows. `etel_heartbeat` records cron health. `rides_add_missing_cols` adds columns.
  Compare times with SQL `NOW()`.
- Prefer **additive scripts** (Shadow DOM, delegated `data-*` handlers, fetch wrappers) so no
  bundle release is needed. Only touch `js/driver.js` / `js/ride.js` core (then rebuild bundles
  and cut a release) when unavoidable. Script tags carry `?v=N` cache versions - bump on change.
- Mock-API + Playwright (headless Chromium, `/opt/pw-browsers/chromium`) is how UI was
  verified in the sandbox; Google Maps cannot load there (blank map areas).

## 2. Features shipped in this segment (all merged to main)
| PR | What | Key files |
|---|---|---|
| #405/#406 | Colourful profile icons (runtime emoji replacer fought it; fixed with `data-no-emoji-icons`) | driver/ride index.html, etel-ui.js |
| #407 | SOS button overlap + hide map note on profile | driver/ride index.html |
| #408 | Optional admin 2FA requirement (`admin_set_2fa_required`, `etel_admin_2fa_enforce()` in `require_auth`) | RideController.php, boot.php, admin-rides.js |
| #409 | Optional trip-start PIN (`ride_pin_get`, `admin_set_ride_pin_required`, PIN gate in `driver_start_ride`) | api/lib/ride_pin.php, js/ride-pin.js |
| #410/#411 | Rider receipts: button on completed trips (observer on `#ride-detail-overlay`, subtree) + premium A4 print/PDF with logo, route timeline, fare table, PAID stamp | js/ride-receipt.js (v4) |
| #412 | Rider Bluetooth thermal receipt printer (58 mm P58E, Web Bluetooth ESC/POS, `getDevices()` reconnect, Floyd-Steinberg logo) | js/ride-printer.js |
| #413 | Refresh button for ALL roles (tap = SW update + reload; hold 0.7 s = hard refresh keeping login), auto hot-area circles, cancelled trips show ETB 0 (`not_charged:true`) | js/etel-refresh.js, js/driver-demand.js |
| #414 | Driver app receipt printer + trip receipts | driver index.html |
| #415 | Scheduled-ride reminder push 30 min before (`reminder_sent_at`) | api/cron_dispatch_scheduled.php, lib/ride_reminders.php |
| #416 | System-health rows: Admin 2FA rule, Trip start PIN, Scheduled-ride cron | api/lib/system_health.php |
Earlier work (map restyle, SVG icon set, chat alerts, backups, etc.) is in `etel-group-ops`.

Receipt API: `ride_receipt` (passenger or driver of that ride; `ETEL-R000123`; lines from
`fare_breakdown_json`; no phone numbers). `fail($msg,$code,$extra)` is the error helper.

## 3. Marketing, guides, planning (delivered, awaiting Dagi's inputs)
- Delivered `ETEL-screens-guides-plan.zip`: 10 marketing cards, 16 app screens, plan PDF,
  rider + driver guides in English and Amharic. Screens use DEMO data and blank map areas;
  real-phone captures still needed. **Amharic is a draft - needs native review.**
- Marketing numbers mostly reflect Dagi's own testing - say so when quoting.
- STILL NEEDED from Dagi for the plan: launch date, monthly marketing budget (ETB), how many
  drivers can be signed up in the first 2 weeks, 3 launch zones.
- **Decision: do NOT show the "5% fee" in any marketing/office material.** Removed everywhere
  (poster, video, office renders). Do not reintroduce.

## 4. Office interior (Hawassa) - latest facts and designs
- **Real room (from Dagi's panorama photo, taken at the entrance door, 2026-10-09):** old
  off-white walls, patterned floor tile, a big burnt live-edge wooden slab table in the
  foreground, clothes/bags/suitcase to clear out. Left wall: tall narrow window with a metal
  grille and cream curtain near the far corner. Far (back) wall: blank, two small black
  sockets/switches low down. Right wall: a DOOR (confirmed) near the far corner. The entrance
  door is behind the camera. Size: Dagi writes "4*5" (once "square feet"); I treat it as
  **4 m x 5 m**; ceiling height unknown (3D uses 2.8 m). Floor may or may not be covered.
- **Pinterest board "Modern reception"** (Dagi's account `dagmawidikasso`, 14 pins). Seen via
  screenshots: round backlit logo above a curved ribbed reception counter with gold underglow,
  wood slat panels with thin LED lines, dark walls with warm amber light, backlit floating
  shelves, "Our Culture" black wall with gold icons, live-edge shelf on black wall, LED decor
  guide (warm ~2700K). Pinterest pages are blocked in the sandbox; Windsor.ai (pinterest_organic)
  lists boards but not pins. **Dagi uploads screenshots.**
- **Current design (decision 2026-10-09, "option 2"): navy + gold + blue look** with the new
  ETEL group logo on a gold-framed panel on the back wall between navy slat panels with gold LED
  lines; curved navy counter, pale stone top, gold edge/underglow, SERVICE DESK sign with the
  six company medallions (3 left, 3 right, following the curve); dispatcher desk under the
  window; amber-backlit parcel shelves; blue sofa + table + plant; dark glossy floor; gold LED
  cove. Layout coordinates (x west->east 0..4, z north->south 0..5): window on west wall
  z 0.35-1.15; door on east wall z 0.3-1.2; entrance door south wall x 2.9-3.8; counter
  x 0.5-3.5, back edge z 1.7; shelves west wall z 3.0-4.6; sofa east wall z 2.9-4.5.
- **Latest files (2026-10-09):** `ETEL_Office_3D_navy.zip` (15 views, navy look),
  `ETEL_Office_Navy_Video.mp4` (40 s). Earlier black/gold sets (`ETEL_Office_3D_modern_reception.zip`,
  `ETEL_Office_3D_all_sides_LED_v2.zip`, Higgsfield sets, `ETEL_Office_Brand_Video_v5.mp4`,
  `ETEL_Office_3D_Video.mp4`) are the OLD palette - superseded. Higgsfield photoreal images are
  AI images in the old black/gold style and were not regenerated.
- Built with `office3d_v4.py` (three.js scene, 15 camera views, PNGs via Playwright). The
  script lived in /tmp and is gone after the session; rebuild from the recipes in references/.

## 5. Brand assets (use these exact files, never redraw logos)
- **NEW group logo (supplied by Dagi 2026-10-09):** blue Ethiopic "ኢ" + gold "E" with a rising
  arrow, wordmark "ETEL | ኢትኤል"; also a symbol-only version and a navy-background version with
  the tagline **"Trust · Heritage · Modern Execution"**. The originals have a WHITE background:
  make them transparent by alpha = clamp((1-min(r,g,b))/0.24) and un-premultiply against white
  (plain `-transparent white` leaves a halo on dark backgrounds).
- **Decision 2026-10-09: whole look switched to the logo's colours** - deep navy
  (#061230 / #0a1d4d / #12337a), gold (#f6c22b, #f8c01a, #d99a06), blue (#1368e8, #1f7bff),
  white/ice text (#c9d8ff, #9fb3e6). Gold LED lines stay. Fonts: Outfit (Latin), Noto Sans
  Ethiopic (Amharic); fetch TTFs from fonts.googleapis.com via curl and install to ~/.fonts.
- Old master medallion (Etel Family Technology and Business Group, Hawassa 2026; `Master logo.jpeg`)
  is no longer the main mark in new material; the old black/gold/emerald palette is superseded.
- **Six company medallions stay as they are (green + gold)** and sit in a row: Ride (green
  "ETEL RIDE", traveller + pin; Dagi supplied only a 200x200 image - ask for a larger original),
  Driver (`logo-driver.webp`), Courier (`courier.png`), Delivery (`Delivery.png`), Service (repo
  `delivery/icons/service-icon-512.png` - **not yet confirmed by Dagi**), Pay (`logo.png`,
  blue/gold EtelPay). Admin (`Admin.png`) is internal - keep off customer-facing material.
  Dagi may supply blue versions to match the new look - ask before recolouring.
- The gold "car coin" `etel-ride-coin.png` is NOT the rider logo. Use the green one.

## 6. Coming Soon pack (done, navy version is current)
`ETEL_ComingSoon_Navy_Pack.zip`: poster 1080x1350, banner 1500x500, social 1200x628, video
1080x1920 (12.5 s, no sound), navy/gold/blue with the new logo and the tagline line. The earlier
black/gold pack (`ETEL_ComingSoon_Pack.zip`) is superseded. Amharic line "በቅርብ ቀን ይጠብቁን" is MY
draft - verify. No launch date, no phone/link/QR yet (Dagi to supply). CTA reads "Drivers: sign
up early". Built as HTML + Playwright screenshots (video = per-frame screenshots + ffmpeg).

## 6b. Later campaign packs (all navy/gold, built as HTML + Playwright + ffmpeg, no sound)
- Teaser: "Who is ኢE? Who is ETEL? Who is ኢትኤል?" with "?" for the six companies (poster, banner,
  social, 14 s video). `ETEL_Teaser_Pack.zip`.
- Driver recruitment: budget advice + 3-page plan PDF, A5 flyer (PNG/PDF), 30 s vertical video.
- Rider: A5 flyer + 24 s video. `ETEL_Rider_Pack.zip`.
- 4-week content calendar (28 days, EN captions, AM draft; PDF + CSV).
- Countdown set 1080x1350: 7 days, 3 days, Tomorrow, Driver Meetup invite (date/time/place/phone
  left blank). `ETEL_Countdown_Meetup_Posters.zip`.
- Launch-day video 11 s 1080x1920 "ETEL IS HERE / ኢትኤል መጥቷል!" + six medallions + blank
  QR/Telegram/phone box. `ETEL_Launch_Day_Video_1080x1920.mp4`.
- Decision: company medallions stay as supplied (green/gold); blue hue-shift test was
  inconsistent, so blue needs official artwork. Gold = branding, green = nature accent.
- Every Amharic line is my draft and needs native review. QR / Telegram / phone / dates are blank.

## 7. Higgsfield facts
- Free plan, ~4.85-5.35 credits left. Premium models (`gpt_image_2_5`, `recraft_v4_1`,
  Kling, Grok video, Seedance cost 35) are blocked or unaffordable -> no AI video made.
- Cheapest useful: `gpt_image_2` quality `low` = 0.5 credit/image; with a prior generation
  passed as a reference (`medias[].value` = job id, role `image`) rooms stay consistent.
  Free plan allows **one concurrent job** - submit sequentially.
- The sandbox proxy BLOCKS `upload.higgsfield.ai` and the Higgsfield CloudFront image host,
  so logos cannot be uploaded as references and results cannot be downloaded by me. Dagi
  downloads images and uploads them to the chat; then I overlay real logos with ImageMagick.
- Higgsfield MCP tools are deferred and sometimes disconnect - use ToolSearch to reload.
- No Canva connector exists. Logo placement was done with a homography from the SERVICE DESK
  sign quad (pure-python solver + ImageMagick `-distort Perspective`).

## 8. Security / safety notes
- Dagi's CRON_DISPATCH_KEY was visible in earlier screenshots, again on 25 Nov in cPanel screenshots - advised rotation (long random value in `api/.env` AND in the cron commands); never repeat
  or store it. The three cron jobs now exist on cPanel (see section 12).
- Never overwrite EtelGroup root files; never use destructive git; no secrets in commits.

## 9. Open items (checklist for the next chat)
1. Dagi to upload zips of merged PRs not yet deployed; confirm cron for scheduled rides.
2. Marketing plan inputs (section 3).
3. Office facts still missing: ceiling height, whether the floor can be covered, real
   measured wall lengths / window and door sizes. Dagi to upload Pinterest screenshots.
4. Confirm Service logo; supply larger Ride logo; native Amharic review; possibly blue company
   medallions.
5. Optional: real-phone screenshots for map screens; Higgsfield paid plan for AI video;
   regenerate Higgsfield office renders in the navy look; background music / 16:9 / Amharic
   video versions.

## 10. Work by other sessions already on main (seen 2026-10-05, not done in this chat)
- Chapa online payments were added in separate sessions: EtelGebeya checkout (#417), EtelPay
  wallet top-ups (#418, `CHAPA_SECRET_KEY` in `Etel.Pay/wallet/api/.env`), EtelTaxi dues +
  Delivery & Ride (#419: `api/chapa_bridge.php`, `controllers/ChapaController.php` with
  `chapa_init`/`chapa_status`, `chapa-callback.php`; EtelTaxi needs migration `006_chapa.sql`),
  and "Pay with Chapa" buttons in the ride and customer apps (#420, `js/chapa-pay.js`).
  Money counts as received only after Chapa's verify API confirms status, ETB and amount.
  Until `CHAPA_SECRET_KEY` is set the API answers "not configured". Check main (`git log`)
  for newer changes before assuming this file is complete.

## 11. Launch stretch, Nov 2026 (PRs #821-#898; Dagi marks ready and merges, Claude sends a zip after each merge)
- **Phase plan done:** proof before opening (#821), owner-controlled ETEL app (apps visible, editor, labels, banner, maintenance mode, minimum version, notifications, Google Play readiness, delete-account queue: #826-#843), Live operations and dispatch speed (#839, #845), SOS by push (#840), Driver trust: document reminders, expired list, fake-GPS checks (#841-#842), weekly statements for driver and courier (#849-#850), signed-in devices (#851), low-data mode (#852), crash reports to Admin (#853), Ethiopian calendar in the phone app (#854), golden light only while online (#848, #860).
- **Paying with Etel Pay (#844, #855-#857, #859, #864-#866):** the ride wallet gate follows the Admin EtelPay switch and per-member overrides (`rides_wallet_enabled($pdo, $userId)`). A rider pays with the wallet PIN only; the EtelID password is asked once per phone and the phone is remembered (`ep_login_device`, `etelpay-session.js`). The Profile "Payment security" switch chooses PIN, password or 6-digit code (`ep_pay_auth_mode`, `ep_pay_prefs`). Etel Pay files live in `Etel.Pay/wallet/api/` (`ep_r5.php` is the newest route part).
- **Trip fare views (#868):** the driver sees the fare details during a trip; the rider sees only km and total until the trip ends.
- **Shops (#869-#872):** a shop owner who is also admin can use ETEL Pro for their own shop; shop owners set the shop position (Settings, Shop location; shops without a pin are hidden from the city filter); extras have a price and a count (`item_extras`, `extras_qty`); a real cause of "Server fatal error" is kept in `client_errors` (`lib/server_errors.php`) and readable in Admin. The "Place Order" fatal error was a MISSING server file (`lib/own_shop.php`): partial uploads again.
- **ETEL app pages (#873-#878, #880-#882):** the ETEL app WebView must set `scalesPageToFit` true or Android ignores the viewport tag and draws everything too big. Profile has a Page size choice (default "Like the TWA"). The city chip sits inside the Courier top bar and its colours are forced (`js/etel-area.js`, v=7 and up) because Courier paints text with `.header *`, `body.etel-light ...` and `-webkit-text-fill-color: transparent`.
- **Vehicles (#883-#892): one list of real vehicle types** in `delivery/api/lib/vehicle_catalog.php`: courier vehicle names (motorcycle, bicycle, on_foot, car, ev_car, minibus, bajaj, qute) map to package vehicle classes (bike, moto, car, van and any type staff add in Admin, Package prices). Bajaj and Qute are one added type "Bajaj / Qute" created once by `etel_vc_seed_three_wheelers` (flag `seeded_threewheel` in `package_settings`).
  - Admin, Couriers: premium drawer (`js/admin-courier-drawer.js`): readiness ring and checklist, performance, 14-day chart, vehicle card, grouped controls, vehicle chosen from REAL PICTURES (`EtelVehiclePic`), clear save messages. `admin-couriers-pro.js` loads the drawer itself if the page did not.
  - Admin, Package prices (`js/admin-packages.js`): four tabs (Overview price table with courier supply, Vehicles, Distance and weight, Rules), a warning for courier vehicles that match no package vehicle with a one-click add.
  - Customer cart: the delivery picker lists the real vehicles with couriers online (`get_delivery_tiers` also returns `vehicles`). The pick is saved as `orders.vehicle_class`; the fee is the zone fee times the vehicle's delivery tier (bike like moto, van like express_cargo, added types by size); dispatch, offers, the job list and accept only use couriers of that vehicle (`etel_vehicle_sql`).
  - **Driver extra job (#887-#889):** a verified ride driver taps "Ask for the courier job" in the Driver profile (`js/driver-extra-job.js`, actions `driver_courier_status` and `driver_courier_apply`, `lib/driver_courier.php`). It creates a pending courier row; an admin approves in Couriers (existing approve button); approval turns the account into a courier account that keeps its ride profile. Admins see the card with an Open Courier button.
  - **Live bug found by the new save message (#892):** on the live install `couriers.vehicle_type` was an ENUM, so qute saved as an EMPTY value while Admin said "saved". `lib/courier_schema.php` widens it to VARCHAR(30) (migration 118 is optional). Lesson: after saving, read it back.
- **Admin workspaces (#894):** the Admin menu has a switch Delivery / Ride / Company (`js/admin-workspaces.js`, panel `#panel-wshome`, `AdminWS.show/apply`). Each workspace has a Home of tiles grouped in sections (`WS[].sections`) and a DESC line per page; a page can sit in two workspaces. New admin pages must be added to `admin-nav.js` (group + EXTRA_CAPS) AND to a workspace section, or they are hidden from the Home. Admin has a Ride-only staff mode (`ETEL_RIDE_ONLY`).
- **Courier no-vehicle bar (#895):** `js/admin-courier-vehicles.js` lists couriers saved with no vehicle and lets admin choose one (read-back check, bulk apply).
- **Driver Pull tab and Special offers (#896, #897):** drivers farther than the set distance (default 2 km, max 25) see rides the nearest drivers did not take, after a wait (default 20 s), in a Pull tab (`js/driver-pull.js`, action `driver_get_pull_requests`, `api/lib/ride_pull.php`). High fare (VIP, from `ride_vip_min_fare`) and trips from admin-drawn special areas (table `ride_special_areas`, kinds sweet or vip) show at once as offers with tags and the area note. Admin, Ride, Special offers (`js/admin-ride-offers.js`, `RideOffersAdminController.php`: `admin_ride_offers_get/save`, `admin_ride_area_save/delete`) edits the rules and areas. Taking a trip still uses `driver_accept_ride`.
- **Admin Ride Drivers page (#898):** `js/admin-ride-drivers.js`: live map (admin_get_live_drivers, 20 s), counts and filters (online, waiting, ID mismatch, suspended), search, suspend with reason, let drive again, Add driver (`EtelDriverRegister.open()`).
- **Lessons from this stretch:** (1) A fresh CI database does not have lazily created columns such as `rides.rider_offer` (made by `rides_offer_price_ensure`), so a new query must call the ensure first, and must not swallow errors silently (log them). Test by dropping the column locally and deleting `api/.price_offer_ok`. (2) Ride ages: the app syncs the DB session zone only when `ETEL_DB_TZ_SYNC`; compare PHP-written `created_at` with PHP `time()`, not with `NOW()`. (3) Every new table must be in `tests/ci/check_reset_coverage.py` (KEEP for admin setup, otherwise the reset wipe list). (4) Fresh-DB drivers have a different default vehicle: smokes set `ride_drivers.vehicle_type` explicitly. (5) `core.js` redefines `loadGoogleMaps` after page load and calls the callback even when Google failed to load: always check `window.google.maps` in the callback. (6) Zips: tell Dagi to extract inside `public_html/delivery`; once a zip was extracted in the root and overwrote the Etel Group root files `admin.html` and `api/boot.php` (restored from `EtelGroup/`). Never put a root-level path in a delivery zip that also exists in `EtelGroup/`. (7) The Etel Group admin is the root `admin.html` (ethelmarket.com/admin.html); the Delivery admin is ethelmarket.com/delivery/admin.html.
- **Open from this stretch:** couriers saved earlier with an empty vehicle must be chosen again; nothing here was tested on a real phone except what Dagi screenshots; Amharic strings (extra job card, page size, others) are drafts; the owner items in `etel-working-method` section 8 still apply.

## 12. Courier/customer polish and the security + cron stretch (PRs #899-#938, 24-25 Nov 2026)
Same loop as before (one draft PR per change, Dagi merges, Claude sends a zip of only the changed runtime files + TEST.txt; extract INSIDE `public_html/delivery`). Zips were numbered `ETEL_merge<PR>.zip`.

**Admin and shops (#899-#908):** Ride prices / Delivery prices pages follow the workspace (#900); delivery fees by distance per vehicle, 60/40 courier split, free service charge (#901); order refusals show the real reason (#902); shops are open/closed by opening hours, not the online switch (#904, test flaked at xx:59 and was fixed in #922); early error report with call-stack lines (#905); courier earnings hide button, QR libraries from Etel (#906); customer tracking follows the shop's steps (#907); shop app order details, no delivery fee for the shop, customer details hidden (#908, #909).

**Courier and customer (#910-#919):**
- Courier sees pickup and dropoff km with Navigate buttons (#910: `js/courier-job-nav.js`, `api/lib/courier_job_geo.php`, `CourierJobGeoController.php`); full-screen navigation starts only after a Navigate tap (#912, `courier-nav.js` wantNav gate).
- Customer live order map (#911 `js/customer-live-map.js`) needs the courier's position, which the courier app now sends (#915 `js/courier-location-report.js`). "Who is coming": full courier card with photo, vehicle and plate (#914 `js/customer-courier-card.js`, `api/lib/courier_card.php`); real vehicle pin on the courier map (`js/courier-vehicle-marker.js`).
- ETEL-branded confirmation dialog replaces `window.confirm` in every app (#913 `js/etel-dialog.js`, shows no URL).
- Courier page scrolls, one-button map hide/show, footer (#918 `courier-map-toggle.js`, `courier-footer.js`, an inline `html` overflow fix); bottom buttons not hidden (#916); dark-mode colours (#919; the vehicle picture uses the exact inverse of the map's `invert(90%) hue-rotate(180deg)` filter).
- Admin "Diagnostic error" was the WRONG `admin.js` on the server (#917: red bar names the stale file, `js/admin-filecheck.js`, version bump).
- Courier app code is baked into versioned bundles (`js/releases/courier/vN`): fix it with a separate additive script or an inline `<style>`; `check_releases.py` guards source/bundle match.

**Security (#920-#934).** Dagi asked for: sign out when unused, Ethiopia-only access, "a Cloudflare, not a bot checker", protection of private data. Built as:
- **Idle sign-out (#920, loop fixed in #933):** `js/etel-idle-logout.js` in every signed-in app + `api/lib/idle_session.php`, `auth_sessions.last_active` (migration 119), action `session_ping`. Limits per role, edited in Admin > Etel Shield: admin 15, customer/courier/driver 30, service giver 240, agent 60, other 30 minutes (0 = never, min 5). Working couriers/drivers are exempt; an app that never reported activity is never expired. Emergency: `IDLE_TIMEOUT_OFF=1` in `api/.env`. #933: the saved last-use time (`etel_last_active`) belongs to one sign-in (`etel_last_active_tok`) and is cleared on sign-out and on the login pages (before, an old time threw people out again at once).
- **Etel Shield (#921):** `api/lib/shield.php` (+ `shield_store.php`, `shield_waf.php`, `shield_geo.php`, `shield_geo_data.php`); guard called in `boot.php` right after `$action`; settings in `pricing_rules.shield_config` (cached 60 s in the temp folder), counters in temp files (no DB per request), tables `shield_events`/`shield_bans` (migration 120); fails open; CGNAT-aware (signed-in people are never blocked by address; only a clear flood counts); modes off/monitor/block for flood limits, hacking-tool User-Agents, attack patterns (WAF stays on monitor), over-size bodies; `allow_ips`/`deny_ips`; `proxy_mode` none|cloudflare|any_xff (tests only). Emergency: `SHIELD_OFF=1` in `api/.env` (Dagi had it set once: the page shows a red note). Controller `ShieldController.php`, actions `admin_shield_*`.
- **Ethiopia-only (#923):** `geo_mode` (the connection, address list) and `geo_device_mode` (the position the app sends): off/monitor/enforce. It STARTS and STAYS in monitor until Dagi has read the log (only Googlebot and one unknown foreign PC so far). Payment servers are never turned away by country.
- **Admin page (#925, tile in Company > System #926, floating buttons hidden there #932):** `admin-shield.html`: Ethiopia-only, protection modes and limits, allowed addresses, idle minutes per role, blocks, address check, security log with filter.
- **Other entry files (#928):** `api/lib/shield_entry.php` `etel_shield_entry('upload'|'public'|'callback'|'sink')` at the top of upload.php, documents_*.php, private_file.php, trip_share.php, chapa-return/callback, telebirr-callback, telegram_webhook, csp-report, client-error. Callbacks: only the owner's block list and a high flood limit, never by country, never auto-blocked. Setting `entry_mode`.
- **File protection (#927):** `delivery/.htaccess` never serves archives, keys, old copies, hidden files and folders (`.well-known` stays open); CSP gets `base-uri` and `object-src`. Found a public 9 MB `icons/master-logo-icons.zip` (now blocked; Dagi may delete it).
- **Tokens out of web addresses (#930):** action `stream_ticket` (`api/lib/stream_ticket.php`): a sealed (AES-256-CBC + HMAC) ticket, 2 minutes (beacon 10), bound to one stream action and id; `js/etel-stream-ticket.js` (loaded FIRST in driver, ride, customer, admin) wraps `EventSource` and `sendBeacon`, so the baked bundles are untouched; falls back to the old address. Setting `url_token_mode` allow|monitor|refuse (log rule `token_in_url`). Admin investors CSV is fetched with the header.
- **Keys out of web addresses (#934):** `api/lib/cron_key.php`: header `X-Cron-Key` (cron files) or `X-Etel-Key` (diagnose, etel-os); `url_key_mode` allow|monitor|refuse (log rule `keyurl_<file>`); guide `docs/CRON_KEYS.md`. Left alone on purpose: the EtelID service-key fallback, the legacy `backfill_open_trip_fares.php` tool (delete it after use), the investor link token.
- **Two two-step sign-ins (#931):** EtelID's (the code box at the login page, table `etelid_2fa` in EtelID) and Delivery's "Admin two-step" (table `admin_2fa`). A sign-in through EtelID whose code was checked marks its session (`auth_sessions.mfa_ok`, migration 121) and counts as the admin's second step (asked once); a password-only sign-in does not. Rule `require_admin_2fa` is ON; Dagi's admin (user 1) has two-step on. Turning off the admin one locks every `admin_*` screen with 403 `2fa_setup_required`.
- **Live settings on 25 Nov:** Ethiopia-only = monitor; `url_token_mode` and `url_key_mode` = monitor (to set to Refuse once the log filters stay empty for a day); `entry_mode` = block.

**Cron and health (#924, #935-#938):**
- The Android preview APK is MANUAL ONLY since 28 Nov 2026 (Expo > Workflows > Run workflow > "Android preview APK"): the Free plan's Android builds ran out and every merge failed in red. It was automatic from #924. App code still reaches phones by itself through `publish-update.yml`. Both `.eas/workflows` copies (repo root and `Etel-Driver-App/`) must stay the same; `Etel-Driver-App/tests/easWorkflows.test.js` checks it.
- Admin > Ride > Rides had NO "System health" and "Live trip watch" cards since 24 Oct: a comment inside their box made `el.firstChild` true (#935; use `children.length`).
- `cron_ride_monitor.php` stopped on 18 Nov. #936 made it visible (steps wrapped, heartbeat always written, the reason in `etel_heartbeat.ride_monitor_error`, shown on the Cron job row); that showed the cause (#937): `webpush.php` called boot-only `etel_env()` from cron, a fatal on any push, since the Phase 3 backup alert pushes every run while the backup is stale. Now `etel_wp_env()`.
- #938: the backup job wrote its heartbeat in the DB server's zone (3 h early, a false red hour before each run); only the heartbeat connection is synced.
- **Live cron (cPanel) as of 25 Nov: all by `wget` with the header, NOT `php` CLI (php CLI cron jobs did not run on this host).** `*/2` cron_dispatch_scheduled, `*/5` cron_ride_monitor, `30 2` cron_backup_db (first backup test ran fine). Shape: `sleep $((RANDOM \% 60)) && wget -q -O /dev/null --header="X-Cron-Key: KEY" "https://ethelmarket.com/delivery/api/<file>.php"`. The server clock is UTC = Hawassa minus 3 hours, so cron Hour fields are UTC. Not set up yet: cron_chapa_reconcile (when Chapa goes live), equb_cron, cron_field_agents.

**Lessons from this stretch:**
1. A test that runs a real script must not leave state for other tests: the backup smoke left a backup that broke `backup_watch_test` (use a temp `BACKUP_DIR`); tests that sign in many times clear `login_attempts`; the shield log keeps one row per minute per address+rule (clear the `l.*` throttle files in the temp folder).
2. `error_reporting(0)` + output to `/dev/null` + a heartbeat written only at the end = a crash with no trace. Wrap steps, record the reason, show it on System health.
3. Code that works in `boot.php` can fatal in a cron or standalone file: `etel_env()`, `db()`, `fail()` do not exist there.
4. Database clocks: PHP sets the session zone to Addis; a new connection (cron files, the mysql client, the read-only tools) uses UTC. Compare with `DATE_ADD(UTC_TIMESTAMP(), INTERVAL 3 HOUR)` or sync the session.
5. A false "no changes" can hide in DOM checks: a comment node is a child (`firstChild`), so use `children.length`.
6. Read the live heartbeats and logs with `delivery_query` (read only) before guessing: it solved the 2FA lock-out, the silent cron and the false health row.
7. Never repeat a secret that appears in a screenshot (cron key); advise rotation.
8. Check `git status` before `git add -A` after running tests: upload tests wrote four pictures into `delivery/uploads/` and #928 committed them (removed in #929).

**Open from this stretch:** read the Ethiopia-only log and decide on Enforce (diaspora users abroad?); move the two Watch settings to Refuse after a quiet day; rotate the cron key; Chapa/equb/field-agent cron jobs; the owner items in `etel-working-method` section 8; nothing here was tested on a real phone except what Dagi screenshots.

See `references/changelog-and-pipeline.md` for the file/script recipes.

## 13. Courier choice, light default and the premium Send a package (PRs #939-#955, 26-27 Nov 2026)
Same loop (one draft PR per change, `gh api ... -F draft=true`, subscribe with the number, Dagi marks ready and merges, Claude sends `etel-pr<N>.zip` of only the changed runtime files + TEST.txt, paths relative to `delivery/`). The stop hook says "1 unpushed commit, no remote branch" after every push: it reads a stale local tracking ref; `git ls-remote origin <branch>` shows the push is there. The first push after a merge sometimes fails once and works on retry.

**Courier and cart (#941-#946):**
- #941 Incentive planner (EtelGroup/investors `js/admin-incentives-fit.js`): "Fit my budget" box and an optional discount cap (own budget 100k-200k ETB, 2 months, 50 drivers, fare 200-350 ETB).
- #942 Shop orders are OFFERED to every eligible courier (`etel_package_broadcast`), NOT auto-assigned. Back on with `pricing_rules.courier_auto_assign = 1` (`etel_dispatch_auto_assign_on`). A smoke that needs auto-assign sets that rule itself.
- #943 Courier job cards show km and the real address with a plus code (`js/courier-job-nav.js`, `window.__etelJobNavPlus`). #946 the cart delivery address is "name, 2FQM+RHF, Hawassa, Ethiopia" (`js/etel-plus-code.js`: `EtelPlusCode.withCode/label/same/key`, maths copied from `ride-address-fix.js`; Google Places writes its own text into the input before `place_changed`, so `renderCartDrawer` must be given `input.value = _deliveryAddr` first; saved addresses are compared with `_addrSame`).
- #944 Bajaj and Qute are two vehicles with their own picture and price (`etel_vc_seed_three_wheelers`, `etel_vc_split_three_wheelers`, per-class `dfee_<class>_*` rules, `_vehPicName`). #945 Navigate stays inside the app (`window.drawRouteOnMap`, `__courierNavAsk`).

**Light is the default (#947-#950):** every system starts light when nobody chose a theme, on a light OR dark phone, and keeps a saved "dark" choice. Delivery apps (#947: `window.ETEL_THEME_DEFAULT='light'`), sign-in and plain pages (#948: `css/login-light.css`), EtelPay/Taxi/Gebeya/Ai/Madeya (#949), EtelID/Group/investors/equb (#950: `investor-light.css`, `equb-light.css`). One shared key `theme` on ethelmarket.com is used by Delivery, EtelID and Group; each system also has its own (`etelpay_theme`, `etaxi_theme`, `egebya_theme`, `etelai_theme`, `etel_ride_theme`, `etel_driver_theme`). Gotcha: `etel-design-v4.css` forces `color: inherit !important` on p/span/div/li/td/th/label and dark input rules, so a light card needs strong selectors (`body:not(.dark-theme) .x input.y`) and an explicit dark `color` on the card. Left dark: EtelAi main chat page (index.html), EtelERP (no switch). Tests: `ui_light_default*.js`, `ui_light_login_pages.js`.

**Send a package, premium (#951-#955)** (`js/customer-package.js` is the wizard; extra pieces are additive files loaded before it; actions used in markup must be listed in `js/customer-actions.js`, and a test must TAP the real button, not call the function):
- #951 Step 3 lists EVERY vehicle type (smallest first, real pictures via `EtelVehiclePic`; the ones that cannot take the package are greyed with the reason). The quote returns `unavailable` next to the unchanged `options`. Step 4 has six payments: Cash, Telebirr (phone, then `initiate_telebirr_payment`, tells the customer to dial *150#), Etel Pay wallet ("Coming soon" until `etelPayLive`), Chapa, Abyssinia and CBE (account from `get_bank_accounts`, a reference, then `confirm_bank_payment`; a bank without an account is greyed).
- #952 `js/customer-package-waybill.js`: the confirmation is a navy/gold waybill (tracking number, QR from `js/qrcode.min.js`, route, vehicle picture, 5-step timeline, Share / Copy number / Receipt PDF). #953 fixed its buttons (they were not on the actions list and did nothing when tapped).
- #953 Express: `api/lib/package_speed.php`; settings `express_on`, `express_pct` (30), `express_min` (20), `booking_on` (pause all package booking) in `package_settings`, edited in Admin > Packages > Rules (`js/admin-packages.js`, form `data-speed`); the order stores `orders.pkg_speed`; the courier note starts "EXPRESS delivery - go straight to the recipient."; price breakdown on the pay step.
- #954 Public tracking link: `api/lib/package_public.php`, `orders.track_token` (12 hex), action `public_track_package` (no sign-in, code AND token, same 404 for wrong code or token, 40 asks / 10 min), `track.html?c=CODE&t=TOKEN`. The public view has NO phone, address, PIN, price or position. Packages booked before #954 have no link. Report a problem on the waybill uses `submit_order_issue` (admin sees it in the issue list).
- #955 `api/lib/package_history.php`, action `customer_package_recent` (own packages only, last 40), `js/customer-package-history.js`: "Send again" strip on step 1 (3 different recipients) and "My packages" with All / On the way / Delivered / Cancelled filters; `window.pkgApply` fills the wizard (the prohibited-items box stays unticked, the price is fresh).
- File sizes: `api/lib/package_orders.php` is about 47 KB (over the 30 KB rule); new logic goes into new small files.

**Test recipe that worked:** Playwright with `serviceWorkers: 'block'`, a static server on the repo root, `boot.php` mocked (the mock must return `{items: []}` for `customer_get_items`); click the "Not Now" onboarding button first; prove a new test fails on the old file by swapping `git show HEAD:path` and putting the new file back. MariaDB is not running in a new container: `service mariadb start` before `FRESH_DB=1 MYSQL_ADMIN_ARGS="-uroot" ./tests/ci/run_integration.sh`.

**Later in the same stretch (#956-#963, 27 Nov 2026):**
- #957 Express strip on the courier job card (`api/lib/courier_job_geo.php` adds `express`, `js/courier-job-nav.js` draws the gold strip). #962 `etel_package_express_first` (in `api/lib/package_speed.php`) puts Express packages first in `courier_get_available_orders` and adds `express` to each job. The courier's PAY is unchanged: the Express extra goes into the normal fare; Dagi has not given a courier share rule yet.
- #958 Photo proof of delivery: `api/lib/package_proof.php`, actions `courier_package_proof` (courier, own order) and `customer_package_proof` (customer, own order), table `package_proofs` (photo kept as a small data URL in the database, NOT in a public folder; in the reset wipe list), `orders`' tracking answer has `has_proof` (never the photo itself, never in the public link). Package: only after the PIN delivery; 2 hours to add or change. Additive courier script `js/courier-package-proof.js` (finds the order by watching the `courier_package_deliver` fetch; adds the button on the green Delivered screen). #960 the same for SHOP orders: the button is on the Active-tab card while the order is picked up / in transit (and for 2 hours after delivery by API); customer side `js/customer-package-proof.js` shows "Photo from the courier" for any own order with `has_proof`.
- #959 **Stuck pay card:** `admin_update_order` (Admin Orders board) set an order to delivered but left the courier's `order_confirmations` row pending, so the customer kept "Your order has been delivered! Pay ..." and every tap said "not out for delivery". `api/lib/order_confirmations.php`: the request now follows the status; `customer_pending_confirmations` lists only picked_up / in_transit orders and sweeps stale rows. A cash order that staff set to Delivered stays unpaid (Admin > Cash > unpaid delivered).
- #961 Address book: `api/lib/package_contacts.php`, table `package_contacts` (own contacts, 30 at most, same phone + address updates), `js/customer-package-contacts.js` (Address book / Save to address book on both sides of step 1; Delete needs a second tap).
- #963 Share tracking link from the package tracking screen: `track_order` gives the SENDER `track_token` (an older package gets its token the first time its sender opens it; nobody else ever gets it); card in `js/customer-package-waybill.js` (`linkHtml`, `pkgShareLink`).
- Branch note: while a PR is open, a second PR is started on a NEW branch (`claude/admiring-fermi-8pcqlx-<name>`) from `origin/main`, or STACKED on the open PR's branch when they touch the same files (say so in the PR; Dagi merges in order). When an earlier PR merges first and the later one shows a conflict, merge `origin/main` into the later branch, keep both lines of lists such as `tests/ci/run_integration.sh`, re-run everything, push.

**Open after #963:** the courier's share of the Express extra (needs Dagi's rule); a named address book is done, a SHOP-order public tracking link is not (only packages have `track_token`); the courier app is still a baked bundle (new courier features go in additive scripts: `courier-job-nav.js`, `courier-package-proof.js`); Amharic texts of all new screens are drafts needing a native reader; EtelAi main page dark and EtelERP has no theme switch. Owner items unchanged (see section 12 and the working-method file).

## 14. The new logo for Delivery, Ride and Driver (27 Nov 2026, PR #969)
- All three apps use ONE logo (Dagi's choice): `icon-*`, `ride-icon-*`, `driver-icon-*` (every size, maskable, apple-touch), `splash-*` and `ride-splash-*`, and the transparent logo-box pictures `assets/images/etel-{ride,driver,delivery}-coin.{png,webp}` (pages ask for them with `?v=2`). `sw.js` CACHE_NAME is `etel-v299` or later. Source picture `icons/source/etel-transport-logo.jpg`; rebuild with `python3 tools/brand/make_transport_icons.py`. Guards: `delivery/tests/ci/check_transport_brand.py` (in CI) and `delivery/tests/ui_transport_brand.js` (browser, real pixels). Courier, Service, Admin and Agent keep their own icons. The login page shows the shared group logo, not a role coin. The APK files carry their own native icons (rebuild them). Full story: `etel-investors-memory` section 19.

## 15. Rider map looks like the driver map (28 Nov 2026)
- Dagi sent two phone screenshots (ETEL Ride map washed out, no place names; ETEL Driver map colourful with names, Map/Hybrid switch, + zoom) and asked for the rider map to match "in detail". Done in `delivery/js/ride-theme.js` (`applyMap`, `?v=3`, sw cache `etel-v303`), NOT in the bundles: light theme = Google's own colourful style (`styles: []`), dark theme = carbon style kept; both get the Map/Hybrid switch (top right), + - zoom (right centre), `clickableIcons:false` (a tap on a shop icon must still set the pickup point), `gestureHandling:'greedy'`. Test `delivery/tests/ui_ride_map_like_driver.js` (fake Google Maps, 18 checks, fails on old code).
- Not verified on a real phone or the real Google map (this container cannot load Google Maps). The driver map source (`driver.js`) says carbon style and no Map/Hybrid switch, yet Dagi's screenshot shows both: the driver map on the phone may come from a different release; check if asked. Ideas not built: traffic layer button, nearby landmarks chips, "Hot areas"-style chip for riders.

## 16. Own iOS start screens for Courier, Service, Admin, Agent (28 Nov 2026)
- Before: those four pages got Delivery's `splash-*.png` (transport logo) from core.js. Now `delivery/js/etel-start-screens.js?v=1` runs BEFORE core.js on `courier/courier-index.html`, `servicegiver.html`, `admin.html`, `agent/index.html`, picks the role from the page path and adds 13 `apple-touch-startup-image` links to `icons/<role>-splash-WxH.jpg` (core.js skips a size that already has a link, so no bundle or release change). Pictures: badge on the navy glow, `python3 tools/brand/make_system_icons.py startscreens` (52 JPEG, about 4.8 MB). Guards: `delivery/tests/ci/check_start_screens.py` (in ci.yml) and browser test `delivery/tests/ui_start_screens.js` (24 checks). sw cache `etel-v304`.
- iOS reads start screens only when the app is added to the home screen: testers must remove and add again. Not tested on a real iPhone. Next in Dagi's list of three: (2) per-app splash slots in Admin > Branding, (3) rider map traffic button and landmark chips.

## 17. Admin > Branding: one opening-splash slot per app family (28 Nov 2026)
- The old "Splash logo (all apps)" slot wrote `assets/images/master-logo-splash.png`, which no page loads any more (since #975). Now `api/admin-branding.php` has `splash_transport` (Ride, Driver, Customer), `splash_courier`, `splash_service`, `splash_admin` (each writes its own `assets/images/splash-<name>.webp`, 320 px WebP) and `splash` = all four at once. The screen (`js/admin-branding-pro.js?v=2`, old `admin-branding.js?v=1.1`) shows the six slots with a preview of the file each one replaces. A server without WebP in GD gets a clear error instead of a silent no-op.
- Test: `python3 delivery/tests/branding_splash_slots_smoke.py` runs the REAL slot table and image code of the PHP file in php (php with GD+WebP is in this container) and checks what each slot writes (37 checks, fails on the old file). Not in ci.yml (CI php may lack WebP). The endpoint was not run end to end with a real login and upload.
- This PR is on branch `claude/admiring-fermi-8pcqlx-splash-slots` because the start-screens PR #982 was still open on the usual branch.

## 18. Rider map Traffic button (28 Nov 2026)
- `delivery/js/ride-map-traffic.js?v=1` (loaded `defer` in `ride/index.html` after ride-quickzones-toggle): a 40 px white square Google map control in the RIGHT_CENTER stack under the + / - zoom buttons, shows Google's live traffic layer (`google.maps.TrafficLayer`), gold outline when on, remembered in `localStorage etel_ride_traffic`, Amharic/English title. Waits for `RIDE.map` (polls like ride-theme.js), does nothing without Google Maps. Tests: `delivery/tests/ui_ride_map_traffic.js` (fake Google Maps, 37 checks) and CI `check_ride_map_traffic.py`.
- "Landmark chips": NOT built, because the Quick zones box already is that (admin-fed places per city, `ride-city-zones.js`). Idea if asked: show the quick-zone places as small pins on the map. Google traffic data in Hawassa may be thin; not checked on a real phone. No sw cache bump in this PR (another PR touches that line); `ride/index.html` is not precached.

## 19. One-time fare backfill tool removed (28 Nov 2026)
- Dagi deleted `api/backfill_open_trip_fares.php` on the server; it is now removed from the repo too, with the admin button "Open Fare Backfill Tool" (Updater tab, "One-Time Admin Tools"), its line in `tests/audit/find_orphans.py`, and the stream-ticket guard now allows 1 token-in-address build in `admin.html` (was 2). Guard: `tests/ci/check_backfill_removed.py`.

## 20. Quick-zone places as pins on the rider map (28 Nov 2026)
- `delivery/js/ride-map-zone-pins.js?v=1` (defer, after ride-map-traffic.js in `ride/index.html`): the admin's quick-zone places for the rider's city (same `get_area_places` API and `EtelArea` city as `ride-city-zones.js`) as small gold round pins on the map. A tap opens a card with the place name and "Pickup here" / "Drop-off here" (call `setPickup` / `setDropoff` like the chips). A round map-pin button under the traffic button shows or hides them (`localStorage etel_ride_zone_pins`, default shown). Names go in with `textContent`. Redraws on the `etel-area-change` event. Tests: `delivery/tests/ui_ride_map_zone_pins.js` (fake Google Maps, 34 checks) and CI `check_ride_map_zone_pins.py`. Amharic button words (እዚህ ይውሰዱኝ, እዚህ ያውርዱኝ, ቦታዎችን ደብቅ/አሳይ) are drafts for a native reader. Not tested on a real phone or with the real Google map or the real places API.

## 21. Role marks on the login role buttons (28 Nov 2026)
- `delivery/login.html`: Customer, Ride and Driver share the transport logo, so each of those three buttons now has a small gold round mark at the corner of its logo (`.del-rtab-mark`, 17 px, white ring): Customer = shopping bag, Ride = person (passenger), Driver = steering wheel. Courier and Service keep their own logos and have no mark. Marks are inline SVG, `aria-hidden` (the button text still says the role). Tests: `delivery/tests/ui_login_role_marks.js` (real login page at 390 and 320 px, 26 checks) and CI `check_login_role_marks.py`. Not tested on a real phone.

## 22. Driver map: hexagon heat in gold + traffic button (28 Nov 2026)
- Dagi asked (28 Nov 2026) for traffic on the driver and courier maps and hot/surge areas as hexagons like Uber, "highest places bright golden, brightness by level and ratings". I read "level and ratings" as the demand heat (score = (requests + 2 x waiting) / (free drivers + 1)); if Dagi meant driver star ratings, ask.
- Server `api/controllers/RideController.php` `driver_get_demand` now also returns `hexes` (up to 40 busy cells with axial `q`,`r`, `heat` 0..1 = min(1, score/6), at least 0.85 when a rider waits and no driver is free), `size_m` (700), `surge_now` (the active peak-window multiplier from `rides_active_peak_multiplier`, or null). `areas` (top 8, the panel list) is unchanged, so old phones keep working.
- `delivery/js/driver-demand.js?v=3`: hexagon Polygons (same flat-top axial math and Hawassa origin as `api/lib/hexgrid.php`), gold from dim bronze (#9A7A1E) to bright (#FFE27A) by heat, more solid fill and thicker edge when busier, brightest on top, a fare multiplier pill (for example 1.3x) on up to 3 hexes with heat 0.6 or more when a peak window is active; panel gets a peak-time note, a Quiet-to-Busiest legend and a heat bar per area. An old server without `hexes` still gets circles.
- `delivery/js/etel-map-traffic.js?v=1` (`data-app="driver"` or `"courier"`): traffic button in the right-centre map control stack, remembered per app (`etel_traffic_<app>`). The driver page loads it; the courier page needs the courier map exposed as `window.__etelCourierMap` (courier.js keeps it in a closure; see the courier PR).
- Tests: `delivery/tests/ui_driver_hex_heat.js` (20 checks, fake Google Maps, hexagon geometry and brightness order), `delivery/tests/ui_map_traffic_driver_courier.js` (57 checks), CI `check_driver_hex_heat.py`. Not tested on a real phone, with real Google Maps, or with the real database (the PHP was only linted).


## 23. Courier hot areas as gold hexagons + traffic (28 Nov 2026; stacked on the driver PR)
- Server: `api courier_get_demand` (OrderController.php, routed in boot.php): open delivery jobs (no courier yet, not cancelled / delivered, placed in the last 3 hours, online-payment jobs only when paid; pickup = `orders.pickup_lat/lng` or the shop's `service_givers.lat/lng`) counted per 700 m hexagon cell, "waiting" = open 10 minutes or more, free couriers = `couriers.status='online'` seen in the last 5 minutes within 600 m. Same score, level and heat rules and the same reply shape as `driver_get_demand` (`areas` top 8, `hexes` up to 40 with q, r, heat, `size_m` 700, `surge_now` null: no multiplier pill for couriers). Counts only, never an order, customer, address or phone.
- Client: `delivery/js/courier-demand.js?v=1` (both courier pages, `defer`): a card on the map (Google control, top left) with On/Off, a Quiet-to-Busiest bar, the busiest area (jobs, km) and "Go there"; gold hexagons like the driver map; only while online (`COURIER_IS_ONLINE`), refresh 60 s, choice remembered (`etel_courier_hot_areas`). The courier map is the courier bundle's SCRIPT-LEVEL `let map` (not a window property): other classic scripts read it as a bare `map` (same trick as `courierLat`), so no courier release bundle was needed. `js/etel-map-traffic.js` (`data-app="courier"`) uses the same lookup. Amharic card words are drafts.
- Guards: CI `check_courier_hot_areas.py` (also keeps the hexagon origin, gold range and formulas equal to `driver-demand.js`), browser test `tests/ui_courier_hot_areas.js` (31), and two REAL-API smokes against MariaDB (added to `tests/ci/run_integration.sh`): `tests/courier_demand_smoke.py` (17) and `tests/ride_demand_heat_smoke.py` (11, the driver endpoint). Lesson from writing them: the app runs its DB session in Ethiopian time (`SET time_zone = '+03:00'` in boot.php), so smoke SQL that writes times must do the same or NOW() is 3 hours off; a ride driver in tests is a courier account plus a `ride_drivers` row; this container can run MariaDB (`mariadbd --datadir=/tmp/... --port=3306`, then the steps of `run_integration.sh`) and php -S for the real API.

## 24. Language switch: English, Amharic, Oromo, Tigrinya, Somali, Afar (28 Nov 2026)
- Dagi asked for ALL Ethiopian languages in the language switch of every system; chose (via questions) Oromo + Tigrinya + Somali + Afar, Delivery apps first, drafts written by Claude and marked BETA. Other systems (Pay, ID, Ai, ERP, Gebeya, Madeya, Taxi, master page) are NOT done yet.
- Shared file `delivery/js/etel-langs.js` (loaded `defer` by customer, login, servicegiver, ride, driver, courier x2): a picker (button + bottom sheet, `#etel-lang-btn`, native names, BETA / COMING SOON tags) that REPLACES the old EN/Amharic buttons (hidden with `data-etel-oldlang`: `#ride-lang-btn`, `#drv-lang-btn`, `#cl8-lang`, `.sg-lang`, `.del-lang-switch`, `[data-act=toggleCustomerLanguage]`) and sits in their place (floating top-right when a page has none). The choice is the shared key `etel_lang` = two-letter code en/am/om/ti/so/aa; picking saves it, posts `set_user_language` when signed in, and RELOADS the page (every old engine starts clean). English and Amharic stay with the apps' own engines (they treat any other code as English). The new languages are translated here: a DOM walker looks every visible English text up in `delivery/i18n/<code>.js` (English text -> translation; also placeholder / title / aria-label; emoji and trailing dots handled; MutationObserver for text drawn later; never typed values, textarea, `data-no-i18n`). Text with a changing number or name does not match yet (stays English).
- Translations: ONE table `tools/i18n/strings.tsv` (English, om, ti, so, aa; 1009 texts: first the short ones from the Ride / Driver / Courier Amharic dictionaries (417), then Customer, package booking, Service Giver and login (592, 28 Nov 2026: 766 of the 863 English texts registered with `ETEL_I18N` are covered, about 89 percent)) -> `python3 tools/i18n/build_langs.py` writes the four `delivery/i18n/*.js` (CI `check_languages.py` fails if they differ). `tools/i18n/README.md` tells a native reader how to fix a cell. NOT covered yet: long sentences, texts with numbers or names (like "About {km} km"), a few Service Giver settings strings, text built from parts. Claude's drafts need a native reader (Tigrinya, Oromo, Somali). **Afar is empty on purpose**: Claude could not write Afar with confidence, so `aa` is listed as COMING SOON (`soon: 1` in `LANGS`, cannot be picked); when a native translator fills the `aa` column, build and delete `soon: 1`.
- Server: `set_user_language` (boot.php) accepts the six codes (before: en, am). The `users.lang` column is optional on installs (501 when missing).
- Tests: `delivery/tests/ui_languages.js` (63, stub page + real login page in Oromo), `delivery/tests/language_choice_smoke.py` (16, real API, in `run_integration.sh`), CI `check_languages.py`. sw cache `etel-v305`. Not tested on a real phone; Ge'ez text in Tigrinya uses the page's fonts.

## 25. Language picker redesign + owner control + flags (28 Nov 2026)
- Dagi sent two phone screenshots: in the light theme the picker names were dark on dark (the ride page forces its own button and text colours), and asked for a premium, ETEL-branded picker with "their own flag" and "higher level controlling system".
- `delivery/js/etel-langs.js?v=2`: sheet now self-contained (every colour `!important`, buttons `all:unset`), navy and gold, grab bar, gold globe badge, one card per language with its flag, native name, English name, tag (BETA / COMING SOON; live has no tag) and a gold tick; focus ring, arrow keys, Escape, close button, reduced motion. The button is a navy pill with a gold ring, flag, code and caret, readable on light and dark pages. Flags are drawn inline (offline safe): UK, Ethiopia, Somalia are certain; Oromo (red/white/black + Odaa tree), Tigray (red + yellow star) and Afar (blue/white/green + red triangle) are best effort and contested: only their `FLAGS` entry changes if a community sends its flag. Dagi must look at them.
- Owner control: Admin > Branding > Languages (`delivery/js/admin-languages.js?v=1`, `admin.html` sets `ETEL_LANGS_NO_PICKER` and loads etel-langs only for the flags). Each language is Live / Beta / Coming soon / Hidden, plus the language new visitors start in; English is always live; shows how many people chose each. API: `get_language_config` (public), `admin_get_languages`, `admin_save_languages` (settings.manage); `api/controllers/LangController.php`, `api/lib/lang_config.php`. pricing_rules.rule_value is DECIMAL, so settings are numbers: `lang_state_<code>` 0 hidden, 1 soon, 2 beta, 3 live, and `lang_default` = position in en, am, om, ti, so, aa. The picker reads the config in the background (kept 6 hours in `etel_lang_cfg`); a visitor whose language is hidden goes back to English; a first visit starts in the default. Afar stays Coming soon until the `aa` column is filled, then set it to Beta in Admin.
- Contrast sweep (browser, 7 pages x light/dark, picker open): no other text below WCAG AA found; the only hit is the amber moon emoji button (an emoji, left). Only the signed-out shells were swept.
- Tests: `tests/ui_languages.js` (78), `tests/ui_admin_languages.js` (9), `tests/language_choice_smoke.py` (22), CI `check_languages.py`. sw cache etel-v306.

## 26. Login texts that stayed English (28 Nov 2026)
- Dagi's live screenshots of login.html in Somali, Tigrinya, Oromo and Amharic: the new picker works; but "One sign-in for every ETEL app..." and "Need a specific app? Choose app" stayed English, and Amharic also kept "Welcome back". Fix: login.html has the keys `welcome_back_auto`, `signin_auto_sub`, `need_app_q`, `choose_app` in its en and am tables (the two texts are wrapped in data-i18n elements); three more rows in `tools/i18n/strings.tsv` (om, ti, so drafts). etel-langs.js `?v=3` and dictionaries `?v=2` (cache bump), sw cache etel-v307. Other login texts may still be English: tell Claude what you see.

## 27. Branding page empty when opened from the Company / Delivery home (28 Nov 2026)
- Dagi opened Admin > Company > Branding and saw only the two logos at the bottom: the cards (and the new Languages section) were missing. Cause: the home cards (`js/admin-workspaces.js` `openPage`) called `switchPage()` only, but some menu items also start their own loader in their inline onclick (`loadBrandingPanel`, `ridePaymentsLoad`, `loadMenuCatalog`, `loadPromos`, `loadOrderChats`), so those pages stayed empty from the home cards (they worked from the sidebar). Fix: `openPage` clicks the real menu item for those five (`LOADERS`). admin-workspaces.js `?v=8`, sw etel-v308. Test `tests/ui_admin_branding_from_home.js` (real admin.html, mocked API; fails on the old code: 0 cards).
- If another page is ever empty from the home cards, check its nav item in admin.html for an extra call after switchPage and add its key to LOADERS.

## 28. Picker on Admin and the other Delivery pages; Amharic walker; admin pages load their own data (28 Nov 2026)
- Dagi (after PR 996): "fix any similar gap" and "language switcher in all, admins too". This PR is the Delivery half; the other systems (Pay, Id, Ai, ERP, Gebeya, Madeya, Taxi, EtelGroup) are the next PR.
- Gap fix: `switchPage` (wrapped in `js/admin-workspaces.js`) now starts the page's own loader for Branding, Ride payments, Menu, Promos and Order chats for EVERY caller (home cards, find-a-page results, "Needs attention" links via AdminNav.go); each loader is wrapped (`_once`, 600 ms) so the menu click that also calls it does not load twice. Add a page to `LOAD` when its nav item in admin.html calls something after switchPage.
- Picker added (`js/etel-langs.js?v=4`) to admin.html (reserved spot `data-etel-lang-host` in `.header-left`, works on phones; the old header-right is hidden on phones), admin-login, investor, equb, index (hub), install, claim, status. NOT on agent/index.html and help/index.html: those are written in Amharic (`<html lang="am">`), the dictionaries go English to language, so they need real rewriting, not a switch.
- Pages with no Amharic engine put `data-walk-am="1"` on the etel-langs script tag (no inline script: status.html forbids it): then Amharic comes from `i18n/am.js` like the other languages. The Amharic column (`am`) of `tools/i18n/strings.tsv` was filled from the apps' existing Amharic dictionaries by `tools/i18n/extract_am.js` (1018 texts, 390 added rows have only `am`). Delivery apps with their own engine keep it.
- Contrast: Admin CSS forces `-webkit-text-fill-color` on spans (the OM text was dark on navy even with `color` white): the picker now sets `-webkit-text-fill-color: currentColor !important` on itself and the sheet. Look for this when any text is dark on a dark pill.
- Admin text coverage: only words in the dictionary (Geessii, Mana, Dhoksaa, Haala ...). Long admin sentences and tables stay English until someone adds rows to strings.tsv (admin words are not translated yet).
- Tests: `tests/ui_language_everywhere.js` (32, real pages, om and am), `ui_admin_branding_from_home.js` (4), `ui_languages.js` (79; the config tests no longer race on localStorage). sw etel-v309.

## 29. Texts with numbers, Pay and Admin translations, picker fixes (28 Nov 2026)
- Dagi (after the other-systems PR): "1 fix the switcher, 2 add text translations (Pay first, then Admin sentences), 3 make texts with numbers work".
- Fix: the Languages card in Admin > Branding did not fit a phone (select cut off at the right): rows now wrap. Caret in the picker button has its own colour (`stroke="#FFE27A"`). A picker spot (`data-etel-lang-host`) that is hidden on the current screen (Taxi driver login) now falls back to the floating button. Pay wallet header has its own spot so the picker no longer covers the profile button.
- Numbers: `js/etel-langs.js` supports PATTERN keys in `tools/i18n/strings.tsv`: `{n}` = a number, `{t}` = any text, two of a kind as `{n1}` `{n2}`; the translation may reorder them. e.g. `{n} km away` -> `{n} km fagaatee`. Most specific wording first. ~50 patterns added (km, min, trips, jobs, seats, ETB off, Sender / Pickup / Drop-off, SG hours). Old keys that used `{n}` for a NAME were renamed to `{t}` ("Add {t} to my menu", "Delete "{t}"?"). Add new patterns the same way.
- Translations added (first drafts, am/om/ti/so): Pay user pages (wallet, send, top up, history, profile, QR, pay, links, KYC, analytics) and the Delivery Admin home: menu labels, section names, every description in `admin-workspaces.js` (DESC, blurbs), dashboard headings. Pay pages now also carry `data-walk-am="1"` (Amharic for hard-coded English next to Pay's own engine). NOT translated yet: Pay admin console and updater (staff), the ~400 deep Admin panel texts (forms, tables), Ai, ERP, Taxi, Group, Gebeya, Madeya, Id pages (rows needed in strings.tsv, English exactly as on screen; `/tmp`-style harvest: open the page in Playwright and list the text nodes).
- etel-langs.js `?v=6`, dictionaries `?v=4`, sw etel-v311; the file is 28.7 KB (limit 30 KB): further code must go to a second file.
- Tests: `ui_languages.js` 94 (numbers in om, so, ti), others unchanged.

## 30. More translations: deeper Admin, EtelId, EtelGroup, Delivery and Ride (28 Nov 2026)
- Dagi: "translate deeper Admin panels (orders, couriers, pricing); another system: EtelId, delivery, ride, etelpay, ETELgroup; send the large master logo prompt".
- Added to `tools/i18n/strings.tsv` (am, om, ti, so; drafts for a native reader): about 250 Admin texts (Orders, Couriers + registration, Pricing studio, delivery fees, packages, promos, confirmations), about 150 EtelId texts (sign in, reset password, verify, apply, profile), about 60 EtelGroup main-page texts (nav, hero, tiers, contact form; the long marketing prose is still English), about 75 Delivery hub, Ride, Customer, Courier and Driver texts. Table now about 1880 rows.
- Still English: Admin panels not listed above (equity, equb, payroll, documents, roles ...), EtelId portal and admin console pages, Group long paragraphs, Ride/Driver/Courier texts built with variables, Pay admin console, Ai, ERP, Taxi, Gebeya, Madeya.
- How to harvest more: open the page in Playwright (see the harvest idea in section 29), list text nodes, keep those not in the table, add rows (English exactly as on screen). Admin labels built in JS: `>Text<` regex over `js/admin-*.js`.
- etel-langs.js `?v=7`, dictionaries `?v=5`, sw etel-v312. am.js is about 180 KB (loaded only where a page has no Amharic engine and the language is Amharic).
- The large master logo for a sharper app icon (2048 px or more) is still wanted from Dagi: the current master is 442 px (`EtelGroup/icons/brand/etel-group-master.webp`); Dagi was given an image-tool prompt for it. When the file arrives, replace that webp (keep transparent background) and run `python3 tools/brand/make_app_icons.py`, then a new APK is needed.

## 31. Ride, Driver, Courier, Customer, EtelId, Group translations + new master logo (28 Nov 2026)
- Dagi sent Customer app screenshots in Oromo and Amharic: the profile drawer descriptions, "Good afternoon, Emebet", "50% OFF", "2 shops" stayed English; asked for more translation focused on EtelId, Delivery, Ride and the Group master page.
- Filled om/ti/so for the 390 Ride / Driver / Courier / Service Giver texts that only had Amharic (the rows `tools/i18n/extract_am.js` added), plus Customer drawer and greeting patterns (`Good afternoon, {t}`, `{n}% OFF`, `{n} shops`), EtelId portal (member side) and admin-console basics, and the EtelGroup long paragraphs. Table about 2400 rows; only about 30 rows lack om (patterns with other tokens such as {l}, {p}, {a}, {b}, {s}: dead keys from the Service Giver tables).
- NEW MASTER LOGO: Dagi generated a 1024 px version with the prompt in section 30 (the picture had a fake checkerboard baked in). I removed the checkerboard (flood by colour, edge de-halo), saved it as `EtelGroup/icons/brand/etel-group-master.webp` (1024 px, transparent), regenerated the ETEL app pictures with `python3 tools/brand/make_app_icons.py` (icon, adaptive icon, monochrome, splash, hub logo, favicon), and changed `check_app_icons.py` to resize with LANCZOS like the script. A NEW APK is needed for the icon and the adaptive icon; the hub, splash and login logo reach the phones over the air. The monogram letter shapes differ a little from the old master (Dagi's choice). Not done: other badges that were derived from the old master (EtelGroup/icons/brand/etel-*.webp are separate) and the 52 start screens: redo them with make_system_icons.py only if Dagi asks.
- etel-langs.js `?v=8`, dictionaries `?v=6`, sw etel-v313.
- Bug found and fixed: `tools/i18n/build_langs.py` wrote emoji as one `\u1f4e6` escape (5 digits: wrong in JavaScript), so every dictionary key with an emoji never matched. It now writes surrogate pairs (`\ud83d\udce6`). Another Claude session of Dagi's uses the branch name `claude/admiring-fermi-8pcqlx` for PR #1001 (APK checker): this work uses `claude/admiring-fermi-langs-logo`.

## 32. Amharic fix in Customer, EtelId logo, portfolio page (28 Nov 2026)
- Dagi: "Customer profile in Amharic still has English; change the master logo on EtelId login and everywhere the old one stays; fix everything on /portfolio".
- Amharic: the seven Delivery app pages (customer, login, servicegiver, ride, driver, courier x2) now load etel-langs.js with `data-walk-am="1"`, so the walker fills Amharic from am.js like the other languages. New Amharic rows: drawer descriptions, greetings `Good morning, {t}`, `{n}% OFF`, `{n} shops`.
- Logo: new master (`EtelGroup/icons/brand/etel-group-master.webp`) now also in EtelId coins/logo/`etel-logo-b64.php`, EtelGroup icons, `etelgroup-logo.png`, investors logo, and every `etel-coin-face.jpg` reference in root pages and EtelGroup/index.html. Not touched on purpose: product logos (Gebeya, Taxi, Ai, Madeya, ERP). The 52 iOS start screens are still old.
- Portfolio: headline count now comes from the live list (was hard-coded "Eight"), stats start as "-", shared language picker added (old EN/Amharic toggle hidden), card text readable (darker overlay + text shadow), new translation rows. Page title/meta no longer say "Eight".
- etel-langs.js: floating picker now moves left when another fixed button (EtelId moon) sits on it. `?v=9`, dictionaries `?v=8`, sw etel-v314. File is 29.8 KB (limit 30 KB): next code goes to a second file.

## 33. EtelId language picker fix, /portfolio removed (28 Nov 2026)
- Dagi sent EtelId member portal screenshots (EN, Amharic, Oromo, Tigrinya): the floating picker sat on top of the Sign Out button, and many texts stayed English (Verify Page, hero text, Admin consoles / tools names, tier badge).
- Fix: `EtelId/templates/portal.php` has a `data-etel-lang-host` in the nav (picker sits between the moon and Sign Out); on phones Sign Out is icon only and the brand text shrinks (`etelid-portal-pro.css`, 600 px block). `etel-langs.js` `avoid()` now also moves a floating picker away from ANY button or link under it (up to 3 passes). ~70 new rows (hero `Welcome, {t}`, card names, admin names, tier, member messages). `?v=10`, dictionaries `?v=9`, sw etel-v315. File is 29.9 KB of 30 KB: further code must go to a second file.
- Still English in EtelId: the admin tool screens inside the portal (Fayda register form, ZIP updater, diagnostics log lines).
- /portfolio removed: `portfolio.html` is now a tiny redirect to `/` (old links keep working); `EtelGroup/css/portfolio.css` and `js/portfolio.js` deleted (delete them on the server too); links removed from the Group page, privacy, terms, cookie policy and sitemap.

## 34. Coming soon = a surprise on the Group page (28 Nov 2026)
- Dagi: "make the coming soon blurry, surprise the users, do not let them guess what is coming".
- Server: `list_companies` (EtelGroup/api/controllers/AdminController.php) now hides name, tagline, texts, url, logo, icon and tags of every company that is not `live`, adds `mystery:1`, and replaces its slug by a private key (`eg_soon_key` in site_content.php, keyed hash with a random salt saved as `soon_salt`). `notify_launch` and the Telegram `notify_<key>` link map the key back with `eg_soon_slug`. The admin panel uses `admin_list_companies` (real names, unchanged).
- Page: `js/companies-r4.js` draws coming-soon companies as "Surprise" cards (blurred gold orb with a ?, a teaser line, launch text and Notify me); nav, mobile nav and footer show a blurred "Surprise". CSS at the end of `eg-groups-r2.css`.
- Static texts that named unreleased companies (Laundry, Media, LuxLine) were changed in `EtelGroup/index.html`: JSON-LD, meta, roadmap line, footer fallback, access dots, one progress bar. NOT hidden (Dagi to decide): Etel Pay, Etel Transport and Etel Market in the progress-bars section and the JSON-LD offers.
- Test `ui_group_company_cards.js` mocks the masked list (84 checks). etel-langs.js `?v=11`, dictionaries `?v=10`, sw etel-v316.

## 35. New logos in EtelId and a tab icon on every page (28 Nov 2026)
- Dagi sent EtelId portal screenshots: old green seals on the Driver / Rider / Customer cards and as the second coin in the header; the browser tab showed a grey globe.
- Cause of the globe: a page without `<link rel="icon">` makes the browser ask for `/favicon.ico` at the site root, and the root had none. Fix: root `favicon.ico` (group master, 16/32/48/64) + `favicon-32.png`, icon links on 26 pages that had none (Pay wallet pages, Ai customer/login, Group admin and investors, Delivery claim/privacy/terms/offline/delete-account/ride share, Gebeya dark layout and coming soon, portfolio stub), EtelId icon links `?v=3` (Chrome keeps a "no icon" answer in its cache).
- Old seals replaced in `EtelId/public/images`: `logo-driver.webp` (transport badge), `logo-ride.webp` (ride badge), `etel-delivery-coin.webp` (delivery badge, used on the Customer card), new `etel-id-coin.webp` (ID badge) used as the second coin in the portal header, hero, console and admin (the JS now points to it). Delivery's own coin files were already the new badges.
- CI: `delivery/tests/ci/check_favicons.py` (root favicon sizes, icon links on the user pages, EtelId pictures not green). sw: delivery etel-v317, Pay etelpay-v20, Ai etel-v6.
- Not changed on purpose: product logos of other systems, `EtelId-fix-phase1` (stale copy), `Etel-Driver-App` (needs a new APK).

## 36. One tab icon for every system: the ae monogram (28 Nov 2026)
- Dagi sent the gold "ae" monogram on a navy marble disc (1024 px) and asked: use it for the browser tab of ALL systems. This replaces the 27 Nov rule "every system shows its own logo in the tab".
- Source in the repo: `EtelGroup/icons/brand/etel-monogram-source.jpg`. `python3 tools/brand/make_tab_icons.py` cuts the gold ring + navy disc + monogram (radius 398, the thin outer ring and balls are too fine for 16 px) and writes `EtelGroup/icons/tab-icon-{16,32,48,96,192}.png`, the root `favicon.ico`, `favicon-32.png`, `delivery/favicon.ico/.png` and `Etel.Pay/wallet/favicon.ico`.
- Every `<link rel="icon">` in the pages (75 files: Delivery, Pay, Ai, ERP, Taxi, Madeya, Gebeya, Group, EtelId templates) is now `/EtelGroup/icons/tab-icon-96.png?v=1` (one shared file, same site). `delivery/login.html` no longer changes the tab icon by role. Apple-touch icons, manifests and app icons stay per system (home screen and app are NOT changed).
- Tests changed to match: `check_system_icons.py`, `check_family_icons.py`, `ui_system_icons.js`; `check_favicons.py` now fails if any `rel="icon"` link in a page is not the shared tab icon. sw: delivery etel-v318, agent v25, Pay v21, Ai v7, ERP shell v3.
- EtelId zips: remember the plugin folder layout (section 35 and the working-method skill).

## 37. etel.et phase 1: the same site on a second domain (29 Nov 2026)
- Dagi will buy etel.et and make it the master page with EtelId on it. Plan in `docs/ETET_PHASE1.md` (server steps for Dagi, and the table id.etel.et vs etel.et/EtelId). Advice given: phase 1 = alias of ethelmarket.com in cPanel, EtelId stays at `/EtelId` (a folder), no redirects; id.etel.et later.
- Code: absolute `https://ethelmarket.com/...` in href/src/action and in the JS addresses (`ETEL_PAY_API`, `EID`, the AI widget) are now root-relative or built from `location.origin`; CORS lists, CSP lists (delivery, Pay, Gebeya `.htaccess`, `EtelId/includes/class-etelid-security.php`) and the Pay force-HTTPS rule also name `etel.et` and `www.etel.et`. `delivery/tests/ci/check_domain_agnostic.py` guards it. Still ethelmarket.com on purpose: SEO lines, server-to-server hosts (ETELID_HOST ...), Telegram/e-mail links, `ride-bundle.js` and the `js/releases` copies (CORS allows etel.et).
- WordPress needs `WP_HOME` / `WP_SITEURL` from the request host in `wp-config.php` (snippet in the doc), otherwise it redirects etel.et/EtelId back to ethelmarket.com. wp-config.php is never committed.
- Sign-in cookies, saved language and passkeys are per domain: people sign in again on etel.et.
- sw: delivery etel-v319, agent v26, Pay v22, Ai v8.

## 38. etel.et has its own hosting: the master page is built there first (29 Nov 2026)
- Dagi bought etel.et with a separate small hosting (cPanel `warners.hostns.io`, provider B). ethelmarket.com is on provider A. Do NOT point etel.et's DNS to A. The master page runs on B as a static site.
- `tools/etet/build_master_site.py <folder> [--zip]` builds it from this repo: index.html (from EtelGroup/index.html), privacy / terms / cookie pages, EtelGroup css/js/icons, favicon, robots, sitemap, `.htaccess`, `delivery/js/etel-langs.js` + `delivery/i18n`. Links to other systems become `https://ethelmarket.com/...`; `ETEL_GROUP_API`, the contact form and the AI widget use the main site; canonical / hreflang / JSON-LD / manifest say etel.et; the help button is left out. CI `check_etet_master_build.py` guards it.
- `EtelGroup/api/boot.php` (main site) answers CORS for `https://etel.et` / `https://www.etel.et` for the public actions only (list_companies, get_site_content, member_count, notify_launch); other actions from that origin get 403.
- The root legal pages loaded a file that does not exist (`EtelGroup/js/companies.js`); now `companies-r4.js?v=6`.
- Next: EtelId on `id.etel.et` (A record `id` -> IP of provider A, alias on A, AutoSSL, WordPress address). Still English-only items: the page headline says "Eight Futures" (hard-coded).

## 39. EtelId on id.etel.et - preparation (29 Nov 2026)
- Plan and Dagi's steps: `docs/ETET_ID.md`. EtelId stays on provider A; `id.etel.et` gets an A record (in provider B's Zone Editor) to provider A's IP, a cPanel domain with document root `public_html/EtelId` (Share document root OFF), AutoSSL, a host-aware block at the top of `public_html/EtelId/.htaccess` (`RewriteRule . /index.php` for host id.etel.et) and `WP_HOME` / `WP_SITEURL` chosen by host in `wp-config.php`. Old address `ethelmarket.com/EtelId` keeps working (NFC cards, app).
- Code: `etelid_sites_root()` in `EtelId/etel-id.php` = main site address (ethelmarket.com) when EtelId runs on `*.etel.et`; used for sibling links (Group icons, AI widget, Delivery language file / help button), for the calls to Pay / Delivery / Madeya / Gebeya (NFC, admin panels) and for the admin console (`C.sites`). EtelId templates no longer use root-relative paths to siblings, because the web root of id.etel.et is only the EtelId folder. CORS lists of the main site also name `https://id.etel.et`.
- `build_master_site.py --id-host id.etel.et` points the master page's EtelId links to id.etel.et (use after it works).
- Passkeys (WebAuthn rp id = host) and sign-in cookies are per name: people sign in again and register face / fingerprint again on id.etel.et.
- Tests: `EtelId/tests/sites_root_unit.php` (added to ci.yml), `check_id_host.py`, `check_languages.py` accepts the new script tag form.
- Zips: the EtelId zip goes in the plugin folder layout (section 35).

## 40. id.etel.et opens on itself; etel.et as alias (30 Nov 2026)
- `EtelID_Rewrite::redirect_id_root`: host id.etel.et, path `/` -> `/portal/` (302) -> `/login/` when signed out. Test `EtelId/tests/id_root_unit.php` (in ci.yml).
- `etelid_sites_root()`: only `*.etel.et` subdomains (not etel.et / www) map to https://ethelmarket.com; etel.et served from A keeps its own host.
- Decision: simple route = etel.et and www.etel.et added on provider A as alias (Share document root), A records in B's Zone Editor changed to A's IP. EtelId stays on A (not moved to B: personal data, other systems call it). Steps in `docs/ETET_ID.md`.

## 41. Portal app buttons on id.etel.et (1 Dec 2026)
- Driver / Rider / Customer buttons sent people back to id.etel.et/portal/ (the saved Settings address was a path or an id.etel.et address). `etelid_sibling_url()` in `EtelId/etel-id.php` turns a path or an id.etel.et address into the main-site address; used in `templates/portal.php`. Test in `sites_root_unit.php`.

## 42. Empty app address in Settings (1 Dec 2026)
- If an app address (Driver / Rider / Customer) was saved EMPTY in EtelId Settings, the portal button had `href=""` and just reopened the portal in a new tab. `portal.php` now falls back to the default ethelmarket.com address when the saved value is empty. Driver worked, Rider and Customer did not (screenshot 1 Dec 2026).

## 43. Coming Soon gate for all companies (1 Dec 2026)
- Dagi's choices: all company sites and apps; admin + chosen EtelId members + chosen IPs + chosen devices skip it; installed apps keep working for allowed people; one master switch in an admin page. Plan in `docs/COMING_SOON.md`: step 1 engine + Etel-ID > Settings panel (switch OFF, nothing enforced), step 2 Delivery/Ride/Driver API gate + web overlay via `etel-langs.js`, step 3 other systems.
- Engine `EtelGroup/php/coming_soon.php` (pure PHP, fails open), settings in `EtelGroup/php/data/coming_soon.data.php` (404 guard line, JSON after it), emergency file `EtelGroup/php/data/SOON_OFF`. Pass cookie `etel_pass` = v1.kind.id.exp.hmac (a admin, u member, d device). EtelId side `EtelId/includes/class-etelid-soon.php` (pass on sign-in, device link `?etelid_soon=CODE`). Tests `EtelId/tests/soon_unit.php`, `soon_admin_unit.php` (both in ci.yml).

## 44. Coming Soon gate step 2 (1 Dec 2026)
- Enforced now: `delivery/api/boot.php` gate block (503 `coming_soon`; ping/db_ping/version_check/session_ping and CLI stay open; fails open) and the public page `EtelGroup/js/etel-soon.js` (loaded by `etel-langs.js`, so every system's pages; skips EtelId, id.etel.et, privacy/terms/cookie-policy/delete-account) reading `EtelGroup/api/soon_status.php`. `etel-langs.js` ?v=12 everywhere; sw caches bumped (delivery etel-v320). `etel-langs.js` must stay under 30000 bytes (check_languages).
- Tests: `EtelId/tests/soon_status_unit.php` (in ci.yml), `delivery/tests/ui_coming_soon.js` (playwright, local only, not in CI). Step 3 = API gates for Pay, Taxi, Gebeya, Madeya, ERP.

## 45. Coming Soon gate step 3 (1 Dec 2026)
- Engine helpers `etel_soon_guard_json($action,$open)` and `etel_soon_guard_page($open_prefixes)` (+ `etel_soon_internal_call()`: service-key header or same-server/localhost call passes). Gate lines: Pay `wallet/api/v2_verify.php` (open ep_ping), Taxi `api/boot.php`, Madeya `api/index.php` + `index.php`, Etel AI `api/chat.php`, Gebeya `public/index.php` (open /payments/, /install). Not gated: server-to-server files, callbacks, cron, updater, Group API, EtelERP. Never touch the config.php files (real secrets on the server). Test `EtelId/tests/soon_step3_unit.php` (in ci.yml). Test hook: constant `ETEL_SOON_TEST_WEB` makes the guards act in CLI.

## 46. Cinematic Coming Soon screen (1 Dec 2026)
- Dagi asked for a premium gold-and-blue 4K cinematic look. `EtelGroup/js/etel-soon-ui.js` (screen) + `etel-soon.js ?v=2` (decision, loads the screen on demand, plain fallback, `window.__ETEL_SOON_FORCE` for server pages: `etel_soon_guard_page()` in the engine now prints the force script). Keep the file ASCII (Amharic as \u escapes). etel-langs.js now ?v=13 on 52 pages. `delivery/tests/ui_coming_soon.js` has 16 cases (local, playwright). Provider A confirmed (Million, 1 Dec) id.etel.et has a valid Let's Encrypt cert until 28 Feb 2027; no AutoSSL ticket needed.

## 47. etel.et phase 2, step 1 (1 Dec 2026)
- etel.et is live as an alias on provider A (Dagi did the alias steps; etel.et/EtelId opens EtelId). Step 1 of phase 2: canonical / hreflang / og / JSON-LD urls, sitemap.xml and robots.txt name etel.et (sameAs keeps etel.et, id.etel.et and ethelmarket.com); visible brand text on the Group page says etel.et / id.etel.et; e-mail stays info@ethelmarket.com; legal body text unchanged. Plan and the optional page-only 301 snippet in `docs/ETET_PHASE2.md`. Check `delivery/tests/ci/check_etet_seo.py` (in ci.yml). Never 301 apps, NFC, QR, API or POST.

## 48. robots.txt 403 on the main site (1 Dec 2026)
- After phase 2 step 1: sitemap.xml opens on etel.et, but robots.txt answers 403 (LiteSpeed) on both names; permissions 0644, no .htaccess in public_html (checked in cPanel). The host blocks .txt (or the name). Plan: test robots-test.txt, ask provider A (Million), fallback `robots.php` + a two-line public_html/.htaccess rewrite (docs/ETET_PHASE2.md). `EtelId/tests/robots_php_unit.php` in ci.yml. Stray junk seen in public_html: TEST.txt, TEST-EtelId.txt, folder main-site (zip leftovers; ask to delete).

## 49. App addresses ride / delivery / pay / gas .etel.et (1 Dec 2026)
- State: robots.txt now opens on both names (robots.php + two-line public_html/.htaccess; the host blocks .txt files); etel.et has a valid padlock; the cinematic Coming Soon shows on etel.et. Dagi asked for ride/delivery/pay/gas.etel.et.
- Design (docs/ETET_SUBDOMAINS.md): all four names use docroot `public_html` (shared with ethelmarket.com), only "/" is 302-redirected to the app (ride -> /delivery/ride/, delivery -> /delivery/, pay -> /Etel.Pay/wallet/login.html, gas -> /EtelMadeya/). A hidden rewrite would break the Ride app's `../js` links. Needs: 4 DNS A records (provider B zone), 4 cPanel domains (docroot public_html), AutoSSL by provider A, wp-config host list + 4 names, the .htaccess block. `etelid_sites_root()`: only id.etel.et has its own web root. Coming Soon pass cookie now `.etel.et`. Check `check_etet_subdomains.py` (in ci.yml).

## 50. Madeya live folder is Etel-Madeya (1 Dec 2026)
- Dagi: the Madeya in use is `public_html/Etel-Madeya` (repo folder `EtelMadeya`; the server also keeps an older `EtelMadeya` copy). Deploy Madeya files to `Etel-Madeya/`. gas.etel.et -> /Etel-Madeya/; delivery/index.html + servicegiver.html now link /Etel-Madeya/; robots disallows /Etel-Madeya/api/. The Coming Soon gate lines (step 3) went to the old EtelMadeya folder first: they must also be uploaded to Etel-Madeya (compare with the live files before overwriting). Same question for the other systems: ask which folder name is live before assuming the repo name.

## 51. Short app addresses are live; portal buttons use them (1 Dec 2026)
- ride / delivery / pay / gas .etel.et are live with valid certificates (AutoSSL by provider A, until 1 Mar 2027); the pass cookie `.etel.et` works across them; robots.txt fixed by provider A (home-level .htaccess denied .txt/.md). Madeya Coming Soon in Etel-Madeya confirmed working; www.etel.et has a valid padlock. Live Pay folder is Etel.Pay/wallet.
- `etelid_short_app_url()` (EtelId/etel-id.php): on the etel.et names the portal's Driver / Rider / Customer buttons show ride.etel.et / delivery.etel.et addresses (saved Settings untouched); on ethelmarket.com they stay (pass is per name). Test in `sites_root_unit.php`; check in `check_etet_subdomains.py`.

## 54. id.etel.et as the official EtelId address (1 Dec 2026)
- `EtelId/includes/class-etelid-official.php` + switch `etelid_official_id_host` in Etel-ID > Settings (OFF by default). ON: GET page visits (apply/login/signup/portal/profile) on the other names -> id.etel.et (302); NEW NFC card links (`class-etelid-nfc.php`) and QR verify links (`class-etelid-qr.php`) use https://id.etel.et. NEVER: /m/ (NFC), verify, print, wp-json, wp-admin, ajax, console, POST. SUN verification has no host logic (checked), so cards on both names work. Dagi must run the NFC test in `docs/ETET_ID_OFFICIAL.md` before ticking. Test `EtelId/tests/official_unit.php` (in ci.yml). Later: 301s, app address, Telegram webhook, ETELID_SERVICE_URL.

## 53. Page-only redirect ethelmarket.com -> etel.et (1 Dec 2026)
- `docs/ETET_REDIRECT.md`: root .htaccess block for GET/HEAD of / + 5 public pages only, 302 first (301 after a week), never apps / EtelId / API / NFC / POST / .php / .apk. `check_etet_redirect.py` (in ci.yml) guards the block. Then Search Console "Change of address".

## 52. Short app addresses in the Group page text (1 Dec 2026)
- Dagi asked three things: (1) short addresses in sitemap + Group page text, (2) page-only 301 ethelmarket.com -> etel.et, (3) id.etel.et as the official EtelId address after an NFC card test. (1): Apps row in the Group page contact area + JSON-LD sameAs; NOT in sitemap.xml (they redirect and are gated; `check_etet_seo.py` enforces). (2) and (3) are separate PRs.

## 55. NFC page logos (Dec 2026)
- Dagi saw old logos on the NFC page (`id.etel.et/m/CODE`). `EtelId/templates/nfc-profile.php` now uses the new badges copied into `EtelId/public/images/`: `etel-group-badge.webp` (top), `etel-pay-badge.webp` (both Pay rows), `etel-madeya-badge.webp`, `etel-gebeya-badge.webp` (was an inline SVG). Delivery, Ride and Driver rows already used the new transport logo. The card picture itself (`card-front.php`, `card-back.php`) still uses the master coin; not changed. Guard: `delivery/tests/ci/check_nfc_logos.py`. Query strings `?v=4`.

## 56. NFC page premium look (2 Dec 2026)
- Dagi asked for the NFC page buttons and Connect & Pay to look like the master page, plus NFC ideas people use daily. Done front-end only: `EtelId/public/css/nfc-premium.css` (navy/gold/blue plates, gold ring badge with turning dashed ring, gold chevron disc, light sweep, staggered fade-in, reduced-motion safe; loaded AFTER the theme css) and `EtelId/public/js/nfc-premium.js` (puts the LAST USED service first with a pill, remembered in localStorage `etelid_nfc_last_stage`; short vibration on tap; no server calls). Guard: `delivery/tests/ci/check_nfc_premium.py`.
- Recommended next (need backend, not built): recent-activity list on the card, "freeze my card" button for a lost card, tap counter, emergency-info block, daily pay limit, per-driver "today" summary, add-to-home-screen. Ask Dagi which first.


## 58. My NFC card: Freeze + Recent activity (2 Dec 2026)
- Freeze = card row `status` 'frozen' (table `etelid_nfc_cards`). Every NFC check already needs `'active'`, so a frozen card stops working everywhere. Issuing a new card or revoking all now covers 'active' AND 'frozen'. Owner unfreezes only from the portal (a frozen tap shows the usual "not active" page).
- `EtelId/includes/class-etelid-nfc-owner.php` (`EtelID_NFC_Owner`): AJAX `etelid_nfc_owner_state` and `etelid_nfc_owner_freeze` (nonce `etelid_auth`, signed-in member only) and table `etelid_nfc_events` (member_id, kind, summary, created_at; newest 60 kept per member). `Etelid_Nfc::owner_event()` records: tap, blocked tap (frozen), service confirmed, ride/driver/Madeya, money received by payout, money paid by cardholder tap-to-pay.
- Portal panel "My NFC Card" (`portal.php` + `public/js/portal-nfc-card.js`): status pill, tap count, Freeze/Unfreeze with confirm, last 15 events. Tests: `EtelId/tests/nfc_owner_unit.php`, `delivery/tests/ci/check_nfc_owner.py`.
- Next PRs: daily pay limit + today summary; emergency info (opt-in) + add to home screen.

## 57. NFC page: light theme fix + premium sign-in (2 Dec 2026)
- In the LIGHT theme the service rows turned gold again because `etelid-theme.css` has `html[data-eid-theme="light"] body.eid-nfc .nfc-btn.primary` (more specific). `nfc-premium.css` now uses `html body.eid-nfc .nfc-btn.primary.nfc-svc-row` so the rows stay navy in both themes. Keep that selector shape when adding row rules.
- The first screen of an NFC page is the sign-in of the PERSON WHO TAPS (the scanner, called "confirmer" in `ajax_reveal`), not of the card owner; it then shows the card owner's card and the scanner's services. Sign-in is now navy/gold, with a show-password eye and "Remember my Etel-ID on this phone" (localStorage `etelid_nfc_ident`, Etel-ID only, never the password).
- Planned next PRs (Dagi said build all): owner panel with Freeze card + Recent activity; daily pay limit + today summary; emergency info (opt-in) + add to home screen.

## 59. NFC: daily pay limit + Today summary (2 Dec 2026)
- Limit applies ONLY to "Cardholder pays via EtelPay" (money leaving the OWNER's wallet). Owner sets it in the portal "My NFC Card" (0 = no limit, max 1,000,000 ETB). Options `etelid_nfc_limit_{member_id}` and `etelid_nfc_spent_{member_id}` ("YYYY-mm-dd|amount", resets by itself each day). `EtelID_NFC_Owner::limit_error()` is checked in `Etelid_Nfc::ajax_start` (cardholder pay start) and again in `ajax_cardholder_pay_confirm` before `service_nfc_charge.php`; `spent_add()` after success. Payout (scanner pays the owner) has no limit.
- Events table is v1.1: new `amount` column (money events), newest 300 kept per member. `today_summary()` = taps, services, received ETB, paid ETB for today (server time). Portal shows Today tiles + the limit form.
- Next PR: emergency info (opt-in) + add to home screen.

## 60. NFC: emergency info + freeze button fix (2 Dec 2026)
- Dagi said "nfc-freeze is not working" (no detail). Server freeze code was correct (status active->frozen, every tap check needs 'active'). Most likely cause: the button used `window.confirm()`, which does nothing inside some app web views. Now it is a two-tap button (tap, then tap again within 6 seconds) and shows errors. A frozen tap page now says "This card is frozen by its owner." If it still fails, ask Dagi for the red message under the button.
- Emergency info (`class-etelid-nfc-emergency.php`, `portal-emergency.js`, `nfc-emergency.js`): OFF by default, owner turns it on in the portal "Emergency Info" card. Fields: blood type (A+..O-), allergies/conditions (200 chars), one contact name + phone. A finder taps the card and presses "Emergency info" on the first NFC screen, NO sign-in. Needs a real tap of an ACTIVE card (`resolve_token`); frozen or revoked shows nothing. Name, photo, address and Etel-ID never leave. 20 tries per hour per phone+card. Every view is written to the owner's Recent activity (kind 'emergency'). Stored in option `etelid_nfc_emerg_{id}`. Tests: `EtelId/tests/nfc_emergency_unit.php`, `delivery/tests/ci/check_nfc_emergency.py`.
- Next PR: add to home screen.

## 61. Add to Home Screen + real-database check (2 Dec 2026)
- Portal card "Add to Home Screen" (`portal-a2hs.js`): Android Chrome gets a real Install button (manifest is built in JS from the page's own address, icons etelid-icon-192/512); iPhone and others get a 3-step list; already-installed phones see a short note. No service worker yet, so Chrome may not offer the button on every phone; the step list always works.
- Real-database check: read-only `etelid_query` showed the live card table has only 'active' and 'revoked' rows and NO 'freeze' events or `nfc_card_frozen` log lines, so no freeze ever reached the server before the #1036 button fix. The real classes were also run against a real local MariaDB 10.11 (freeze, unfreeze, revoked untouched, events, limit, emergency, trim to 300): all passed. Live `etelid_nfc_owner_db` = 1.1 (the #1035 files are deployed).

## 62. Freeze from the tap page + emergency button colour (2 Dec 2026)
- Dagi "did not see a freeze button": they tapped EG-2026-00002's card but signed in as EG-2026-00001 (the SCANNER), and Freeze lives in the OWNER's portal "My NFC Card". Now, when the person who signs in on the tap page IS the card owner, `ajax_reveal` returns `is_owner` and the page shows a "Freeze my card" button (`nfc-owner-tap.js`, AJAX `etelid_nfc_tap_freeze`: re-checks the password, owner only, freeze only, 2-tap). Unfreeze is only in the portal (a frozen card shows "frozen by its owner").
- The red Emergency button was pale pink on pink in the light theme: now solid red with white text.
- Real MariaDB test (local, 10.11) of the tap-freeze path passed: other member refused, wrong password refused, owner freezes, frozen card refused, revoked untouched.

## 63. Google Search Console verification file (2 Dec 2026)
- Dagi first tried DNS TXT verification for etel.et (record added in the cPanel Zone Editor of warners.hostns.io), but Google only saw the SPF record, so the live DNS is probably hosted elsewhere (HahuCloud). Switched to URL prefix `https://etel.et/` with the HTML file method: `googled44acbf67ba64fac.html` in the repo root (content: `google-site-verification: googled44acbf67ba64fac.html`). Never delete this file or verification is lost. Then submit `sitemap.xml` (4 pages) in Search Console.

## 64. Short app addresses that stay short (2 Dec 2026)
- Dagi wants `ride.etel.et/`, `delivery.etel.et/`, `pay.etel.et/`, `gas.etel.et/` to stay in the address bar (not `/delivery/ride/` etc.). Chosen with questions: the four names plus Market (`shop.etel.et`, later), and old ethelmarket.com app addresses to redirect to the new names (NOT built yet; each app folder has its own `.htaccess`, so a rule in the top file may not run there; 302 first).
- `docs/ETET_SHORT.md` + `check_etet_short.py` (in ci.yml): internal rewrite per host in `public_html/.htaccess` (no redirect). Missing files are looked up in the app folders, so Ride's `../js/...` works. The old 302 front-door lines must be removed first. One name at a time: gas, pay, delivery, ride.
- Tested for real on a local Apache with the repo's own `.htaccess` files: all four front doors, every file each front page loads, clean URLs, folders, API files, other names untouched. NOT run on LiteSpeed or live. Lesson: a `.html` target inside `delivery/` is 301-redirected by `delivery/.htaccess` to the clean `/delivery/x` URL, so for ride and delivery the rule maps `/x` to `/delivery/x` and lets that folder's own clean-URL rule add `.html`.
- Live facts found on 2 Dec: provider A (greyhound.hostns.io, account ethelmfz) serves ethelmarket.com and etel.et (IP 91.204.209.38); provider B (warners.hostns.io, 91.204.209.67) holds the etel.et DNS and the @etel.et mailboxes. New files must go to provider A, not B (that is why the Google file and `check123.html` gave 404 on B). Mail needed `mail.etel.et` A -> .67 and the MX -> `mail.etel.et` (the old MX pointed at the website IP).
- WordPress rewrote `public_html/EtelId/.htaccess` with `RewriteBase /` and `/index.php` (when run through id.etel.et), which broke `ethelmarket.com/EtelId/...` with a LiteSpeed 404. Fix: host-aware rules ABOVE `# BEGIN WordPress` (outside the markers): for hosts other than id.etel.et send to `/EtelId/index.php`.
- Search Console: etel.et property verified (DNS TXT, do not delete the record), home page indexed, sitemap submitted, business Gmail added as Owner. The page-only redirect block from `docs/ETET_REDIRECT.md` is currently NOT active.


## 65. Short addresses rollout and the Pay front door (3 Dec 2026)
- Order and result: gas.etel.et works (2 Dec), pay.etel.et works, delivery.etel.et works (3 Dec). ride.etel.et: full `.htaccess` with all four blocks was given to Dagi (no ride 302 line); Dagi's test result not yet known. Market (shop.etel.et) and the redirect of old ethelmarket.com app addresses are still NOT built. Always give Dagi the WHOLE `public_html/.htaccess`, with a `.htaccess.bakN` copy first.
- Pay lesson 1 (PR 1041): Pay pages read their name from the last part of the address (`pay-desktop.js`, `desktop-shell.js`, `core.js` all use `location.pathname.split('/').pop()`). At `/` that part is empty, so the sign-in page was treated as the wallet and lost its split layout. Fix: `<html data-page="login">` in login.html and pay-desktop.js reads `data-page` first. Any new front door for an app that reads its page name from the path needs the same check.
- Pay lesson 2 (PR 1042): Dagi wants the signed-in wallet to show just `pay.etel.et`. wallet.html calls `history.replaceState` to `/` after load, only on host `pay.etel.et` and only for `/wallet`. A reload at `/` loads login.html, whose `EP_CORE.redirectIfLoggedIn('wallet')` sends a signed-in user back (short flash). Other screens (`/send`, `/history`) keep their own short address on purpose; hiding them would make a reload open the wallet instead.
- Each change bumps the Pay service worker cache (`etelpay-v26` now) and the `?v=` of changed scripts. NOT tested on LiteSpeed or in a browser (the host check needs the real pay.etel.et); Dagi confirmed pay.etel.et/ and /login on the live site after PR 1041.

## 66. Old ethelmarket.com app addresses -> new names (4 Dec 2026)
- All four short names work (ride confirmed 4 Dec). Dagi then said: start with the redirect of the old app addresses. Built as `docs/ETET_OLD_ADDRESSES.md` + `delivery/tests/ci/check_etet_old_addresses.py` (in ci.yml): the same 5-line 302 block sits at the top of `delivery/.htaccess` (`^ride/?$` -> ride.etel.et, `^$` -> delivery.etel.et), `Etel.Pay/.htaccess` and `Etel.Pay/wallet/.htaccess` (`^$` -> pay.etel.et), `EtelMadeya/.htaccess` (`^$` -> gas.etel.et; live folder `Etel-Madeya`).
- Why inside the app folders: each has its own `.htaccess`, so root rules do not run for requests inside them. Why so narrow: installed apps (manifests with scope on ethelmarket.com, `start_url` `login.html` or `?source=pwa`) and the ETEL native app must keep working, and sign-ins are per address. So only GET/HEAD, only `Sec-Fetch-Dest: document`, never `?source=pwa`, only the front address; Driver, Courier, Admin, Taxi, Market, EtelId untouched. Market (shop.etel.et) is still not built.
- Tested on local Apache only (all cases incl. POST, `source=pwa`, no header, www). NOT run on LiteSpeed in the repo tests.
- LIVE and CONFIRMED by Dagi (4 Dec 2026): PR 1044 merged, the four app `.htaccess` files uploaded one app at a time (gas, pay, delivery incl. ride), Dagi reported both old-address tests working. The zip put the Madeya file under its live folder name `Etel-Madeya/.htaccess` (repo folder is `EtelMadeya`). Still 302 on purpose.
- Status of the short-address project: DONE: gas, pay, delivery, ride front doors; pay wallet shows `pay.etel.et`; old front addresses redirect. NOT DONE: Market (`shop.etel.et`; Market has a fixed `APP_URL` `https://ethelmarket.com/EtelGebeya` and its own `.htaccess`; do it after asking Dagi), 301 after a week, Search Console "Change of address" ethelmarket.com -> etel.et (both properties must be verified), the page-only home-page redirect of `docs/ETET_REDIRECT.md` (currently OFF).
- Still open from the Search Console work: retest the `etelftbg1616@etel.et` mailbox (DNS cache), optionally add `etelftbg16@etel.et` as Owner, later remove the private Gmail owner. Owner reminders for Dagi's final messages: send the new APK build (new app icon), the Afar words, and which of Etel Pay, Transport and Market are still secret.

## 67. Manus audit of etel.et, phases 1-4, plus Madeya badge, terms and APK (4 Dec 2026)
- Audit phases, all MERGED: #1046 phase 1 (+ #1047 legal-page theme follows the system toggle), #1049 phase 2 (driver fee label `Platform fee (X%)` from `driver_get_commission`; `delivery/js/driver-fee-label.js`), #1050 phase 3 (`robots.php`, `sitemap.php`, `short-hosts.php`: per-host robots and sitemap for ride/delivery/pay/gas; two `.htaccess` lines under line 2; `docs/ETET_SITEMAPS.md`), #1051 phase 4 (Gas contact details come from `madeyaSite()` via `window.MADEYA_SITE`; Ride package card links to `https://delivery.etel.et/customer`).
- #1048: `delivery.etel.et/` is a 302 to `/customer` (`RewriteRule ^$ /customer [R=302,QSA,L]`; `^(.+/)$ /delivery/$1 [L]` stays the LAST delivery rule). Dagi first edited the wrong `.htaccess` line: always say "the line that starts `RewriteRule ^$`" and give the WHOLE file.
- Madeya (Gas) badge: #1052 big badge in an animated gold ring above "Welcome" (`madeya-hero-ring.css`, `assets/img/etel-madeya-badge.webp`; ring stops for `prefers-reduced-motion`), #1053 header and footer, #1056 admin, controller and summary pages. Live folder is `Etel-Madeya` (hyphen). Not fixed: the round frames on admin/controller still crop the badge with a thin white rim.
- #1054: `delivery/terms.html` no longer states 15%. Real fee is set in the admin (launch 0%, then 5%, then standard 10%); the page says so without numbers. Old `delivery/admin.html` label "Real 5% commission revenue" left alone.
- #1055: APK checker page `delivery.etel.et/apk-check` (reads the file on the phone) and install checks in the GitHub APK build (signature, real APK, minSdk <= 24, arm64). Both worked: build run succeeded and the checker accepts the file.
- APK: Expo (EAS) free-plan build quota ran out, so use the GitHub workflow `Build Android APK (GitHub)` (`.github/workflows/build-android-apk.yml`; secret `EXPO_TOKEN`, optional `GOOGLE_MAPS_API_KEY`). It can be started from a session with `gh api -X POST repos/Etel-FTBG/Etel-FTBG/actions/workflows/build-android-apk.yml/dispatches -f ref=main` (works; listing secrets does not). The sandbox cannot build an APK (no Android tools, no Expo servers). Result: release `app-build-2`, version 1.7.0, code 18, 48228154 bytes, sha256 `bde46c1a...56ef`; #1057 put it in `delivery/app/version.json`. Live order: upload `etel.apk` to `delivery/app/` FIRST, then `version.json`. Dagi's checker screenshot showed the right byte count; the install on a phone and the in-app updater are NOT yet reported.
- App checks done (Etel-Driver-App): `tsc` clean, 17 test files pass, `expo prebuild` clean. Known, not blocking: `userInterfaceStyle` needs `expo-system-ui` to work on Android. App icon files date from 28 Nov (not re-made from the Group logo Dagi sent on 4 Dec); ask if the icon looks old.
- Not testable from the sandbox: HahuCloud placeholder, Etel-ID TLS errors, Gas touch-icon 404 (audit items needing the live site).
- Search Console: etel.et Domain property exists with Dagi's accounts as owners; the `etelftbg1616@etel.et` mailbox works (company email set up), so that reminder is closed. Still to do: add the four `https://<ride|delivery|pay|gas>.etel.et/sitemap.xml`.
- Plan order still open: (1) Market `shop.etel.et` (Dagi: "next time"); (2) after about a week without problems 302 -> 301, then Search Console "Change of address" ethelmarket.com -> etel.et; (3) turn the home-page redirect (`docs/ETET_REDIRECT.md`) back on. Owner reminders for Dagi's final messages: the Afar words; which of Etel Pay, Transport and Market are still secret.

## 68. Staff roles + demo team, notification centre, person card (6 Dec 2026)
Three admin changes for Delivery & Ride, all merged (#1080, #1081, #1082), zips sent, uploaded by Dagi who reported "all are working" on 6 Dec 2026 (not re-checked by Claude on the live site).
- **PR 1 - Staff roles + demo team** (Super Admin only, page `panel-staff`, menu System > "Staff & demo team"). Files: `api/lib/staff_demo.php` (rules, Test period, locks, audit), `api/lib/staff_roles.php` (16 ready-made roles, seeded once, never overwritten), `api/controllers/StaffController.php` (10 `admin_staff_*` actions; each needs owner.only + `*` + not a demo account), migration 122 (`staff_members`, `staff_audit_log`), `js/admin-staff.js`. Hooks in `boot.php` (`etel_demo_gate`, `user_capabilities` wraps `user_capabilities_raw`, `get_auth_user` signs out blocked staff), `AuthController` (`etel_staff_login_refusal`), `AdminController` (Super Admin role cannot be edited/deleted), `standalone_auth.php`, `system_health.php`, launch checklist item `s1-sec-5`.
- Demo rules: 15 demo accounts (no demo Super Admin), phones `09001000NN`, one random 16-character password each, shown ONCE with copy buttons, only the hash stored, never in logs or the repo. Demo accounts sign in only while the **Test period** (`pricing_rules.demo_test_period`, default OFF) is ON; switching it OFF ends their sessions at once. System health shows a RED row while it is ON; it must be OFF and demo accounts removed before launch day ("End test" needs the words END TEST). Demo accounts never hold: owner.only, system.reset, system.backup, finance.manage, agents.pay, equity.manage, platform_economics.manage, integrations.manage (two locks: capability and action name).
- Defaults chosen (Dagi has not changed them): Call Center Agent has no `rides.manage`; Marketing Manager is view only; demo accounts act on REAL data; demo accounts are exempt from the admin two-step rule; "Super Admin" = any admin whose capabilities include `*`; roles holding `*` cannot be given on the Staff page. Tests not run: live EtelID "Add employee" happy path (CI has no EtelID).
- **PR 2 - Notification centre.** Bell in the top bar (on phones at the end of the header, because `.header-right` is hidden under 769 px) + page `notifications` (Overview group). `api/lib/admin_notifications.php`, `api/controllers/NotificationController.php` (`admin_notifications`, `admin_notifications_mark`), migration 123 (`admin_notif_reads` per staff member, `admin_notif_cache` 5-minute System health cache; both wiped by System reset because item numbers restart), `js/admin-notifications.js`. Items are read live (not stored) from SOS (sos.view), ride issues / app errors / health (rides.view), order issues (orders.view), tickets (support.view), couriers, businesses, driver identity and vehicle changes. SOS is always first, then other critical items, then newest. Read marks are per person. The health check needs `lib/ride_fare.php` loaded (`rides_rule_value`). Not included: push to the phone (the bell polls every 60 s while the tab is open).
- **PR 3 - Person card** (`js/admin-person-card.js`): bottom of the side menu on desktop; at the bottom of the "All pages" sheet on phones. Avatar letters, name, role (staff role, or Super Admin for `*`), gold DEMO tag. Menu: My profile, Theme (clicks `#dark-theme-toggle`), Language (`EtelLangs.open`), Sign out (`doLogout`). Escape closes only the card's menu/profile, not the sheet.
- Tests: `tests/staff_demo_smoke.py` (56 checks), `tests/notifications_smoke.py` (27), Playwright `tests/ui_admin_notifications.js` (54) and `tests/ui_admin_person_card.js` (74), all with a failing-on-old-code proof. The two smoke tests run in `run_integration.sh`; the Playwright ones are run by hand like the other `ui_admin_*` tests.
- Lessons: after `git stash pop` run `git add` again; the container restarts, so restart MariaDB (`mariadbd --datadir=/tmp/mdb --socket=/tmp/mdb.sock`) and `php -S 127.0.0.1:8765 -t .` before running server tests; a redraw of a whole panel while a search box has focus can throw a blur error, so redraw only the list; keep the zip OUT of the repo folder (a stop hook flags untracked files); the stop hook "unpushed commit" after a merge only compares with the old PR branch.
- Still open: Dagi's check of the role table; Amharic text for these three pages; push alerts for the bell; the PR 1 questions above (defaults stay until Dagi says otherwise).

## 69. Call Center Agent: book by phone, cancel only before a driver accepts (6 Dec 2026)
Two small follow-ups to section 68, both merged (#1084, #1085), zips sent (`pr4-call-center-book.zip`, `pr5-cancel-before-accept.zip`). Dagi had said "the canceling worries me", then "they can cancel before the driver accepts; after accepted the cancel hides".
- New capability `rides.book` (label "Book a ride for a caller", Roles page area "Phone booking", Allow). `admin_phone_book_ride` accepts `rides.manage` OR `rides.book`. `admin_cancel_ride`: `rides.manage` cancels `searching` or `accepted`; `rides.book` (no manage) cancels `searching` ONLY, else 403 "Your role can cancel only before a driver accepts. Ask a Ride Manager." Manual complete and every other ride change still need `rides.manage`.
- Call Center Agent seed now has `rides.book`. `etel_staff_upgrade_roles($pdo)` (once, flag `pricing_rules.staff_roles_v2`) ADDS `rides.book` to an older Call Center Agent row only if it has none of `*`, `rides.manage`, `rides.book`; never reduces a role; does not re-add after a deliberate removal. It runs when the Super Admin opens System > Staff & demo team (or any `etel_staff_seed_roles` call).
- Buttons (Rides page drawer `admin-rides-pro.js`, Live trip watch `admin-rides-desk.js`): Cancel shows for `searching` if the role has rides.book or rides.manage, for `accepted` only with rides.manage; Complete only with rides.manage. Helpers `canRideManage()` / `canRideBook()` read `window.ETEL_CAPS` (null = show, the server is the real gate). The old plain script `admin-rides.js` was not changed.
- Tests: `tests/call_center_book_smoke.py` (21 checks, in `run_integration.sh`), Playwright `tests/ui_admin_rides_book_only.js` (16 checks, run by hand); both have a failing-on-old-code proof.
- Lessons: phone numbers in tests must be 10 digits (use a 5-digit TAIL); running `tests/ci/check_*.py` rewrites a tracked `tools/etet/__pycache__/*.pyc`, so `git checkout --` it before committing; "Continue" from Dagi after an offered follow-up means go ahead.
- Not tested: real hosting, real phones. The integration check on #1085 was still running when Dagi merged it.
