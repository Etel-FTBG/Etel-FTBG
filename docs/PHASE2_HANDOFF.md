# Phase 2 redesign: handoff for a new chat (12 Dec 2026)

Read this, then `.claude/skills/etel-working-method/SKILL.md` and the
"Phase 2" rows near the end of `.claude/skills/etel-delivery-ride-memory/SKILL.md`.

## 1. Where we are

| Step | State |
|---|---|
| Foundation (tokens, components, fonts, icons) | MERGED #1173 |
| Admin frame | MERGED #1174 |
| Admin frame part 2 (to match the pictures) | MERGED #1175 |
| Admin Dashboard (picture 1) | MERGED #1177 |
| Dashboard uses the driver debt limit (C3) | MERGED #1185 |
| Admin Orders page + side drawer (picture 2) | MERGED #1187 |
| Orders dropdown words follow the language (Amharic) | MERGED #1188 |
| Orders: New phone order (staff book a package for a caller) | MERGED #1189 |
| Admin Rides page + side drawer (picture 3) | MERGED #1190 |
| Admin Drivers page + side drawer (picture 4) | MERGED #1191 |
| Bell links no longer open blank pages; `tools/zip_needs.py` | MERGED #1192 |
| Admin Payments page (picture 5) | MERGED #1193 |
| Payments: Mark as part paid | MERGED #1194 |
| Admin Shops (service givers) page + side drawer (no picture: same look) | MERGED #1195 |
| Service Giver app: Orders screen (no picture) | MERGED #1196 |
| Service Giver app: phone header | MERGED #1197 |
| Service Giver app: dashboard tiles, My Services, Settings (three screens in one PR because Dagi said "at once") | MERGED #1198 |
| Admin polish (one gold button per page in the top bar, Payments reference, tables with the drawer) | merged (#1199) |
| Service Giver app: frame (ETEL Shop: navy side menu, phone tab bar, tools in the top bar, no floating buttons) | merged (#1200) |
| Service Giver app: Home (Open/Closed one tap, checklist, 4 number cards, new orders on top) | merged (#1201) |
| Service Giver app: Menu / My Services (one gold Add item, real switch, photo, form above the tab bar) | merged (#1202) |
| Service Giver app: Money (earnings, waiting, cash vs ETEL, payout accounts; no fee shown) | merged (#1203) |
| Service Giver app: Settings and Staff & Roles (one gold button each, Account and safety last, plain roles and staff lists) | merged (#1204) |
| Service Giver app: Reviews, Sales report (Analytics), QR scanner | merged (#1205) |
| Fix PR: clock-proof admin smoke tests + Service Giver polish (singular order, status text, menu highlight, flat gold, Money never stuck) | draft PR (12 Dec 2026) |
| Users / Customers (picture not drawn; Dagi said not now) | later |

Order after that, one draft PR each: Users / Customers, Shops, Settings + Shield,
then the rest of the admin pages. Then **Step 2B: the phone apps**, one
screen per PR (Ride app first), from `docs/phase2-mockups/apps.html`.

## 2. The approved look

- `docs/phase2-mockups/pic1.webp` ... `pic5.webp`: Dagi's 5 approved pictures
  (1 Dashboard, 2 Orders with drawer, 3 Rides, 4 Drivers, 5 Payments).
- `docs/phase2-mockups/admin.html` and `apps.html`: Claude's HTML mock-ups that
  Dagi approved (open with `python3 -m http.server` in that folder).
  These are design notes only. They are NOT uploaded to the site.

## 3. Design rules (never break)

- Colours: navy `#061230` menus/headers; gold `#F6C22B` ONLY for the one main
  action and money highlights; blue `#1F7BFF` maps and links; carbon `#0D0F14`
  dark mode; status colours only for status.
- No purple, no glow, no gradients on data, no emoji in the UI.
- Fonts: Outfit + Noto Sans Ethiopic only. Sizes 13/14/16/20/24/32, nothing
  under 13px. Tabular numbers for figures.
- Icons: the one sprite `img/etel-icons.svg#i-NAME` (2px line). Every
  icon-only button has an aria-label.
- Touch targets 44px. Motion 150-250ms, off with prefers-reduced-motion.
- Light by default + true dark; both pass AA contrast.
- Every state designed: empty, loading (skeleton, aria-busy), error (Try
  again), offline.
- Amharic first. NEVER show the "5% fee".
- Keep: workspaces, Ctrl+K, every action, capability checks, two-step
  sign-in, the demo rule. Never redraw the logos.

## 4. How a page PR is built (copy the Dashboard pattern)

Files of the Dashboard, to copy from:
`api/lib/admin_dashboard.php`, `api/controllers/AdminDashboardController.php`
(route in `api/boot.php`), `js/admin-dash.js`, `css/admin-dash.css`,
`tests/admin_dashboard_smoke.py`, `tests/ci/check_admin_dash.py`.

1. Test first: a `tests/ci/check_admin_<page>.py` (and a smoke test if the
   API changes). Show it FAILS on the old code, then passes.
2. Do not delete old page parts. Build the new view on top; move old parts
   under a "More details" `<details>` at run time if needed. Every old button
   and action must still work.
3. New read-only API actions: own lib + controller, `require_admin($pdo, cap)`,
   respect `etel_is_ride_only`. Use `etel_table_columns()` to check columns
   (a prepared `SHOW COLUMNS LIKE ?` fails on this host).
4. CSS: rules start with `html body:not(#af)` and use `!important` for text
   colours (old CSS paints spans and h3; dark mode makes h3 gold).
5. `admin.html`: add the new css after `admin-frame.css`, js after
   `admin-frame.js`; bump `?v=` of every changed file and the
   `CACHE_NAME` in `delivery/sw.js` (main is etel-v368 after #1185; the Orders PR makes it etel-v369).
6. New words: add rows to `tools/i18n/strings.tsv` (6 columns: English, am,
   om, ti, so, aa), run `python3 tools/i18n/build_langs.py` and
   `python3 tools/i18n/build_etelid_langs.py`, then
   `rm -rf tools/i18n/__pycache__`. Amharic is a DRAFT.
7. Check the page in Playwright at 1440, 1024 and 390 wide, light and dark,
   English and Amharic. Click every button.
8. Update the memory skill row, commit, push, open a DRAFT PR, subscribe.

Traps already met:
- `js/admin-dashboard.js` is an old unrelated EtelAi file. Never overwrite a
  file without looking first; pick new names (we used `admin-dash.*`).
- `window.switchPage` is wrapped by many scripts; use `AdminNav.go(page,
  filter, period)`. `AdminWS.current()` gives the workspace.
- `AdminKit`: `K.api(action, params)` returns a promise.
- The DB session time zone is +03:00; tests that insert times must
  `SET time_zone` to match (see the dashboard smoke test).
- Driver debt = `-ride_drivers.etel_money_balance` when below zero; limit
  `app_hub_settings.ride_debt_limit` (`api/lib/ride_debt.php`).
  `commission_owed` is the OLD idea; do not use it.

## 5. How to test in the cloud box

Run all CI python checks (about 144):

    cd <repo>
    grep -o "python3 delivery/tests/ci/[a-z_0-9]*\.py[^&|;]*" .github/workflows/ci.yml | sort -u > /tmp/list
    while read c; do eval "$c" >/dev/null 2>&1 || echo "FAIL $c"; done < /tmp/list

Integration tests with a local database:

    apt-get update && apt-get install -y mariadb-server
    mysqld_safe &        # dies if the box restarts; start it again
    # user etel / etel_test_pw on localhost and 127.0.0.1
    # make delivery/api/.env (gitignored, DELETE before commit and zip):
    #   DB_HOST=127.0.0.1  DB_NAME=etel_delivery  DB_USER=etel
    #   DB_PASS=etel_test_pw  TOKEN_SECRET=ci_token_secret_not_real_0123456789abcdef
    #   ETEL_OS_KEY=ci_os_key  APP_ENV=development
    #   CRON_DISPATCH_KEY=test_cron_key  UPDATER_PASSWORD=ci_updater_pw
    cd delivery && FRESH_DB=1 MYSQL_ADMIN_ARGS="-uroot" ./tests/ci/run_integration.sh

PHP server for clicking:
`cd delivery && PHP_CLI_SERVER_WORKERS=4 php -d auto_prepend_file="$PWD/tests/ci/pay_stub_prepend.php" -S 127.0.0.1:8765 -t .`
Demo admin login: `0900000000` / `admin1234`.

Cannot be tested here: the live site, LiteSpeed, the live MySQL, a real phone.
Say so in every PR and message.

## 6. GitHub notes

- GraphQL is blocked. Open a PR with REST:
  `gh api repos/Etel-FTBG/etel-ftbg/pulls -f title=.. -f head=BRANCH -f base=main -F draft=true -F body=@file`
- Check runs: `gh api repos/Etel-FTBG/etel-ftbg/commits/SHA/check-runs`
- After a push, set tracking so the Stop hook is quiet:
  `git config branch.B.remote origin; git config branch.B.merge refs/heads/B; git fetch origin +refs/heads/B:refs/remotes/origin/B`

## 7. After each merge: the zip

Zip only the changed files, taken from the NEWEST `origin/main` (so shared
files like `admin.html`, `boot.php`, `sw.js` carry every chat's work).
Paths relative to public_html (`delivery/...`, `EtelId/...`). Put a
TEST.txt inside: upload list, order (new PHP files before `boot.php`),
short click tests for computer and phone, what was not tested, "put back
the .bak files if something breaks". If `public_html/.htaccess` changes,
give the WHOLE file.

## Rides page (picture 3) - what is built and what is not

- New list `#ridp` on top of `#panel-rides` (`js/admin-rid.js`, side drawer `js/admin-rid-dr.js`, `css/admin-rid.css`; it reuses the `ordp-*` rules of `css/admin-ord.css`). The old live desk, trip board, stats, Ride tips and the Phone dispatch booking form are folded under "More details" (a waiting ride tip is shown on that bar).
- Server (read-only): `admin_rides_page` (tabs All / Searching / On trip / Completed / Cancelled / Over quote with counts, search, period, vehicle, payment, no-driver filter, sort on Final, export) and `admin_ride_extra` (drawer) in `api/lib/admin_rides_page.php` + `AdminRidesPageController.php`. "Over quote" = completed, not an open trip, no agreed price, final above the quote plus the quote-cap percent (`rides_quote_cap_pct`, default 25). Needs `rides.view`.
- Drawer keeps the old actions with the same server calls: Cancel ride (`admin_cancel_ride`, rides.manage or rides.book for a searching ride) and Complete by hand (`ridesShowManualComplete`).
- NOT built (picture 3 shows them): gold "Refund the difference" (there is no ride refund feature; needs an owner decision on wallet rules), "Message rider" (no in-app messaging; there is Call rider), the map in the drawer (no map here), "Book a ride" opens the existing Phone dispatch form instead of a new booking dialog.
- `admin-rid.js?v=1`, `admin-rid-dr.js?v=1`, `admin-rid.css?v=1`, sw etel-v372. Guard `tests/ci/check_admin_rides.py`; smoke `tests/admin_rides_smoke.py`.

## Drivers page (picture 4) - what is built and what is not

- New list `#drvp` on top of `#panel-ridedrivers` (`js/admin-drv.js`, side drawer `js/admin-drv-dr.js`, `css/admin-drv.css`; reuses the `ordp-*` look). The OLD Drivers page (live map, approvals, ID review, Add driver) is folded under "More details": `js/admin-ride-drivers.js` now draws into `#rdv-old` when it exists. The new page presses the old page's own buttons (`data-add`, `data-review`) for Add driver and Review and approve.
- Server: `admin_drivers_page` and `admin_driver_extra` (read only, `users.view`), `admin_driver_remind` (`users.manage`: a notice plus push to a driver who owes Etel money, once every 6 hours, written to the staff audit log). Files `api/lib/admin_drivers_page.php`, `AdminDriversPageController.php`.
- Tabs: All, Online (not suspended), Waiting approval (not approved, or ID mismatch), Documents (a paper expired or ending within 14 days, same rule as Driver trust), Over cash limit (owes more than `ride_debt_limit`), Suspended. Trips use the period select (completed rides).
- "Owed to Etel" is the driver tab (negative Etel money balance) against the owner's limit; no fee percentage is shown.
- Drawer: owed note, This week (trips, earned = fare minus what Etel kept, rating), Ready to drive (ID, licence, vehicle photos and plate, insurance, technical inspection, road fund), History (suspension, top-ups, reminders), footer Send pay reminder / Review and approve, Call, Suspend / Let drive again.
- NOT built: "Accept rate" (offers are not stored per driver, so the tile shows Rating), "since Oct 2026" uses the account date, the live map stays in More details.
- `admin-drv.js?v=1`, `admin-drv-dr.js?v=1`, `admin-drv.css?v=1`, `admin-ride-drivers.js?v=4`, sw etel-v373. Guard `tests/ci/check_admin_drivers.py`; smoke `tests/admin_drivers_smoke.py`.

## Payments page (picture 5) - what is built and what is not

- New queue `#payp` on top of `#panel-telebirr` (`js/admin-pay.js`, `css/admin-pay.css`; reuses the `ordp-*` look and the `po-*` dialog frame from the phone-order dialog). The OLD Payments hub (`js/admin-payments-hub.js`, `#pay-hub`) is moved under "More details" and shows for the other four tabs.
- Server: `admin_payments_page` (read only, `finance.view`) and `admin_payment_reject` (`finance.manage`, reason of 3+ letters, only a payment still pending, writes the reason to `bank_payments.notes` / `telebirr_payments.error_message` and a `payment_reject` line to the staff audit log). Library `api/lib/admin_payments_page.php`.
- Tab 1 "Payments to confirm": pending Telebirr and bank rows, longest wait first, each with a check: Matches / Amount low / Ref. used before (another verified bank payment or completed Telebirr payment with the same reference, spaces, dashes and case ignored) / Order already paid. A clean row has a gold Confirm; a row that does not match has Review (the dialog with order total, what the customer says, missing, the reference used before, a reason box, Back and Reject payment).
- Confirm does NOT go through the new controller: it calls the old `admin_confirm_bank_payment` / `admin_confirm_telebirr_payment`, which hold the money rules (`lib/manual_pay_guard.php`). The new controller never marks an order paid (the guard test checks this).
- Waiting minutes come from the database clock (`TIMESTAMPDIFF`), because PHP and the database can run in different time zones.
- Tabs 2-5 (Cash to collect ETB x, Refunds, Payouts, Reports) open the old hub on its Cash, Online (Chapa payments with the "paid but cancelled, refund this customer" flag), Payout changes and Overview tabs. Counts: cash to collect = delivered, unpaid, not Chapa; refunds = Chapa paid but the order was cancelled (90 days); payouts = payout-detail change requests waiting.
- **Mark as part paid** (built after Dagi said yes): `admin_payment_part_paid` (`finance.manage`, reason required). A payment BELOW what is due is counted as received: the payment becomes verified/completed, `orders.paid_amount` grows, the order STAYS unpaid (no new payment_status value). The column `orders.paid_amount DECIMAL(10,2) NOT NULL DEFAULT 0` is added at runtime by `etel_mp_ensure_paid_amount()` (lib/manual_pay_guard.php; also called by the two admin lists and the confirm paths). Rule 1 of the guard now compares a payment with what is STILL DUE (fare_total - paid_amount), so the customer can pay only the rest. Refused: reference used before (that money was already counted), order already paid, amount that covers what is due (use Confirm). Refunds are still done by hand at Chapa; the Refunds tab only shows the list. The global search box in the picture is the frame's search, not changed here.
- `admin-pay.js?v=1`, `admin-pay.css?v=1`, sw etel-v375 (`admin-pay.js?v=2`). Guard `tests/ci/check_admin_payments.py`; smoke `tests/admin_payments_smoke.py`.

## Shops page (service givers; no picture was drawn, same look as Drivers)

- New list `#shpp` on top of `#panel-servicegivers` (`js/admin-shp.js`, `js/admin-shp-dr.js`, `css/admin-shp.css`, reuse `ordp-*`). Client only, no new PHP: it reads `admin_service_givers_board` (up to 500 shops) and filters, sorts and pages 10 at a time in the browser; the drawer reads `admin_service_giver_detail`.
- Tabs: All, Waiting approval (hot when above 0), Open now, Closed, Suspended. Search shop, owner, code, zone, or phone (phone only when the search is only digits). Type filter, sort, gold "Register a business" (opens `EtelSgRegister.open()`), Export CSV (the filtered list).
- Drawer: orders tiles (today, 7 days, 30 days, sales, cancelled, staff), business details, go-live checklist, papers with View / Approve / Send back (reason required, `admin_sg_doc_review`), gold Approve this shop or Let sell again (`admin_verify_service_giver`, asks first), Suspend (`admin_suspend_service_giver`, asks first), Call, "Full profile" opens the old drawer (`etelOpenServiceGiver`) for hand-over, payouts and branding.
- The old directory (`js/admin-sg-pro.js`) is folded under "More details" inside `#sg-old`; nothing was deleted.
- `admin-shp.js?v=1`, `admin-shp-dr.js?v=1`, `admin-shp.css?v=1`, sw etel-v376. Guard `tests/ci/check_admin_shops.py`. Browser test run by hand (45 checks), not in CI.
- Not shown: commission or fee. No money is moved by this page.

## Service Giver app - Orders screen (no picture was drawn)

- `js/servicegiver-orders.js` + `css/servicegiver-p2.css`, loaded after `servicegiver.js`. They replace only how `renderAllOrders` and `renderRecentOrders` DRAW the orders: tabs All / New / Preparing / Ready / On the way / Done with counts (opens on New when something waits), a card per order (code, time, total, status pill, note), one gold button for the next step (Start preparing, Mark ready), quiet Details and Print ticket, red outline Decline.
- No server change and no new action: every button still calls the old guarded functions through `_ea()` (`sgUpdateStatus`, `openDecline`, `openSgOrder`, `sgReprintTicket`). Statuses: pending = New, preparing, accepted/ready/assigned = Ready, picked_up/in_transit = On the way, delivered/cancelled/rejected = Done.
- The old texts start with an emoji; the new screen shows them without it (`plain()`). `js/servicegiver-3d-premium.js` paints a dark gradient on `#orders-container > div`; `css/servicegiver-p2.css` overrides it for `#orders-container > .sgo` only (the rest of that file is untouched).
- The cramped phone header (shop name and "Open now" overflow) and the dashboard tiles are NOT changed yet: next PRs.
- `servicegiver-orders.js?v=1`, `servicegiver-p2.css?v=1`, sw etel-v377. Guard `tests/ci/check_sg_orders.py`. Browser test run by hand (26 checks), not in CI.

## Service Giver app - phone header (CSS only)

- Block `/* ==== header (phone) ==== */` at the end of `css/servicegiver-p2.css` (now `?v=2`, sw etel-v378). Up to 900px wide: 44px menu button, logo icon and subtitle hidden, "ETEL Pro" never shrinks, the shop name and the open/closed line stay on one line each and are cut with "..." (13px or more), the avatar is hidden up to 420px. The language button (`#etel-lang-btn`, drawn by etel-langs) no longer covers the logo.
- HTML ids and `data-act` buttons are unchanged (guard checks them). Desktop header is unchanged.
- Guard `tests/ci/check_sg_header.py`. Browser test run by hand (38 checks at 360, 390, 430, 820 px, English and Amharic), not in CI.

## Service Giver app - dashboard, My Services, Settings (one PR)

- `js/servicegiver-screens.js?v=1` (new) + blocks `dashboard`, `services`, `settings` in `css/servicegiver-p2.css` (`?v=3`), orders.js `?v=2` (adds `window.SgOrders.showTab`), sw etel-v379. Client only, no API change.
- Dashboard: flat white tiles (no gradient or glow), a "N new orders waiting" strip with a gold "See new orders" button (opens Orders on the New tab).
- My Services: `renderServices` is replaced: search box, tabs All / Available / Hidden / Sold out, item cards. Old buttons stay (`toggleItem`, `setSoldOut`, `openEditItemModal`, `deleteItemFromButton`). Item text always goes through `escapeHtml`.
- Settings: restyle only (white cards, 44px fields and buttons, gold main button, nothing under 13px).
- Guard `tests/ci/check_sg_screens.py`. Browser test run by hand (34 checks, desktop + phone + Amharic), not in CI. Amharic rows are a DRAFT.

## Admin polish (one small PR)

- One gold button per admin page, in the top bar. `js/admin-frame.js` `MAIN` lists the pages (Orders, Rides, Drivers, Shops): the top bar gets `#af-page-main`, which presses the page's own button; the page's copy is hidden by `body[data-af-main=...]` in `css/admin-frame.css`. All other top-bar buttons are quiet. The Payments list has no gold (row "Confirm" is quiet; the dialog has its own one gold). A drawer or dialog may have its own one gold.
- Payments reference: `.payp-refv` is cut with "..." and has a title (computer); a tap on a row opens the dialog, which shows the full reference (phone).
- Drawer open: Shops hide `.c-drx` columns (30-day orders, Owner), like Orders hides `.c-cour`. Rule: a column that steps aside must show its value in the drawer (the Playwright run checks this). Long names in the list are cut at 160px.
- Test: `tests/ci/check_admin_gold.py` (code) + `ui_polish.js` (real proof, run by hand: counts gold buttons at 1440 / 1024 / 390, light and dark).

## Service Giver frame (STEP 2)

- One name: ETEL Shop. Files: `css/servicegiver-frame.css`, `js/servicegiver-frame.js` (no API calls), edits in `servicegiver.html`.
- Phone: bottom tab bar Home, Orders (badge = new orders), Menu (My Services), Money (Payments), More (opens the side menu with the rest, Refresh and Dark/Light mode). Computer: navy side menu, green active item, groups Business and Account.
- No floating buttons: bell, refresh, chats and theme are quiet buttons in the top bar. They press the original buttons (hidden by css), so the old code still works.
- Two-step sign-in, Display Size and Delete my account moved to Settings (card "Account and safety"). The old website footer is gone.
- Token `--acc-shop` (green accent of this app) in `css/etel-tokens.css`: #0F7552 light, #4CC796 dark. Main button stays gold.
- etel-a11y.js removes `aria-current` from items without class `active`, so tabs also get `active`.
- Test: `tests/ci/check_sg_frame.py` (code) + `ui_sgframe.js` run by hand (116 checks: 1440 and 390, light and dark, English and Amharic).
- Not done yet (steps 3-7): page bodies, emoji inside page content, Open/Closed in one tap.

## Service Giver Home (STEP 3)

- Files: `js/servicegiver-home.js`, `css/servicegiver-home.css`, `js/servicegiver-golive.js` (checklist and welcome redrawn). No server change.
- Order on Home: new orders (the ONE gold button), Open/Closed switch, Finish setting up (or the one-time welcome), 4 number cards, recent orders.
- Open/Closed: `#sgh-sw` (role=switch, 44px) presses the old `toggleSgOnline()`. A shop that follows opening hours gets the old message and nothing flips.
- Checklist: hidden when every point is done or there are no points (never "0 of 0"). No emoji, buttons are quiet. Welcome button is quiet too.
- Rating with no reviews shows a dash and "No reviews yet" (the old line with `#kpi-reviews` is only hidden, because servicegiver.js writes into it).
- Text is written only when its key changes (`data-k`) so the Amharic walker is not fought. Cards follow light and dark through `--sgf-*`.
- Test: `tests/ci/check_sg_home.py` (code) + `ui_sghome.js` by hand (97 checks, 1440 and 390, light and dark, Amharic).
- Not done (steps 4-7): the other pages, the sentences inside the welcome card (Amharic draft only for its title), "x of y done" count text is English.

## Service Giver Menu / My Services (STEP 4)

- Files: `css/servicegiver-menu.css` (new), `js/servicegiver-screens.js` (item card), `servicegiver.html` (header buttons, form text). No server change.
- Header: ONE gold button "Add item"; "Pick from catalog" quiet; Import CSV and CSV template sit in a "More ways to add items" group (`details.sgm-more`).
- Item card: photo (a button, opens the edit form; "Add photo" when empty), name, ETB price, stock, status, a real switch (checkbox `role=switch`) "Available today" / "Not available today", Sold out today, Edit, Delete.
- Add / Edit form: surface and text follow light and dark, labels 14px sentence case, inputs 44px, Save item = the one gold button, close = line icon. It opens ABOVE the phone tab bar (`.modal-overlay` z-index 9300) and is a bottom sheet on a phone.
- Emoji removed from the screen and the form. The "Delete ... cannot be undone" box is the shared ETEL confirm (`js/etel-dialog.js`, used by every app): NOT restyled here (it still has gold gradient); do it in its own PR for all apps.
- Test: `tests/ci/check_sg_menu.py` (code) + `ui_sgmenu.js` by hand (150 checks: 1440 and 390, light and dark, Amharic; switch, sold out, edit, add, delete against the database).

## Service Giver Money (STEP 5)

- Files: `css/servicegiver-money.css` (new), `js/servicegiver-money.js` (new, redraws the Payments screen), `servicegiver.html` (title "Money", no emoji, no word commission), `js/servicegiver-i18n.js` (same words), `api/controllers/ServiceGiverController.php` (one fix).
- Screen: period buttons (7 / 30 / 90 days, All time), Earnings (paid and confirmed) with a thin gold line, Waiting for payment, "How customers paid" split into Paid in cash and Paid through ETEL, and "Your payout accounts" (last 4 digits only). No gold button, no fee, no percent anywhere. States: loading, error with Try again, offline, empty.
- Server fix: cancelled orders were counted as "waiting for payment". `sg_financial_report` now leaves them out (test `tests/sg_financial_smoke.py`, failed before, passes now).
- The old "Payment Method" card always said "Not configured" (nothing filled it). It is hidden; the payout card reads the real accounts.
- NOT built (needs a server ledger, its own PR): money Etel has paid out to the shop and "what Etel owes the shop". No such data exists on the server today, so the screen does not invent it.
- Test: `tests/ci/check_sg_money.py` (code) + `ui_sgmoney.js` by hand (174 checks: 1440 and 390, light and dark, Amharic; numbers compared with the database, periods, error, offline, empty).

## Service Giver Settings and Staff & Roles (STEP 6)

- Files: `css/servicegiver-settings.css` (new), `js/servicegiver-settings.js` (new), `servicegiver.html` (both pages), `js/servicegiver-i18n.js`, `js/servicegiver-location.js`, `js/servicegiver-papers.js`. No server change.
- Settings: title "Settings". ONE gold button: Save Changes (business profile). The bank / Telebirr save buttons, Connect Printer and Save location are quiet. Bank tiles are flat with line icons (no gradient). Order: business profile, papers, payment details, printer, shop location, Account and safety LAST (2-step sign-in, Display size, Delete my account in red text).
- Staff & Roles: ONE gold button: Add Staff. Save Role is quiet. Roles and Staff lists redrawn by `servicegiver-settings.js` with plain words for permissions (no `orders.view` codes), a green Active / grey Deactivated pill, Deactivate in red text, 44px role select. States: loading, empty, error with Try again, offline.
- All emoji removed from both pages (text, i18n dictionary, papers and location scripts).
- Test: `tests/ci/check_sg_settings.py` (code) + `ui_sgsettings.js` by hand (1440 and 390, light and dark, Amharic; save profile, create / edit / delete role, add / deactivate / reactivate staff, change role, error, offline, all checked against the database).

## Service Giver Reviews, Sales report, QR scanner (STEP 7)

- Files: `css/servicegiver-insights.css` (new), `js/servicegiver-insights.js` (new), `js/servicegiver-qr.js`, `servicegiver.html`, `js/servicegiver-i18n.js`. No server change.
- Reviews: redrawn (same `sg_reviews` call): average / reviews / need-a-reply cards, stars as line icons, tags in plain words (no emoji), reply box 44px, Reply and Update reply are quiet buttons (no gold on this screen). States: loading, empty, error with Try again, offline.
- Sales report: old drawing kept, repainted flat (gold bars = money, green = busiest hour, green period button). Added: offline state, Try again on error, a visible "Best day" line (bar values were tooltip-only), aria-pressed on the period buttons.
- QR scanner: ONE gold button (Start Camera & Scan). Pickup / Delivery is a pressed-state pair (44px). Messages have no emoji and are translated (`sg_qr_*`). A blocked camera now shows its message in the page, not only in a pop-up. The old "3D premium" gold glow line over the camera is now a flat green line.
- Note: the sales report "Orders" number counts every order placed in the period, including cancelled ones (the card below it says how many were cancelled). This is how the server has always counted; not changed here.
- Note: after 21:00 UTC the app database day is already the next day in Ethiopia; tests that seed "today" must use the Ethiopian date (the same reason two old CI smoke tests fail late in the evening).
- Test: `tests/ci/check_sg_insights.py` (code) + `ui_sginsights.js` by hand (212 checks: 1440 and 390, light and dark, Amharic; reply saved in the database, numbers compared with seeded orders, error, offline, camera blocked).

## Fix PR: clock-proof tests + Service Giver polish (12 Dec 2026)

- Tests: `admin_rides_smoke.py` and `admin_drivers_smoke.py` failed from 00:00 to 03:00 Ethiopia time (21:00 to 24:00 UTC) because they inserted rows with the test shell's UTC clock while the app uses +03:00. They now read `generated_at` from the server and `SET time_zone` before every insert (helper `tz_from_server` in `tests/etel_test_db.py`, same idea as `admin_dashboard_smoke.py`). Proved with the real clock inside that window: both failed before, pass after.
- "1 new order waiting" (singular) on the dashboard strip (`servicegiver-screens.js`; Amharic draft row in `strings.tsv`).
- Phone top bar: the status text ("Open now - until 23:59") wraps instead of being cut with "..." (`servicegiver-p2.css`).
- Side menu: `switchPage()` read `event.target`, so a page opened by code or by a button (no menu click) threw an error and left no item highlighted. It now marks the item by its `data-page` and sets `aria-current="page"` (`servicegiver.js`). The green accent was already in the frame css.
- Gold gradients: the gradient circle and glowing line on the dashboard cards (including the Earnings card top line) are gone; Earnings keeps one flat gold line. `css/servicegiver-ext.css` gradients are flat gold now.
- Money: a request that never answers ends after 15 seconds in the error card with Try again (`SGY_TIMEOUT_MS` can shorten it in tests); coming back online reloads an offline or failed card.
- Test: `tests/ci/check_sg_polish.py` (code) + `ui_sgpolish.js` by hand.

## Ride app (ride.etel.et): APPROVED look, build plan (13 Dec 2026)

Pictures (approved by Dagi, "bigger maps"): `docs/phase2-mockups/ride-1.webp` (screens 1-5) and
`ride-2.webp` (screens 6-15). Source: `docs/phase2-mockups/ride/index.html` (`?set=1` or `?set=2`;
serve the repo root with `python3 -m http.server`). Design notes only, never uploaded.

Colours for Ride: blue = Ride colour (route, selected vehicle, active tab, links); gold = the ONE main
button + money; green = good news (pickup time, paid); red = SOS only. Font Outfit + Noto Sans Ethiopic
only (the live app also loads Cormorant Garamond: that is the serif on the address field; remove it from Ride).

Screens: 1 Book (big map, header logo + city + language + menu, only SOS floats), 2 Choose vehicle
(route summary, Myself/Someone else, 3 vehicles + scroll, Offer your price link, one gold Request button),
3 No driver near you, 4 Driver on the way (dark), 5 Book in Amharic, 6 Finding your driver,
7 On the trip, 8 Arrived: pay + rate + tip, 9 Receipt, 10 History, 11 Ride for someone else,
12 Offer your price, 13 Street Hail, 14 Menu and account, 15 Lost item.

Bugs seen on the live app (fix first, PR R0): city pill shows "ADDIS ABABA" in Hawassa; the city pill
covers the language button; the floating refresh/grid/headset buttons cover prices and "Who rides?";
serif font in the address field; "More options" pale gold on white fails AA; "Etel Admin" button in the
rider header.

Order, one draft PR each: R0 bugs; R1 frame (header, tabs, floating buttons, colours, fonts);
R2 Book (1, 5); R3 Choose vehicle + Offer price + Someone else (2, 11, 12); R4 No driver + Notify me (3);
R5 Finding + Driver on the way + On the trip (6, 4, 7); R6 Pay + rate + Receipt (8, 9); R7 History (10);
R8 Street Hail (13); R9 Menu and account (14); R10 Lost item (15).

Features that are NEW (need server work and their own tests; check first that nothing like it exists):
- "Notify me when a driver is free" (screen 3): save the wish, send a push/SMS when a driver of that
  type comes online near the pickup; the wish ends after 2 hours.
- Lost item (screen 15): pick a past trip, item type + text, message the driver, the answer shows in
  the rider's Help. Rider may call the driver for 24 hours after the trip with the number hidden
  (only if a hidden-number call already exists; otherwise "Message the driver" only).
- Street Hail driver code / QR (screen 13): only if drivers have a code; today the driver links the
  rider by phone. If no code exists, keep the phone way and show it with this look.
- Pickup as a place name (screen 1): nearest known place or zone name; the plus code stays small.
Keep every feature that exists today (group trip, package, quick zones, promo, schedule, offer price,
ride for someone else, trip PIN, trusted contacts, share trip, cancel reasons, open meter by km).
Never show a fee percent to the rider.

## Ride R0: live bugs (draft PR, 13 Dec 2026)

- Why "Addis Ababa" showed in Hawassa: the live service areas include Addis Ababa; a city chosen by hand (manual) was kept for ever and GPS was never asked again. Now a hand-picked city holds 2 hours (`MANUAL_MS` in `js/etel-area.js`), then the real place (GPS) wins. If GPS is refused the saved city stays.
- City pill: `etel-area.js` is loaded with `data-chip-in=".ride-logo-wrap > div:last-child"`, so the pill sits under the title in the header (13px, 44px tap area) and no longer floats over the language button. The hard-coded "Hawassa - Fast - Safe" subtitle is hidden.
- Floating buttons: refresh, ETEL apps and help are hidden by `css/ride-r0.css` and are menu rows (`#r0-refresh`, `#r0-apps`, `#r0-theme`, `#r0-help`, wired in `js/ride-r0.js`; they press the real hidden buttons). The staff diagnostics button (`#_diag_fab`, admin accounts only) is hidden on Ride too. The map expand button stays until R1.
- Header now: logo, city, language, one menu button (the name and the theme button left the header).
- Fonts: Cormorant Garamond removed from `css/ride-bundle.css` (@import and `--g-fb`). Syne and JetBrains Mono are still imported there: R1 removes them.
- "More options" (`js/ride-book-simple.js`): blue text (`#0B4FB3` light, `#8DB8FF` dark), 13px sub line.
- Admin: the "Admin Dashboard" row and its script are removed from the rider menu. No "Etel Admin" button exists in the repo's Ride code; if it still shows on the live site, the live file is old.
- Not done: Amharic for the new rows is a DRAFT (`ride-i18n.js`); the menu emoji rows stay until R9.
- Tests: `tests/ci/check_ride_r0.py` (in CI) and `tests/ui_ride_r0.js` (214 checks at 360/390/430, light/dark, English/Amharic; failed 102 times on the old code). `check_sg_polish.py` no longer pins the exact sw cache name.

## Ride R1: frame (draft PR, 13 Dec 2026)

- New files: `css/ride-frame.css` (loaded after all other ride css, tokens `--rf-*`, light + dark), `js/ride-frame.js`. `ride-r0.css` lost its header rules (now `?v=2`).
- Header: floating pills, no bar: logo + "ETEL Ride" (title hidden up to 380px wide), city pill (`etel-area.js` now places it in `.ride-header-user`), language code only (the flag and arrow are hidden), menu button `#r0-menu-btn`. All 44px high.
- Tabs: `.ride-tabs` is moved to `document.body` at run time (the sheet has a transform, and a fixed bar inside it would move with it). Fixed at the bottom, 64px, labels 13px, icons `i-car`, `i-signal`, `i-pin`, `i-history` from `img/etel-icons.svg`. Active = blue (`#1368E8` light, `#7DB1FF` dark) with a 3px blue top bar. From 768px wide the bar is 520px wide and centred like the sheet.
- SOS: `#sos-fab` is a red `#C62828` pill, 44px, top right under the header. It is the only floating thing. The map expand button is hidden (the sheet fold button stays).
- Sheet: flat surface, at most 60% of the screen height (`min(60vh, 100vh - 204px)`), `bottom` is the tab bar height, inner view scrolls. The sheet inside (gold gradient buttons, old chips) is NOT redrawn yet: R2 Book.
- Offline: `#r1-offline` strip under the header (role=status, 14px). Amharic is a DRAFT.
- Test setup note: the mock has no Google Maps key, so the bundle never opens the Book view; the browser test calls `switchRideTab('book')` first.
- NOT done: the locate-me map button (R2), Amharic check by a native speaker, Syne / JetBrains Mono imports in `ride-bundle.css` still load (the frame does not use them).

## Brand colours C1: server (merged #1210, 13 Dec 2026)

Dagi asked that the admin can change the system colours. Plan: C1 server (this PR), C2 admin Colours panel, C3 apps use the colours.
- Four slots, each with a light and a dark value: `primary` (main button + money, default gold), `accent` (Ride blue, links, selected), `good` (green), `nav` (navy menus/headers). SOS red, error red, text and page colours are NOT changeable.
- Stored in `app_hub_settings` as `brand_<slot>_l` / `brand_<slot>_d` (`#RRGGBB`). A value equal to the default is deleted, so an untouched system has no rows.
- `api/lib/brand_colors.php`: validation + contrast checks (button words 4.5, accent/good fill 3:1 on the screen colour, nav 7:1 with white) and the derived CSS variables. Only slots that differ from the default are sent.
- Actions (routed in `boot.php`, controller `BrandColorsController.php`): `get_brand_colors` (public; `custom`, `version`, `slots`, `vars.light`, `vars.dark`), `admin_brand_colors_check` (settings.view, saves nothing), `admin_brand_colors_save` and `admin_brand_colors_reset` (settings.manage, staff log).
- Variables sent: `--brand-primary`, `--brand-primary-hover`, `--brand-on-primary`, `--brand-primary-soft`, `--brand-primary-ink`, `--brand-accent`, `--brand-accent-text`, `--brand-accent-soft`, `--brand-good`, `--brand-good-text`, `--brand-good-soft`, `--brand-nav`, plus the old token names (`--primary`, `--blue-500`, `--ok`, `--nav-bg`, ...).
- C3 rule: write `var(--brand-accent, #1F7BFF)` with the old hex as fallback, so a failed load looks exactly as today.
- Tests: `tests/ci/check_brand_colors.py` (in CI), `tests/brand_colors_smoke.py` (in `run_integration.sh`, 24 checks fail on the old code).

## Brand colours C2: admin Colours panel (merged #1211, 13 Dec 2026)

- `delivery/js/admin-colours.js` (new, v1) adds a Colours block on top of Admin > Branding (host `#brand-colours`, made before `#brand-pro`; wraps `loadBrandingPanel`). Loaded in `admin.html` after `admin-branding-pro.js`.
- Per slot: label, hint, light + dark colour picker and #RRGGBB box (44px tall). Typing or picking calls `admin_brand_colors_check` after 300 ms; the preview (light and dark mini screens) uses the CSS variables the server returns, so what the admin sees is what the apps get.
- Warnings are the server's plain sentences (role=alert); Save is off while there is a warning or nothing changed. Save and Reset call the server, Reset asks first. Load error shows Try again.
- Tests: `tests/ci/check_admin_colours.py` (in CI), `tests/ui_admin_colours.js` (run by hand, real API + database, needs the two-step rule off; 61 checks at 360/390/430/1280, light and dark).
- Preview colours need `!important` because admin css forces card backgrounds and text colours.
- Next: C3, the apps use the colours.

## Brand colours C3: Ride uses the colours (merged #1212, 13 Dec 2026)

- `delivery/js/etel-colors.js` (new, shared by every app): draws the saved answer from localStorage at once, fetches `get_brand_colors` (URL from the script's own address: `../api/boot.php`), keeps the new answer, refetches when the tab shows again. If the server is down nothing changes. Only `--names` and `#RRGGBB` values are accepted.
- Light vars are set on `html:not([data-etel-theme="dark"]):not([data-theme="dark"]):not(.dark-theme)`, dark vars on `html[data-etel-theme="dark"],[data-theme="dark"],.dark-theme`, so a light-only change never leaks into dark.
- `html[data-brand-primary]` and `html[data-brand-accent]` exist only while that colour is changed. `css/ride-colors.css` uses `data-brand-primary` to recolour the old gold main buttons (`.ride-book-btn`, `button.btn-primary`); on the ETEL colours it does nothing.
- Ride: `ride-frame.css` (v2) `--rf-blue` / `--rf-blueT` read `--brand-accent` / `--brand-accent-text` with the old hex as fallback; `ride-book-simple.js` (v4) More options link the same way. Script is in the head of `ride/index.html` after `ride-theme.js`.
- Rule for every new Ride screen (R2+): `var(--brand-accent,#1F7BFF)`, `var(--brand-primary,#F6C22B)`, `var(--brand-on-primary,#061230)`, `var(--brand-good-text,#0F7552)` with the old colour as fallback.
- Not done: the other apps (Driver, Courier, Customer, Service Giver, Admin) still need the one script line. SOS red, error red, text and page colours stay fixed.
- Tests: `tests/ci/check_ride_colors.py` (in CI), `tests/ui_ride_colors.js` (17 checks, needs the PHP test server; 9 fail on old code). R0 214/214 and R1 678/678 still pass. `check_ride_r0.py` / `check_ride_r1.py` updated for the new versions and the `var(...)` form.

## Ride R2: Book screen (merged #1214, 13 Dec 2026)

Pictures 1 (English) and 5 (Amharic). Built as a layer on the existing Book step 1; every old control stays in the page and still does the work.
- `css/ride-book.css` (v1) and `js/ride-book.js` (v1), loaded after `ride-book-simple.js`.
- Title 24px, one address card (pickup = blue ring, Where to? = navy square + search icon, 44px locate button), chips row, quiet "More options", one flat gold button.
- Chips click the existing controls: Quick zones -> `#qz-toggle-btn`, Group -> `#etel-group-btn`, Package -> the `delivery.etel.et` link, Later -> `#etel-schedule-btn`, Promo code -> `#rp-open`. A chip is hidden when its control does not exist.
- Pickup as a place name: no server work. `get_area_places` (public, quick zones of the city) is loaded once per city; `window.setPickup` is wrapped; within 400 m of a zone the label "Near <zone>" shows above the address (Amharic name in Amharic). The text in `#pickup-input` is never changed. Typing in the pickup box hides the label.
- "Who rides?" (`#rfo-box`) is hidden on step 1 and shows on step 2 (picture 2). "More options" stays so Offer your price is still reachable until R3 moves it.
- Not built: the Home chip of the picture. There is no saved home place today; it would be a new feature (saved places on the phone or in the account). Needs Dagi's go.
- The mock has no Google Maps key, so tests call `switchRideTab('book')` first (see R1).
- Tests: `tests/ci/check_ride_r2.py` (in CI), `tests/ui_ride_r2.js` (492 checks). R0 214, R1 678, early tap 6, light default 19, ride colours 17 still pass.
- Amharic chip words are a DRAFT for a native speaker.

## Brand colours C4: every app loads the colours (draft PR, 13 Dec 2026)

- `js/etel-colors.js` (v2) is loaded first in the head of Admin, Customer, Service Giver, Driver, Courier and Ride (guard: `tests/ci/check_colors_apps.py`).
- v2: `html[data-brand-mode="light|dark"]` follows html or body (`data-etel-theme`, `data-theme`, class `dark-theme`) with a MutationObserver. Light vars are on `html[data-brand-mode="light"]`, dark vars on `html[data-brand-mode="dark"]`. This fixes the case of `body.dark-theme` (Courier, Admin) where a light colour could leak into dark.
- What changes on screen now: Ride (C3) and Admin (it already reads `--primary`, `--blue-500`, `--nav-bg` from `etel-tokens.css`). The other four apps keep their own old colours until their Phase 2 step uses `var(--brand-*, old hex)`.
- Do not map the old `--gold` variables to the brand colour: gold is also used as text on dark, and the server only checks the button text, not gold text.
- Tests: `tests/ui_colors_apps.js` (33 checks, real API; 19 fail on old code). `tests/ui_ride_colors.js` still 17/17.

## Ride R3: Choose vehicle, Offer your price, Ride for someone else (merged #1215, 13 Dec 2026)

Pictures 2, 12 and 11. No server change. Built as a layer on Book step 2; every old control stays in the page and still does the work.
- New: `css/ride-choose.css` (v1), `js/ride-choose.js` (v3), `js/ride-sheet.js` (v1, `window.EtelSheet`).
- Step 2 shows: round Back button, route line (tap = back to step 1), "For me / For someone else", three vehicle rows (Bajaj, Qute, Car) with price, minutes away and tag, a "+ Moto, EV Bajaj, Minibus" link, one pay line (Change opens the old pay options, Offer your price opens the sheet), "Book for later", and one sticky gold Request button.
- The Request button replaces the slide: a tap calls the same `window.bookRide()`. Two quick taps send one booking (4 s guard). The price on it is the offer, else the real server fare of the chosen vehicle (`data-fare`, set by `ride-vehicle-list.js` v8).
- Offer your price (`ride-offer-price.js` v2): a sheet with a stepper (step 5), the allowed range from `ride_offer_bounds`, a warning (lower = may take longer), loading, error (Try again) and offline states, and "Use the usual price". `window.EtelOffer` and the `etel:offer` event. The "offers from drivers" part of the searching screen is unchanged (R5).
- Ride for someone else (`ride-for-other.js` v2): the sheet asks name (required) and phone (7-15 digits). Booking still sends `for_name` and `for_phone`; the driver sees them.
- NOT built: "Almaz gets an SMS with the driver, the plate and her own trip PIN". The server sends no SMS today (`api/lib/ride_for_other.php` only saves the name and phone). The screen says "You pay and keep the receipt. The driver sees this name and phone." The SMS is a new feature and needs Dagi's go (`api/lib/sms_send.php` exists).
- What moved out of More options: Offer your price. Old inline boxes (`#rop-box`, the old `#rfo-form`) are no longer drawn; the hand tests `tests/ui_ride_for_other.js` and `tests/ui_ride_book_simple.js` still describe the old inline UI.
- The mock has no Google Maps key (route on the map not tested). Amounts stay "ETB" in Amharic on the vehicle rows and the Request button (marked data-no-i18n).
- Tests: `tests/ci/check_ride_r3.py` (in CI), `tests/ui_ride_r3.js` (1116 checks, 3 widths x light/dark x English/Amharic). All 170 CI python checks pass.
- Amharic words are a DRAFT for a native speaker.

## Ride R4: No driver near you (merged #1217, 13 Dec 2026)

Picture 3. No server change. A layer on Book step 2; the normal step 2 is untouched.
- New `css/ride-nodriver.css` (v1) and `js/ride-nodriver.js` (v1), after `ride-choose.js`. Sets `html[data-r4="none"]` only when EVERY vehicle chip has `vtype-chip-disabled` (ride.js sets it from `driver_availability`). An empty or failed vehicle list is not "no driver".
- In that state: warm banner (role=status) "No driver near you right now", the three rows stay (grey, "No driver now", prices stay so the rider can plan), no Request button, no pay line, no "Who rides", no estimate note. "Book for later" (the old `#etel-schedule-btn`) is the one gold 52px button. "Check again" (44px) asks the server now and says "Still no driver near you" or "A driver is online now. Updating the screen...". The app's own 20 s refresh then draws the normal screen.
- `ride-vehicle-list.js` v9 offers `window.EtelVehicleInfo.check()` (one `ride_get_vehicle_types` call). Reason: `loadVehicleTypeChips` lives inside the minified bundle (`js/releases/ride/v16`) and cannot be called from outside; changing the bundle means a new release.
- NOT built: "Notify me when a driver is free" (new feature, needs server work and Dagi's go) and "Most drivers start at 6:00" from the picture (the server has no such data; the banner says only what is true).
- Tests: `tests/ci/check_ride_r4.py` (in CI), `tests/ui_ride_r4.js` (260 checks, 3 widths x light/dark x English/Amharic; fails on old code). R3 1116, R2 492, R1 678, R0 214, early tap 6, light default 19 still pass.
- Amharic words are a DRAFT for a native speaker.
## Ride: SMS to the person who rides (merged #1216, 13 Dec 2026)

Dagi said "go" to the SMS that picture 11 promises.
- Server: `api/lib/ride_sms_other.php`. After a driver accepts (`driver_accept_ride`) or the rider accepts a price offer (`ride_counter_accept`), if the ride has `for_name` AND `for_phone`, ONE text goes to that phone: "ETEL Ride: <booker> booked a ride for you. Driver <first name>, <colour make> <plate>. Your trip PIN is <pin>. Tell it to the driver to start."
- The PIN is the same one the driver must type (`etel_ride_pin`). It is left out when the trip PIN is off, the trip is PIN-exempt, or it is a street hail.
- Sent after the answer has gone to the driver (`fastcgi_finish_request` / `litespeed_finish_request`), so a slow SMS service never slows accepting. Best effort: it never throws and never blocks.
- Table `ride_other_sms` (made on first use): one row per ride (so one text per ride), `phone_hash` (sha1 of the number, no number stored), `status` off / sent / failed. A phone gets at most 3 texts in 24 hours. Nothing is logged with the phone or the text.
- English ASCII only on purpose: a Unicode (Amharic) text is split into many parts and costs more.
- With no SMS service set up the status is `off` and the ride works as before. On the live site `SMSET_API_KEY` or `AT_API_KEY` in `api/.env` must be set (the same service that sends login codes).
- Ride app: the sheet note in `ride-for-other.js` v3 now says they get a text (Amharic is a draft); sw etel-v396.
- Not built: an admin screen for `ride_other_sms`; an Amharic text.
- Tests: `tests/ride_sms_other_test.php` (CI), `tests/ride_sms_other_smoke.py` (in `run_integration.sh`; 2 checks fail on old code), `tests/ci/check_ride_sms_other.py`, `tests/ui_ride_r3.js` (1116). Checked by hand once against a fake SMS service: the text had the PIN and one row said `sent`. Not tested: a real SMS provider.

## Ride: Notify me when a driver is free (merged #1218, 13 Dec 2026)

Picture 3, the gold button on the no-driver screen. NEW server feature (Dagi said go).
- Table `ride_notify_me` (created on first use: user_id, pickup_lat/lng, lang, status open/sent/cancelled/skipped, expires_at = 2 hours, sent_at, push_ok). In the reset wipe list. Code in `api/lib/ride_notify.php` (ASCII; pure parts `etel_ride_notify_near/_radius/_text`).
- Actions (RideController + boot.php list): `ride_notify_me` (rate limit 12/hour; one open request per rider, a new one replaces the old; 409 if the rider already has a trip), `ride_notify_cancel`, `ride_notify_status`.
- `driver_go_online` calls `etel_ride_notify_later` AFTER the answer is sent: every open, unexpired request near the driver (pricing rule `ride_notify_radius_km`, default 8 km; a request with no place hears about any driver) is claimed with `UPDATE ... WHERE status='open'` (so ONE push) and gets "A driver is free now" (Amharic if the rider uses Amharic), url /delivery/ride/. A rider who got a trip meanwhile is skipped. Never throws, never slows going online.
- Ride app: `ride-nodriver.js` v2 / `ride-nodriver.css` v2. Notify = the one gold button (bell icon); "Book for later" is outlined under it. The rider app never subscribed to push before: tap = ask permission, subscribe (`get_vapid_public_key` + `save_push_subscription`), then `ride_notify_me`. Cannot get alerts / blocked / offline / error / busy each say so and save nothing. After saving: green "We will tell you when a driver is free" card with Cancel; restored on a new visit with `ride_notify_status`. The page test replaces `window.EtelNotifyPush.ensure`.
- Honest limit: nothing arrives unless the live server has VAPID keys (the driver and courier pushes already need them) and the phone allowed notifications. Real push was NOT tested (no real phone or push service here).
- Tests: `tests/ride_notify_test.php` (CI), `tests/ride_notify_smoke.py` (in `run_integration.sh`; 11 checks fail on old code), `tests/ci/check_ride_notify.py`, `tests/ui_ride_r4.js` (updated). Amharic words are a DRAFT.

## Ride R5: Finding your driver / Driver on the way / On the trip (draft PR, 14 Dec 2026)

Pictures 6, 4, 7. No server change. Additive layer: `css/ride-trip.css` (v1) and `js/ride-trip.js` (v1), after `ride-nodriver.js`. Sets `html[data-r5="search|ride|trip"]` only while a search or a trip is on screen (a ride with `RIDE.activeRideData`); "No Active Ride" is untouched.
- The layer reads what the app already knows (`RIDE.activeRideData`, `#searching-timer`, `#searching-fare`, `RIDE.selectedPayment`, the PIN of `ride-pin.js`) and draws ONE card in `#view-searching` (`#r5-s`) and in `#view-active` (`#r5-a`). The old nodes stay in the page (the bundle keeps writing to them) and are hidden by CSS only while `data-r5` is set. `#rop-offers` (offers from drivers) is NOT hidden. The floating PIN card of `ride-pin.js` is hidden; the PIN shows as 4 boxes in the sheet.
- Searching: "Finding your Bajaj", "Asking drivers near you . 0:24", a time-based progress bar (full at 90 s, it is a clock, not a promise), safety tip, the two addresses, "Cash . ETB 305" gold chip, "Cancel, no fee" (true: the server never charges a cancel fee, see RideController ~line 1880).
- Driver on the way (`accepted`): "Tesfaye is about N min away" (estimate: straight line from the driver x1.3 at 20 km/h), "Meet at <pickup>", driver row (photo or initials, name, rating, car, plate pill), PIN boxes, Call / Message / Share trip, Cash chip, red "Cancel ride", links "Report a problem" and "Route so far".
- On the trip (`in_progress`): "Arriving at H:MM" and "<drop-off> . ~N min . ~K km left" (same estimate, shown with ~); an open trip shows "Open trip . X km so far"; Share trip / Safety (`EtelSafety.open`) / Message; Cash chip + "quote"; "Report a problem" right; Cancel ride and Route so far below.
- Every button calls the function the old button called (`callDriver`, `RideChat.open`, the Share button `#etel-share-trip-btn`, `EtelSafety`, `showRideIssues`, `showRoutePath`, `showCancelReasons`, `openDriverModal`). Wait box, fare breakdown, offline note and the battery tip stay (restyled, no emoji).
- NOT built (needs server work and Dagi's go): "Change drop-off" and the warning "if the route changes the price" of picture 7 (single rides have no change-drop action; only group trips do). The map parts of the pictures (driver dots while asking, route line, driver pin) were NOT touched: the page has no Google Maps key here, so they could not be checked.
- Tests: `tests/ci/check_ride_r5.py` (in CI), `tests/ui_ride_r5.js` (768 checks, 3 widths x light/dark x English/Amharic; fails on old code). R4 405, R3 1116, R2 492, R1 678, R0 214, early tap 6, light default 19 still pass. Amharic words are a DRAFT.

## Ringtone for Driver and Courier requests (draft PR, 14 Dec 2026)
- Dagi chose tone 3 "Hawassa Lake Bells" (4 soft bell notes, Tizita-style) for BOTH the Driver and the Courier new-request ring.
- `js/etel-ring-bells.js` (v1, no server change) is loaded before `release-loader.js` in `driver/index.html` and `courier/index.html`. It replaces only the ring SOUND: oscillators started from `_playRingBurst` (driver) or `_playCourierRingBurst` (courier) are muted and one bell melody is played on the same AudioContext. All other sounds are untouched. The release bundles were NOT changed (no new release).
- Switch back to the old beeps on one phone: `localStorage.setItem('etel_ring_tone','classic')`.
- Limits: Web Audio rings only while the app is open in the foreground (same as before). A setting in Admin to pick tones was NOT built. The sound was never heard here (no ears): please listen on a real phone.
- Tests: `tests/ci/check_ring_bells.py` (in CI), `tests/ui_ring_bells.js` (17 checks; fails on old code). sw etel-v400.

## Ride R6: Pay + rate + tip, and the Receipt (draft PR, 14 Dec 2026; pictures 8 and 9)
- No server change. `js/ride-pay.js` v1 + `css/ride-pay.css` v1 draw ONE card in `#view-arrived` (sets `html[data-r6]`): "You arrived at <drop-off>", "Pay [ETB 305] in cash", "Same as your quote.", "How was <driver>?" with 5 stars, quick reasons (Safe driving, Clean, On time, Friendly), "Add a tip (optional)" ETB 10 / 20 / 50 / Other, one gold "Done . ETB 305" button. The old nodes stay and are hidden by CSS; the fare parts box stays under the card.
- Done calls the OLD `confirmPayment(id,'cash')`. When the old code then shows the rating view, ride-pay.js sends the stars and the reasons with the old `setStar` + `submitRating` (comment = the chosen reasons), or `skipRating` when no stars were chosen (the old rating screen is no longer part of the flow), and opens the tip dialog. "Pay with EtelPay wallet" calls the old `openEtelPayWallet`; "Route driven" calls `showRoutePath`.
- The tip is NOT added to the cash fare (the picture adds it to the total): tips are paid by Chapa or bank transfer and Etel confirms them, so the button always shows the fare only and a note says the tip is sent after paying. `ride-tip.js` v3 exports `window.EtelRideTip.open(rideId, amount)` (amount preselected; "Other" opens the dialog with nothing chosen).
- Receipt (`ride-receipt.js` v6): flat light/dark card like picture 9: back + share icons, date . time . number, gold total chip, "Paid in cash to <driver> . <plate>", route box with the end time, fare rows (the server's own lines), "Total, ETB", Download PDF (the old print), Help with this trip (opens the old problem list), Copy, printer button when supported, Try again on error. English + Amharic (draft).
- NOT built (needs server work and Dagi's go): a Tip row in the receipt and a tip inside the total (the server receipt has no tip), start time of the trip, "Lost item" from the receipt (R10).
- Tests: `tests/ci/check_ride_r6.py` (in CI), `tests/ui_ride_r6.js` (466 checks, 3 widths x light/dark x English/Amharic; fails on old code). sw etel-v401.

## Ride R7: History (draft PR, 14 Dec 2026; picture 10)
- No server change. `js/ride-history.js` v1 + `css/ride-history.css` v1 draw ONE flat list in `#view-history` (sets `html[data-r7]`) from `window._rideHistoryCache` (written by the old history code); the old list and title stay in the page, hidden by CSS.
- Row: "Pickup > Drop" (place names cut at the first comma), date + time in Addis Ababa time (Today / Yesterday / "10 Dec 08:05"), gold price chip with green text (ETB), Done (green) / Cancelled (red). A cancelled trip shows "Not charged" instead of a price (the server already reports it as not charged; the picture shows a price there, which would confuse riders).
- Filter chip All / Done / Cancelled (radio list, Escape closes). Tap a done trip = the Receipt (`EtelReceipt.open`, R6); tap a cancelled trip = the old detail window (`showRideDetail`). The old detail window for done trips is no longer opened from the list (the receipt has driver, plate, route, fare).
- "Book <drop-off> again": sets the drop-off with the old `setDropoff` and opens Book (pickup stays "where you are"). Coordinates come from the row (`dropoff_lat` / `dropoff_lng`, if the server ever sends them) or from the places this phone remembers (`etel_ride_recent`); no coordinates = no button. NOT built (server work, needs go): add pickup/drop coordinates to `ride_history` so the button works for every trip, and rebook with the same pickup.
- States: loading (status line + placeholders), empty ("No trips yet" + Book a ride), error (Try again, calls `switchRideTab('history')`), offline note. The state is read from the history request itself (the old messages are translated).
- Tests: `tests/ci/check_ride_r7.py` (in CI), `tests/ui_ride_r7.js` (292 checks, 3 widths x light/dark x English/Amharic; fails on old code). sw etel-v402.


## Ride History coordinates (draft PR, 14 Dec 2026; follow-up of R7)
- Server change, one file: `api/controllers/RideController.php`, action `ride_history`. The SELECT now also returns `pickup_lat, pickup_lng, dropoff_lat, dropoff_lng` for the rider's own last 30 completed/cancelled trips (NULL if a trip has none). Nothing else changed: a cancelled trip is still fare 0 and `not_charged`; a rider never sees another rider's trips.
- Why: R7 "Book <drop-off> again" needs the drop-off coordinates. Before, it only worked for places saved on the phone. Now it works for every trip that has coordinates; with NULL coordinates the button stays hidden.
- No client file changed (`js/ride-history.js` already reads `dropoff_lat` / `dropoff_lng`), so the service-worker cache stays etel-v402.
- Tests: `tests/ride_history_coords_smoke.py` (runs in `run_integration.sh`; fails on the old code, passes on the new), `tests/ui_ride_r7.js` (2 new checks).

## Ride R8: Street Hail by driver code (draft PR, 14 Dec 2026; picture 13)
- Server (new, 2 files + 1 route): `api/lib/ride_hail_link.php`, `api/controllers/RideHailController.php`, routed in `api/boot.php`. New column `ride_drivers.hail_code` (VARCHAR(8), unique) is added on first use by the code itself (no migration to run).
- `driver_hail_code`: a verified driver gets a short code (4 characters from an alphabet without 0, 1, I, L, O; e.g. 3B45), made once and kept. Answer also holds the sticker link `https://ride.etel.et/?hail=CODE`.
- `ride_hail_link {code, km?, lat, lng}`: a rider links a trip with the driver who owns the code. The ride is the same one the driver's old Street Hail makes (cash, status accepted, open meter when km is 0). Safety: driver online, verified, free and seen in the last 3 minutes; the rider must be within 400 m of the driver's last position; no open trip for the rider; the driver's commission-debt limit; service area; wrong codes are counted (8 an hour, then 429) and every try is counted (30 an hour). The driver gets a push and can cancel like any trip.
- KEPT: the driver can still link a rider by phone number or Etel Code (`driver_hail_customer`, untouched; the rider screen says so and a trip the driver makes opens by itself: the app's own `my_active_ride` check already does that, so this layer adds no polling). The open meter by km stays: "Book a ride instead" calls the old `setManualKm` with the picked km, then opens Book.
- Rider app: `js/ride-hail.js` v1 + `css/ride-hail.css` v1 (html[data-r8]); picture 13: title, scan box, "or", Driver code box, "No drop-off yet? Pick a distance" chips 2/5/10 km (5 picked, tap again = none), gold "Link this trip". Camera: `BarcodeDetector` where the phone has it, else `js/jsQR.js` (loaded only then); camera denied or missing = a message to type the code; the stream is stopped on close, Escape and after a scan. A scanned or typed code links straight away. Sticker link opens the screen with the code typed (kept in sessionStorage until the rider is signed in).
- Driver app: `js/driver-hail-code.js` v1 + `css/driver-hail-code.css` v1: "Your driver code" card (code, QR, Copy code, Share link) on Home above the Street Hail button. Hidden for a driver who is not verified.
- NOT built (needs Dagi's go): printed driver stickers from Admin; Admin list of driver codes; a way to change a code. Amharic text is a DRAFT.
- Tests: `tests/ride_hail_link_smoke.py` (21 checks, fails on old code), `tests/ui_ride_r8.js`, `tests/ui_driver_hail_code.js` (96), `tests/ci/check_ride_r8.py` (in CI). sw etel-v403.

## Ride R9: Menu and account (draft PR, 14 Dec 2026; picture 14)
- Screen only. NO server change, NO bundle change. New `js/ride-menu.js` v1 + `css/ride-menu.css` v1 (html[data-r9], set only while the profile sheet `#my-profile-modal-bg` is open). The old sheet stays in the page and is hidden by CSS; every new row presses the OLD row, so no old function changed.
- Picture 14: back button + title, avatar with initials, name, masked phone (0911 ... 218), small trips / spent / rating line (only parts above zero), ETEL Pay line, then six flat rows with line icons: Saved places, Safety, Promo codes (only when the app has built that row), Invite friends, Settings, Help and support, then "More" and Log out.
- "More" (collapsed, `aria-expanded`) lists EVERY other old row, so no feature is lost: History, Favorite routes, Messages, Two-step sign-in, Payment security, Receipt printer, Display size, Tip your driver, Become a driver, Refresh, ETEL apps, Dark or light screen, Download the app, Fix app not updating.
- NOT as the picture: the picture shows an ETEL Pay balance chip. The rider app has no balance call (the balance needs the Etel Pay PIN), so the line shows "Open wallet" instead of an invented number. Needs Dagi's go if a balance is wanted.
- The Help row sub text does not mention Lost item yet; R10 (Lost item) will add it.
- Tests: `tests/ui_ride_r9.js` (360/390/430, light and dark, EN and AM), `tests/ci/check_ride_r9.py` (in CI). sw etel-v404. Amharic text is a DRAFT.


## Driver app (delivery/driver): APPROVED look, build plan (14 Dec 2026)

Pictures (approved by Dagi): `docs/phase2-mockups/driver-1.webp` (screens 1-6) and `driver-2.webp`
(screens 7-12). Source: `docs/phase2-mockups/driver/index.html` (`?set=1` or `?set=2`; serve the repo
root with `python3 -m http.server`). Design notes only, never uploaded.

Colours: blue = map route, active tab, links (same as Ride); gold = the ONE main button + money; green =
Online; red = SOS and "cash trips paused" only. Font Outfit + Noto Sans Ethiopic only.

Screens: 1 Home offline (big map with busy-area hexagons, Earned today, Trips / Online / Rating, "You owe
Etel" bar, gold Go online), 2 Online waiting (green Online, driver code card, Busy areas and Post a group
trip chips, quiet Go offline), 3 New ride request (countdown ring, fare, "you keep", Rider offer tag,
Counter-offer link, To pickup / Trip / Time, rider name + rating, Decline / gold Accept), 4 Going to
pickup (dark; next-turn banner, Open in Maps, Call / Message / Cancel, gold I have arrived), 5 Start with
the trip PIN (4 boxes, number pad, waiting time), 6 Home in Amharic, 7 On the trip (meter, End trip),
8 Collect cash + rate rider, 9 Money (week bars, debt, Cash out, Weekly statement, Fuel log),
10 Offers (was "Pull": special trips + group trips), 11 Profile + documents (end dates, Soon / Missing),
12 Over the cash limit.

Problems seen in the current app (local test, 14 Dec 2026; fix first, PR D0):
- 6-7 floating buttons (grid, SOS, 2 gold, moon, expand) overlap each other and cover "Post a trip on my way".
- Fonts Sora, Syne, JetBrains Mono besides Outfit; 6-7 emoji; 8 gradients; 17 texts under 13px.
- The debt is hidden: a driver who owes ETB 180 sees "ETB 0 available". `js/driver-debt-note.js` shows
  a bar only from 80% of the limit. The new look shows "You owe Etel ETB X / limit" ALWAYS on Home and Money
  (same server action `driver_get_debt`, helpers in `api/lib/ride_debt.php`).
- The fee percent is shown: Earnings lists "Platform fee (5%)" and "Net earnings (95%)", and the weekly
  statement says "Etel's 5% commission" (`driver-fee-label.js`, `driver-statement.js`, `driver-i18n.js`,
  `driver/index.html`). Dagi's decision 14 Dec 2026: NO percent anywhere in the driver app; show
  "You keep ETB X" and "You owe Etel ETB X" only.
- City pill "HAWASSA" crowds the title and the EN button; offline / online state is small; the group-trip
  card shows on Home while offline; "Pull" tab name unclear; Profile shows "bajaj" lowercase and emoji icons.

Order, one draft PR each:
- D0 bugs: fees without percent, debt always visible, fonts, emoji, gradients, text >= 13px, vehicle name case.
- D1 frame: header pills (logo + status dot, city, language, menu), tabs Home / Offers / Money / Chats /
  Profile ("Pull" renamed Offers), floating buttons moved into the menu (refresh, ETEL apps, dark/light,
  map expand), SOS floats only during a trip, offline notice.
- D2 Home offline + online (1, 2, 6): busy areas from `driver_get_demand`, driver code from
  `driver-hail-code.js`, group trip from `driver-group.js` (chip, not a card).
- D3 New request (3): keep the existing timer and `driver-counter.js` counter-offer; Decline / Accept.
- D4 To pickup + trip PIN (4, 5): `driver-nav-choice.js` for Open in Maps; PIN pad only when the
  `ride_pin_required` rule is on; waiting time from `driver-meter-fix.js` / `driver-waiting.js`.
- D5 On the trip + collect cash + rate (7, 8): `driver-tips.js`, `driver-rate-rider.js`,
  `driver-trip-breakdown.js` (no percent).
- D6 Money (9): `driver_get_kpi_summary`, `driver_get_earnings_for_date`, cash out, top up, statement, fuel log.
- D7 Offers (10): `driver-pull.js` (`driver_get_pull_requests`) + group trips in one list.
- D8 Profile + documents (11): compliance status and end dates (warn 30 days before, only if the end date
  is stored; otherwise show OK / Missing only), vehicle pictures, extra job, referral.
- D9 Over the cash limit (12): the existing gate (`etel_ride_debt_gate`); pay with the existing top-up
  ways. ETEL Pay trips still come.
- D10 not drawn, same look: Street Hail QR full view, Chats, waiting for approval / Fix my documents, menu.

Keep every feature that exists today (announcements, promo note, extra job, decline sync, premium map,
vehicle pictures, ringtone, beacon ping). Nothing new on the server unless a screen cannot work without it;
then ask Dagi first.

## Driver D0: live bugs (draft PR, 14 Dec 2026)

- READ THIS: the driver bundle that drivers really run is `js/releases/driver/v27/` (the loader asks `get_patch_info`). Editing `js/driver.js` or `js/driver-bundle.js` changes nothing live. So D0 and later steps use own files that `driver/index.html` loads directly (`css/driver-d0.css`, `js/driver-d0.js`, ...). A bundle release (v28) is only needed if a step cannot work without it: ask Dagi first.
- `js/driver-d0.js` cleans what the bundle writes at run time: emoji become icons from `img/etel-icons.svg` (map by code point, default `i-dot`), gradients become one flat colour, font sizes under 13px become 13px, Sora/Syne/JetBrains/Cormorant become Outfit, `bajaj` becomes `Bajaj`. It watches the page with a MutationObserver. `window.EtelDriverD0.clean()` runs it by hand.
- No fee percent: "Etel share" and "You keep" only (Earnings card, weekly statement, commission note, Etel money card text). `driver-fee-label.js` just empties the old span.
- "You owe Etel ETB X / limit" is always visible on Home (top of `#req-sheet`) and Money (top of `.money-page`), from `driver_get_debt`. D2 and D6 will move it into the final Home and Money layouts.
- Static CSS in `driver-bundle.css`, `driver.css`, `etel-driver-premium.css` and `driver/index.html` no longer has gradients, sizes under 13px or the three fonts.
- Dark is the default body in the driver app; light is `body.light-mode`. A colour rule for dark must not use `.dark-theme`.
- Tests: `tests/ci/check_driver_d0.py`, `tests/ui_driver_d0.js` (run it with `ETEL_ROOT=<old checkout>` to prove it fails on old code), `ui_driver_debt_note.js`, `ui_driver_fee_label.js`.
- Not tested: a real phone, the live site, the Amharic words (draft). Floating buttons are still there (D1).

## Ride R10: I lost something + a tip row in the receipt (draft PR, 14 Dec 2026; picture 15)
- Server (new, 1 file + 1 route + 1 small edit): `api/controllers/RideLostController.php` (routed in `api/boot.php`), action `ride_lost_item {ride_id, kind, note?}`. Only the rider of a COMPLETED trip that ended in the last 7 days; kind is phone / bag / wallet / keys / other; note up to 300 letters; one report per trip (`ride_lost_items`, created on first use, unique ride_id); 10 tries a day. It saves the report AND sends the driver a normal trip message ("Lost item: Phone. <note> Please reply here if you found it.") plus a push, so the driver answers in the trip chat that already exists and the rider reads the answer in Messages. Refusals carry `reason`: `not_completed`, `too_old`, `already_sent`.
- `ride_receipt` now also returns `tip: {etb, status}` (pending or approved only; rejected = none; from `ride_tips`). It is NOT added to the total.
- Rider app: `js/ride-lost.js` v1 + `css/ride-lost.css` v1 (html[data-r10]): picture 15: back + "I lost something", trip card (newest finished trip with a driver in the last 7 days, "Change trip" when there are more), "What did you leave?" chips, "Tell us more" box, blue info box, gold "Send to the driver"; states: loading, empty, error (Try again), offline, sent (green, "Open Messages"), refused. Entry points: Help row of the R9 menu (it now opens Lost item / Report a problem / Contact support), and an "I lost something" button in the receipt.
- NOT as the picture: the picture says "You can also call him for 24 hours; your number stays hidden". There is no masked calling in the system, so the box only promises what is true: we message the driver and the answer comes in Messages.
- Receipt (`js/ride-receipt.js` v7, shared with the driver app): a "Tip for the driver (waiting for Etel to confirm / sent to the driver)" row under the total with a line that it is paid on its own. The printable A4 receipt and the printer receipt do not show the tip yet.
- NOT built: an Admin list of lost-item reports (they are in table `ride_lost_items`); sticker/other steps stay in the plan. Amharic is a DRAFT.
- Tests: `tests/ride_lost_item_smoke.py` (fails on the old code), `tests/ui_ride_r10.js`, `tests/ci/check_ride_r10.py` (in CI). sw etel-v405. The R9 menu files went to v2 (Help sub-rows).


## Ride R11: "Change drop-off" with a price warning + a saved Home place (draft PR, 14 Dec 2026; picture 7)
- Server (new, 1 file + 1 route): `api/controllers/RideChangeDropController.php` (routed in `api/boot.php`), action `ride_change_dropoff {ride_id, dropoff_lat, dropoff_lng, dropoff_addr?, route_km?, confirm?, expect_fare?}`. Only the rider of a trip that is accepted or in progress, on a cash trip with a fixed fare. Without `confirm` it is a PREVIEW: it returns old fare, new fare, the difference and the distance, and saves nothing. With `confirm` and `expect_fare` equal to the new fare it saves the new place, distance and fare and sends the driver a push. If the price moved meanwhile it answers 409 `price_moved` with the new numbers, so the rider never pays a price they did not see. Refusals carry `reason`: wrong_state, open_meter, agreed_price, not_cash, too_close, too_far, or the service-area reason. 30 tries per 10 minutes.
- Rider app: `js/ride-drop.js` v1 + `css/ride-drop.css` v1 (html[data-r11], `window.etelChangeDrop()`): "Now going to ...", "Where to instead?", search (only when Google Places is loaded), Home first, then recent places; after a pick: amber "This changes the price" card (Was / New price / difference), gold "Change drop-off, ETB y", "Keep my drop-off", tick box "Save this place as Home"; done, price-moved, refused, offline and error states. The entry is the "Change drop-off" link on the active trip card (`js/ride-trip.js` v2); it is hidden on an open meter trip, a card/wallet trip and an agreed-price trip.
- Home = the rider's saved address labelled "Home" WITH a position, saved through the existing `customer_add_address` / `customer_update_address`. No new table, no server change for Home.
- Honest limits: the picker does not send a road distance, so the preview price uses the straight line (shown as an estimate). The final charge still follows the real meter with the usual quote limit. Not tested: real Google Places, real push, a real phone, the live site. Amharic is a DRAFT.
- Tests: `tests/ride_change_dropoff_smoke.py` (prefixes 937/938), `tests/ui_ride_r11.js`, `tests/ci/check_ride_r11.py` (in CI); `tests/ui_ride_r5.js` updated (the trip card shows Change drop-off on the right; Report a problem moved under it). sw etel-v406.
- Next: printed driver stickers from Admin.

## Driver D1: frame (draft PR, 15 Dec 2026)

- Own files again (the release bundle is frozen): `css/driver-frame.css`, `js/driver-frame.js`. Phones only (under 900px); wide screens keep the side menu.
- Header pills: status (logo + dot + Offline/Online), city, language code, power-off (online only), menu. No bar. Only ONE language button shows (`#etel-lang-btn`); the old EN/AM toggle `#drv-lang-btn` is hidden (its job is done by the language sheet).
- Tabs: Home / Offers / Money / Chats / Profile. "Pull" is now "Offers" (`driver-pull.js` v2). The `data-page` values did not change, so `switchPage('requests'|'money'|...)` still works.
- Menu rows press the real buttons, which are only hidden by CSS: refresh, ETEL apps, theme, map expand, battery tip, help, Exit.
- SOS floats only during a trip (`DRV.activeRide`). If a later step knows the trip state better, set `html[data-d1-trip="1"]` from there.
- Do not move nodes in a MutationObserver callback without checking first (an endless loop made the page hang in the test).
- Tests: `tests/ci/check_driver_d1.py`, `tests/ui_driver_d1.js` (run with `ETEL_ROOT=<old checkout>` to see it fail on old code).
- Not tested: a real phone, the live site. Amharic words are a DRAFT.

## Driver D2: Home, offline and online (draft PR, 15 Dec 2026; pictures 1, 2, 6)

- Own files: `css/driver-home.css`, `js/driver-home.js`. Phones only. No server change.
- Offline: Earned today with the gold amount, Details, Trips / Online / Rating, the "You owe Etel" card, ONE gold button "Go online".
- Online: "Looking for trips", driver code, chips "Busy areas" and "Post a group trip", quiet "Go offline" (no gold button).
- While a request or a trip is open the block hides (D3 and D4/D5 take over).
- The debt card and the driver code card are moved into Home. The old slide control, stats strip, demand chip and the old empty box are hidden on phones.
- Not done: the "Busy now: Piassa, Tabor" pill. The demand API gives no area names, so that needs a new server feature (ask Dagi first). The Online hours cell shows "-" until the Money page has loaded its numbers.
- Tests: `tests/ci/check_driver_d2.py`, `tests/ui_driver_d2.js` (run with `ETEL_ROOT=<old checkout>` to see it fail on old code).
- Not tested: a real phone, the live site. Amharic words are a DRAFT. In Amharic the app writes "ETB" as the Amharic word for birr (existing behaviour; the picture keeps ETB).

## Driver D2 fixes + D3: New ride request (draft PR, 16 Dec 2026; picture 3)

- Fixes found on a real phone: (1) the EN button did nothing: the old `all:unset` rule gave `#etel-lang-btn` `pointer-events:none`, so taps hit the map. Fixed in `driver-frame.css` v3; the test now taps every header pill (`elementFromPoint`) and opens the language list. (2) The old "Waiting for ride request" strip is hidden on Home and while a request is open (`html[data-d2]`).
- D3 own files: `css/driver-request.css`, `js/driver-request.js`. Phones only. No server change.
- Card: ring with seconds, gold fare, "You keep ETB x", To pickup / Trip / Time (estimate, shown with ~), route, rider, Decline, ONE gold Accept (sticky above the tab bar). Counter-offer and group tag keep working (their bars stay inside the card).
- Not drawn: rider rating / trips and the Cash label (not in the nearby list), and a real trip time. Both need a server change: ask Dagi.
- Tests: `tests/ci/check_driver_d3.py`, `tests/ui_driver_d3.js` (run with `ETEL_ROOT=<old checkout>` to see it fail on old code).
- Not tested: a real phone, the live site. Amharic words are a DRAFT.


## Driver D4: To pickup and the trip PIN (draft PR, 16 Dec 2026; pictures 4 and 5)
- New `css/driver-trip.css` + `js/driver-trip.js`. No server change. Old pickup card is hidden, not deleted.
- Pickup: first name, place, km and min, Open in Maps, Call, Message, Cancel, one gold "I have arrived".
- PIN screen: 4 boxes, number pad, waiting clock, gold "Start trip" (sends `driver_start_ride` with the PIN). Wrong PIN clears the boxes. "Start without it" uses the old start path.
- Not built (needs your go, server work): "free until 3:00" waiting rule, turn-by-turn banner, night map.
- Amharic text is a DRAFT until a native speaker checks it.
- Not tested: a real phone, the live site, a real PIN from the live server.

## Driver language fix (draft PR, 16 Dec 2026)
- Problem: picking Oromo, Tigrinya or Somali showed English on the new driver screens. The picker worked; the new texts (tabs, Go online, request card, To pickup, PIN screen) were not in the dictionary table, so they stayed English.
- Fix: 29 new rows in `tools/i18n/strings.tsv` (English, Amharic, Oromo, Tigrinya, Somali), rebuilt with `build_langs.py` and `build_etelid_langs.py`. Names use `{t}` ("Pick up {t}"). sw `etel-v411`.
- Oromo, Tigrinya and Somali are BETA drafts until a native speaker checks them. Afar is still coming soon.
- Not translated yet: later screens (D5 and on) will add their own rows.

## App shell: language and permissions (draft PR, 16 Dec 2026)
- Language: in the APK the language button of the web page did nothing. The shell wrote English into the page at every load. Now only a change made in the shell itself is written. The web picker (Oromo, Tigrinya, Somali, Amharic) now stays.
- Permissions: the "Allow what ETEL needs" page now asks everyone for all of: camera, location, location all the time, notifications, display over other apps, no battery limits, auto-start. The owner can still switch it off in Admin > ETEL app > Features.
- SMS is not asked: Google Play restricts it and ETEL does not read SMS. Tell me if you need it for a feature.
- JavaScript only: reaches phones by the over-the-air update (preview channel) on the next app start. No new APK.
- Not tested: a real phone or the Expo build.

## Driver D5: On the trip and collect the fare, plus light contrast and a language fix (draft PR, 16 Dec 2026; pictures 7 and 8)
- New `css/driver-ontrip.css` + `js/driver-ontrip.js`. No server change. The old trip card is hidden, not deleted (the bundle keeps the meter, waiting clock and breakdown in it).
- On the trip: "To <place>", Time, Distance, Price now (gold), waiting row, fare details, route so far, Open in Maps, Call, Message, Cancel, one gold "End trip".
- Billed: "Collect ETB x cash" (or "Waiting for <name> to pay"), the trip price and "You keep". No percent anywhere.
- NOT built: the gold "Cash received" button of picture 8. The server has no driver step for it: the rider confirms the payment. Needs your go if you want a driver step (server work).
- Language fix: my earlier Home and pickup sheets blocked the Oromo, Tigrinya and Somali translator, so they stayed English. Fixed. 14 new rows in the dictionary table.
- Light contrast: an automatic check (`tests/ui_driver_contrast.js`) found weak text in light mode (Looking for trips, Pull trips title, verified badge, Invite, the "/ 500" part of the debt pill, the error toast, the launch bar) and, in dark, white text on gold (date pip, New badge, avatar). All fixed in `css/driver-contrast.css`. Rider and Admin apps are next (one PR each).
- Next: driver top-up ways (Etel Pay, Chapa, bank transfer, cash at an office or agent; admin chooses which the driver sees), then the map pin screen for rider and driver.
- Amharic and the other languages are DRAFTS. Not tested: a real phone, the live site.

## Driver top-up ways (draft PR, 16 Dec 2026)
- You asked: all four ways, and the admin controls them. Done: Admin, Ride Payments page, new card "Top-up ways for drivers" (on or off, plus a short text for each).
- Ways: Etel Pay, Card or mobile money (Chapa), Bank transfer, Cash at an Etel office or agent. The driver sees only the ways that are on.
- Chapa is added to the driver balance at once, after Chapa confirms the exact amount. Etel Pay, bank and cash wait for the admin to approve (Ride Payments, Top-ups).
- A way can be "on" but still hidden from drivers: Chapa needs its secret key, Bank needs an active bank account, Cash needs the office text. The card tells the admin why.
- Defaults before anyone saves: Etel Pay on, Bank on, Chapa off, Cash off. Nothing changes for drivers until the admin acts.
- Not tested: live Chapa, a real phone. Amharic, Oromo, Tigrinya and Somali words are DRAFTS.
- Next: the map pin screen (search box, move the map under a fixed pin) for rider and driver; then light-theme contrast for Rider and Admin.

## Map pin screen for rider and driver (draft PR, 18 Dec 2026)
- You asked: a map like the real Google Map to find a place and drop a pin. Done: one shared screen, a search box on top and the map moving under a fixed pin. The address shows under the pin and follows the map.
- Rider: a new round "Choose on map" button next to the pickup box and the drop-off box. Confirm fills the box and the fare works as before.
- Driver: the driver app had no place search. I added a "Find a place" chip on the Home sheet (when online). "Navigate here" opens the driver's normal maps choice. This is how I read your ask. Tell me if you wanted something else.
- Buttons: satellite view, my location, close. Outside the area we serve, Confirm is off and a line says so.
- No server change. Not tested: real Google Maps (the test uses a mock), a real phone. Amharic, Oromo, Tigrinya and Somali words are DRAFTS.
- Next: light-theme contrast for Rider, then Admin; then D6 Money.

## Rider light-theme contrast (draft PR, 18 Dec 2026)
- You said some colours are hard to see in the light theme. Rider part done (Driver was done before; Admin is next).
- Found and fixed: the pop-ups Report an Issue, My addresses, Add address, Invite friends, Settings, Favourite routes, Add favourite route, Messages and Contact support stayed dark boxes in light, with dark text. Now they are white with dark text and clear input borders.
- Also: unpicked rating stars were too faint (light and dark), and white text on the blue Submit Report button was too weak. Now flat deeper blue.
- An automatic check (`tests/ui_ride_contrast.js`) looks at every Rider screen and pop-up in light and dark. It found 12 problems before and none after.
- Not covered: the share page, the live map, a real phone. Next: Admin light contrast, then D6 Money.

## Admin colour contrast (draft PR, 18 Dec 2026)
- This finishes your light-theme contrast request: Driver, then Rider, now Admin.
- Fixed: the main gold button (pale text on a gold-to-brown gradient) is now flat gold with dark text; File Updater tabs and quick buttons; the Equity badge letter in dark; the numbered avatars; the red diagnostics badge; the Telebirr note; grey text that Admin scripts write into tables and notes.
- An automatic check (`tests/ui_admin_contrast.js`) looks at all 48 Admin pages, hidden parts and pop-ups, in light and dark. Old code: 25 problems. Now: 0.
- Not covered: table rows filled from real data (the check uses an empty test API), a real phone or screen. If you still see a hard-to-read colour, send me a screenshot and the page name.
- Next: D6 Money (driver app).

## Driver D6 Money (draft PR, 18 Dec 2026; picture 9)
- New top of the Money tab: "You keep this week" (amount, trips, online hours, tips) with a 7-day bar chart; today's bar is gold. Under it, "You owe Etel ETB X / limit" with Pay now (same as before).
- Five rows: Cash out, Weekly statement, Fuel log, Etel balance (top up), Your performance. Tap a row and the old card opens under it (one at a time). Nothing was removed: payout, top-up ways, fuel log, weekly statement and performance all still work. Trip history is still at the bottom.
- Cash out goes to your Etel Pay wallet (the picture said Telebirr or bank; the server does not do that, so the row says "ready for your Etel Pay wallet").
- No fee percent. No server change.
- Not tested: a real phone, real money data. Amharic, Oromo, Tigrinya and Somali words are DRAFTS.
- Next: D7 Offers.

## Driver sign-in 404 on ride.etel.et (19 Dec 2026)
- A signed-out driver on `ride.etel.et/driver/` saw 404 at `/driver/login.html`. Cause: the released driver bundle builds the sign-in address from the page address; without `/delivery/` it stays in `/driver/`.
- Fix: new small pages `delivery/driver/login.html` and `delivery/courier/login.html`. They send the person to the real `login.html` and keep `redirect` and `role`. After sign in the driver returns to `ride.etel.et/driver/`.
- No bundle, `.htaccess` or server change. Not tested on the live LiteSpeed rules.

## Driver redesign on a desktop screen (19 Dec 2026)
- On a desktop browser or the Windows app the new Home block showed as bare text. The Home, Money, request, trip and on-trip styles were phones-only, but the page code builds the blocks at every width.
- Fix: those styles now work at every width, and on wide screens the block is centred at 640px. The old desktop rail, header and map are not changed.
- Still old (not part of this fix): a sideways scrollbar at desktop width, and the rail labels clipped on a short window.
- Not tested: the real Windows app. Test: `tests/ui_driver_desktop.js`.

## D7 Offers (19 Dec 2026, picture 10)
- The Offers tab (was the Pull page) is one clear list: Special trips (VIP and special areas), Waiting far from you, Group trips. Each row: where to where, what it pays, how far. The old Pull list is still there but hidden.
- Tap a row: a sheet with every detail (pickup, drop-off, trip km, how far from you, how long it waited, passenger, staff note) and the one gold button "Take this trip" (the normal accept). Escape, Close and a tap outside close it.
- Group trips shows your own posted group trip (seats taken, leaves at, total fare). With none, a row "Post a group trip". Both open the group box on Home.
- Empty, error (Try again), no location and "taken by someone else" all have their own text.
- `driver-pull.js` v3 only gained the `etel:pull` event and `EtelPullRefresh`; nothing else changed. No server change, no fee percent.
- Not tested: a real phone, real offers, the live site. Amharic, Oromo, Tigrinya and Somali words are DRAFTS.
- Next: D8 Profile + documents.

## Ride app accent = GOLD (Dagi 20 Dec 2026, draft PR)

- Dagi: "Make Ride gold" (same gold as the Customer Delivery app). Driver and Courier stay blue.
- One new file `css/ride-accent.css?v=1`, loaded after every other `ride-*.css` on `ride/index.html`. It only sets the colour
  variables (`--brand-accent`, `--brand-accent-text`, `--brand-accent-soft`, `--rf-blue`, `--rf-blueT`, `--rf-blueSoft`)
  plus the three blue focus glows and the map-pin button (`.rpp-btn`). No other Ride file changed.
- Light: lines, rings, tab bar #B8860B; link and active-tab text #8A6100 (AA); tint #FDF3D3. Dark: #F6C22B on #2C2715.
- A colour the admin chose in Admin > Branding > Colours (accent) still wins (`html[data-brand-accent]`).
  Note: that admin page still says the default accent is blue, because the same setting is used by every app.
- The pictures `docs/phase2-mockups/ride-*.webp` still show blue; read "blue" there as gold for Ride.
- Not changed: map route lines drawn by the baked Ride JS bundles (`js/releases/ride/vN`).
- Tests: `tests/ci/check_ride_gold_accent.py` (CI), `tests/ui_ride_colors.js` updated to expect gold (18 checks, by hand).

## Courier app (delivery/courier): APPROVED look, build plan (19 Dec 2026)

Pictures (approved by Dagi): `docs/phase2-mockups/courier-1.webp` (screens 1-6) and `courier-2.webp`
(screens 7-12). Source: `docs/phase2-mockups/courier/index.html` (`?set=1` or `?set=2`; serve the repo
root with `python3 -m http.server`). Design notes only, never uploaded.

Same look as the Driver app (couriers often use the same ETEL Driver phone app): blue = route, active tab,
links; gold = the ONE main button + money; green = Online and Delivered; red = problems only.
Font Outfit + Noto Sans Ethiopic only.

Screens: 1 Home offline (big map, busy areas, Earned today + daily goal bar, Deliveries / Online / Streak,
gold Go online), 2 Jobs near you (shop orders and packages in one list, filter chips), 3 New job offer
(ring, you earn, To shop / Delivery / Time, both places, Skip / gold Accept, NO confirm() popup),
4 Going to the shop (dark, steps strip Pick up / On the way / Delivered, gold I am at the shop),
5 Pick up: big QR + "Ask the shop to confirm in their app" + waiting state, 6 Home in Amharic,
7 Going to the customer (Collect cash ETB X when cash, gold I am at the door), 8 Package hand-over with the
recipient PIN, 9 Delivered (pay + tip + cash you now owe Etel, optional photo proof, gold Next job),
10 Money (week bars, Cash you owe Etel card, weekly statement, fuel log), 11 History with the no-signal
saved list, 12 Waiting for approval + Fix my documents.
Tabs: Jobs / Active / Money / History / Profile.

Problems seen in the current app (local test, 14 Dec 2026; fix first, PR K0):
- 4 floating buttons (refresh, help, chat, headset) cover the earnings card; the page footer repeats Refresh
  jobs / Earnings / Job sound / Help / Theme.
- Header crowded: EN button cut at the left edge; title, HAWASSA, car icon, LIVE, moon and account in one row.
- No bottom tab bar: Jobs / Active / History sit in the middle of a long page under the map and the earnings
  card (a "Hide earnings" button exists only to make room).
- Fonts Syne, Sora, JetBrains Mono; 9 emoji; 10 gradients; 17 texts under 13px; the page is mostly gold.
- Accept opens the browser `confirm()` popup.

NEW feature (Dagi 19 Dec 2026): couriers hand the cash of cash orders to Etel, so the courier must SEE it.
- The rule already exists for admin: `etel_courier_cash_report()` in `api/lib/money_ledger.php`:
  holding = cash collected on delivered cash orders - the courier's own pay and tips - handovers that staff
  recorded (`courier_cash_remittances`, admin `etel_cash_remit_record`).
- Add a read-only courier action (e.g. `courier_get_cash_held`) that returns ONLY the logged-in courier's row
  (cash_orders, collected, own_earnings, handed_over, holding, last_handover). Never another courier's data.
- Show "Cash you owe Etel ETB X" on Money (screen 10) and on Delivered for cash orders (screen 9).
  "How to pay" explains: hand it to the Etel office, staff record it. No limit or blocking: that would need
  Dagi's decision first.

Courier app code is baked into versioned bundles (`js/releases/courier/vN`): restyle with separate additive
files (`css/courier-*.css`, `js/courier-*.js`) loaded on BOTH `courier/index.html` and
`courier/courier-index.html`; `check_releases.py` guards source/bundle match.

Order, one draft PR each:
- K0 bugs: fonts, emoji, gradients, text >= 13px, no confirm() on Accept.
- K1 frame: header pills, tab bar Jobs / Active / Money / History / Profile, floating buttons and the footer
  moved into the menu, map full screen with a sheet, offline notice.
- K2 Home + Jobs (1, 2, 6): daily goal from `courier-home.js`, busy areas from `courier-demand.js`, job
  cards from `courier-job-nav.js` (`courier_job_geo`).
- K3 Job offer (3): `courier_accept_offer` / `courier_decline_offer`, the existing ring.
- K4 To the shop + pickup QR (4, 5): steps strip, QR and "request pickup confirmation" that exist today.
- K5 To the customer + package PIN + Delivered (7, 8, 9): `courier-packages.js`, `courier-package-proof.js`.
- K6 Cash you owe Etel: server action + its integration test, then the card on 9 and 10.
- K7 Money (10): `courier_get_kpi_summary`, `courier-statement.js`, fuel log.
- K8 History + no signal (11): `courier-offline.js` saved list.
- K9 Waiting for approval + documents (12): `courier-approval.js`, `courier-docs.js`.
- K10 not drawn, same look: Profile, menu, chat with the customer.

Keep every feature that exists today (sound and ring, job mute, map toggle, vehicle marker, location report,
traffic layer, chats, 2FA, account deletion, idle logout, APK badge). Never show the food total as courier pay.

### Courier K0 (live bugs, DRAFT PR 19 Dec 2026)

- No server change. Files: `css/courier-k0.css`, `js/courier-k0.js` (copy of the Driver D0 cleaner plus the Accept rule), loaded last on both courier pages.
- Fixed: Syne / Sora / JetBrains / Cormorant gone, emoji become icons, gradients flat, nothing under 13px, no browser popup on Accept.
- Other popups stay (go offline, logout, delete fuel log, override status, pickup/delivery confirmation requests).
- Tests: `tests/ci/check_courier_k0.py` (CI), `tests/ui_courier_k0.js` (by hand). Amharic is unchanged in K0.
- Next: K1 frame (header pills, tab bar, floating buttons and footer into the menu).

### Courier K1 (frame, DRAFT PR 19 Dec 2026)

- No server change. Files: `css/courier-frame.css`, `js/courier-frame.js`, loaded after K0 on both courier pages. Phones only (under 900px).
- Header pills (status, city, EN, menu), full-screen map, one sheet, bottom tabs Jobs / Active / Money / History / Profile.
- Floating refresh, help, chat and job-sound buttons, the page footer, and the Hide map / Hide earnings bars are now rows in the menu. Each row presses the real old button, so no feature is lost.
- The slide-to-go-online moved into the sheet. K2 turns it into the gold Go online button.
- Tests: `tests/ci/check_courier_k1.py` (CI), `tests/ui_courier_k1.js` (by hand).
- Next: K2 Home + Jobs (screens 1, 2, 6).

### Courier K2 (Home + Jobs, DRAFT PR 19 Dec 2026)

- No server change. Files: `css/courier-k2.css`, `js/courier-k2.js` (both courier pages, after courier-frame). `courier-frame.js` is now `?v=2` (Go offline row in the menu).
- Offline: Home with Earned today, goal bar, Deliveries, Online hours, Streak and one gold Go online button. Numbers use `courier_earnings_summary` and `courier_get_kpi_summary`; the last numbers are saved for a bad connection and a Try again box shows when they fail.
- Online: "N jobs near you", Refresh, chips, one row per job. The row shows the delivery fee only (never the order total). Tap a row to open the old card.
- Not built: the "Busy now" chip (the demand API has no area names). K3 replaces the opened card with the offer sheet.
- Tests: `tests/ci/check_courier_k2.py` (CI), `tests/ui_courier_k2.js` (by hand).
- Next: K3 Job offer.

### Courier K3 (Job offer sheet, DRAFT PR 20 Dec 2026)

- No server change. Files: `css/courier-k3.css`, `js/courier-k3.js`, loaded after K2 on both courier pages. Phones only.
- Tap a job row: a bottom sheet with the pay (delivery fee only), pickup, drop-off, distance, payment, one gold Accept, Skip, Mute ring.
- The buttons press the real old card buttons, so no old rule is lost. No browser confirm.
- The timed offer card from the server is not changed here.
- K3 fix (`courier-k3.*?v=2`): the sheet shows the real pickup and drop-off box from `courier-job-nav.js` (km from you, km from pickup, whole trip, addresses, two Navigate buttons). The first K3 left it out by mistake, so a courier could not check or navigate to the trip before accepting. Navigate closes the sheet and the in-app route takes over.
- Tests: `tests/ci/check_courier_k3.py` (CI), `tests/ui_courier_k3.js` (by hand).
- Next: K4 To the shop + pickup QR.

### Courier K4 (To the shop + pickup QR, DRAFT PR 20 Dec 2026)

- No server change. Files: `css/courier-k4.css`, `js/courier-k4.js`, loaded after K3 on both courier pages. Phones only.
- Active tab, shop order waiting for pickup: steps strip, "Pick up at <shop>", one gold "I am at the shop" (opens the pickup QR), Open route, Message, "Ask the shop to confirm in their app".
- All buttons press the real old buttons, so the QR, the in-app confirm and the confirmation polling are unchanged.
- The pickup QR screen is now a plain full screen: back button, QR, order code, waiting note.
- Not built: "Call shop" (orders have no shop phone) and "Problem" (no such feature yet). The turn-by-turn banner stays with the old in-app navigation.
- Tests: `tests/ci/check_courier_k4.py` (CI), `tests/ui_courier_k4.js` (by hand).
- Next: K5 To the customer + package PIN + Delivered.

### Courier K5 (To the customer, package PIN, Delivered, DRAFT PR 20 Dec 2026)

- No server change. Files: `css/courier-k5.css`, `js/courier-k5.js`, loaded after K4 on both courier pages. K4 files go to css `?v=3` / js `?v=2` (the QR screen now also works for delivery). Phones only.
- Shop order on its way: steps strip, "Deliver to <name>", "Collect cash ETB <order total>" for cash orders, one gold "I am at the door" (the real Show Delivery QR), Open route, Call, Message, "Ask the customer to confirm in their app" (the real request).
- Package card, PIN screen and package Delivered screen are the real ones, restyled (gold PIN button first; 4 big boxes; green check, pay, "Next job").
- A shop order confirmed by the customer now ends on a Delivered screen (pay = delivery fee only).
- Not built: tip row and "Cash you owe Etel" on Delivered (K6, needs the new action), "Problem", "X is not there", a custom number pad (the phone's numeric keypad is used). Text that courier-packages.js builds (for example "Take it to the recipient") stays English.
- Tests: `tests/ci/check_courier_k5.py` (CI), `tests/ui_courier_k5.js` (by hand).
- Next: K6 Cash you owe Etel (the only server change).

### Courier K6 (Cash you owe Etel, DRAFT PR 20 Dec 2026)

- Server (new, read-only): action `courier_get_cash_held` in `api/controllers/MoneyLedgerController.php`, routed in `api/boot.php`; `etel_courier_cash_held()` and a new optional argument of `etel_courier_cash_report($pdo, $only_courier_id)` in `api/lib/money_ledger.php`. It returns only the logged-in courier's row: cash_orders, collected, own_earnings, handed_over, holding, last_handover. The courier id always comes from the login. Upload the server files BEFORE the app files.
- Test first: `tests/courier_cash_held_smoke.py` (runs in `run_integration.sh`). A sees only A, B only B, a courier_id in the request is ignored, the number drops after `admin_cash_remit`, customers and visitors are refused.
- Client: `css/courier-k6.css`, `js/courier-k6.js` (after K5; `courier-k5.js?v=2`). Money tab card "Cash you owe Etel ETB x" with counts, last handover and How to pay (hand it to the Etel office, staff record it). Delivered screens of cash orders show "Cash you owe Etel now". A failed load keeps the last saved number.
- No limit and no blocking. That needs Dagi's decision first.
- Not built: the tip row on Delivered (not part of K6), a payments history.
- Tests: `tests/ci/check_courier_k6.py` (CI), `tests/ui_courier_k6.js` (by hand), `tests/courier_cash_held_smoke.py` (integration, local MariaDB).
- Next: K7 Money (screen 10).

### Courier K7 (Money, DRAFT PR 24 Dec 2026)

- No server change. Files: `css/courier-k7.css`, `js/courier-k7.js`, loaded after K6 on both courier pages. Phones only.
- Money tab, top to bottom: "Money" + "This week", the week card (ETB earned = delivery pay + tips, deliveries, tips, day streak, one bar per day), Cash you owe Etel (K6), today's earnings with the daily goal, the weekly statement, and a Fuel log row.
- Numbers use the existing `courier_get_statement` and `courier_earnings_summary`. A failed refresh keeps the last numbers.
- The old goal card and the weekly statement are the real ones, restyled (44px buttons, flat, no second gold button). The Fuel log row opens the real profile panel, where the fuel log lives (K10 restyles that panel).
- Not built: a "Last week / This month" switch on the chip (it only labels the week), the fuel cost on the row (the profile panel has it).
- Tests: `tests/ci/check_courier_k7.py` (CI), `tests/ui_courier_k7.js` (by hand).
- Next: K8 History + no signal (screen 11).

### Courier K8 (History + no signal, DRAFT PR 24 Dec 2026)

- No server change. Files: `css/courier-k8.css`, `js/courier-k8.js`, loaded after K7 on both courier pages. Phones only.
- History: title, then the past deliveries by day (Today, Yesterday, dates). Each row: shop or pickup to drop-off, time, order code, cash or paid by app, and what the courier earned (delivery pay plus tip, never the order total). A line shows the total of the listed deliveries. Empty and error states (with Try again).
- No signal: the offline kit's bar (saved list time, N waiting to send, Send now, Discard) is the real one, restyled. On History it moves to the top of the list. On other tabs it sits above the tab bar instead of covering it. The saved list and the waiting actions work as before.
- Not built: how long each delivery took, a month filter.
- Tests: `tests/ci/check_courier_k8.py` (CI), `tests/ui_courier_k8.js` (by hand).
- Next: K9 Waiting for approval + documents (screen 12).

### Courier K9 (Waiting for approval + documents, DRAFT PR 24 Dec 2026)

- No server change. Files: `css/courier-k9.css`, `js/courier-k9.js`, loaded last on both courier pages (after courier-approval.js and courier-docs.js). Phones only.
- The waiting card, the documents form, the fix banner and their buttons are the real ones, only re-dressed. Waiting card: "Almost ready", the admin's fix request in a red box, vehicle line, a list of documents with OK / Fix / Needed, one gold button ("Fix my documents" / "Send my documents" / "Change my documents") that opens the real form, Check again and Sign out as quiet buttons.
- One extra call of the existing `courier_docs_get` (the same one courier-docs.js makes) feeds the list.
- The form: bigger fields and buttons, fix fields in red, one gold Send. The banner for an approved courier with an open fix: red box, blue Fix now.
- Not built: "Sent 12 Dec" dates and the vehicle picture (the API does not return them). Many form labels are not translated yet and stay English.
- Tests: `tests/ci/check_courier_k9.py` (CI), `tests/ui_courier_k9.js` (by hand).
- Follow-up (Dagi said yes): `courier/courier-index.html` now also loads `courier-docs.js`, so both courier pages have the documents form and the fix banner. `sw.js` etel-v453.
- Next: K10 Profile, menu, chat with the customer (not drawn, same look).

### Courier K10 (Profile, chat with the customer, goal sheet, fuel form, DRAFT 24 Dec 2026)

- No server change. Files: `css/courier-k10.css`, `js/courier-k10.js` (the JS only turns the look on), loaded last on both courier pages. Phones only. This is the last courier step.
- Same look for the screens that were not drawn: the Profile drawer (full screen, rows 56px, quiet Logout, Delete my account in red), the chat with the customer (blue own bubbles, 44px quick answers, one gold Send), the daily goal sheet and the fuel fill-up form (one gold Save). The menu is the K1 menu.
- Bug found and fixed in K0: the icon sprite path in `courier-k0.js` pointed at nothing (copied from the driver file), so icons made from emoji showed as blank squares. Now `courier-k0.js?v=2`.
- Not restyled (rare or shared screens): the idle sign-out dialog, Display Size, referral, 2FA and delete-account pages, the app-update badges.
- Tests: `tests/ci/check_courier_k10.py` (CI), `tests/ui_courier_k10.js` (by hand).
- Courier Phase 2 is complete after this. Left for the owner: the cash limit decision (K6), a native Amharic check of every draft word, a real phone test.



## Customer Delivery app (delivery/customer.html): APPROVED Premium look, build plan (20 Dec 2026)

Dagi approved **Premium v2** on 20 Dec 2026. Accent colour is **GOLD** (Dagi: "my primary color is gold").
Ride, Driver and Courier stay blue.

Pictures:
- `docs/phase2-mockups/customer-premium.webp`: the APPROVED look (P1 Home light, P2 Home dark, P3 Shop,
  P4 Item, P5 Track, P6 Loading). Source `docs/phase2-mockups/customer/premium.html`.
- `docs/phase2-mockups/customer-1.webp` + `customer-2.webp`: the v1 gold set (12 screens). Use them for the
  screens v2 does not draw (Checkout, Delivered rate + tip, Orders, Send a package, Profile, Nothing open +
  no signal, Amharic Home), with the v2 photo style added. Source `docs/phase2-mockups/customer/index.html`
  (`?set=1` or `?set=2`).
- Serve the repo root with `python3 -m http.server`. Design notes only, never uploaded.
- `docs/phase2-mockups/customer/p/*.jpg` are SAMPLE photos from Unsplash (see `p/CREDITS.txt`). Never ship
  them. Real shops upload their own.

Colours (light / dark):
- Gold fill `#F6C22B` = the ONE main button + money (cart bar, Add, Place order, points).
- Lines, rings, route, selected box `#B8860B` / `#F6C22B`. Link and active-tab text `#8A6100` (5.5:1, AA) /
  `#F6C22B`. Tint `#FDF3D3` / `#2C2715`.
- Green = open, delivered, savings. Navy `#061230` text, Carbon `#0D0F14` dark mode. Red = errors and
  cancelled only.
- Outfit + Noto Sans Ethiopic only. Sizes 13/14/16/20/24/32, nothing under 13px. No emoji, no gradients
  (one dark photo shade for text on the hero photo is fine), icons from `img/etel-icons.svg`, 44px targets.

What makes it Premium (keep all of it):
- Photo-first: hero card (rotating, local: ጾም fasting days, lunch under ETB 200, coffee, rain), round photo
  categories, "Order again" photo row, big photo shop cards (rating, time, delivery price, "Free delivery
  over ETB X" tag only when a real promo exists).
- Shop: cover photo + logo, one info line, "Popular" photo cards with one-tap +, menu rows with photos,
  gold cart bar with count and total.
- Item: full photo, "Often ordered with" (one-tap add), extras, stepper, gold "Add · ETB X".
- Track: big arrival time on the map, what is happening in words with the shop photo, courier photo,
  call / chat, "You will earn N points", scan the courier QR at the door.
- Dark mode gold on black. Grey loading shapes (no "Loading..." text). Saved photos show at once next visit.
- When a shop or item has NO photo: fall back to the clean v1 look (initials tile / fork icon), never a
  broken image or a coloured gradient.

Live data (read-only check, 20 Dec 2026): 2 shops, both have `logo_url` and `cover_url`; 62 of 64 items
have `image_url`. So the photo look works on day one.

Problems seen in the current app (local test, 20 Dec 2026; fix first, PR C0):
- Home is about 5,200px tall: every item of every shop is listed on Home.
- 169 gradients, 27 emoji, 172 texts under 13px; fonts Syne, Cormorant Garamond, Courier New, Arial.
- The Hawassa pill covers the page title, the EN button, the shop name and the order number.
- Floating buttons (refresh, help, apps) cover content; a website footer inside the app.
- "Set up ETEL Delivery" popup over everything on first open.
- Gold everywhere; 3-4 stacked buttons per order; gradient placeholder pictures.
- Payments says "ETE Pay is built and ready, but is currently pending government approval..."
  (`js/customer.js`, the ETEL Pay card; the name is also broken there). DECIDED by Dagi 20 Dec 2026:
  show only "ETEL Pay - Coming soon" (plus "Cash, telebirr and bank transfer work now"). Never mention
  government approval. Done in C0.

Rules for building:
- `customer.html` has an ENFORCED CSP with NO inline scripts (`check_customer_csp.py`): every new script is
  a file. Images only from `'self'`, ethelmarket.com, etel.et (see the `img-src` list): never hotlink photos
  from other sites.
- Restyle with separate additive files (`css/customer-*.css`, `js/customer-*.js`) loaded last; keep
  `js/customer-bundle.js` and `js/releases/customer/v1` in step if a bundle changes (`check_releases.py`).
- Photos: use the existing fields (`items.image_url`, `service_givers.logo_url` / `cover_url`), `loading="lazy"`,
  fixed width and height so nothing jumps, a small size for lists.
- Amharic and other language text is a DRAFT until a native speaker checks it.
- Never show a fee percent.

Order, one draft PR each:
- C0 bugs: fonts, emoji, gradients, text >= 13px, the Hawassa pill overlap, the setup popup only once and
  never over a sheet, the ETEL Pay card says only "Coming soon".
- C1 frame: header (Deliver to + cart + menu), search, bottom tabs Home / Orders / Favorites / Messages /
  Profile, floating buttons and footer moved into the menu, live order strip on top when there is one.
- C2 Home (P1, P2, P6): hero card, photo categories (`switchCategory`), Order again (from past orders),
  Popular near you photo cards, loading shapes, dark mode. Home must NOT list every item.
- C3 Shop (P3): `openShopDetail`, cover + logo, Popular row, menu with photos, gold cart bar (`toggleCart`).
- C4 Item (P4): `openItemDetail`, extras, "Often ordered with" (items often in the same order; empty = hide).
- C5 Checkout (v1 picture 4): address, schedule (`scheduleOrderFromCart`), promo, points, pay with Chapa /
  telebirr / bank (`handleCheckout`, `placeOrder*`), ONE gold Place order.
- C6 Track (P5): `openTrackOrder`, `customer-live-map.js`, `customer-courier-card.js`, steps, points line,
  courier QR (`openCourierQRScanner`), help (`openOrderIssue`).
- C7 Delivered + rate + tip (v1 picture 7): `openRating`, `openTipCustom`.
- C8 Orders + Favorites (v1 picture 8): one main action per order, others in a "..." menu.
- C9 Send a package (v1 picture 9): keep every `customer-package*.js` feature (waybill, contacts, proof,
  history, PIN).
- C10 Profile, menu, Messages, Payments, no signal / nothing open (v1 pictures 11, 12): addresses,
  referrals, 2FA, account deletion, language, points (`openPointsSheet`).

Keep every feature that exists today (sound, chat, QR, idle logout, APK badge, EtelPay 2FA/session, apps
menu, a11y and contrast guard). One later idea, NOT in this plan without Dagi's go: an ETEL Plus
free-delivery plan.

## Sign-in pages and the Agent app: APPROVED look, build plan (20 Dec 2026)

Dagi approved on 20 Dec 2026: "Approve without SMS code". Accent colour is GOLD (same as Customer and Ride).

Pictures:
- `docs/phase2-mockups/login-1.webp`: sign-in, 8 screens (L1-L8).
- `docs/phase2-mockups/agent-1.webp`: Agent app, 8 screens (A1-A8).
- `docs/phase2-mockups/login-agent-before-after.webp`: today vs new.
- Source `docs/phase2-mockups/login-agent/index.html` (serve the repo root with `python3 -m http.server`).
  Design notes only, never uploaded. Names, numbers and Amharic words are DRAFT samples.

Decisions (Dagi, 20 Dec 2026):
- NO "Get a code by SMS" sign-in. Sign-in stays phone or EtelID + password (no new server step, no SMS cost).
- The 6-box code screen (L4) is used only where a code exists today: the "Forgot password" SMS code
  (`send_reset_otp` / `verify_reset_otp`) and the staff two-step code (`requires_2fa`, `js/etel-2fa.js`).
- The 5 staff role buttons on `admin-login.html` (Dispatcher, Finance, Traffic, Manager, Admin) go away.
  They only preview a landing page (`STAFF_LANDING_PREVIEW`); the account already knows its role.

Problems seen today (local test with a fake API, 20 Dec 2026):
- Three different sign-in looks (`login.html`, `admin-login.html`, the Agent sign-in).
- `login.html` is 92KB; Google Fonts (Syne, JetBrains Mono, Cormorant Garamond) and serif text; about 23
  gradients; emoji inside fields; mono labels; a gold picture frame; four choices on one page.
- Floating Aa, headset and moon buttons cover "Create EtelID Account" and the footer.
- `admin-login.html`: rainbow line on the card, about 13 gradients, "Continue with EtelID (no password
  here)" almost invisible, the footer under the moon button.
- Agent (`delivery/agent/`): Cormorant/Syne/Georgia headings, about 29 gradients in `app.css`, gradient
  buttons; Home is about 1,940px (2 charts); the money you can take is not first; the "waiting" view is
  one sentence.

The new look (keep all of it):
- ONE sign-in look for every app: navy top with logo, title with one gold word, white card (dark: carbon),
  `+251` and the flag already in the field, password with eye, "Keep me signed in", ONE gold Sign in,
  "Forgot password?" link, "New to ETEL? Create your EtelID", a small trust row (Secure EtelID, Help).
- Language button at the top (starts in the phone language). Dark mode follows the phone: no moon button.
- No floating buttons on sign-in pages. Help moves into the trust row.
- Errors said clearly under the field: wrong password with tries left, too many tries with the wait time
  (the server already counts tries), no internet as a calm note (the typed phone stays).
- L6 "Which app?" only when one account has more than one app (rider + driver / agent). "Remember my
  choice". One app = no question.
- L7 staff: same look, "Staff · Admin" badge, password + "Sign in with EtelID", no self sign-up,
  "No account? Ask the Super Admin to add you.", "Two-step sign-in on" line.
- L8 forgot password: 3 steps with a bar (phone, code, new password), strength bar, plain rules.
- Agent tabs: Home / Riders / My code (gold centre button) / Pay / Me.
- A2 Home: navy wallet card "Ready to take 510 ETB" + "To Telebirr", Waiting / Paid / This month under it;
  4 big actions (Show my QR in gold, Book a ride, Add partner, My badge); Today in one line; "Bonus is close"
  riders. NO charts on Home (they move to "See numbers").
- A3 My code: big QR with the Etel "E" in the middle, the code in big letters, Copy / Share / Save, Print A6
  card, My agent badge.
- A4 Book a ride: phone + name, small map, pickup / where to, vehicles with price, ONE gold "Book Bajaj ·
  ETB 85". Never a fee percent.
- A5 My riders: search, filters (All, Bonus close, Paid), progress bars "2 of 3 trips", days left, bonus.
- A6 Pay: ready-to-take card, next payout date, Telebirr number, rules note, history with Soon / Sent.
- A7 Add a partner: what you earn per kind (from the server), partner list with status.
- A8 Application being checked: a timeline (sent, EtelID and age checked, ETEL is checking, your code)
  instead of one sentence; "Ask ETEL on Telegram" and "Check again".

Colours: gold fill `#F6C22B` = the ONE main button + money; `#B8860B` lines, selected, active tab bar;
`#8A6100` link and active text (AA); tint `#FDF3D3`; dark `#F6C22B` on `#2C2715`. Navy `#061230`, Carbon
`#0D0F14`. Green = done / paid. Red = errors only. Outfit + Noto Sans Ethiopic only (`delivery/fonts/`),
sizes 13/14/16/20/24/32, no emoji, no gradients, no glow, icons from `img/etel-icons.svg`, 44px targets.

Rules for building:
- Restyle with separate files loaded last (`css/signin.css`, `css/agent-premium.css`, small JS files).
  Keep every API action and field the same. Do not change login logic, tokens or redirects.
- `login.html` picks the app from the URL and writes the manifest: keep that working for every app.
- Keep files under about 30KB: move inline CSS / JS out of `login.html` in small steps.
- Bump `?v=` and the service-worker caches (`delivery/sw.js`, `delivery/agent/sw.js`) when a file changes.
- Amharic and other language text is a DRAFT until a native speaker checks it.

Order, one draft PR each:
- G0 bugs: remove Google Fonts and serif/mono fonts, emoji, gradients, gold frame, rainbow line; text
  >= 13px; no floating button over content on the sign-in pages.
- G1 `login.html` sign-in (L1, L2, L3): the new card, +251 field, Keep me signed in, ONE gold button,
  trust row, language button, dark mode from the phone.
- G2 errors and states (L5): wrong password with tries left, wait time, no internet.
- G3 forgot password (L4, L8): the 6-box code screen and the 3-step bar, using the existing reset actions.
- G4 "Which app?" (L6): only for accounts with more than one app; Remember.
- G5 staff (L7): `admin-login.html` in the same look; remove the 5 role buttons and
  `STAFF_LANDING_PREVIEW`; the two-step code in the L4 look (`js/etel-2fa.js`).
- A0 Agent bugs: fonts (Outfit + Noto only), gradients, text >= 13px.
- A1 Agent sign-in + frame: same look as G1 with the "Agent" badge (Amharic first); tabs Home / Riders /
  My code / Pay / Me.
- A2 Home: wallet card first, 4 actions, Today, Bonus is close; charts move to "See numbers".
- A3 My code (badge, card, A6 print). A4 Book a ride. A5 My riders. A6 Pay. A7 Partners.
- A8 the application timeline (wait, needs a change, not approved) with Telegram and Check again.
## D8 Profile + documents (20 Dec 2026, picture 11)
- The Profile tab has a clear top: avatar, name, phone and "Verified" (only when the registration is finished; otherwise a "Finish registration" row). Under it: Rating, Trips, Priority; the vehicle card (tap to update vehicle info); Documents; Extra job; Invite. The old rows below (service classes, payment, support, language, two-step, privacy, printer, display size, fix app, exit) are unchanged.
- Documents show the end date and a status: OK, Soon (30 days or less before the end, "renew now"), Expired, In review, Missing. The server keeps end dates only for Insurance, Technical inspection and Road fund. It does NOT keep a driving-licence end date, so there is no licence row. Adding one needs server work: ask Dagi first.
- Tap a document: the old submit form opens for that document (same upload, same admin review). That form is still the old dark and gold pop-up; it is restyled in D10.
- Soon, Missing and Expired use amber, not red (red stays for SOS and "cash trips paused").
- Extra job card: flat, no emoji (Approved / Paused words), also follows the Amharic switch now.
- Not tested: a real phone, real documents, the live site. Amharic, Oromo, Tigrinya and Somali words are DRAFTS.
- Next: D9 Over the cash limit.

## Master page etel.et (EtelGroup/index.html): APPROVED look, build plan (21 Dec 2026)

Dagi approved on 21 Dec 2026 ("Approve master page"), after asking to keep the big gold coin ("Keep the gold coin").

Pictures:
- `docs/phase2-mockups/master-1.webp`: phone, today vs new (first 2 screens) and the whole page length.
- `docs/phase2-mockups/master-2.webp`: desktop, today vs new.
- `docs/phase2-mockups/master-3.webp`: the whole new phone page.
- Source `docs/phase2-mockups/master/index.html` (serve the repo root with `python3 -m http.server`). Design notes only.
  It uses the repo fonts, icons, the coin `EtelGroup/icons/brand/etel-group-master.webp` and the company badges.

Problems seen (review 21 Dec 2026; rendered from the repo with the real company list, read-only):
- Phone page 21,685 px = about 26 screens. 7 full-screen blurred "Surprise" cards, the coin about 5 times, Legend,
  Journey, Governance, 3 empty "Profile coming soon" leadership cards.
- Numbers disagree: "Eight Futures", Live Now 4 + Coming soon 7, "3 Active live services", "Six Live Projects".
  Database (read-only, 21 Dec): 11 companies, 4 live (Madeya, Delivery, Etel ID, Etel Ride).
- Wrong text: "Addis Ababa zones" for Delivery (index.html lines about 553 and 965; Hawassa is right); Addis Ababa
  in the region list and footer; Madeya LIVE but "72% in active development"; Madeya description ends "cylinder Fuel."
  (database); Etel Ride uses the Delivery logo and has slug `luxline` (database).
- Risky claims: "most ambitious / premier holding group", "Africa-scale", city chips for Dire Dawa, Bahir Dar, Mekelle,
  Jimma.
- Style: Google Fonts (Syne, Cormorant, JetBrains Mono), about 80 gradients, 66 animations, 223 texts under 13px.
- Nothing to DO: no one-tap way to book a ride or order food.

The new look (keep all of it):
- Navy top bar: small coin + "ETEL / Etel Group · Hawassa", language EN · አማ, menu (desktop: Services, Etel-ID,
  Work with us, About, Contact + gold "Get the app").
- Hero (navy): the BIG gold coin once (phone: on top; desktop: right side with 2 tilted app phones below it),
  "Live in Hawassa now", "Everything you need in Hawassa, in one app." (gold "one app."), one line + Amharic line,
  ONE gold "Get the ETEL app · Android" + "Open in your browser", 4 true trust points (Trip PIN, Price before you go,
  Telebirr or cash, Help in Hawassa).
- "What do you need now?": 4 tiles: Book a ride (navy, real Bajaj), Food and shops (Delivery badge), Send a package,
  Gas · Madeya (Madeya badge). Each opens the real app.
- One account block: Etel-ID badge, "One account for every ETEL service", chips "Etel-ID · Live" and
  "EtelPay · Coming soon", "Create your Etel-ID".
- "Earn with ETEL in Hawassa": Drive, Deliver, Become an agent, Sell on ETEL (links to the sign-up pages).
- About (navy card): "Built in Hawassa, for Ethiopia.", only TRUE numbers (services live counted from the database),
  the founder with a REAL photo and name (blank until Dagi sends them), "Our story and leadership" link.
- Coming next: ONE row of small chips (from the database: coming_soon companies) + "+ N surprises".
- Contact: Telegram and phone (blank until Dagi gives the number). Footer: Services, Company, Legal.
- Phone page about 4.6 screens (3,884 px in the mock-up).

Rules for building:
- Outfit + Noto Sans Ethiopic only (self-hosted, `delivery/fonts/` or a copy under `EtelGroup/`), sizes 13/14/16/20/24/32
  (hero headline larger), no emoji, no gradients on text or buttons, navy `#061230`, gold `#F6C22B` = the ONE main
  button, `#8A6100` gold text on white, green only for "Live".
- Keep what works: `companies-r4.js` (list from `list_companies`, live first), `site-content-r2.js` (`data-sc` texts the
  admin edits: keep every key that stays on the page), `eg-apps.js` (APK list from `/delivery/app/version.json`),
  the EN / AM switch, the contact form (`php/contact.php`), the Etel-ID links.
- Every number on the page comes from the database or is removed. No invented claims.
- The old long sections (Legend, Journey, Governance, Leadership, Etel-ID card tiers) move to a new About page
  (`EtelGroup/about.html`), not deleted.
- Check `check_etelgroup_paths.py` and the admin site-content editor still work. Keep files under about 30KB.
- Bump `?v=` on every changed file. Amharic text is a DRAFT until a native speaker checks it.

Order, one draft PR each:
- M0 text and data fixes: one true company count everywhere, Hawassa instead of Addis Ababa, remove the
  Madeya "72% in development" bar, remove the unproven city chips and "most ambitious / Africa-scale" claims, remove
  empty "Profile coming soon" cards. Database fixes (Madeya text, Ride logo) are done by Dagi in Admin: list them.
- M1 fonts and style base: self-hosted Outfit + Noto, no Google Fonts, text >= 13px, new top bar.
- M2 hero with the big coin, the one-line promise, the app buttons and trust points.
- M3 "What do you need now?" tiles and the one-account block.
- M4 "Earn with ETEL", About card, Coming next row, contact and footer.
- M5 the About page with the moved sections; the home page links to it.

## EtelGebeya (shop marketplace): APPROVED premium look, build plan (22 Dec 2026)

Dagi approved on 22 Dec 2026: "Approve Gebeya look" (set 1) and "Approve both sets" (set 1 + set 2).
Dagi asked for premium "like the delivery customer or much more", with big e-commerce features and drop-shipping.
Accent GOLD, same system as the Customer Delivery app.

Pictures:
- `docs/phase2-mockups/gebeya-before-after.webp`: today vs new (Home, Product).
- `docs/phase2-mockups/gebeya-1.webp`: set 1, G1-G10 (Home light/dark, Category, Product, Shop, Checkout, Track,
  Sell on Gebeya, Home Amharic, honest empty state).
- `docs/phase2-mockups/gebeya-2.webp`: set 2, G11-G20 (Deals, Smart search, Reviews + questions, Drop-ship product,
  My orders, Return/refund, Saved + recently viewed, Seller today, Seller add product, Seller orders to pack).
- Source `docs/phase2-mockups/gebeya/index.html` (`?set=1` or `?set=2`; serve the repo root with `python3 -m http.server`).
- `docs/phase2-mockups/gebeya/p/*.jpg` are SAMPLE photos (Unsplash, see `p/CREDITS.txt`). Never ship them.
  Shop names, prices and ratings in the pictures are samples.

Review findings (22 Dec 2026; local run of the repo code + live data read-only):
- Live data: 1 product ("iphone x", no photo), 3 sellers (all internal test shops), 4 users, 12 orders (last 24 Sep,
  tests). The master page shows Gebeya as Coming soon: keep it so until real sellers and products exist.
- 4 floating buttons (Aa, apps, help, AI "SOON") cover product names, prices and forms on every page.
- Dark text on dark cards: "Results for ..." (search), "Your cart is empty", the sign-in card title and labels.
- False claim: "Nationwide Shipping - delivered across all regions of Ethiopia" (`app/Views/i18n/en.json`); today
  delivery is Hawassa.
- Empty shop looks broken (grey picture boxes, "-10%" / "NEW" on a test item); Google Fonts (Syne, Cormorant
  Garamond), serif text, gold gradients, 30-70 texts under 13px per page; the header search is cut off.
- Repo: about 160 updater backup files (3.5 MB) are committed in `EtelGebeya/storage/backups/`; `database/deploy_schema.sql`
  and `seed.sql` do not match the live database (repo `products.vendor_id`, `sellers.shop_name`; live and code use
  `seller_id`, `store_name`; seed uses the old `eg_` prefix). A fresh install from the repo breaks.
- Strong engine to keep: escrow for ETEL Pay orders, Telebirr / CBE Birr / bank / cash, ETEL courier pickup from the
  seller's map point, vendor / admin / courier panels, staff roles, Etel-ID sign-in, push alerts, EN/AM, drop-ship and
  supplier catalog, wishlist, reviews, coupons, CI tests, `docs/GEBEYA_LAUNCH_CHECKLIST.md`.

The new look (keep all of it):
- Customer: photo-first Home ("Deliver to", big search, hero "Hawassa shops, at your door today", round photo
  categories, Trusted Hawassa shops with a green Verified tick, product cards with photo, price, saving in ETB, rating,
  shop, "Today in Hawassa"); dark mode; Amharic.
- Product: big swipe photo, price + "Save ETB X" (never a percent), options as chips, shop card ("Verified by ETEL",
  Visit shop), honest promises (delivered today by an ETEL courier + price; check before you pay), ONE gold "Buy now".
- Drop-ship products say "From a supplier", "Arrives in 3-7 days" (from the product's lead days), track every step,
  refund rule. They never show "Today in Hawassa".
- Checkout: address, items grouped by shop, delivery time and price before ordering, Cash on delivery first, telebirr,
  CBE Birr; ETEL Pay with buyer protection shows only "Coming soon" (same decision as the Customer app, 20 Dec 2026).
- Track, My orders (one main action each), Return/refund steps, Saved + "Price dropped" + Recently viewed + For you,
  Deals with an end time and "N of M sold", Smart search with suggestions and Amharic, Reviews by verified buyers with
  photos + questions answered by the shop, honest empty state with "Tell me when it comes".
- Seller panel in the same look: today's sales and 7-day chart, orders to pack, low stock, next payout, quick actions;
  add product (photos first, EN + AM names, price, old price, stock, options, "Sell from a supplier" switch, ETEL checks);
  orders to pack with "Pack by", "Packed, ready", courier name, arrival time and pickup code.

Open decisions for Dagi (ask before building that step):
- Drop-ship refund rule: after how many days without delivery is the buyer refunded, and who pays.
- Which payments are allowed for drop-ship orders (cash on delivery or only paid ahead).
- Who can create deals (any verified shop, or ETEL approves each).

Rules for building:
- Outfit + Noto Sans Ethiopic only (self-hosted, no Google Fonts), sizes 13/14/16/20/24/32, no emoji, no gradients on
  text or buttons, navy `#061230`, gold `#F6C22B` = the ONE main button + money, `#8A6100` gold text on white, tint
  `#FDF3D3`, green = verified / delivered today, blue only for the "From a supplier" label. Icons from the ETEL sprite.
- Restyle with new small files loaded last; keep every controller action, field, payment, escrow and courier flow the same.
  No change to money, escrow, payouts or prices without asking Dagi first.
- Never show a fee percent (sellers: "the sales fee is agreed when your shop is approved"). Never invent numbers.
- Photos only from the real product / shop fields, `loading="lazy"`, fixed sizes, a clean fallback when there is no photo.
- Keep PHP ASCII-only, files under about 30KB, bump `?v=`; Amharic is a DRAFT until a native speaker checks it.
- GitHub does not deploy Gebeya: every merge needs a zip for manual upload (paths relative to public_html).

Order, one draft PR each:
- E0 bugs and cleanup: floating buttons never over content (move into the menu), fix the dark-on-dark texts, remove
  the "nationwide / all regions" claim (EN + AM), no badges on items without a real deal, honest empty states; remove
  `storage/backups/` from git (and ignore it); make `database/deploy_schema.sql` and `seed.sql` match the live columns
  (read-only check), so a fresh test install works.
- E1 style base: fonts, colours, sizes, new header (logo, Deliver to, bell, cart), search bar, bottom tabs.
- E2 Home (G1, G2, G9).
- E3 Category, Smart search, empty state (G3, G12, G10).
- E4 Product, Reviews + questions, Drop-ship product (G4, G13, G14).
- E5 Shop page (G5) + shop logo and cover upload (new fields, small migration).
- E6 Cart and checkout (G6): look only, no payment logic change.
- E7 Track, My orders, Return/refund (G7, G15, G16).
- E8 Saved + recently viewed + For you, Deals (G17, G11).
- E9 Sell on ETEL Gebeya page (G8).
- E10 Seller panel: today, add product, orders to pack (G18, G19, G20).

## Old logo in the five phone apps (23 Dec 2026)
- Dagi: the apps from the master page (etel.et) have the old logo. Cause: the logo is inside each APK. The five PWABuilder apps (Delivery, Ride, Driver, Courier, Service) on the server are from 16 Aug, before the new logo. The website already serves the new icons. Fix: build the five again in PWABuilder with the same signing key and upload them. Steps in `docs/TWA_REBUILD.md`. No code change.

## Service page own manifest (23 Dec 2026)
- The Service page linked no manifest, so the Delivery manifest was added to it by `core.js`. Now `servicegiver.html` links `manifest-service.json`. PWABuilder finds the Service name, start page and logo by itself. Cache `etel-v444`.
- Not tested: PWABuilder, a real phone. Old and not fixed here: `ui_servicegiver_order_details.js` fails (it fails on main too).

## D9 Over the cash limit (24 Dec 2026, picture 12)
- When the driver owes more than the limit, Home and Money show one clear card: "Cash trips are paused" (the only red in the app besides SOS), what is owed and the limit, "Trips paid in the app still come", the ways to pay that the admin turned on (Etel Pay, Mobile money, Bank, Cash), and one gold button "Pay ETB X now". The button opens the existing Top up on the chosen way with the amount filled in.
- Under the limit nothing changes (the plain bar and the gold Go online stay). Over it, the plain bar is hidden and Go online is not gold, so there is one main button.
- Etel Pay, bank and cash top-ups wait for the admin or office to confirm, so the debt drops after that. Chapa credits at once. After the Top up closes, the app asks the server for the debt again.
- No server change. Not tested: a real phone, real debt, live Chapa. Amharic, Oromo, Tigrinya and Somali words are DRAFTS.
- Next: D10 the screens not drawn yet (Street Hail QR full view, Chats, waiting for approval / Fix my documents, menu, and the old document submit pop-up).

## D10a Documents pop-up, Fix my documents, shared pop-up look, Chats (24 Dec 2026)
- The old dark and gold "Compliance Documents" box is replaced by one clean list: Insurance, Technical inspection, Road fund, each with its end date and a status (OK, Soon, Expired, In review, Missing). Tap a row: end date, photo, "Send for review" (same server action and admin review as before). A document that waits for review cannot be sent again (as before).
- Home shows one amber line "Fix my documents" when a document is Soon, Expired or Missing. It opens the list. The Profile document rows open the form directly.
- Every old pop-up now has the same flat look (20px title, 44px close button, 14px text, flat gold button). The Top up pop-up keeps its own look.
- Chats tab: flat list (Support, Pro news, Support notifications, From Etel Group, Warnings), small "New" pills, flat cards. Announcements keep their own sheet.
- No server change. Not tested: a real phone, real photo upload, the live site. Amharic, Oromo, Tigrinya and Somali words are DRAFTS.
- Next (D10b): the Street Hail pop-up and a full-screen driver-code QR. "Waiting for approval" needs the server to say whether a driver's application is waiting: Dagi decides.

## D10b Street Hail pop-up and driver code full screen (24 Dec 2026)
- Bug found and fixed: the "Your driver code" card on Home was EMPTY for every driver since D2. Home treated its cache attribute as a label and wiped it each second. It now shows the code, the QR and three quiet buttons (only while online).
- The QR is a button: tap it, or "Full screen", to see a big QR on white and the code in big letters (for a rider to scan from a short distance). Close or Escape. The screen stays awake while it is open.
- Street Hail is one clean sheet: customer (phone, Etel Code, EtelID, FIN or card, or scan the QR), the agreed distance (2, 5, 10 km, your own number, or Open for the GPS meter), one gold "Link customer". Same server action and result as before.
- The old price line "ETB 120 + 30/km" is gone: the server prices the trip from the distance and the vehicle type, so a fixed number on the screen could be wrong.
- Not done: "Waiting for approval" (needs a server flag, Dagi decides). Not tested: the real camera scan, a real phone, the live site. Amharic, Oromo, Tigrinya and Somali words are DRAFTS.

## Etel-ID (id.etel.et, EtelId plugin): APPROVED Premium v2 look, build plan (24 Dec 2026)

Dagi approved on 24 Dec 2026: "Approve Premium v2". Colours navy + gold like every ETEL app (Dagi chose v2 over a
forest-green version); the master coin stays the hero, shown once per screen.

Pictures:
- `docs/phase2-mockups/etelid-1.webp`: Premium v2, V1-V10 (Sign in with coin glow, Home light/dark with the premium
  card, Card front/back, Show my QR full screen, Security center with shield, Public verify page, Lost card, Profile
  and privacy, Home Amharic). Source `docs/phase2-mockups/etelid/index.html`.
- `docs/phase2-mockups/etelid-desktop.webp`: desktop portal (1440 px). Source `etelid/desktop.html`.
- `docs/phase2-mockups/etelid-v1.webp`: v1 set; use it ONLY for screens v2 does not redraw: I2 Create account (3 steps),
  I8 Connected apps + "who looked at your details", I10 Emergency info. Source `etelid/v1.html`.
- `docs/phase2-mockups/etelid-family.webp` (Delivery, Gebeya, Etel-ID side by side) and `etelid-before-after.webp`.
- `etelid/p/hana.jpg` is a SAMPLE portrait (Unsplash, see `p/CREDITS.txt`), not a member. Never ship it.

Review findings (24 Dec 2026; templates rendered locally with WordPress stubs, live data read-only):
- Live: 21 members (7 in the last 30 days), 25 NFC cards, 89 KYC access log rows, ONLY 1 member with two-step sign-in,
  0 passkeys.
- Sign-in: a different look from all other ETEL apps (forest green, Syne / Cormorant / JetBrains Mono, gold gradient
  button); the help button covers the card on phones; the footer says "etelgroup.com" (domain is etel.et) and "vx".
- Portal: 3,713 px on a phone, 14 small tiles first (settings mixed with app shortcuts), every private detail listed
  openly, 4+ fonts, about 87 gradients, about 90 texts under 13px, the coin twice in the header, raw "etel-delivery ·
  member".
- File sizes far over the 30KB rule: `templates/portal.php` 175KB, `apply-form.php` 78KB, `portal-main.js` 68KB,
  `nfc-profile.php` 60KB, `auth-page.php` 56KB.
- Strong engine to keep: ID card + QR + print, NFC cards + emergency + owner pages, public verify, two-step sign-in,
  passkeys and biometric code, KYC access log, staff roles and Console, Telegram link, push, Fayda link.
- Not reviewed: the staff Console and admin pages (no login), the live site (blocked from the session).

The new look (keep all of it):
- One premium card component (front + back) used on Home, My card, the print page and the NFC card art: guilloche
  line pattern, coin watermark, hologram stripe + soft shine (move a little with device tilt, off when the person asks
  for reduced motion), gold chip, real photo, flag micro-stripe, QR with the ETEL "E".
- Sign in in the approved ETEL sign-in layout with the coin glow hero; "Use fingerprint" only when a passkey exists.
- Home: card first, 4 actions (Show my QR, Print card, Save to phone, Share link), security score card with the next step,
  Your ETEL apps (live ones bright, coming-soon ones faded), NFC status.
- Show my QR full screen (white, big QR, name and photo, screen brightness up where the browser allows).
- Security center: score from real states (password age, phone verified, two-step, passkey), devices signed in with
  Sign out, recent activity. Push two-step sign-in everywhere (gold button).
- Profile and privacy: each field shows who can see it (Public / Apps you allow / Only you / Emergency only); "Link
  Fayda" for level 3.
- Public verify page: green Verified with a drawn tick, photo, name, Etel-ID, status, valid until. NO private data.
  A calm red "Not valid" page for blocked or expired cards.
- Lost card: block the NFC card in one tap, say why, order a new card; the account keeps working.
- Desktop: navy side menu, card + actions + apps left, security + connected apps + activity right.

Rules for building:
- EtelId is a WordPress plugin: PHP 5.6 compatible (no arrow functions, no `??`, no scalar type hints) and ASCII-only PHP.
  Table prefix `Etelid_`. Keep every AJAX/REST action, the SSO / service API and the KYC rules the same.
- SECURITY FIRST: the verify page, NFC tap pages and the service / KYC API must never show more than today; new privacy
  settings may only HIDE more, never show more. No change to sign-in, sessions, tokens, two-step or passkey logic without
  asking Dagi. Every security change gets a test.
- Split the big templates and scripts into small files (under about 30KB) while restyling, step by step.
- Outfit + Noto Sans Ethiopic only (self-hosted), sizes 13/14/16/20/24/32, navy `#061230`, gold `#F6C22B` = the ONE main
  button, `#8A6100` gold text on white, green = verified / on, red = block / errors. Gradients only inside card art and
  the soft hero light, never on buttons or text. Icons from the ETEL sprite. Bump `?v=`.
- Amharic is a DRAFT until a native speaker checks it. EtelId is uploaded by hand: zip after each merge.

Order, one draft PR each:
- I0 fixes: footer domain etel.et, remove "vx", help button never over content, coin once, readable company/role names,
  self-hosted fonts, text >= 13px; plan the file split.
- I1 style base + Sign in + Create account (V1, v1 I2).
- I2 the premium card component (front/back) + Home light/dark/Amharic (V2, V3, V10).
- I3 My card + Show my QR full screen + print page in the same art (V4, V5).
- I4 Security center + two-step nudges + passkey entry (V6).
- I5 Profile and privacy with per-field visibility (V9). Ask Dagi before any change that touches what services can read.
- I6 Connected apps + "who looked at your details" from the KYC access log (v1 I8).
- I7 Public verify page + NFC tap page + Emergency info (V7, v1 I10).
- I8 Lost card: block / reason / new card (V8).
- I9 Desktop portal layout.

## D11 Waiting for approval (24 Dec 2026)
- CORRECTION: this screen already existed. A driver who sent every detail but is not approved yet sees a full-screen "Waiting for approval" card; when the admin asks for a fix it shows what is needed (amber), "Fix my documents" opens the right registration step or the vehicle pictures panel, "Check again" (also automatic every 45 seconds) reloads the app when approved, and a banner "Please fix your documents" reminds the driver. The registration box stays shut for a waiting driver. No server change is needed: the driver profile already carries what the app needs.
- D11 gives these three pieces the new look (flat, light and dark, 24px title, 52px buttons, one gold button, amber for what the admin needs, no emoji, no gradient, no red). The behaviour is unchanged. The text now also has Oromo, Tigrinya and Somali drafts.
- Not tested: a real admin request with a real driver, a real phone. Amharic, Oromo, Tigrinya and Somali words are DRAFTS.
- The Driver redesign D0 to D11 is now complete.

## D5 fix: Fare details button (24 Dec 2026)
- Problem seen on a real phone: during a trip the fare table appeared and disappeared by itself, and sometimes the box was empty. The screen copied the old hidden fare table, which the old script redraws every 0.7 seconds.
- Fix: the trip screen now draws the fare rows itself from the trip data and has ONE clear button, "Show fare details" / "Hide fare details". The driver decides; it never opens or closes alone while the same trip runs.
- Not tested: a real phone with a real trip. Amharic, Oromo, Tigrinya and Somali words are DRAFTS.

## ETEL Pay (Etel.Pay/wallet): APPROVED premium look, build plan (24 Dec 2026)

Dagi approved on 24 Dec 2026: "Approve ETEL Pay look". Navy + gold, the same card art as the approved Etel-ID card.
ETEL Pay keeps showing only "Coming soon" inside the other ETEL apps until it is approved (decision of 20 Dec 2026).

Pictures:
- `docs/phase2-mockups/etelpay-1.webp`: P1-P10 (Sign in, Home light/dark, Send, Confirm with PIN, Receipt, Top up,
  Receive QR, History, Limits and safety). Source `docs/phase2-mockups/etelpay/index.html` (uses the repo fonts, icons,
  coin, badges and the sample portrait in `etelid/p/`).
- `docs/phase2-mockups/etelpay-before-after.webp` and `etelpay-family.webp` (Delivery, Etel-ID, ETEL Pay).
- Names, amounts and transactions in the pictures are samples.

Review findings (24 Dec 2026; wallet pages run locally with test data, live data read-only):
- Live: 6 wallet users, 127 transactions (3 in the last 30 days, last on 2 Dec), 7 top-up requests. Still a test wallet.
- SAFETY: `EP_DAILY_LIMIT` is 0 in `api/config.php` = NO daily send limit. Set a limit before real money moves (Dagi
  decides the number; the admin setting `daily_limit` exists in `ep_r2.php`).
- `api/config.php` is committed but holds only placeholders ("CHANGE..."), no real secrets (checked, values masked).
  223 updater backup files (4.3 MB) are committed in `wallet/backups/`; no real passwords found in them.
- Kept and good: 4-digit wallet PIN on money actions with lock-out (`ep_pin.php`), Etel-ID SSO, KYC with Etel-ID,
  admin audit, capped admin money tools, payment links, top-up review with reject reasons.
- Look: gold everywhere (gold gradient card, gold header bars, beige background), Syne / Cormorant / JetBrains Mono,
  an emoji in "Good morning", floating theme button and a number badge over content, the coin cut off on sign-in,
  "LIVE" badge and "Chapa INSTANT" while Chapa is not live, three names ("ኢE Pay", "EtelPay", "ETEL Pay"), the claim
  "Ethiopia's Digital Wallet". File sizes: `admin.html` 63KB, `css/pay.css` 48KB, `history.html` 35KB, `login.html` 32KB.

The new look (keep all of it):
- One name everywhere: "ETEL Pay".
- Balance card in the Etel-ID card art (guilloche, coin watermark, hologram stripe, flag micro-stripe), eye to hide,
  "PIN on" and verify level. 4 actions (Send in gold, Receive, Top up, Pay), "Pay ETEL services", recent with + and −.
- Send: recipient checked with Etel-ID before paying (name shown), big amount, fee shown before confirming.
- Confirm sheet with the 4-digit PIN; nothing is sent before the PIN. Receipt with reference and Share.
- Top up: telebirr, CBE Birr, bank transfer, cash at an ETEL agent; Chapa "Coming soon" until live. No promised times.
- Receive: big QR with the ETEL "E", ask for an amount, share link / picture.
- History: month in / out, filters, grouped by day, clear Pending.
- Limits and safety: verify level, daily limit (from the setting, never invented), PIN, two-step, device, Report a problem.

Rules for building:
- MONEY SAFETY FIRST: no change to balances, transfers, PIN checks, limits, fees, top-up approval, admin money tools or
  the service / NFC charge API without asking Dagi first. Every money-flow change gets a test. Never weaken a check.
- `Etel.Pay` is ASCII-only PHP, files under about 30KB: split `admin.html`, `pay.css`, `history.html`, `login.html`.
- Outfit + Noto Sans Ethiopic only (self-hosted), sizes 13/14/16/20/24/32, navy `#061230`, gold `#F6C22B` = the ONE main
  button + the balance, green = money in / done, red = errors. Gradients only inside the card art. No emoji.
- No floating buttons over content (theme and text size move into Me / settings).
- Bump `?v=` and the `sw.js` cache. Uploaded by hand or with `updater.html`: zip paths relative to public_html
  (`Etel.Pay/wallet/...`). Amharic is a DRAFT until a native speaker checks it.

Order, one draft PR each:
- Y0 safety and cleanup: ask Dagi for the daily send limit and set it through the setting; one name "ETEL Pay"; remove the
  "LIVE" badge, the emoji, the "Ethiopia's Digital Wallet" claim and "Chapa INSTANT" while Chapa is not live; floating
  buttons never over content; remove `wallet/backups/` from git (keep on the server) and ignore it.
- Y1 style base + Sign in (P1).
- Y2 Home light/dark + the balance card (P2, P3).
- Y3 Send, Confirm with PIN, Receipt (P4, P5, P6).
- Y4 Top up (P7).
- Y5 Receive QR + payment links (P8).
- Y6 History (P9).
- Y7 Limits and safety + Report a problem (P10).
- Y8 Desktop wallet (`pay-desktop.css/js`) in the same look; the admin console later, after Dagi asks.

## ETEL app (Etel-Driver-App, the APK): APPROVED premium look, build plan (24 Dec 2026)
Dagi approved the look with one change: "Approve but keep 7" (every account still allows all 7 phone permissions).
Pictures: `docs/phase2-mockups/etelapp-1.webp` (A1 to A10), `etelapp-before-after.webp`; source `docs/phase2-mockups/etelapp/index.html`.
Names and counts in the pictures are SAMPLES. The Amharic is a DRAFT.

### What the review found (the real app code, run in a browser)
- The home screen shows settings first; Ride and Delivery are below the first screen.
- `assets/apps/ride.png`, `driver.png` and `customer.png` are the same file, so three apps have one logo (Dagi's choice of 27 Nov 2026,
  replaced by the look approved on 24 Dec, where each app has its own). The new logos exist in
  `EtelGroup/icons/brand/` (ride, delivery, courier, service, madeya, id, pay, gebeya, agent, equb, investor, admin). There is no
  "Driver" logo: use `etel-taxi.webp` until Dagi sends one.
- `HelpScreen` and `SupportScreen` exist but nothing on the home screen opens them.
- `App.tsx` registers Devices, Help and Support only when `AuthContext.user` is set, and the hub sign-in does not set it. So right after a
  sign-in "Signed-in devices" does nothing until the app is started again.
- At every start `AuthContext` calls `driver_get_profile` for ANY account. On the server `rides_driver_profile()` does
  `INSERT IGNORE INTO ride_drivers`, so a customer gets a driver row, and `hub_counts` then counts ride requests for them. They still
  cannot take trips (`rides_require_onboarded`). Live on 24 Dec: 1 customer row, not verified.
- "Page size: Like the TWA" is not a user's word. It is also the default, and it draws pages at 62 percent, so small text gets very small.
- Customers see "Try going online". The look is the old carbon style with Syne, Cormorant Garamond and JetBrains Mono.
- The old native driver screens (`MainTabs`, Requests, Earnings, Chats, Profile, ActiveRide, Goals, Documents, Wallet, Notifications,
  Statement, Login) are not opened by any button. Do not restyle them; do not delete them without asking Dagi.

### Rules for this app
- All 7 permissions stay required for every account, before anything else, exactly as `PermissionGate` works today, with the same owner
  switch (`force_permissions`). Only the look and the words change. `permissionsRole.test.js` must stay green.
- Which apps a person sees (`hubVisible`, `canOpen`, memberships, Admin > ETEL app) does not change. The owner's names, icons, texts
  and banner still win over the built-in ones.
- `webGuard.ts` (who gets the sign-in) does not change.
- JavaScript and pictures only: no new native module, no change of `runtimeVersion`, `app.base.json` or `modules/`. Then each merge goes to phones
  over the air (Expo project `etel`, workflow "Publish update (preview)") and no new APK is needed. `etel-drive` always shows a failed job; ignore it.
- Fonts: `@expo-google-fonts/outfit` (JavaScript and font files only). In React Native a bold custom font is its own family name: use
  `Outfit_700Bold`, never `fontWeight` on `Outfit_400Regular`. Ethiopic letters are not in Outfit; Android draws them with its own font.
  Check Amharic for cut letters (line height 1.5 or more).
- Colours: the ETEL tokens (navy #061230, gold #F6C22B for the ONE main button, #B8860B lines, #8A6100 gold text on white, green = online or
  done, red = errors and go offline). No gradients on buttons. Nothing under 13. Touch size 44. No emoji.

### Steps (one draft PR each; A1 to A10 are the pictures)
| Step | What |
|---|---|
| E0 | Bugs first: right logo for each app; Devices, Help and Support open for every signed-in account right after sign-in; `driver_get_profile` only for driver and courier accounts; plain words for Page size |
| E1 | Style base: new `Palette` light and dark, Outfit, splash, update card, offline bar |
| E2 | Sign in (A1) and the permission page (A2, A3: all 7, progress, one gold button) |
| E3 | Frame and Home for customers (A4, A5): bottom bar Home, Help, Account; hero with Book a ride; live line from `hub_counts`; apps grid |
| E4 | Home for people who work (A6, A7): online slider first, 3 real counts, companies with alerts |
| E5 | An open app (A8): navy bar with the logo, reload, and a sheet to switch app |
| E6 | Account (A9), Devices, Help (A10) and Support in the same look |

### E0 done (24 Dec 2026, draft PR)
- Logos: `tools/brand/make_launcher_icons.py` makes one PNG for each app; `check_launcher_icons.py` now demands that they differ. Driver = the Taxi badge for now.
- `App.tsx`: Devices, Help and Support follow the hub session (`useSession`), not the old driver sign-in. A Help & Support row is on the profile card.
- `needsDriverProfile(role)` in `src/hub/session.ts`: only driver and courier accounts call `driver_get_profile` at start. Other accounts still refresh their phone alerts.
- "Like the TWA" is now "Smallest" (same size, key `twa`). Help words fit every account. New Amharic is a DRAFT.
- `.github/workflows/etel-app.yml` runs the types, all `tests/*.test.js` and the Android bundle on every PR that changes `Etel-Driver-App/**`. New tests go in `tests/` and are picked up by themselves.

### E1 done (25 Dec 2026, draft PR)
- Colours: `src/theme/palette.ts` (light and dark). A phone with no saved choice now starts LIGHT (Dagi's choice); a saved choice is kept.
- Outfit: `src/theme/fonts.ts` (400 and 700 only). New steps use it; do not add `fontWeight`.
- Navy splash, update card and sheet, update bar, offline bar. Test: `tests/styleBase.test.js`. Before and after: `docs/phase2-mockups/etelapp-steps/`.
- The first system splash (before the app's code runs) stays dark until a new APK: it is set in `app.base.json`.
- `src/theme/colors.ts` is unchanged: the screens of E2 to E6 and the old driver screens still use it.

### E2 done (25 Dec 2026, draft PR)
- Sign in: `src/components/SignedOutHome.tsx` + `SignInCard.tsx`. Same fields, same code step. The theme and refresh buttons are not on this page (pull down to refresh).
- Permission page: all 7 as before; words and counts in `src/permissions/setupWords.ts`. It draws its own status bar.
- Help opens before sign in. Signed out it cannot write a request, and Admin contacts show only if the phone kept them (`get_hub_apps` needs a sign-in). Showing contacts to everyone needs a small server change: ask Dagi.
- Test: `tests/signInSetup.test.js`.

### E3 done (25 Dec 2026, draft PR)
- Bottom bar Home / Help / Account lives inside `HubScreen` (`components/TabBar.tsx`); Android back goes to Home first.
- Customer and admin home: `HomeHeader`, `HomeHero` (Book a ride, green line from `hub_counts`), banner, `AppsGrid`. Rules in `src/hub/home.ts`.
- A customer no longer sees "Try going online", so a customer can no longer turn on the golden light. Admin still has the card (bottom of Home).
- Account tab holds the old profile card and Dark mode until E6. Help has the new colours; its layout is E6.
- Devices and Support keep the old dark look until E6 (`LightStatusIcons` keeps the status icons readable).
- E4 next: the home of people who work (today: old online card and companies, above the banner and grid).
- `src/i18n/am.ts` is about 28 KB: put the next new words in a second file.
- Test: `tests/customerHome.test.js`.

### E4 done (25 Dec 2026, draft PR)
- `components/WorkCard.tsx`: navy card, offline / online, Requests (ride requests + new orders), Trips, Deliveries from `hub_counts`, one slide. Admin and a still-online customer use it too (no counts).
- Counts show only after the server answered (`hasCounts()` in `online/liveCounts.ts`).
- `components/CompaniesCard.tsx`: one card per company, a bell (alerts) and a switch (online). Going online itself is unchanged.
- E5 next: the bar of an open app. Ask Dagi first: page size (keep 62 percent, or Normal).
- Test: `tests/workHome.test.js`.

### E5 done (25 Dec 2026, draft PR)
- `screens/WebAppScreen.tsx`: navy bar (back, logo, name, reload, grid). `components/AppSwitcher.tsx`: the sheet; it lists `homeApps(role, memberships)`.
- Switching changes the screen's `appKey` only, so pages kept in `WebHost` do not reload. Of 3 kept pages, the one used longest ago is dropped.
- Page size default is now Normal (Dagi). A saved choice is kept.
- E6 next: Account, Devices, Help and Support in the same look.
- Test: `tests/appBar.test.js`.

### E6 done (25 Dec 2026, draft PR). E1 to E6 are all built.
- Account (`components/ProfileCard.tsx`), Help, Devices, Support in the new look; shared pieces in `components/Rows.tsx`.
- Common questions (`HELP_TOPICS` in `support/supportLogic.ts`) open a new support request with its title filled in.
- New Amharic words go in `src/i18n/am_app.ts`.
- "Delete my account" is on the Account page now (`src/account/deleteAccount.ts`): it sends the same request as before; staff decide in Admin.
- Open questions for Dagi: show Admin contacts before sign in (needs a small server change); may the old native driver screens be removed; an ETEL Driver logo;
  still English in Amharic mode: "(1 new)", request status words, server messages.
- Test: `tests/accountHelp.test.js`.

## Etel-Madeya (gas.etel.et, EtelMadeya): APPROVED premium look, build plan (26 Dec 2026)

Dagi approved on 26 Dec 2026: "Approve Madeya look" (asked together with the two rules below, and bugs first).

Pictures:
- `docs/phase2-mockups/etelmadeya-1.webp`: M1-M10 (Home, My turn, Stations map, One station, My cars dark, Staff: Now, Add a car,
  Fuel and end of day, Admin overview, First visit). Source `docs/phase2-mockups/etelmadeya/index.html`.
- `docs/phase2-mockups/etelmadeya-before-after.webp`: today's real screens against the new look.
- Stations, plates and numbers in the pictures are samples.

Rules Dagi agreed to:
- Queue order: first come, first served for ALL vehicle types together. VIP and waiting stay as they are.
- Same region + number with another plate category (1-SD-20001 and 3-SD-20001): warn the staff and let them confirm, because it can be
  a different car. Never refuse it silently, never accept it silently. The confirm is saved with the staff name.

Review findings (25 Dec 2026; real code run on a private copy, database shaped like live; live data read only):
- My Cars fails: `migration_add_driver_vehicles.sql` (NFC: phone, phone_last9) and `includes/driver_account.php` (EtelID: member_key,
  nickname) both use the table name `driver_vehicles`. Live has the NFC shape, so every My Cars action answers "Server error".
- Order: `position` is counted per vehicle type but the list is sorted by `position` over all types. A private car that came 4th was shown 2nd.
- `check_position` with digits only returns the newest match: two regions with the same number show one car. A VIP or waiting car also gets a
  position counted against the normal queue.
- "Get notified" and "SMS/Alert notifications" are on the pages; no driver alert exists in the code.
- Admin "Fuel Stock Snapshot" reads the table `fuel_stock`; nothing writes to it. The real value is `madeyaFuelStatus()`.
- Phone: driver pages are wider than the screen (429px on 390px), the header wraps, floating buttons cover content, About is English only.
  Staff must scroll past the fuel and end-of-day boxes to register or serve. No manifest is linked, so it cannot be installed.
- `pwa/sw.js` and `pwa/manifest.json` are left from the old WordPress plugin and are not used.
- Good, keep: EtelID sign-in with two-step, transaction + row lock on register, plate registry with undo log, fuel deliveries, day closing,
  wait estimate from real serving speed, odd/even rule, NFC register, vehicle pictures.

The new look (keep all of it):
- Name on screen: "Etel-Madeya". Gold = the one main button and "your turn"; navy hero; blue and green for information and good news.
- Driver tabs: Home, Stations, My cars, Account. Staff tabs: Now, Queue, Fuel, Reports. Admin: Overview, Stations, Queue, More.
- A real plate drawing (category color, region, number) everywhere a plate is shown.
- Wait times and fuel words only from `madeyaWaitEstimate()` and `madeyaFuelStatus()`. No data = no number, never a guess.
- The public pages never show liters left, only "Fuel is enough", "Fuel may run out" or "No fuel" (as the API does today).

Rules for building:
- PHP is ASCII only for new code, files under about 30KB: split `api/index.php` (52KB), `admin/api.php` (50KB), `controller-app-r15.js`
  (69KB) and `admin-app-r14.js` (77KB) as they are touched; never make them bigger.
- Never change `includes/config.php` on the live server from a zip: it holds the real keys. It is NEVER in a zip.
- Repo folder `EtelMadeya`, live folder `Etel-Madeya` (with a hyphen): zip paths start with `Etel-Madeya/`.
- Outfit + Noto Sans Ethiopic, self-hosted. No emoji. 44px touch targets. Light default, dark available.
- New tables and columns are made by the self-healing `ensure...()` functions. Never drop or rename a live table.

Order, one draft PR each:
- G0a small server fixes: the list is in the Sonnet prompt Dagi has.
- G0b bugs: My Cars gets its own table `driver_saved_cars` (NFC keeps `driver_vehicles`; also fix `admin/api.php`, which reads and deletes by plate); order by
  `batch_id`, then `id`, everywhere a place is shown; Check asks which region when two match and
  gives no normal place to VIP / waiting cars; the untrue alert words go away; the public "Admin" link is hidden for visitors.
- G1 style base + frame: fonts, colors, plate drawing, header, bottom tabs, no sideways scroll (M1 frame, M10).
- G2 Home + Check + My turn, refreshing by itself (M1, M2 without the alert).
- G3 Stations map + one station (M3, M4).
- G4 My cars + history (M5).
- G5 Staff: Now + Queue (M6). "Not here" moves the car to waiting; "Other liters" records the real liters.
- G6 Staff: Add a car with the can-fuel answer before saving (M7).
- G7 Staff: Fuel, deliveries, end of day, reports (M8).
- G8 Admin overview and the other admin pages in the same look; "Fuel left" from the real tank (M9).
- G9 "Tell me when 3 cars are left": ask Dagi first how to send it (phone alert or SMS, SMS costs money). Then install (manifest + a new
  service worker for `/Etel-Madeya/` only).

## Etel Track (track.etel.et, EtelTrack): APPROVED premium look, build plan (26 Dec 2026)

Dagi approved on 26 Dec 2026: "Approve Track look" (asked together with "the emergency and alert fixes first").

Pictures (plates, people and numbers are samples, the maps are drawn):
- `docs/phase2-mockups/eteltrack-1.webp`: T1-T4, computer (Live map, Alerts, Reports, Sign in).
- `docs/phase2-mockups/eteltrack-2.webp`: T5-T10, phone (Live map, One vehicle, Emergency, Replay a day, More in dark, Shared link).
- `docs/phase2-mockups/eteltrack-before-after.webp`: today's real screens against the new look. Source `docs/phase2-mockups/eteltrack/index.html`.

Review findings (25-26 Dec 2026, real code run on a private copy; live data read only):
- `tests/api_test.js` 300 passed; `tests/ui_test.js` 91 passed, 1 failed (vehicle picture size, looks like a weak test). Neither is in ci.yml.
- Messages, emergency handling and the every-minute job need fixes first. The details are in the Sonnet prompt Dagi has.
- Reports stop at 40,000 points per vehicle with no warning: a 7-day test gave 2,224 km, the real total was 3,341 km. The same limit
  is in `api/lib/report.php`, `act_history` (`api/ctl/fleet.php`) and `trk_vehicle_stats` (`api/ctl/profile.php`).
- A tracker without an engine wire can stay "Engine on, stopped" and never becomes Parked.
- Zones have no vehicle type: "restricted for trucks" also alerts for ambulances and police.
- Phone: 13 menu icons with no names, Alerts and Reports wider than the screen, text of 11-12px, many buttons under 44px, vehicles on
  top of each other. "Inter" is named in the css but no font file is loaded. Amharic is only partly translated.
- Good, keep: roles and agency separation, audit log, two-step login, EtelID sign-in, share links with an end time, signed webhooks,
  backups code, Traccar link, vehicle pictures, driving score, papers with end dates, the 300 tests.

The new look (keep all of it):
- Navy side menu, gold = the ONE main button, blue and green for information and good news, red only for an emergency or an error.
- Computer menu: Live map, Alerts, Fleet, Replay, Reports, Manage. Phone tabs: Map, Alerts, Fleet, Reports, More. Every old page stays reachable.
- The numbers on the map are also the filters. One vehicle opens in one card (computer) or one sheet (phone).
- An emergency stays on top until a person presses "I am handling it"; everybody sees who and when.
- The same small alert many times is one line with a count. An emergency is never grouped or hidden.
- "System check" shows if messages and backups really work. It reads real times, never a fixed "All good".
- Places in Replay and Alerts come only from the fleet's own zones. No zone = show the time only, never a guessed place name.

Rules for building:
- Etel Track is on its own site: zip paths are relative to the folder of track.etel.et, NOT public_html. `api/config.php` is NEVER in a zip.
- PHP is ASCII only, files under about 30KB. Bump `?v=` on changed files and `CACHE` in `sw.js`.
- Outfit + Noto Sans Ethiopic, self-hosted inside `EtelTrack/`. No emoji. 44px touch targets. Light default, dark available.
- New tables and columns are made by the self-healing schema code. Never drop, rename or empty a live table.
- Never weaken roles, agency separation, device keys, two-step login or the audit log.

Order, one draft PR each:
- TR0a messages, emergency and every-minute job fixes (list in the Sonnet prompt). `api_test.js` goes into ci.yml.
- TR0b other bugs: full reports, Parked without an engine wire, zones by vehicle type, demo battery alerts, small points.
- TR1 style base + frame: fonts, colors, computer menu, phone tabs with names, no sideways scroll (T1 and T5 frame, T9).
- TR2 Live map + one vehicle, computer and phone, with grouped vehicles (T1, T5, T6).
- TR3 Alerts: emergency screen, "I am handling it", grouping (T2, T7).
- TR4 Replay as trips (T8).
- TR5 Reports (T3), PDF and Excel file.
- TR6 Fleet and Manage pages in the same look: vehicles, papers, drivers, zones, team, integrations, audit log.
- TR7 Sign in and shared link (T4, T10), full Amharic draft.

### Etel-ID signs in by itself in the app (26 Dec 2026, draft PR)
- Server: `EtelId/includes/class-etelid-app-handoff.php` (upload it and `etel-id.php`). App: `src/hub/etelIdSignIn.ts`, `WebHost.tsx`.
- The live site has the official-address switch ON (pages move to id.etel.et), so the code is opened there and sign-out calls both addresses.
- Before the upload the app still works: the page asks for the sign-in. App sign-out now signs the Etel-ID page out.
- Noticed, not changed: the app and Delivery keep the EtelID session key in web page storage (`etel_sso`). Worth a look later.

### The Etel-ID session key is no longer kept in web pages (28 Dec 2026, draft PR)
- Delivery sends it only to the ETEL app (`want_sso`); the Etel-ID sign-in page does not send it; the app never writes it into a page.
- ETEL AI (still "Coming Soon") no longer recognises a person signed in through Delivery, the app or Etel-ID. Before it goes live, give it its own
  limited key. The ETEL AI app's own sign-in still keeps its key in web storage.

### Admin sign-in loop in the app (29 Dec 2026, draft PR)
- Cause: the app put its own sign-in into the Admin pages; the server had ended it after 15 idle minutes.
- Now Admin pages keep their own sign-in (own storage names, `hub/session.ts`), and other pages in the app do not run the idle timer.
- "Sign in with EtelID" answered `bad_return`: the address without `.html` is now registered (`EtelId/includes/class-etelid-sso.php`).
- A phone that was already stuck needs one sign-out and sign-in in the app.

### Register couriers and drivers from their Etel-ID (29 Dec 2026, draft PR; step 1 of 2)
- Courier and Driver desks: find by phone / Etel Code / Etel-ID; name and phone come from EtelID; no password (they sign in with Etel-ID).
- Fayda ID not required (owner's choice). A desk-registered courier with a Ride-only Etel-ID may do courier work only (`lib/desk_etelid.php`, `users.desk_vouched_at`).
- An existing customer account is upgraded; an existing courier/driver account is only linked.
- Step 2 (built): `apply.html` ("Work with ETEL"): a customer applies for courier work (`lib/work_apply.php`), pending until Admin > Couriers approves (approval also vouches a Ride-only Etel-ID). Drivers use the Driver app form, which no longer switches a driver on by itself.
- Businesses (service givers) too: the desk's "Go live now" finds the owner by Etel-ID (no password); `apply.html` has a Business choice (pending until Verify). A Ride-only owner may use `sg_` actions and order chat only. The claim-link page is unchanged.
- Desks also take the Etel-ID photo, Fayda (no picture copied; `id_type = 'etelid'`), next of kin, and for drivers name and birth date; they ask only for the rest. Needs the EtelID plugin file `class-etelid-service-kyc.php`.

### ETEL app: phone permissions no longer lock anyone out (30 Dec 2026, draft PR)
- Owner's decision (replaces "all 7 are required"): the page shows at first open with "Use ETEL now, allow later"; the home screen reminds (closing it hides it 3 days).
- Some phones can not allow one at all (e.g. "Appear on top" turned off by the maker).
- Unchanged: going online still needs location "all the time".

### ETEL app: Admin opens with a fingerprint (1 Jan 2027, draft PR)
- Owner's choice: tap ETEL Admin, give the fingerprint / phone PIN, it opens at Admin or "Which admin?". No screen lock, cancel or offline: the page asks for the password.
- `admin_app_session` (server) makes the Admin page its own sign-in; only an app sign-in (never reported use) may ask. The 15-minute rule still ends the page's sign-in.

## Customer app Phase 2 (delivery/customer.html): C0 to C12 DONE (20 to 24 Dec 2026)

All steps of the customer redesign are merged. Plain summary for the next chat. Each step was one DRAFT PR that Dagi
marked ready and merged; after each merge a zip of ONLY the changed app files was sent (`ETEL_C0.zip` to `ETEL_C9.zip`,
plus `ETEL_C5_fix.zip`). Dagi uploads one app at a time with a `.bak` copy first. Nothing was tested on the live site, on
a real phone, or with the real Google map: say so every time.

| Step | What | PR |
|---|---|---|
| C0 | Live bugs (floating buttons, popups, ETEL Pay "coming soon" words) + safety net script | #1262 |
| C1 | Frame: Deliver-to header, cart, menu sheet, 5 tabs | #1264 |
| C2 | Home: hero, round categories, Order again, Popular near you; server `customer_get_promos` | #1267 |
| C6 | Track: map, big arrival time, status words, QR scan, help, no-signal bar | #1271 |
| C5 | Checkout: one page, radio pay list, totals without a fee percent, one gold Place order | #1274, fix #1275 |
| C3 | Shop: cover + logo, one info line, Popular cards, menu rows, gold cart bar on top | #1276 |
| C4 | Item: big photo, extras, stepper, sticky gold Add | #1278 |
| C11 | Home dishes: Popular dishes, Best price, Ready in 20 min (new step, asked by Dagi) | #1280 |
| C7 | Delivered page + rating sheet | #1282 |
| C8 | Orders (one main action + "..." menu) + Favorites | #1284 |
| C10 | Profile drawer, points sheet, no-signal bar, "nothing open" card | #1285 |
| C12 | Messages, Payments, Addresses, Referrals, Settings, Notifications + their forms | #1287 |
| C9 | Send a package: CSS only, `customer-package*.js` untouched | #1343 |

### How it is built (keep doing it this way)
- NEW additive files loaded last, in number order in `customer.html`: `css/customer-cN.css` and `js/customer-cN.js`
  (c0, c1, c2, c3, c4, c5, c6, c7, c8, c9, c10, c11, c12). `js/customer.js` got only new words (EN + AM keys), never logic.
  The CI check of every step requires its css to be among the `customer-cN.css` files, in number order, and last.
- JS layers WRAP the existing functions on `window` (for example `window.loadOrders`, `window.toggleProfile`,
  `window.openItemDetail`, `window.custShowModal`) and re-arrange the DOM they draw. `EtelActions` finds `data-act` names
  through `window[name]` at CALL time, so a wrapped function still works from every button. Buttons are MOVED, never
  re-created, so their `data-act` and ids keep working. `let` globals (`itemsCache`, `_sgOnline`, `_rate`...) are reachable by
  bare name from the layers.
- No inline scripts, no `onclick=` (CSP check). New files stay under 30KB. Nothing under 13px, no gradients, no emoji
  (C0's runtime script turns old emoji into sprite icons and flattens old gradients as a safety net).
- `check_old_phone_regex.py` forbids `\p{...}` regex in JS (old phones): use manual character checks.
- Every step has `delivery/tests/ci/check_customer_cN.py` (in `ci.yml`, added by hand; it compares the money, cart and
  order functions of `customer.js` with the merge base so a restyle cannot change them) and a browser test
  `delivery/tests/ui_customer_cN.js` (run by hand, NOT in CI): `NODE_PATH=/opt/node22/lib/node_modules node delivery/tests/ui_customer_cN.js [shots-folder]`.
  The tests mock `boot.php`, cover light/dark, English/Amharic, 390px, and were written FIRST (each failed on the old code).
- `sw.js` `CACHE_NAME` is bumped by each step and must be higher than main's value (other chats bump it too). It was `etel-v452` after C9.
- Server changes: only C2 (`customer_get_promos`, read-only, `tests/customer_promos_smoke.py`). Everything else is front end.

### Decisions made with Dagi
- Gold `#F6C22B` fill = the ONE main button + money. Selected things get a gold LINE `#B8860B` and tint `#FDF3D3`; text links `#8A6100`; dark mode `#F6C22B` on `#2C2715`.
- Never show a fee percent (checkout totals are amounts). Amharic money is "ብር".
- Removed on purpose: the "PREMIUM MEMBER" badge (shown to everyone), the hard-coded promo cards (PREMIUM50 / FREEDEL / WEEKEND2X), the app-footer links on Home (they live in the Menu).
- NOT built (needs a go): a tip after delivery (the tip is at checkout), an ETEL Plus plan, any new money feature.

### Not done, and why (each needs a small read-only server action with a test, or data)
- "Often ordered with" on the item page (no data), "nearest first" on Home (no distance on items).
- Recently ordered DISHES per customer (the order list has no dish lines; the Home "Order again" row covers whole orders).
- Delivery price and "open until" on the shop page (no such fields on the items API).
- Fasting (ጾም) card on Home: no item is tagged as fasting food yet.
- All Amharic words in these steps are a DRAFT until a native speaker checks them.
- "Street Hail" and "Be a Driver" are still small text links on Home (old links kept so nothing is lost).

### Traps found
- UI tests: seed `etel_area_v1`, `etel_area_list_v1`, `etel_customer_onboarded_v1` in localStorage, block service workers, mock `boot.php`, and CLICK real buttons or call real functions. Make old-code failures clean (short timeouts, safe evaluate).
- To prove a test fails on old code: `git worktree add <dir> origin/main`, copy the new test in, run it, remove the worktree.
- A modal opened with `custShowModal` is `#cust-modal-bg`; the shared `openModal` (rating, report an issue) is `#modal`; the cart drawer is `#cart-overlay` (z-index 400) and the cart bar is `#cart-bar` (raised to 355 while the shop page is open).
- The Place order message used to sit far above the sticky button (found on Dagi's phone after C5): checkout messages now also show right above the button.

## Ride address search: near the rider, real place name first (25 Dec 2026)
- Problem (real phone/PC screenshots): the search box looked at all of Ethiopia, so "cen" showed Addis Ababa places first, and a hotel was written as the street line "2FX9+57M, Piassa St, Awasa, Ethiopia". The driver and the rider did not see the name of the place.
- Fix: the search now prefers places within about 25 km of the pickup (map centre, or Hawassa). A place picked from the list is written as "Name, code, Town", for example "Central Hotel Hawassa, 2FX9+57M, Hawassa". A tap on the map, or the pin screen, shows the nearest real place within 60 m ("Central Hotel Hawassa, 2FX9+57M, Hawassa"), otherwise the street, otherwise code and town. The booking sends the text in the box, so the driver sees the same name.
- Also fixed: the script that names plus codes could lose its hook when other scripts replaced the setters; it now re-applies the hook every second.
- Not tested: real Google Maps data (the name shown is the name Google knows for that spot), a real phone. No server change.

## Ride and Driver windows + trip reliability: APPROVED look, build plan (26 Dec 2026)

Dagi approved on 26 Dec 2026: "Approve Ride windows" (asked together with "GPS first").

Pictures (names, prices, codes and account numbers are samples, the maps are drawn):
- `docs/phase2-mockups/ride-windows-1.webp`: RW1-RW10, rider windows.
- `docs/phase2-mockups/ride-windows-2.webp`: DW1-DW10, driver windows.
- `docs/phase2-mockups/ride-windows-before-after.webp`: five real screens of today against the new look.
- Source `docs/phase2-mockups/ride-windows/index.html` (`?s=B` = driver).

Review result (26 Dec 2026): the main screens (R0-R11, D0-D11) match the approved look. The small windows behind them did not
get it: Tip, Schedule, Cancel, Saved places, Settings, Report a problem, the shared trip page, driver News, Vehicle, Fuel,
ETEL Money info, Help and Invite. Some are dark in the light theme with text that cannot be read.

Rules for building:
- Rider: gold line `#B8860B` and tint `#FDF3D3` for what is chosen. Driver: blue for what is chosen, as approved on 14 Dec. In both, gold
  `#F6C22B` = the ONE main button. Red = danger, SOS and cancel only. SOS stays visible above a window during a trip.
- Outfit + Noto Sans Ethiopic, self-hosted from `delivery/fonts/`. Nothing under 13px, 44px touch, AA contrast, no emoji, light and dark.
- NEW additive files `css/ride-wN.css`, `js/ride-wN.js`, `css/driver-wN.css`, `js/driver-wN.js`, loaded last. They wrap the existing functions.
  Do NOT edit `js/driver.js`, `js/ride.js` or a bundle for this work: phones load the bundle from `js/releases/<app>/<version>/`
  (driver v27, ride v16, chosen in Admin > Releases), so an edit in `js/` alone never reaches a phone.
- Screen tests must answer `get_patch_info` with the live version (v27 / v16). Without it the loader falls back to the very old v1.
- Money rules, fares, commission and the trip PIN do not change. No fee percent on any driver or rider screen.
- A cancel reason is never chosen for the rider. Driver reasons show only when a driver is assigned.

Order, one draft PR each:
- RW0a Trip reliability, server: the GPS watch in `api/lib/ride_monitor.php` reads the last report of the phone (`ride_drivers.last_seen`),
  not the last movement; the driver is asked "Is the trip finished?" after 10 minutes without movement; the ride status and the shared
  trip answer say how old the position is.
- RW0b Trip reliability, driver app: DW1 location check, DW2 GPS stopped, DW3 "Is the trip finished?", DW8 Help with the real contacts
  from Admin > ETEL app. No contact saved = no button.
  The ETEL app has no link scheme yet, so a button in Chrome cannot open it for sure: DW1 first shows the steps and the download page. A
  scheme comes with the next APK build, then the button opens the app.
- RW1 Rider: RW5 "Last seen", RW3 and RW4 Cancel, RW1 Tip (light and RW10 dark), RW2 Schedule.
- RW2 Rider: RW6 Saved places, RW7 Settings, RW8 Report a problem, invite friends, driver card.
- RW3 Shared trip page (RW9).
- RW4 Driver: DW4 News, DW5 Vehicle (DW10 dark), DW6 Fuel, DW7 ETEL Money words, DW9 Invite, the "New" badge in dark Chats.
- RW5 Speed: small WebP vehicle pictures with the PNG kept as a fallback, no Google Fonts requests.
- RW6 Tests: bring `ui_ride_r0`, `r1`, `r3`, `r8`, `ui_ride_for_other` and `ui_driver_d0` up to date with the gold accent and newer
  screens; split `ui_ride_r10` and `r11`, which need more than 9 minutes.

## ETEL AI (EtelAi): APPROVED premium look, build plan (28 Dec 2026)

Dagi approved on 28 Dec 2026: "Approve ETEL AI look". It stays on "Coming Soon" until Dagi has tested it.

Pictures (names, prices and numbers are samples, the map is drawn, the Amharic is a draft):
- `docs/phase2-mockups/etelai-1.webp`: AI1-AI10, phone.
- `docs/phase2-mockups/etelai-2.webp`: AI11 computer, AI12 inside another app, AI13 Admin, AI14 how the companies link.
- `docs/phase2-mockups/etelai-before-after.webp`: today's real screens against the new look.
- Source `docs/phase2-mockups/etelai/index.html` (`?s=B` = computer, other apps, Admin, links).

Review result (28 Dec 2026, private copy, live data read only):
- The look is an old "Agent OS" screen: two pages of about 250 KB each, no working light theme, small text, technical menus. It is almost unused.
- Only Delivery and Ride have a working link in the code (`delivery/api/controllers/AgentController.php`). The files `EtelAi/api/*-etel-os.php` for the
  other companies are samples that the chat does not use.
- Sign-in, limits and privacy need work before it opens. The details are in the Sonnet prompt Dagi has.

The new look (keep all of it):
- One question, six big jobs, and what is happening now on top. Every card says which company answers.
- **Nothing is booked, ordered or sent by words.** The member presses the gold Confirm button on a card made by the server.
- The AI never sends money. ETEL Pay is "see balance" only and off until the member turns it on.
- When it cannot help it says so and offers a ticket to a person. Danger = SOS, not chat.
- A price, a time, a place or a stock number comes only from a company's server. No data = say so.

How the companies link:
- Sign-in is the Etel-ID hand-off that Madeya admin uses (`class-etelid-sso.php`, `sso_redeem`). No password is typed in ETEL AI. ETEL AI then
  has its OWN session (cookie, only a hash in the database). The Etel-ID session key never reaches ETEL AI or a page.
- One list of tools on the ETEL AI server. Each tool has a company, a kind (`see`, `confirm`, `staff`) and an on/off switch.
- For each call the ETEL AI server signs a short pass (member, company, tool, 60 seconds) with that company's OWN key. The company checks the pass and
  its own normal rules again.
- `confirm` tools make a card with a server id. Only the Confirm button with that id runs it, once, with the saved details and price.

| Company | See | Confirm |
|---|---|---|
| ETEL Ride | price, my trip | book, cancel |
| ETEL Delivery | find items, price, my order | order |
| EtelGebeya | find products, my orders | none |
| Etel-Madeya | my place in the queue, my cars | none |
| ETEL Pay | my balance | none, never |
| EtelID | my card, my verification status | none |
| Etel Track | vehicles, only for staff, with their own role and agency | none |
| Etel Help | my tickets | send a ticket (`sup_create`) |
| EtelTaxi | nothing yet | none |

Rules for building:
- Navy, gold `#F6C22B` = the ONE main button, blue and green. Red = danger, SOS and errors. Outfit + Noto Sans Ethiopic from `delivery/fonts/`. No emoji.
  Nothing under 13px, 44px touch, AA contrast, light is the default, dark works, English and Amharic.
- Never in a zip or in git with real values: `api/secrets.php`, `api/providers.json`, `api/models-config.json`, `backups/`.
- ID number (FIN), phone number, email and the Etel-ID session key are never sent to the outside AI company.
- PHP is ASCII only, files under about 30KB. Bump `?v=` on `etel-ai-widget.js` in EVERY page that loads it when it changes.

Order, one draft PR each:
- A0a Safety and privacy of the server (list in the Sonnet prompt), old test and sample files out, first server tests in ci.yml.
- A0b Sign-in with the Etel-ID hand-off and ETEL AI's own session.
- A1 New look, member side: AI1, AI7, AI8, AI11, history, light and dark, English and Amharic. New small files replace the old page.
- A2 Tool list, short passes and Confirm cards, then Ride and Delivery on it: AI2 to AI5.
- A3 Etel Help (AI10), then Gebeya and Madeya "see" tools (AI6, first half).
- A4 ETEL Pay balance and EtelID card (AI6, AI9): privacy page, memory, delete everything.
- A5 The helper inside every app (AI12), still with the "Coming Soon" switch.
- A6 Admin (AI13): companies on/off, limits, cost, actions log, stop button.
- A7 Etel Track for staff. Only after a go from Dagi.

Open decisions for Dagi: which paid AI service, the daily limits (the drawing shows 40 questions for a member, 5 without sign-in, ETB 300 a day in
total), and the day it opens.

## Native ETEL Driver (inside the ETEL app, Expo): APPROVED look, build plan (31 Dec 2026)

Dagi approved on 31 Dec 2026: "Approve native Driver". Dagi's choices: driver app first, Android first, the PHP server stays, the web Driver app stays.
Changed the same day, Dagi said yes: N1 also helps the web Driver inside the ETEL app, then a one-week test, and only then Dagi decides about N2 to N5.

Pictures (names and prices are samples, the map is drawn):
- `docs/phase2-mockups/driver-native-1.webp`: ND1-ND5 = the approved web Driver design as native screens; ND6-ND10 = new, only a real app can do them
  (phone setup, ride alert on a locked phone, trip with the screen off, no internet, golden light on the map app).
- `docs/phase2-mockups/driver-native-before-after.webp`. Source `docs/phase2-mockups/driver-native/index.html`.
- All other screens (offers, money, profile, documents, windows, dark, Amharic): the approved web pictures `driver-1.webp`, `driver-2.webp`,
  `ride-windows-2.webp`. The web app as it is today wins over an older picture.

Review (31 Dec 2026, real app code run in a browser with sample data):
- The old native screens (`MainTabs`, `ActiveRide`, `Wallet` ...; no button opens them) call real server actions, but are from before the trip PIN,
  "Cash received", counter-offer, tips, the debt limit, group trips, payouts and the safety check. About 45 actions of the web app are missing.
- The app has no Firebase file, and no phone has registered for app alerts (0 rows of type `expo` in `push_subscriptions`).
- Keep: sign-in, `boot()` client, background location task, golden light (`modules/etel-overlay`), support, statement, over-the-air updates.

Rules for building:
- Web code cannot be copied (HTML and CSS). Copy the look, the words, the order of the steps and the server actions.
- Colours `src/theme/palette.ts` (add the driver blue `#1F7BFF` / `#1368E8` / `#E3EEFF`), fonts `src/theme/fonts.ts`, words `src/i18n/`. Nothing under 13, touch size
  44, no emoji, light and dark, English and Amharic. Gold = the ONE main button, blue = chosen, red = SOS and errors.
- The server decides everything: price, PIN, debt limit, who gets a ride, when a trip ends. The app never counts money or kilometres for the bill.
- New screens go in `src/driver/`. The old driver screens stay until N5, then ask Dagi before deleting them.
- **Old APKs get the same over-the-air code** (`runtimeVersion` stays "1"). So: no new native module without asking Dagi, and the native Driver opens only when
  the installed APK is new enough (`installedVersionCode()`) AND the server says this driver is in the test group. Everybody else gets the web Driver.
- Firebase file, Google keys and Expo secrets are never in git. They are Expo / GitHub secrets.
- One position source at a time: the web Driver page and the native screens never report the same trip together.

Order, one draft PR each:
- N1a Server: many GPS points in one call, with the time of each point, and the switch "native Driver" (off, chosen drivers, all) in Admin > ETEL app.
- N1b App: points are saved on the phone and sent in order; Firebase and map key setup; version check. Then ONE new APK.
- N1c The web Driver inside the ETEL app uses it: the app is the ONLY sender of positions, also while the page is on screen. The page's own position calls are
  answered by the app with the last meter answer of the server, so its screens work without a change. End trip sends the saved points first. If the app may not read the
  location in the background, the page sends its positions as before. Own switch in Admin: off, chosen drivers, all.
- N1d Test: 1 or 2 drivers for a week. A small Admin report compares kilometres filled by a straight line, saved points, late alerts and missed requests, before
  and after. **STOP here: Dagi decides if the native screens (N2 to N5) are built.**
- N2 Home, go online, phone setup (ND1, ND6), ride alerts (ND7), golden light.
- N3a Request, counter-offer, going to pickup, PIN (ND2, ND3).
- N3b On the trip, waiting, SOS, no internet, screen off, "Is the trip finished?", End trip, Cash received, rating (ND4, ND5, ND8, ND9, ND10).
- N4a Money: earnings, what you owe, top-up, cash out, tips, statement, fuel.
- N4b Offers, group trips, Street Hail code, chats, news.
- N4c Profile, vehicle, documents, invite, help, settings.
- N5 Test with 1 or 2 drivers for a week, fix, then open for all. The switch stays, so going back to the web Driver is one tap.
- Later, only after a go from Dagi: the rider app, then iPhone.

Needed from Dagi: a Firebase project for `com.etelgroup.driver`, a Google Maps key for Android limited to that package, 1 or 2 test drivers.

### N1a done (31 Dec 2026, draft PR, server only)
- `driver_location_batch {ride_id, sent_at, points[]}` (`api/lib/location_batch.php`) and `driver_update_location` use one meter (`api/lib/ride_meter.php`,
  `etel_meter_apply`, which takes the time of the point). Columns `rides.point_at`, `rides.point_offset` are added at first use.
- The phone sends `sent_at` (its own clock, ms) with every batch, so a wrong phone clock does not matter. A batch without `ride_id` moves the marker only.
- Answer: `{updated, meter, received, used}`. Error `fake_gps` (403) as before; 503 or 500 = keep the points and send again.
- Switch: Admin > ETEL app > Native Driver (`admin_native_driver_get/save`, owner only, logged). `get_hub_apps` answers `native_driver: {on, min_version_code}`.
  `min_version_code` 0 = not set = no phone opens it; the owner types the new APK's number after N1b.
- Tests: `tests/driver_location_batch_smoke.py`, `tests/ui_admin_etel_driver.js`. Pictures `docs/phase2-mockups/driver-native-steps/`.

### N1b (31 Dec 2026, draft PR, app only)
- `src/location/pointQueue.ts`: every GPS point is saved first (secure store, small pieces, at most 2000; the running trip's points go last).
  `pointSender.ts`: batches of 200, oldest first, removed only after OK. No `driver_location_batch` on the server yet (404) = the newest point goes the old way.
- `backgroundLocationTask.ts` takes ALL points with time and `speed`. It learns the trip from `driver_get_profile` (`active_ride`), at most every 30 s.
  Interval (`trackingPlan.ts`): trip 5 s, waiting 10 s; "Save mobile data": waiting 25 s, in a trip taken every 5 s and sent every 12.5 s.
  Android does not let the interval change from the background, so it changes only with the app in front.
- `flushSavedPoints(ms)` = send first, wait a short time, say what is left. N1c uses it for End trip in the web Driver.
- While the web Driver page is on screen the native task still sends nothing (`setWebDriverForeground`). N1c changes that.
- Alerts: when registration fails, a code goes to System health > App and browser errors: `push_register: no_firebase | fcm_key | network | not_allowed | channel | save | token_other`.
  A missing FCM V1 key in Expo usually shows only when an alert is SENT, not here.
- Secret `GOOGLE_SERVICES_JSON`: in Expo a FILE variable (environment preview), in GitHub the whole text of the file. `GOOGLE_MAPS_API_KEY`: both.
- Version name 1.8.0 for one new APK. After the update over the air old APKs also show 1.8.0; the version CODE is the number that counts.
- Tests: `tests/pointQueue.test.js`, `backgroundTask.test.js`, `n1bSetup.test.js`.

### N1c (31 Dec 2026, draft PR, app + server files)
- Places where the web Driver page sends a position: `driver_update_location` (every 5 s, counts the km), `driver_beacon_ping` (screen off, marker only).
  `driver_go_online`, `driver_arrived` and SOS also carry lat/lng but do not count km. All of the first two pass the bridge (`BRIDGE_JS`).
- `src/location/appGps.ts` decides who sends. The page ASKS before every position (message `gps`): yes = the app sends and the page gets the server's
  last answer `{updated, meter}`; no = the page sends as before and says so (`page-sent`), then the app is quiet for 12 s. No point for 20 s, switch off,
  old APK, no permission or no service = no. Each server answer is given once (an old waiting time would turn the clock back), after that `meter: null`.
- The page also tells the app the trip (`trip`, from the server's own answers), Start/Stop waiting (`wait`) and End trip (`flush`: saved points first, at most 5 s).
- `app_gps_mode` in `app_hub_settings` (off / chosen / all, start off). Same chosen drivers and same smallest APK number as the native Driver.
  `get_hub_apps` answers `app_gps: {on, min_version_code}`; `src/hub/driverGate.ts` decides on the phone.
- New ride alerts: Android channel `ride_requests` (`webpush.php` and `registerPush.ts`). A tap opens the web Driver. Quiet while the page is on screen.
- "Get this phone ready" (`PhoneReadyScreen.tsx`): only with App GPS on and something missing; "Do it later" = 3 days; never in a trip or after an alert.
- Tests: `tests/webDriverGps.test.js`, `backgroundTask.test.js`, `driver_location_batch_smoke.py` part 9b and 10, `ui_admin_etel_driver.js`.

### N1d (31 Dec 2026, draft PR, server files and one line in the app)
- Test list for Dagi and the drivers, English and Amharic (draft): `docs/driver-test-week.md`.
- Admin > ETEL app > Native Driver > "Test week" (`js/admin-etel-driver-week.js`, action `admin_driver_week_report`, owner only, no phone numbers): the last 8 weeks by driver.
- `api/lib/driver_test_week.php` counts. Tables made at first use, no migration: `ride_gps_days` (points from the app that the meter used, and those 60 s or more late),
  `ride_alert_log` (one row for each trip and driver whose device took the alert; `app` = the ETEL app; `opened_at` = the tap, action `driver_alert_opened`).
- A number that was not counted yet in a week is null and shows a dash: straight-line km since 29 Dec 2026 (`rides.last_fix_at`), the rest since the upload of N1d.
- A tap on a browser alert is not counted, only a tap in the ETEL app.
- "No answer" = cancelled, no driver ever, and this driver has no row in `ride_driver_exclusions` or `ride_counter_offers`.
- Tests: `tests/driver_test_week_smoke.py`, `tests/ui_admin_etel_driver.js`, `Etel-Driver-App/tests/webDriverGps.test.js`.
- **After the test week: STOP. Dagi decides about N2 to N5.**

### GPS holes (31 Dec 2026, draft PR, app + server files), before N3a
- Why: measure how complete the GPS points of a trip are with the screen off, and use every point the phone gives.
- App: `src/location/tripCounts.ts` counts what the phone gave (`got`), what was saved to send (`kept`) and what came after a newer point (`older`). Totals go with each batch as
  `phone`. The queue sends by time and removes exactly the points that were sent.
- Server: `etel_meter_fill_late` (`lib/ride_meter.php`). A point older than the last counted one goes between its two neighbours in `ride_path_points` when they are 8 s or more
  apart, and adds only the extra metres. Same limits for accuracy, standing and 120 km/h; once; only while the trip is in progress. `get_ride_path` reads by `recorded_at`.
- `ride_gps_trips` (made at first use): the phone's totals, counted, put back, holes of 15 s or more (`ETEL_RIDE_HOLE_SECONDS`). `gap_km` (60 s) did not change.
- Read it: `phone_got` far under (trip seconds / 5) = the phone makes the holes. `phone_got` high and used + put_back low = lost on the way.
- Tests: `tests/pointQueue.test.js`, `driver_location_batch_smoke.py` part 8b, `driver_test_week_smoke.py` part 1b.

#### N2 (31 Dec 2026, draft PR, app + server files): the native Home. Dagi said "Continue to N2" before the end of the test week
- Who gets it: `nativeDriverOpens` in `src/hub/driverGate.ts`. The switch AND the owner's number AND at least APK 22 (`NATIVE_MAP_MIN_CODE`): APK 21 has no Google Maps
  key. App GPS keeps the owner's number (21), so the test week goes on. Role driver or courier. All others: the web Driver, no change.
- Map guard (`src/driver/nativeDriver.ts`): a note is saved before the map opens and cleared when it is ready or closed. Two notes left in a row on one APK = web Driver.
- `src/screens/DriverHomeScreen.tsx`, `src/driver/`: `homeLogic.ts` (all rules, no React), `useDriverHome.ts` (reads: rides 5 s, profile 15 s, areas 60 s, debt 120 s, only on
  screen), `homeActions.ts` (go online / offline sent once; no answer = `driver_get_profile`), `HomeMap`, `HomeTop`, `HomeSheet`, `HomeWindows`, `DriverTabs`.
- Home is native. Offers, Money, Chats, Profile, a new ride and a trip open the web Driver page on that tab (`WebApp` with `page`, script `pageScript`); Back = native Home,
  which closes the web page (`closeApp`). `appGps` is always on with the native Driver, so the app is the only sender.
- Restart: `src/driver/openDriver.ts` asks the server once: trip opens the trip, online opens Home. An alert opens the ride with Home below it.
- Location "only while using" is enough for the native Driver: Android lets a location service that starts with the app in front go on. NOT tested on a phone.
- Alerts: one ring for a ride (`wasRung`), Home also rings by itself. Button "See ride" (`categoryId` in `webpush.php`). No "Decline": could not be tested with a closed app.
- `driver_get_demand` gives `area` (zone name). The APK build stops without the two Google secrets; tick `without_google` to build without.
- Web Driver: no coloured band behind the header (`driver-app-fit.css?v=2`), no "Keyboard shortcuts" line on the map.
- Tests: `tests/nativeHome.test.js`, `tests/nativeFlow.test.js`. Pictures `docs/phase2-mockups/driver-native-steps/n2-*.webp`. Amharic `src/i18n/am_driver.ts` is a draft.
- Not native until N3: accept, PIN, trip. So with N2 alone a ride takes one step more than the web Driver.

#### N3a (31 Dec 2026, draft PR, app + 2 server files): new ride (ND2), counter-offer, going to pickup, PIN (ND3). Dagi: "Continue to n3"
- Same map and same screen as Home (`DriverHomeScreen.tsx`): the sheet changes. No second map, so the map guard stays as it is. No tab bar on these pages.
- `src/driver/rideLogic.ts` (all rules, no React), `rideActions.ts` (accept, start, cancel, counter-offer: each sent ONCE; no answer = `driver_get_profile` or the list is asked),
  `useRideFlow.ts` (what is open, news, gone), `RequestSheet`, `PickupSheet` (pickup and PIN), `RideTop` (place, map app, SOS), `Bits` (buttons, ring without svg).
- A new ride opens by itself (not over a window or a question; a tap in the first 0.6 s does nothing). Back closes it, the card "1 new ride" stays on Home.
- Time left: `left_s` from the server (`api/lib/ride_request_extra.php`, also `payment_method`, `rider_rating`, `rider_trips`). Old server: `expires_at - created_at - age_s`.
  The phone only counts the seconds since the answer. A trip booked for someone else shows no stars and no trips.
- Before "This ride is gone" the server is asked if the ride is this driver's own trip (a rider can take the counter-offer at that moment).
- "You keep" = price less `driver_get_commission`; never a percent. Highest counter-offer = `offer_max` of the server.
- "I have arrived" is only a page on this phone (as on the web), saved for one trip. The PIN is not saved. A street hail has "Start trip" at once; the server can still ask for a PIN.
- After Start trip: the native trip page (N3b). Message opens the web chat (`pageScript('ridechat')`; `RideChat` is a `const`, it is not on `window`).
- The way on the map is a dashed straight line: the app has no road way. "Free until 3:00" of the picture is not shown: the server does not give it.
- Tests: `tests/nativeRide.test.js`, `delivery/tests/ride_request_extra_smoke.py`. Pictures `n3a-*.webp`. Amharic is a draft.
- Phone test list: 1 new ride with the app open, 2 tap on an alert with the app closed, 3 two drivers take the same ride, 4 counter-offer taken and not taken, 5 Google Maps and Waze,
  6 wrong PIN, right PIN, 7 no internet while tapping Accept, 8 rider cancels before pickup, 9 close and open the app on the PIN page.

#### N3b (31 Dec 2026, draft PR, app + 2 server files): the trip (ND4), waiting, no internet (ND9), notice (ND8), "Is the trip finished?", End trip, cash and stars (ND5). Dagi: "Start N3b"
- Same map and screen. `src/driver/tripLogic.ts` (all rules, no React), `useTripFlow.ts` (state), `TripSheet.tsx` (pages, the gold button stays below the scroll), `rideActions.ts` (`endOnce`, `cashOnce`, `waitOnce`, `stillOnce`, `rateOnce`).
- The phone counts no price. Km, price and details come from `driver_get_profile` every 5 s. New server fields (`api/lib/ride_trip_extra.php`, called in `rides_get_active_for_driver`): `trip_s`, `is_group`, `cash_due`.
- The amount to collect is `cash_due` / `fare_final` (what "Cash received" settles), not `fare_total` (the meter). An agreed price shows as "Agreed price".
- End trip: a question, then the saved points are sent (4.5 s). Points left = a second question (Wait / End now). Each write goes once; no answer = the state is asked. Waiting: the state is asked first, because the server only knows "switch".
- "Cash received" asks once more with the amount. A trip paid in the app has no such button and closes by itself. Stars go to the server after the trip is closed. "Trip finished" leaves after 10 s.
- GPS line: works / looking / stopped (about 50 s without a point) / location off / how many points are saved. No internet = yellow box, last numbers stay.
- ND8: Android lets the app change the notice only while the app is open, so it says "On a trip. GPS is working" without a price. Also for the web Driver with App GPS.
- "Is the trip finished?" = `still_ask` of the server, on the sheet (SOS stays free). Closed = quiet 5 min, "No, I am waiting" = 15 min. A tap on that alert opens the Driver.
- App closed and no internet in a trip: opened again it says "You are on a trip", the GPS starts again; the numbers come with the internet.
- Not built: the "route so far" picture of the web page. Group riders and the chat open the web page.
- Tests: `tests/nativeTrip.test.js`, `delivery/tests/ride_trip_extra_smoke.py`. Pictures `n3b-*.webp`. Amharic is a draft.
- Phone test list: 1 whole trip with the screen off, 2 internet off 5 minutes in the trip, 3 End trip with weak internet, 4 stand still 10 minutes, 5 Start and Stop waiting, 6 cash trip and stars,
  7 wallet trip, 8 agreed price, 9 Google Maps on top with the golden light, 10 swipe the app away in the trip and open it, 11 SOS (tell the office first).

#### N4a (31 Dec 2026, draft PR, app only): the Money tab (pictures 9 and 12 of driver-2.webp), top up, cash out, weekly statement, tips, fuel log. Dagi: "Yes"
- `MoneyPage.tsx` lies over the map inside `DriverHomeScreen` (tab `money` in `TABS` has `page: null`). "Details" and "Pay now" open it (`moneyPage()` in `homeLogic.ts`). Pages: `CashOut`, `TopUp`, `ChapaPay`, `StatementPage`, `Tips`, `Fuel`; rules in `moneyLogic.ts` (no React), writes in `moneyActions.ts`, loading and "ask first, send once" in `useMoney.ts`.
- All numbers come from the server. The share of Etel is an amount in birr; no percent on any page, also not in "Share statement" (the older `shareText()` prints one, do not use it here).
- Each write goes once after a question. No answer = `driver_payout_options`, `driver_get_topup_history` or `driver_list_fuel_logs` is asked. An older request of the same amount never counts (only an id above the last one that was seen). `driver_cashout` keeps the money reserved when Etel Pay is not sure: the page says "on its way, do not send it again".
- `driver_payout_options.ways` lists only what the office pays (telebirr, cbe, abyssinia); Etel Pay is added by the app (`payWays`).
- Chapa opens in its own page without the sign-in; only payment hosts. The server's `chapa-return.php` asks Chapa, then the page would go to the web Driver: there the app closes it and asks the top-up history for the `tx_ref`.
- A new ride opens over Money and what was typed stays. Only while money is being sent, a question or the Chapa page is open does it wait (it still rings).
- Not built: "Your performance" of the web page. No clipboard module in the APK: numbers are copied by press and hold.
- Tests: `tests/nativeMoney.test.js`. Pictures `n4a-*.webp`. New words in `src/i18n/am_money.ts` (draft).
- Phone test list: 1 the week and today against the web page, 2 Pay now fills in the amount, 3 the keyboard does not cover the field, 4 receipt photo, 5 one small Chapa payment and back, 6 press and hold a number, 7 cash-out request and Cancel request, 8 a new ride while you type, 9 internet off while you send, 10 Share statement, 11 fuel save and remove.

#### N4b Offers, group trips, driver code, chats, news (app only, no zip)

- Tabs Home, Offers, Money and Chats are native. Profile followed in N4c. `nativePage()` in `homeLogic.ts` says where each link opens. One page at a time lies over the map (`over` in `DriverHomeScreen`); a new ride opens above it and what was typed stays.
- New files in `src/driver/`: `offersLogic.ts`, `chatLogic.ts`, `qr.ts` (rules, no React), `offerActions.ts` (every write, sent once), `useOffers.ts`, `Page.tsx`, `OffersPage.tsx`, `GroupPage.tsx`, `CodePage.tsx`, `ChatsPage.tsx`, `RideChat.tsx`; words in `src/i18n/am_offers.ts`.
- Offers: `driver_get_pull_requests` every 10 s when open, 30 s for the number on the tab. "Take this trip" is the normal accept (`flow.takeOffer`).
- Group trips: riders, shares, seats, message, remove and cancel are native. POSTING a new one opens the web form: the web sends the road km from Google (`route_km`); without it the server counts a straight line and the price would be lower. A native form needs the road km on the server first (owner decides).
- Also opened from the way to the pickup and from the trip, with SOS. A new ride that is a group says so (`driver_group_tags`).
- Driver code: the QR is drawn with Views (version 3, level M; no module). No "Copy code" (no clipboard module in the APK): the code can be selected, or Share link. Link a rider by phone, Etel Code or EtelID is there; the scan of the rider's card is only on the web (no camera scan module).
- Chat of a trip: read every 3 s, one message on its way at a time, no answer = look first, then the driver may tap to send again. Rows of the web that are not here: "Warnings" (the web shows a fixed text, not a real check) and the four learning cards.
- Test: `tests/nativeOffers.test.js`. Pictures: `driver-native-steps/n4b-*.webp`.

#### N4c Profile, vehicle, documents, invite, help, settings (app only, no zip)

- All five tabs are native now. `NATIVE.profile` in `homeLogic.ts`; the web Driver opens only for a new group trip, for sign-up papers and for "More settings".
- New files in `src/driver/`: `profileLogic.ts` (rules, no React), `profileActions.ts` (every write, sent once, then the server is asked when no answer came), `ProfilePage.tsx` (list, extra job, invite, how ETEL Money works, settings), `DocPage.tsx`, `VehiclePage.tsx`, `PhotosPage.tsx`, `ProblemPage.tsx`, `ProfileParts.tsx`; words in `src/i18n/am_profile.ts`; small vehicle pictures in `assets/vehicles/`.
- Documents: Insurance, Technical inspection, Road fund, Driving licence. The driver types the end date as it stands on the paper, Gregorian or Ethiopian, and sees both. "Soon" = 30 days or less, as on the web. A document in review does not open: the server takes one at a time.
- Home shows one line, "Fix my documents" or "The office asks you to fix something" (`driver_get_fix_request`). Vehicle photos are sent in the app; a selfie, licence or plate that the office asks for opens the web form.
- Vehicle: a change of a registered driver waits for the office; the driver goes on with the vehicle of now.
- Settings reuse `ProfileCard` (`plain` = without the name). Two-step sign-in, agreements and the receipt printer stay on the web. No "Copy" for the invite code (no clipboard module): press and hold, or Share.
- "Report a problem" is a link during a trip (`submit_ride_issue`), with SOS on the same page.
- `uploadImage(uri, type)`: photos now carry their kind, also the top-up receipt.
- Test: `tests/nativeProfile.test.js`. Pictures: `driver-native-steps/n4c-*.webp`.

#### N5 Who has what on the phone, and the test list (app + server files)

- Admin > ETEL app > Native Driver > "Drivers and their phones": native or web Driver, APK number, day of the app code, last position, alerts yes or no, GPS points waiting.
  Listed: the chosen drivers, and every driver heard from in 14 days. No position, name or phone number is stored in the new table.
- Server: `api/lib/driver_app_state.php` (table `driver_app_state`, made at first use), action `driver_app_state` in `HubAppsController.php`.
- App: `src/driver/stateReport.ts` (rules) and `phoneState.ts`. Sent when a Driver is opened, and every 5 minutes while the GPS task runs. An old server: nothing happens.
- Test list: `docs/driver-native-test.md` (English and Amharic draft). "Open for all" is the two switches, only after the owner's go.
- The old native screens (`MainTabs`, `ActiveRide`, `Wallet` ...) are still in the app. Ask the owner before deleting them.
- Tests: `tests/driver_app_state_smoke.py`, `tests/ui_admin_etel_driver.js`, `Etel-Driver-App/tests/appState.test.js`.

## Screen fixes after the first phone pictures (31 Dec 2026, draft PR)
- `css/driver-app-fit.css` + `js/driver-app-fit.js` (load last): the driver's own vehicle on the map is never turned, it only faces left or right (12 m to one side); "Online" instead of "Ready for rides"; "Go offline" moved from the phone header to the menu (also still on Home); no city pill during a trip.
- Inside the ETEL app (`html.etel-in-app`) the page does not add the phone's edge room (`env(safe-area-inset-*)`), because the app's bar already does. Only the Driver page; other web apps in the ETEL app may need the same.
- App: `pushStatus.ts`. The home card says "alerts on" only after the server saved the phone's alert address, else "alerts not ready".
- Proof: `delivery/tests/ui_driver_app_fit.js` (by hand), `check_driver_app_fit.py`, `Etel-Driver-App/tests/pushStatus.test.js`.

## Offers pop-up for rider and driver (25 Dec 2026)
- Problem: price offers were not clear. The rider saw driver offers only in a list on the Searching screen, and only while that screen was open. The driver saw only a small "Rider's offer" tag on the request card.
- Fix: a clear pop-up card at the top of the screen on both apps. It shows the price in big numbers, who and where, a countdown line, ONE gold "View" button and a quiet "Later". A short chime and a vibration help. Several offers wait in a queue ("+2 more"). The same offer is shown once.
- Rider: a new driver offer pops up on any screen while the trip is searching; "View offers" opens the list where the rider accepts or declines. Driver: a new rider offer, or an offer the rider raised, pops up; "View offer" opens Home and marks the request card. Nothing is accepted by the pop-up itself.
- The request card tag now says "Rider's offer ETB 300" in an amber pill, and Counter-offer is a clear bordered button.
- Not tested: two real phones, real background notifications, real sound. No server change. Amharic, Oromo, Tigrinya and Somali words are DRAFTS.

### Courier L1 (tip row on Delivered, DRAFT PR 25 Dec 2026)

- After K10 Dagi picked the "not built" list: tip row and trip time, Call shop, Busy now chip, Problem button. Plan: L1 tip row (no server change), L2 Call shop + trip time (read-only server additions to the courier's own orders: shop phone and accepted_at), L3 Busy now (area names in the demand data), L4 Problem (needs a design talk first).
- L1: the Delivered screens (shop order and package) show Delivery pay, Tip (only when there is a tip) and You earned. The courier's own orders already carry `courier_pay`, `courier_tip` and `delivery_fee` (= pay + tip), so there is no server change. The app asks the delivered list once more because the tip can arrive when the customer confirms.
- Files: `js/courier-k5.js?v=3`, `css/courier-k5.css?v=2`. Tests: `tests/ci/check_courier_k5.py`, `tests/ui_courier_k5.js`.

### Courier L2 (Call shop + trip time, DRAFT PR 26 Dec 2026)

- Server (read-only): `api/controllers/OrderController.php`, the courier's own order list (`courier_get_my_orders`) now also returns `courier_accepted_at` and `sg_phone`. `sg_phone` is the shop owner's account phone and only comes while the order is assigned, picked up or in transit. It is never sent for a delivered order, on the open-jobs list, or to another courier. Upload this server file BEFORE the app files.
- Test first: `tests/courier_shop_phone_smoke.py` (runs in `run_integration.sh`).
- App: a "Call shop" tile (a real phone link) on the To the shop card; "Trip time N min" on the Delivered screens; "N min" in each History row. Trip time is accepted to delivered, shown only when it is between 1 and 600 minutes.
- Files: `js/courier-k4.js?v=3`, `css/courier-k4.css?v=4`, `js/courier-k5.js?v=4`, `js/courier-k8.js?v=2`. Tests: `tests/ci/check_courier_l2.py`, `tests/ui_courier_k4.js`, `ui_courier_k5.js`, `ui_courier_k8.js`.
- Next: L3 Busy now chip, L4 Problem button.

### Courier L3 (Busy now chip, DRAFT PR 26 Dec 2026)

- Server (read-only): `courier_get_demand` in `api/controllers/OrderController.php` now adds `area` (the nearest zone name, for example Stadium or Tabor) to each hot area. Counts and a public place name only. Upload this server file BEFORE the app files.
- Test first: a new check in `tests/courier_demand_smoke.py`.
- App: Home (offline) shows a chip "Busy now: <area>" when the busiest area is medium or high. Nothing shows when it is quiet or the call fails.
- Files: `js/courier-k2.js?v=2`, `css/courier-k2.css?v=2`. Tests: `tests/ci/check_courier_l3.py`, `tests/ui_courier_k2.js`.
- The zone names are the app's own zones (Stadium, Mehal Ketema, Tabor ...). The mockup's "Piassa" is not one of them.
- Next: L4 Problem button.

### Courier L4 (Problem button, DRAFT PR 26 Dec 2026)

- No new table and no new admin screen. A report is saved in the existing `order_issues` table, so staff already see it in Admin > Order issues and in the notification centre (Deliveries tab).
- Server: new action `courier_report_problem` (`api/controllers/OrderController.php`, routed in `api/boot.php`, throttled 20 per 10 minutes). Only the courier of an order that is in progress. Four reasons: shop closed or not ready, customer not answering, wrong address, accident or vehicle broke. The same reason twice in 10 minutes is saved once. It never changes the order: the courier keeps it and staff decide. Upload `OrderController.php` and `boot.php` BEFORE the app files.
- Test first: `tests/courier_problem_smoke.py` (18 checks, in `run_integration.sh`).
- App: `js/courier-l4.js?v=1`, `css/courier-l4.css?v=1`, loaded on both pages after K10. A red-outline "Problem" button at the end of each accepted order card; a sheet with the four reasons, an optional note and a gold "Send report". No signal: a plain message, nothing is queued.
- Tests: `tests/ci/check_courier_l4.py`, `tests/ui_courier_l4.js`.
- Next: nothing planned from the "not built" list. Open: cash limit decision, Amharic check by a native speaker, real-phone test.

## driver.etel.et sign-in stuck on "Opening sign in..." (27 Dec 2026)
- Problem (phone screenshot): `driver.etel.et/login?redirect=driver/&role=driver` never opened the sign-in page.
- Cause: the small signpost pages `delivery/driver/login.html` and `delivery/courier/login.html` (made on 18 Dec for ride.etel.et/driver/login.html) clash with the short-name rules of 20 Dec. On driver.etel.et the server looks in the driver folder first, so `/login` showed the signpost instead of the real sign-in page, and the signpost sent the phone to `/login.html`, which the server turns back into `/login`: a loop that never ends.
- Fix: the signpost now goes to `/delivery/login.html` (the real page, by its full path) when the address has no `/driver/` part, and stops after one send (loop guard `_s=1`). Long addresses and ride.etel.et/driver/ work as before. Upload only `delivery/driver/login.html` and `delivery/courier/login.html`.
- Not tested: the live server rules (the test copies them).

## Seats per vehicle, set by the admin (28 Dec 2026)
- Problem: the system said the Qute has 3 seats, but a Qute carries 4 riders plus the driver. The seat numbers were fixed in the code.
- Now the admin sets the seats of every vehicle: Admin > Pricing > Ride fares > the vehicle card > "Passenger seats (the driver is not counted)". Press Save on that card. Riders see it in the vehicle list ("4 seats"). Defaults until you set it: Bajaj 3, Qute 4, Moto 1, Car 4, EV Bajaj 4, Minibus 12, any new vehicle 4.
- Group (shared) trips follow the seats too, never more than 4 riders: a Qute now allows 4.
- Live prices checked (read only): Bajaj base 60 + 30 per km, Qute base 120 + 30 per km, Moto 40 + 20, Car 150 + 35, Minibus 156 + 41.6, EV Bajaj 80 + 25. So "set the Bajaj and Qute prices" is done and is removed from the owner reminders.
- Not tested: the first real save on the live database (it adds the column `seats` to `ride_fare_rules` when the Pricing page is first opened by an admin), a real phone. No new words, so no translation files change.

## Driving licence end date (28 Dec 2026)
- Dagi asked for a licence row in Documents. Done as the 4th document, the same way as insurance, technical inspection and road fund: the driver sends the end date printed on the licence and a photo, staff check it, and the approved date is the live date.
- The driver sees "Driving licence" with its end date and status (OK, Soon, Expired, In review, Missing) in Documents and in Profile. Every driver who has not added it yet sees "Fix my documents: Driving licence" on Home until they send it.
- Staff: the Driver desk documents list and the review queue now show the licence; staff can also type the date themselves (Set). The traffic check (NFC) shows the licence end date next to the other documents. Expiry reminders (14, 7, 3, 1 days, today, expired) and the owner's "block going online with an expired document" switch cover the licence too (the switch is still OFF by default).
- Also fixed on the way: only a driver can send a document for review (before, any signed-in person could).
- Not done on purpose: the admin "Register a driver" wizard does not ask for the licence end date yet; staff can add it afterwards.
- Tested with a real server and database here (smoke, 24 checks). Not tested: the admin screens in a browser, a real phone, the live database.

## Web Driver: the money page and the Message buttons (31 Dec 2026, draft PR). Dagi: "Yes"
- The money page (`driver-ontrip.js`) shows what the server settles: `cash_due` (new in the answer of `driver_arrived`), then `fare_final`; never `fare_total`, which is the price of the meter.
  Group trip: "Collect" = the cash part, "Trip" = the whole price. "You keep" is hidden for a group trip and a promo trip, as in the native Driver. The page starts at the amount, also when the trip page was scrolled.
- Message (`driver-trip.js`, `driver-ontrip.js`, rider: `ride-w2-more.js`): RideChat is a `const` of the page, so it is not on `window`: use `typeof RideChat`.
- `css/ride-chat-look.css` (driver and rider): light window in the light theme, small text 13px, the time beside the words. The bundles are not changed.
- Tests: `tests/ui_driver_amount_chat.js`, `ui_ride_w2.js`, `ride_trip_extra_smoke.py`, `ci/check_driver_amount_chat.py`. Pictures `web-driver-amount-chat*.webp`.

## Driver "Cash received" (28 Dec 2026)
- Before: after the driver pressed End trip on a CASH trip, only the rider confirming in the app (or the server closing the trip 30 minutes later, or staff) finished it. A rider with no data or no app left the driver waiting.
- Now the billed screen of a cash trip has ONE gold button, "Cash received". The driver taps it after taking the money and the trip is finished at once, with the same money rules as the rider's confirm (cash total, commission, trip count). The rider can still confirm in the app; whichever comes first wins and nothing is paid twice.
- Safeguards: only the trip's own driver; only after End trip; only cash trips (wallet and Chapa trips are finished by the rider's payment); a very high fare (above the review limit, ETB 2000 by default) is not settled but sent to the office, as the 30-minute close already does; every tap is written to the trip's issue log ("driver_cash_received") and the rider gets a message so a wrong tap can be reported.
- Not tested: a real phone, the live database, real push messages.

## Driver cash-out to Telebirr or a bank (28 Dec 2026)
- Before: Cash out in the driver's Money tab was a plain browser box that could only pay the driver's Etel Pay wallet.
- Now it opens a proper sheet with four ways: Etel Pay wallet (instant, as before), Telebirr, CBE and Abyssinia. For the last three the driver gives the amount, the account number and the name on the account.
- ETEL has no Telebirr or bank connection that can send money, so the OFFICE PAYS BY HAND. The request holds the amount at once (it leaves the driver's balance so it cannot be cashed out twice). In Admin > Ride Payments > **Cash-outs** staff see each request, send the money from their own Telebirr or bank app, then press **Mark paid** and type the transfer reference. **Reject** needs a reason and the amount goes back to the driver. The driver can cancel while it is still waiting. The driver is told by a message either way.
- Rules: one waiting request per driver; smallest ETB 100 (change it with the pricing rule `driver_payout_min`); never more than the balance; the status change is the claim, so a double click or a cancel at the same moment never pays or returns the money twice.
- Not tested: a real phone, the live database, real push messages. Nothing is sent to Telebirr or a bank by the server.

## ETEL app 1.7.1: coloured icon (28 Dec 2026)
- Problem: on phones with Android 13 "Themed icons" the all-in-one ETEL app icon showed grey, because its adaptive icon had a monochrome layer.
- Fix: that layer is removed (`Etel-Driver-App/app.base.json`), version 1.7.1 (`runtimeVersion` stays "1" on purpose, so old and new APKs keep sharing updates). The small notification icon is not touched.
- This needs a NEW APK. Dagi builds it (GitHub workflow "Build Android APK (GitHub)"), uploads it, then `delivery/app/version.json` gets the new code, name, sha256 and size.
- Not tested: a real build or a phone with Themed icons.

## Register a driver: the licence end date (28 Dec 2026)
- The admin "Register a driver" wizard now asks **"Licence valid until"** on the Licence step. It must be a real date that is not in the past. When any licence detail is typed, the date is required; the Review list shows "Licence end date" and a driver cannot be switched on now without it.
- It is saved as the driver's **Driving licence** end date, the same date the driver sees under Documents and that the expiry reminders and the traffic check use. The server also refuses to switch a driver on without it.
- A driver saved for review without a licence still works; the result lists "licence end date" as missing.
- Not tested: the live database, a real phone.

## ETEL app 1.7.1 built and offered to the in-app updater (28 Dec 2026)
- Built on GitHub (run 52356537396, release `app-build-4`): version 1.7.1, code 20, 48,554,337 bytes, sha256 1b037d2871b0e0efab5dd6330fccbfeccd44d7a8d60d07f40e07d4cac5935249. I downloaded it and the hash matches; its adaptive icons have no monochrome layer.
- `delivery/app/version.json` now offers code 20; the guard `check_app_version_json.py` was raised to match. Upload the same `etel.apk` to `delivery/app/etel.apk` (the updater) and, if you want the master page to match, as `ኢE_Etel.apk`.
- Not tested: installing it on a phone, the in-app update, a phone with Themed icons.

## Etel-ID: admin dialogs no longer show to ordinary members (29 Dec 2026)
- Dagi's photos: the EtelID portal showed all admin dialogs (Members Controller, Pages, Media Library, Menus, Theme & Branding, Reset Password, Write NFC Card, Biometric Center) as plain text down the page.
- Cause: since A1 the stylesheet that styles and hides them, `public/css/etelid-adminkit.css`, was linked only inside `templates/portal/admin.php`, which stops early for members who are not the site admin or staff. The dialog HTML is on the page for everybody.
- Fix: `templates/portal.php` links that stylesheet in the head for every member; `templates/portal/admin.php` no longer links it. Upload `templates/portal.php` and `templates/portal/admin.php` only.
- Tests: `EtelId/tests/premium_a3_unit.php` (CI) and `EtelId/tests/ui_premium_a3.js` (by hand). The browser test fails on the old code (all ten dialogs show) and passes now.
- Not tested: the live site, a real phone, a real WordPress render (the test builds the page from the stylesheets the head loads).
- Also found: the live site answers 404 for three icon files (`etelid-apple-touch-icon.png`, `etelid-icon-192.png`, `etelid-icon-512.png`) that exist in the repo.

## Courier pay for packages: their own share, 90% by default (31 Dec 2026)
- Dagi's decision: packages company 10% / courier 90%; food company 40% / courier 60%; the admin can change both.
- Before: a food order saved the courier's share when placed (100 minus `dfee_company_pct`, live 60); a package saved none and the courier got 100% of the package price (the courier-pay engine needs a shop pin, packages have none).
- Now: `api/lib/package_orders.php` (`etel_package_create`) saves `orders.courier_pay` and a note for every new package from the package setting `company_pct` (table `package_settings`, default 10, 0 to 100). It does not use the food percent or the food switch. Old package orders are not changed. The tip is still 100% the courier's.
- Admin: Admin > Packages > Rules > "Company share and courier pay" (new card, saves with `admin_package_setting_save`). Food stays in Admin > Delivery fees.
- Upload: `api/lib/package_orders.php` FIRST, then `js/admin-packages.js`, `admin.html`, `sw.js`.
- Test first: `tests/package_courier_share_smoke.py` (16 checks, in `run_integration.sh`), `tests/ui_admin_package_prices.js` (34 checks), `tests/ci/check_package_courier_share.py`.
- Open: Admin > Courier pay (`courier_pay_*`) does not drive new orders; remove it or make it the real courier price list (Dagi to decide). Package prices (customer side) are in Admin > Package rates, not changed.
