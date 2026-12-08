# Builds the SDD, SRS, Security Documentation and User Guide for EtelGebeya (the Etel Market) in the Etel group look.
# Security Documentation = docs/INSA_FINDINGS_EtelGebeya.md (September 2026 code review) converted, plus a section on what changed since.
# SDD, SRS and User Guide are written from the code in EtelGebeya/ (checked December 2026). Not audited; live server not checked.
# Run from this folder:  python3 build_gebeya_docs.py OUT_DIR   (needs python-docx and Pillow)
import os, re, sys
import build_company_docs as C
import build_ride_v13 as R

VER = '1.0'
HERE = os.path.dirname(os.path.abspath(__file__))
STATUS = ('Status: written from the code in the repository (EtelGebeya/). It has not been audited by INSA, and the live server was not checked against it. '
          'Items in [square brackets] must be filled or confirmed by the Etel team.')
META = ['Version %s | %s | Etel Family Technology and Business Group' % (VER, C.DATE), STATUS]
SUB = 'EtelGebeya (Etel Market)'

def new(title):
    b = C.B(); b.cover(title, SUB, META); return b

def finish(b, out, key, short):
    R.VERSION = VER
    R.letterhead(b.doc, key, short)
    b.doc.save(out)

# ------------------------------------------------------------ markdown subset -> document
def inline_runs(b, p, text, size=10.5, base_bold=False):
    parts = re.split(r'(\*\*[^*]+\*\*|`[^`]+`)', text)
    for part in parts:
        if not part:
            continue
        if part.startswith('**') and part.endswith('**'):
            b.run(p, part[2:-2], size, True)
        elif part.startswith('`') and part.endswith('`'):
            b.run(p, part[1:-1], size - 1.5, base_bold, mono=True)
        else:
            b.run(p, part, size, base_bold)

def md_into(b, path, start_at='## 1.'):
    lines = open(path, encoding='utf-8').read().split('\n')
    i = 0
    while i < len(lines) and not lines[i].startswith(start_at):
        i += 1
    para = []
    def flush():
        if para:
            p = b.par('', after=6)
            inline_runs(b, p, ' '.join(s.strip() for s in para))
            del para[:]
    while i < len(lines):
        ln = lines[i]
        if ln.startswith('```'):
            flush(); i += 1; code = []
            while i < len(lines) and not lines[i].startswith('```'):
                code.append(lines[i]); i += 1
            b.code('\n'.join(code)); i += 1; continue
        if ln.startswith('|'):
            flush(); rows = []
            while i < len(lines) and lines[i].startswith('|'):
                cells = [c.strip() for c in lines[i].strip().strip('|').split('|')]
                if not all(re.match(r'^-+:?$', c) for c in cells):
                    rows.append(cells)
                i += 1
            n = len(rows[0])
            def cell(t):
                out = []
                for part in re.split(r'(\*\*[^*]+\*\*|`[^`]+`)', t):
                    if not part:
                        continue
                    if part.startswith('**'):
                        out.append((part[2:-2], True, False, False))
                    elif part.startswith('`'):
                        out.append((part[1:-1], False, False, True))
                    else:
                        out.append((part, False, False, False))
                return out
            hdr = [re.sub(r'[*`]', '', c) for c in rows[0]]
            body = [[cell(c) for c in (r + [''] * (n - len(r)))[:n]] for r in rows[1:]]
            w = [1.4, 0.6, 2.0, 2.4] if n == 4 else ([2.4, 3.8] if n == 2 else None)
            if n == 4 and rows[0][0].lower() == 'route':
                w = [1.7, 0.6, 2.0, 2.2]
            b.table(hdr, body, w); continue
        m = re.match(r'^(#{2,4}) (.*)', ln)
        if m:
            flush()
            t = re.sub(r'[`*]', '', m.group(2))
            (b.h1 if len(m.group(1)) == 2 else b.h2 if len(m.group(1)) == 3 else b.h3)(t)
            i += 1; continue
        if ln.strip() == '---' or not ln.strip():
            flush(); i += 1; continue
        m = re.match(r'^(\s*)([-*]|\d+\.) (.*)', ln)
        if m:
            flush(); text = m.group(3); i += 1
            while i < len(lines) and lines[i].startswith('  ') and lines[i].strip() and not re.match(r'^\s*([-*]|\d+\.) ', lines[i]):
                text += ' ' + lines[i].strip(); i += 1
            ind = 0.25 + 0.25 * (len(m.group(1)) // 2)
            p = b.par('', indent=ind, hanging=0.2, after=3)
            b.run(p, (m.group(2) + ' ') if m.group(2)[0].isdigit() else '• ')
            inline_runs(b, p, text)
            continue
        para.append(ln); i += 1
    flush()

# ------------------------------------------------------------ SDD
def sdd(out):
    b = new('System & Architecture Design Document (SDD)')
    b.note('Companion to the SRS, the Security Documentation and the User Guide for EtelGebeya. EtelGebeya is the Etel Market: a multi-vendor marketplace for Ethiopia, in English and Amharic.')
    b.h1('1. Architectural Overview')
    b.body('EtelGebeya is a PHP 8 and MySQL web application with its own small MVC framework (no third-party framework). One front controller (public/index.php) registers all routes with a Router. Controllers in app/Controllers handle requests, core services in app/Core do the shared work, models in app/Models wrap the tables and views in app/Views render pages. A second, older entry point, api/admin.php, is a flat action-dispatch API used by the static admin console (admin.html and admin-panel.js).')
    b.h2('1.1 Three kinds of user, four panels')
    b.bullet('Storefront and account (customers): browse, cart, checkout, orders, addresses, wishlist, reviews.')
    b.bullet('Vendor panel (/vendor-panel): sellers manage products, suppliers, the platform catalog, orders, payouts and shop settings.')
    b.bullet('Courier panel (/courier): couriers from the Etel Group driver network see and move deliveries.')
    b.bullet('Admin: the MVC admin pages (/admin) and the admin console (admin.html with api/admin.php) for approvals, orders, money, disputes, staff and diagnostics.')
    b.h2('1.2 Scope')
    b.body('In scope: everything under EtelGebeya/. Out of scope: Etel Pay, EtelID and Etel Delivery themselves. EtelGebeya calls them as external services.')
    b.h1('2. Technology Stack')
    b.table(['Layer', 'Technology', 'Where it is used'], [
        ['Server', 'PHP 8, MySQL (PDO, prepared statements); SQLite for local development and tests', 'app/, api/, public/index.php'],
        ['Client', 'HTML, CSS, vanilla JavaScript; storefront style etel-v2.css, admin style admin.css', 'app/Views, public/assets, admin-*.js'],
        ['Languages', 'English and Amharic (i18n JSON files); Oromo, Tigrinya and Somali drafts for shopper pages', 'app/Core/I18n.php, app/Views/i18n'],
        ['Maps', 'Google Maps address picker for vendor pickup points; Nominatim geocoding proxy', 'GeocodeController, vendor settings'],
        ['Payments', 'Etel Pay wallet (with escrow), cash on delivery, Telebirr and CBE by reference, Chapa', 'app/Core/PaymentMethods.php, EtelPayClient, ChapaClient'],
        ['Identity', 'Local accounts; EtelID sign-in and hand-off sign-in for staff', 'EtelIDClient, api/etelid_*.php'],
        ['Alerts', 'Web push to admin phones; cron every 5 minutes', 'api/push.php, cron/push_alerts.php'],
        ['Hosting', 'Shared cPanel hosting at ethelmarket.com/EtelGebeya/, also shop.etel.et; manual file deploy through the updater', 'updater.php, deploy/']])
    b.h1('3. Key Components')
    b.table(['Component', 'Responsibility'], [
        ['public/index.php, app/Core/Router.php', 'Front controller and routes (GET and POST only; state changes are POST)'],
        ['StorefrontController, CartController', 'Browse, search, category, vendor and product pages; session cart'],
        ['CheckoutController', 'Re-derives every amount on the server, validates coupons and shipping, verifies Etel Pay transactions, creates the order'],
        ['CustomerController', 'Account, orders (own only), cancel, confirm received, dispute, addresses, wishlist, reviews'],
        ['VendorController', 'Vendor sign-up and panel; every query scoped to the seller\'s own seller_id'],
        ['CourierController', 'Courier panel; account with the courier role gets a couriers row on first visit'],
        ['AdminController, api/admin.php', 'Approvals, orders, payments, catalog, categories, settings, audit tool; capability-gated actions'],
        ['PaymentController', 'Return and notify endpoints for Telebirr, CBE and Chapa; never mark an order paid without verification'],
        ['EscrowService, EscrowRule', 'Money held per (order, seller); release on confirm, auto-release, dispute resolution; PIN release rule'],
        ['PaymentMethods', 'Shows a payment method only when it can really work (switch on, real details set)'],
        ['DeliveryQuote, DeliveryJob', 'Optional link to Etel Delivery for price and courier jobs; off by default'],
        ['OrderFulfillment', 'Moves order status from item status so orders and items never disagree'],
        ['SchemaGuard', 'Adds missing columns itself, because there is no migration runner'],
        ['api/staff_demo.php, api/notifications.php, api/etel_remote_bell.php', 'Staff roles and demo team, notification bell, shared bell with Delivery and Ride (Super Admin only)'],
        ['cron/escrow_autorelease.php, cron/push_alerts.php', 'Daily escrow auto-release; phone alerts every 5 minutes']])
    b.h1('4. Data Architecture')
    b.body('The schema (database/schema.sql, deploy_schema.sql and migrations 002 and 003) covers users and roles, sellers, products and the platform catalog, suppliers, orders, order items with per-item status and tracking, payments, escrow holds, disputes, reviews, coupons, payouts, settings, and the admin tables gebeya_admins, gebeya_admin_sessions and role permissions. Staff and demo accounts and read marks for the bell are added by the code that uses them. The schema file in the repository describes 23 tables at the time of the first scaffold; later features add more.')
    b.h1('5. Interface Design')
    b.table(['System', 'Direction', 'Purpose', 'How it is secured'], [
        ['Etel Pay', 'Server and browser', 'Wallet payment, escrow hold per seller, release, refund, seller payout credit', 'Service secret (EG_ETELPAY_SECRET); every transaction re-verified server-side before an order is created'],
        ['EtelID', 'Server to server', 'Staff sign-in and Continue with EtelID hand-off', 'Service key; roles come only from the EtelID answer'],
        ['Etel Delivery', 'Server to server', 'Parcel price quote, courier job, PIN and progress back; shared bell counts', 'Shared service key in a header; off unless EG_DELIVERY_LINK_ENABLED and related switches are on'],
        ['Chapa, Telebirr, CBE', 'Gateway', 'Payment by reference or hosted checkout where configured', 'Only shown when real details are set; webhook secrets; admin confirms manual payments'],
        ['Nominatim, Google Maps', 'Browser or server', 'Address search and pickup pin', 'Public proxies; no personal data stored there'],
        ['Gemini or OpenRouter', 'Server', 'Admin self-audit tool (Super Admin only)', 'owner.only capability']])
    b.h2('5.1 Money flow for a wallet order')
    b.bullet('The customer pays from the Etel Pay wallet. The money is debited at once and held in escrow per (order, seller). The seller sees Pending.', '1.')
    b.bullet('The seller marks the item confirmed, shipped, then delivered. A courier can move shipped to delivered.', '2.')
    b.bullet('The money is released when the customer confirms receipt, or automatically 5 days after delivery if there is no open dispute (daily cron), or by an admin resolving a dispute.', '3.')
    b.bullet('Optional, off by default: the courier delivery PIN may release the money at once, only when the admin switch is on, the seller is verified, and the buyer has a clean history. Anything unknown means wait for the buyer.', '4.')
    b.body('Cash on delivery and the manual Telebirr or CBE reference payments never use escrow.')
    b.h1('6. Deployment Architecture')
    b.body('Shared cPanel hosting. There is no CI/CD: a merge on GitHub does not deploy. Files are uploaded by hand or with the in-app updater, which keeps timestamped backups under storage/backups (denied to the web by .htaccess). Secrets (ADMIN_SECRET, service keys, payment keys) come from .env or environment settings, never from the repository. Two cron jobs are needed: the daily escrow auto-release and the 5-minute phone alerts. The first install uses the /install wizard, which refuses to run once the site is installed.')
    b.h1('7. Known Limits')
    b.bullet('Shared hosting; no formal uptime or recovery guarantee [Etel to confirm backup arrangements for the database].')
    b.bullet('Telebirr and CBE are pay-by-reference with manual admin confirmation, not live automatic gateways. Chapa is wired only when a real key is configured.')
    b.bullet('The app has no migration runner. New features add their own columns (SchemaGuard).')
    b.bullet('The README in the folder still describes the first scaffold and is out of date.')
    b.h1('8. Traceability')
    b.body('The components in Section 3 map to the requirement groups in the EtelGebeya SRS, and their controls are reviewed in the EtelGebeya Security Documentation.')
    finish(b, out, 'SDD_EtelGebeya', 'EtelGebeya SDD')

# ------------------------------------------------------------ SRS
def srs(out):
    b = new('Software Requirements Specification (SRS)')
    b.h1('1. Introduction')
    b.h2('1.1 Purpose')
    b.body('This SRS states what EtelGebeya shall do. It was reverse-engineered from the code and from EtelGebeya/PRODUCT.md, because no earlier standalone SRS existed.')
    b.h2('1.2 Scope')
    b.body('EtelGebeya is an Ethiopia-focused multi-vendor marketplace. Independent sellers list products, shoppers buy in Amharic or English, and orders are delivered by couriers from the Etel Group network. Payment can be protected by escrow when the Etel Pay wallet is used.')
    b.h2('1.3 Definitions')
    b.table(['Term', 'Definition'], [
        ['Seller or vendor', 'An independent merchant with a shop on the Market'],
        ['Escrow hold', 'Money debited from the buyer and held for one seller until release'],
        ['Order item', 'One seller\'s line in an order, with its own status'],
        ['Platform catalog', 'Items the platform offers sellers to import (dropship)'],
        ['Verified seller', 'A shop the admin has marked as verified'],
        ['Capability', 'A permission such as orders.view or finance.manage held by an admin role']])
    b.h1('2. Overall Description')
    b.table(['Role', 'Description'], [
        ['Shopper', 'Browses, buys, tracks orders, confirms receipt, disputes, reviews'],
        ['Seller', 'Runs a shop: products, suppliers, orders, payouts, settings'],
        ['Courier', 'Collects from the seller\'s pickup point and delivers'],
        ['Admin and staff', 'Operate the platform; staff roles limit what each person sees and does'],
        ['Super Admin', 'Controls staff, roles, the demo team, the audit tool and keys']], [1.2, 5.0])
    b.h1('3. Functional Requirements')
    def req(t, rows):
        b.h2(t); b.table(['ID', 'Requirement', 'Source'], rows, [0.9, 4.4, 1.9])
    req('3.1 Shoppers', [
        ['FR-SHOP-01', 'The system shall let anyone browse, search and view categories, sellers and products without signing in.', 'StorefrontController'],
        ['FR-SHOP-02', 'The system shall keep a session cart and re-derive every price, discount, coupon and shipping fee on the server at checkout.', 'CartController, CheckoutController'],
        ['FR-SHOP-03', 'The system shall require sign-in to place an order and shall verify every Etel Pay transaction (sender, receiver, amount, status) before creating the order.', 'CheckoutController::place'],
        ['FR-SHOP-04', 'A shopper shall see only their own orders, and may cancel an order only while it is new or confirmed.', 'CustomerController'],
        ['FR-SHOP-05', 'A shopper shall be able to confirm receipt, file a dispute, and leave one review per product.', 'CustomerController'],
        ['FR-SHOP-06', 'The system shall offer a payment method only when its switch is on and it has real details.', 'PaymentMethods']])
    req('3.2 Sellers', [
        ['FR-SELL-01', 'The system shall let a person sign up as a seller; a shop shall be approved by an admin before it sells.', 'VendorController::signup, AdminController'],
        ['FR-SELL-02', 'A seller shall manage only their own products, suppliers and order items, with forward-only status changes.', 'VendorController'],
        ['FR-SELL-03', 'A seller shall set a pickup point on a map and shop details in English and Amharic.', 'VendorController::saveSettings'],
        ['FR-SELL-04', 'A seller shall be able to import items from the platform catalog and to request a payout.', 'VendorController'],
        ['FR-SELL-05', 'Escrowed money shall show as Pending until released.', 'EscrowService']])
    req('3.3 Money and escrow', [
        ['FR-PAY-01', 'The system shall hold wallet payments in escrow per (order, seller) and release them on buyer confirmation, after 5 days from delivery with no open dispute, or by admin dispute resolution.', 'EscrowService, cron/escrow_autorelease.php'],
        ['FR-PAY-02', 'Cash on delivery and manual Telebirr or CBE payments shall not use escrow; an admin confirms manual payments.', 'PaymentController, checkout'],
        ['FR-PAY-03', 'The delivery-PIN release shall be off by default and shall apply only when the admin switch is on, the seller is verified and the buyer has a clean history.', 'EscrowRule'],
        ['FR-PAY-04', 'A payout marked paid shall credit the seller\'s Etel Pay wallet once only (idempotent on the partner reference).', 'api/admin.php payout_action']])
    req('3.4 Couriers', [
        ['FR-COUR-01', 'An account with the courier role shall get a courier profile on first visit and see deliveries, and may move shipped items to delivered.', 'CourierController, OrderFulfillment']])
    req('3.5 Administration', [
        ['FR-ADM-01', 'Every admin action shall require the matching capability; an EtelID-managed admin with no configured role shall get a read-only baseline.', 'api/config.php auth()'],
        ['FR-ADM-02', 'Admins shall approve or suspend sellers, approve or reject products, manage orders, categories, catalog, coupons, reviews, disputes, payouts and settings.', 'AdminController, api/admin.php'],
        ['FR-ADM-03', 'The system shall provide ready-made staff roles and a Super-Admin-only demo team that signs in only during a test period and never holds locked capabilities.', 'api/staff_demo.php'],
        ['FR-ADM-04', 'The system shall provide a notification bell limited to what each admin may open, with read marks per person, and optional phone alerts.', 'api/notifications.php, cron/push_alerts.php'],
        ['FR-ADM-05', 'Staff shall be able to sign in with EtelID, including the Continue with EtelID hand-off.', 'api/etelid_login_finish.php'],
        ['FR-ADM-06', 'The Super Admin shall be able to see the counts of Delivery and Ride alerts in the shared bell.', 'api/etel_remote_bell.php']])
    req('3.6 Link to Etel Delivery (off by default)', [
        ['FR-LINK-01', 'When switched on, the Market shall ask Etel Delivery for a parcel price and charge the buyer that price; any failure shall keep the Market\'s own fee.', 'DeliveryQuote'],
        ['FR-LINK-02', 'When switched on, a seller may ask Etel Delivery for a courier for a simple paid order, never twice for the same order.', 'DeliveryJob']])
    b.h1('4. Non-Functional Requirements')
    b.bullet('Security: server-side role and ownership checks on every action, CSRF on state changes, prepared statements, escaped output.')
    b.bullet('Bilingual: every user-facing surface in English and Amharic.')
    b.bullet('Compatibility: shared cPanel hosting; manual deploys; works on MySQL and SQLite (tests).')
    b.bullet('Honesty: the Market shows no invented volume, testimonials or badges; the Verified badge says what it means and what it does not.')
    b.h1('5. Appendix: Open Items')
    b.bullet('[Confirm] uptime target and backup and recovery of the database.')
    b.bullet('[Confirm] which payment methods are live on the production site today.')
    b.bullet('[Confirm] whether the Etel Delivery link switches are on in production.')
    finish(b, out, 'SRS_EtelGebeya', 'EtelGebeya SRS')

# ------------------------------------------------------------ Security
def sec(out):
    b = new('Security Documentation')
    b.h1('Scope note')
    b.body('This document carries over the code-level security review of EtelGebeya (INSA_FINDINGS_EtelGebeya.md, September 2026), followed by a section on what changed in the code since. Method: reading the code. It is not an INSA audit and not a penetration test, and the live server was not checked.')
    b.note('Reading guide: the review below was written in September 2026. Where it says that PaymentController and CourierController do not exist, that is out of date: both now exist (see "Changes since the review"). Lines headed "Needs Dagi\'s judgment call" are internal notes for the Etel owner; remove or resolve them before this document goes outside Etel.')
    md_into(b, os.path.join(HERE, 'INSA_FINDINGS_EtelGebeya.md'))
    b.h1('Changes since the review (December 2026)')
    b.body('Described from the code. These changes have not been re-audited by INSA, and the live server was not checked.')
    b.bullet('PaymentController and CourierController now exist, so the /payments/* and /courier/* routes no longer throw a class-not-found error. The payment handlers never mark an order paid without verifying who is asking, and never trust a client-supplied amount over what the order charged. Telebirr and CBE remain pay-by-reference with manual admin confirmation.')
    b.bullet('PaymentMethods: a payment method is shown to buyers only when its server switch is on, the admin has not switched it off, and real details are set (not the sandbox placeholders). Cash on delivery needs only the switches.')
    b.bullet('Staff roles and demo team (api/staff_demo.php): ready-made roles (General Manager, Operations Manager, Orders Dispatcher, Vendor Manager, Product Manager, Support Agent, Finance Officer, Marketing Manager, Marketplace Moderator, Reporting User). Demo accounts use phone numbers with the prefix 09003000, a random password shown once (only the hash is stored), sign in only while the Test period is on (12-hour sessions), never hold the locked capabilities, and are removed by End test. System Diagnostics shows a red row while the Test period is on.')
    b.bullet('Notification bell (api/notifications.php): items are read live from the shop tables and each needs the capability of its page; only read marks are stored. Phone alerts use an empty push, and the phone then asks the server what to show; an item is marked sent only after a phone was reached.')
    b.bullet('Shared bell (api/etel_remote_bell.php): Super Admin only, server to server with the shared service key in a header (never in the address), counts only, kept 60 seconds, and a system that does not answer adds nothing.')
    b.bullet('Continue with EtelID: the staff role is read from the current Etel Group role at sign-in (eg_finish_etelid_login), the admin account is made or updated, and a 30-day session is opened. The same finish routine serves the password and hand-off paths.')
    b.bullet('Escrow PIN release (EscrowRule): off by default. It needs the admin switch, a verified seller and a buyer with enough past paid orders and no dispute ever. Anything unknown means wait for the buyer.')
    b.bullet('Etel Delivery link (DeliveryQuote, DeliveryJob): off unless its switches are on and the shared service key is real. A bad answer or a fee above the sanity limit is ignored; Delivery refuses a job whose price differs from the buyer\'s charge and never makes a second job for the same order.')
    b.bullet('Seller pages: the Verified badge states what it means; shops not checked say so.')
    b.h2('Limits')
    b.bullet('The items listed under "Needs Dagi\'s judgment call" in the review above were not re-checked; confirm each is decided.')
    b.bullet('Sections of the review that describe file layout may be out of date after the December changes.')
    b.bullet('Amharic text and Ethiopian legal items are unchanged.')
    finish(b, out, 'Security_Documentation_EtelGebeya', 'EtelGebeya Security')

# ------------------------------------------------------------ User Guide
def guide(out):
    b = new('User Guide')
    b.h1('1. Getting Started')
    b.h2('1.1 What EtelGebeya is')
    b.body('EtelGebeya is the Etel Market. Shoppers buy from independent sellers. Sellers run their own shop. Couriers from the Etel network deliver. The Market is in English and Amharic: change the language from the language link.')
    b.h2('1.2 Creating an account and signing in')
    b.body('Register with your details and choose Shopper or Seller. Sign in with your email and password. You can browse and use the cart without signing in; you must sign in to check out.')
    b.h1('2. Shopper Guide')
    b.h2('2.1 Finding and buying')
    b.bullet('Use search or a category. Open a product to see the price, the seller and reviews.', '1.')
    b.bullet('Add to the cart. In the cart you can change quantity or remove items.', '2.')
    b.bullet('Go to Checkout. Choose or add a delivery address, apply a coupon if you have one, and see the delivery fee before you pay.', '3.')
    b.bullet('Choose a payment method. You only see methods that work today. Typical choices are the Etel Pay wallet, cash on delivery, and pay-by-reference (Telebirr or CBE), where an admin confirms your payment.', '4.')
    b.h2('2.2 Payment protection')
    b.body('If you pay with the Etel Pay wallet, your money is held for the seller (escrow) and is released when you confirm that you received your order. If you do not confirm, it is released automatically 5 days after the seller marks the item delivered, unless a dispute is open. Cash on delivery and pay-by-reference payments are not held in escrow.')
    b.h2('2.3 After you order')
    b.bullet('Open Account, then Orders, to follow each item. You can cancel an order only while it is new or confirmed.')
    b.bullet('When it arrives, press I Received My Order.')
    b.bullet('If something is wrong, file a dispute from the order page. The money stays held while the dispute is open.')
    b.bullet('You can leave one review per product, keep a wishlist and manage your addresses.')
    b.h1('3. Seller Guide')
    b.h2('3.1 Opening a shop')
    b.body('Go to Sell and fill the sign-up form. An admin approves your shop before it can sell. Set your shop name (English and Amharic), description, phone and a real pickup point: drop the pin on the map so couriers know where to collect.')
    b.h2('3.2 Products and suppliers')
    b.bullet('Add products with photos, price and stock. New products are approved by an admin before they show.')
    b.bullet('Keep your suppliers in the Suppliers page and, if you want, import items from the platform catalog.')
    b.h2('3.3 Orders')
    b.body('Open Orders. For each item move the status forward: confirmed, shipped, delivered. A status cannot go backwards. You can mark an item as forwarded to your supplier or email the supplier from the same page. In a mixed order, your items are tracked on their own.')
    b.h2('3.4 Getting paid')
    b.body('Money from wallet orders shows as Pending until it is released. Open Payouts, enter an amount and request a payout. When the admin marks it paid, the money is credited to your Etel Pay wallet.')
    b.h2('3.5 Verified seller badge')
    b.body('An admin may mark a shop as verified. The badge means the shop was checked; it is not a guarantee of any product. Shops that were not checked say so on their page.')
    b.h1('4. Courier Guide')
    b.body('Couriers come from the Etel Group network and need an account with the courier role. Open the courier page to see deliveries, collect from the seller\'s pickup point, deliver to the customer and mark the delivery. Use the delivery PIN or confirmation steps shown in your app.')
    b.h1('5. Admin Guide')
    b.h2('5.1 Signing in')
    b.body('Open the admin console. Staff sign in with their Etel Group role through EtelID (password sign-in or Continue with EtelID). You see only the pages your role allows.')
    b.h2('5.2 Staff roles')
    b.table(['Role', 'Main use'], [
        ['General Manager', 'Orders, sellers, products, support and reports; no payouts'],
        ['Operations Manager', 'Orders, sellers and reports'],
        ['Orders Dispatcher', 'Orders and seller list'],
        ['Vendor Manager', 'Approve and manage sellers'],
        ['Product Manager', 'Approve and manage products'],
        ['Support Agent', 'Orders (view), tickets, users (view)'],
        ['Finance Officer', 'Payments, payouts and reports'],
        ['Marketing Manager', 'Categories, coupons and notifications'],
        ['Marketplace Moderator', 'Products, reviews and disputes'],
        ['Reporting User', 'View only']], [1.7, 4.5])
    b.h2('5.3 Daily work')
    b.bullet('Home: cards for what needs attention. The bell lists open disputes, orders waiting more than a day, payout requests, sellers and products waiting for approval, reviews to moderate and low stock. Reading an item hides it only for you.')
    b.bullet('Approve or suspend sellers; approve or reject products; mark a shop as verified.')
    b.bullet('Orders and payments: confirm manual payments, update order status.')
    b.bullet('Disputes: resolve them; this moves real escrowed money.')
    b.bullet('Payouts: mark a payout paid only when you intend the wallet credit to happen.')
    b.bullet('Phone alerts: turn on in the admin to get an alert on your phone for urgent items.')
    b.h2('5.4 Super Admin only')
    b.bullet('Staff and demo team: make demo accounts for training. Demo accounts sign in only while the Test period is on, and End test removes them. Diagnostics shows a red row while the Test period is on.')
    b.bullet('Audit tool and its settings, role changes and granting admin.')
    b.bullet('Etel apps links and the shared bell with Delivery and Ride alerts.')
    b.h1('6. Getting Help')
    b.body('See the Help, Terms, Privacy, Delivery, Returns and Seller rules pages on the Market. For anything else contact Etel Group support [insert support phone or email].')
    finish(b, out, 'UserGuide_EtelGebeya', 'EtelGebeya User Guide')

def main(out):
    os.makedirs(out, exist_ok=True)
    sdd(os.path.join(out, 'SDD_EtelGebeya.docx')); srs(os.path.join(out, 'SRS_EtelGebeya.docx'))
    sec(os.path.join(out, 'Security_Documentation_EtelGebeya.docx')); guide(os.path.join(out, 'UserGuide_EtelGebeya.docx'))

if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else '/tmp/gebeya_out')
