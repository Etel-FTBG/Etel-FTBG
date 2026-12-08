# Builds the first SDD, SRS, Security Documentation and User Guide for EtelID (EtelId/ folder, WordPress plugin "Etel-ID Premium").
# Written from the repository code and its notes (README.md, SECURITY_WEEK1.md, TWO_STEP.md, CSP.md, tests/). Reverse-engineered, not audited.
# Run from this folder:  python3 build_etelid_docs.py OUT_DIR   (needs python-docx and Pillow)
import os, sys
import build_company_docs as C
import build_ride_v13 as R

VER = '1.0'
STATUS = ('Status: written from the code in the repository (EtelId/). It has not been audited by INSA, and the live server (id.etel.et) was not checked against it. '
          'Items in [square brackets] must be filled or confirmed by the Etel team.')
META = ['Version %s | %s | Etel Family Technology and Business Group' % (VER, C.DATE), STATUS]

def new(title, key, short):
    b = C.B()
    b.cover(title, 'EtelID Platform (Etel-ID Premium)', META)
    return b

def finish(b, out, key, short):
    R.VERSION = VER
    R.letterhead(b.doc, key, short)
    b.doc.save(out)

# ------------------------------------------------------------------ SDD
def sdd(out):
    b = new('System & Architecture Design Document (SDD)', 'SDD_EtelID', 'EtelID SDD')
    b.note('Companion to the SRS, the Security Documentation and the User Guide for EtelID. EtelID is the identity root of Etel Group: one account, one sign-in, one set of IDs for every Etel app.')
    b.h1('1. Architectural Overview')
    b.body('EtelID is a WordPress plugin (Etel-ID Premium, plugin header version 3.10.0, deployed as the etel-id-v3 plugin folder) running on shared cPanel hosting. It does not use WordPress user logins for members. It has its own members table, its own sessions and its own sign-in pages. WordPress supplies the page routing, the REST API (namespace etelid/v1) and the database layer. The plugin is written to run on PHP 5.6 and later.')
    b.body('Other Etel apps (Delivery and Ride, EtelPay, EtelGebeya, Madeya, EtelGroup admin) never see a member password. They call EtelID from their servers with a service key (the Service API), or they use the hand-off sign-in (Continue with EtelID).')
    b.h2('1.1 Scope')
    b.body('In scope: member identity (Etel-ID, FIN, card number, Etel Code), sign-in (password, passkey, two-step, NFC card), the portal, the admin console with staff roles and demo accounts, the Service API, the hand-off sign-in, Fayda ID capture and review, ID card printing, public verification, notifications. Out of scope: the other Etel apps, which are separate systems that call EtelID.')
    b.h1('2. Technology Stack')
    b.table(['Layer', 'Technology', 'Where it is used'], [
        ['Server', 'PHP 5.6 or later (no arrow functions, no match), WordPress, MySQL via $wpdb', 'All plugin classes in includes/'],
        ['Client', 'HTML, CSS, vanilla JavaScript, CSS 3D card', 'templates/, public/, admin/'],
        ['Passwords', 'password_hash (bcrypt) and password_verify', 'class-etelid-auth.php'],
        ['Passkeys', 'WebAuthn, ES256 only, plain PHP OpenSSL, no Composer package', 'class-etelid-webauthn.php'],
        ['Two-step', 'Authenticator app codes (6 digits) plus 8 single-use backup codes', 'class-etelid-2fa.php'],
        ['NFC', 'Static URL cards and NTAG 424 DNA (SUN) cards with a signed code per tap (AES-CMAC)', 'class-etelid-nfc.php, class-etelid-sun.php'],
        ['Fayda reading', 'Tesseract.js and jsQR in the admin browser (client-side OCR and QR)', 'class-etelid-fayda.php, admin/views'],
        ['Messages', 'Telegram, WhatsApp, SMS providers, SMTP email, web push', 'class-etelid-notify.php, -telegram, -mailer, -smtp, -push'],
        ['Hosting', 'Shared cPanel; optional Cloudflare in front', 'Trusted proxy setting ETELID_TRUSTED_PROXIES']])
    b.h1('3. Key Components')
    b.table(['Component', 'Responsibility'], [
        ['class-etelid-auth.php', 'Member sessions (cookie etelid_session, 30 days, at most 15 per member), password hashing, login with rate limits'],
        ['class-etelid-security.php', 'Rate limits, failed-attempt lockouts, trusted client IP, masking helpers'],
        ['class-etelid-2fa.php', 'Two-step sign-in set-up, check, backup codes, staff mode'],
        ['class-etelid-webauthn.php', 'Passkey (Face ID, fingerprint, Windows Hello) registration and sign-in'],
        ['class-etelid-sso.php', 'Hand-off sign-in: sso/start route and one-time codes'],
        ['class-etelid-service-api.php', 'Server-to-server API with per-app keys and scopes'],
        ['class-etelid-staff.php, -staff-api.php', 'Company staff roles and the Super-Admin-only demo team for the admin console'],
        ['class-etelid-fayda.php, -files.php, -photos.php', 'Fayda Quick Register, stored ID images, profile photos'],
        ['class-etelid-nfc*.php, class-etelid-sun.php', 'NFC cards: issue, revoke, owner view, emergency view, signed taps'],
        ['class-etelid-code.php', 'Etel Code: short member-chosen login code, for example E1616'],
        ['class-etelid-password-reset.php, -phone-verify.php', 'Password reset and phone verification'],
        ['class-etelid-rest-hardening.php', 'Limits on the public REST surface'],
        ['templates/', 'Portal, login, card, print, verify, admin console pages'],
        ['tests/', 'PHP unit tests (security, sso, staff, nfc, 2fa and more) and browser checks; they run in GitHub CI']])
    b.h1('4. Data Architecture')
    b.table(['Table (prefix + name)', 'Holds'], [
        ['etelid_members', 'Identity and status of each member (35+ columns): Etel-ID, FIN, card number, serial, tier, status, profile_limited, kyc_level, is_demo and more'],
        ['etelid_companies, etelid_member_links', 'Which Etel companies a member is linked to, and the role at each company'],
        ['etelid_log', 'Audit trail: event, member, IP address, user agent'],
        ['etelid_sessions', 'Active sign-in sessions and their expiry'],
        ['etelid_2fa', 'Encrypted two-step secret and backup-code hashes per member'],
        ['etelid_nfc_cards', 'NFC cards with status active or revoked'],
        ['etelid_biometric, etelid_bio_log', 'Device biometric (passkey) credentials and check-ins'],
        ['etelid_password_resets', 'Password reset requests'],
        ['etelid_staff', 'Staff members of the admin console: role name, active flag'],
        ['etelid_kyc_access_log', 'Access log for KYC data read through the service API']])
    b.body('Only the hash of a password is stored. The hash never leaves the EtelID server: apps ask EtelID to check a password and get a yes or no.')
    b.h1('5. Interface Design')
    b.h2('5.1 Service API (server to server)')
    b.body('Every request is a POST to /wp-json/etelid/v1/service/<route> with the header X-Etel-Service-Key. The API fails closed: with no key configured it refuses everything. A per-app key works only on the routes in its scopes and can be locked to a server IP address. The older master key still works unless ETELID_DISABLE_MASTER_KEY is set.')
    b.table(['Route', 'Use'], [
        ['resolve', 'Find a member from an identifier (Etel Code, Etel-ID or phone)'],
        ['authenticate', 'Check an identifier and password; limited to 30 attempts per IP per minute'],
        ['age_check, check_role', 'Age check and role check for an app'],
        ['company_admin', 'Phone of the admin or owner of a company'],
        ['list_company_roles, set_company_role, remove_company_role', 'Company role management (only EtelGroup admin needs set_company_role)'],
        ['member_count, list_companies', 'Counts and company list'],
        ['pay_2fa_mode', 'EtelPay two-step choice (allowed by the authenticate scope)'],
        ['sso_redeem', 'Swap a one-time code for the member (allowed by the authenticate scope)']])
    b.h2('5.2 Hand-off sign-in (Continue with EtelID)')
    b.bullet('The app sends the browser to /wp-json/etelid/v1/sso/start with app, return address and a random state made by the app.', '1.')
    b.bullet('If the person is not signed in, EtelID shows its login page. If signed in (two-step already done), EtelID makes a one-time code and sends the browser back to the app\'s registered address with the code in the URL fragment.', '2.')
    b.bullet('The app server calls sso_redeem with the code, the app name and the state, using its service key, and receives the member. The password never goes to the app.', '3.')
    b.body('The return address must be one registered for that app here (no open redirect). The code lives 60 seconds, works once, is stored only as a hash, and is tied to the app and to its state. A suspended, revoked, limited or unverified account is refused at both steps. Registered apps today include the EtelGebeya admin, the Delivery admin and the Madeya admin; EtelPay uses its own app name.')
    b.h1('6. Deployment Architecture')
    b.body('The live site is WordPress under public_html/EtelId/ with the plugin in wp-content/plugins/etel-id-v3/. Deploys are a zip extracted over that folder. After a deploy the page cache must be cleared and the personal pages (/print/, /portal/, /login/, /profile/, /m/, /reset-password/, /verify-pass2/) must be on the cache exclude list. The plugin also sends do-not-cache signals for them. Secrets (service keys, SMTP and SMS credentials, updater secret) are PHP constants in wp-config.php, never in the repository.')
    b.h1('7. Known Limits')
    b.bullet('Shared cPanel hosting; no formal uptime guarantee [Etel to confirm backup and recovery arrangements for the EtelID database].')
    b.bullet('Legacy NFC cards are static URL tags and can be cloned; NTAG 424 DNA cards with signed taps remove that risk.')
    b.bullet('The Content-Security-Policy starts in report-only mode and is enforced only when ETELID_CSP_MODE is set to enforce.')
    b.bullet('The icon font on the login and portal pages loaded from a CDN at the time of the last security note.')
    b.h1('8. Traceability')
    b.body('The modules in Section 3 map to the requirements groups in the EtelID SRS, and the controls in Section 5 are reviewed in the EtelID Security Documentation.')
    finish(b, out, 'SDD_EtelID', 'EtelID SDD')

# ------------------------------------------------------------------ SRS
def srs(out):
    b = new('Software Requirements Specification (SRS)', 'SRS_EtelID', 'EtelID SRS')
    b.h1('1. Introduction')
    b.h2('1.1 Purpose')
    b.body('This SRS states what EtelID shall do. It was reverse-engineered from the repository code, because no earlier standalone SRS existed.')
    b.h2('1.2 Scope')
    b.body('EtelID is the identity root of Etel Group. It gives each person one Etel-ID and one sign-in that works across the Etel apps, and it lets the apps ask who a person is without ever handling a password. Out of scope: the other Etel apps themselves.')
    b.h2('1.3 Definitions')
    b.table(['Term', 'Definition'], [
        ['Etel-ID', 'Member number in the form PREFIX-YEAR-NNNNN, for example EG-2025-00001'],
        ['FIN, card number, serial', 'Other numbers on the ID card: FIN XXXX-XXXX-XXXX, 16-digit card number, serial'],
        ['Etel Code', 'Short member-chosen login code such as E1616 (4 to 12 characters)'],
        ['Fayda', 'The Ethiopian national digital ID that EtelID reads at registration'],
        ['Limited account', 'A Quick Register account (profile_limited = 1) that may use Ride only until it has a profile photo and both sides of the Fayda ID'],
        ['Service key', 'Secret an Etel app server uses to call the EtelID Service API'],
        ['SSO code', 'One-time code (60 seconds, single use) used by Continue with EtelID']])
    b.h1('2. Overall Description')
    b.h2('2.1 User classes')
    b.table(['Role', 'Description'], [
        ['Member', 'A person with an Etel-ID; signs in, uses the portal and other Etel apps'],
        ['Limited member', 'A Quick Register member who may use Ride only until the profile is complete'],
        ['Staff', 'A member given a console role: Registrar, KYC / Fayda Reviewer, Card Printing Officer, Support Agent, NFC / Biometric Officer, Security Auditor, Reporting User'],
        ['Super Admin', 'The site admin member; controls staff, roles and the demo team'],
        ['Demo account', 'A test account made by the Super Admin; signs in only while the test period is on'],
        ['Etel app server', 'Another Etel system calling the Service API with its own key']], [1.2, 5.0])
    b.h1('3. Functional Requirements')
    def req(title, rows):
        b.h2(title)
        b.table(['ID', 'Requirement', 'Source'], rows, [0.9, 4.4, 1.9])
    req('3.1 Identity and registration', [
        ['FR-ID-01', 'The system shall issue each member a unique Etel-ID, FIN, 16-digit card number and serial.', 'class-etelid-generator.php'],
        ['FR-ID-02', 'The system shall let a person Quick Register with full name, phone and an optional email, as a limited account.', 'templates/apply-form.php'],
        ['FR-ID-03', 'The system shall lift the limit automatically once the member has a profile photo and both sides of the Fayda ID.', 'EtelID_DB::refresh_limited'],
        ['FR-ID-04', 'The system shall let an admin register a member by photographing the Fayda ID, with an admin review before the record is made.', 'class-etelid-fayda.php'],
        ['FR-ID-05', 'The system shall let a member choose an Etel Code and use it to sign in.', 'class-etelid-code.php']])
    req('3.2 Sign-in and sessions', [
        ['FR-AUTH-01', 'The system shall sign a member in with phone, Etel Code or Etel-ID and a password, and store only a bcrypt hash.', 'class-etelid-auth.php'],
        ['FR-AUTH-02', 'The system shall rate limit sign-in per IP address and per phone number.', 'EtelID_Security::rate_limit'],
        ['FR-AUTH-03', 'The system shall end a member\'s other sessions on a password change or reset and keep at most 15 sessions per member.', 'class-etelid-auth.php'],
        ['FR-AUTH-04', 'The system shall offer opt-in two-step sign-in with an authenticator app and 8 single-use backup codes.', 'class-etelid-2fa.php'],
        ['FR-AUTH-05', 'The system shall offer passkey sign-in (WebAuthn, ES256).', 'class-etelid-webauthn.php'],
        ['FR-AUTH-06', 'The system shall let an admin reset a member\'s password and reset a member\'s two-step sign-in.', 'portal admin tools']])
    req('3.3 Service API and Continue with EtelID', [
        ['FR-SVC-01', 'The system shall expose a server-to-server API that requires a service key and fails closed when none is configured.', 'class-etelid-service-api.php'],
        ['FR-SVC-02', 'The system shall support per-app keys with scopes and an optional IP lock per key.', 'ETELID_SERVICE_KEYS'],
        ['FR-SVC-03', 'The system shall never return a password hash to any caller.', 'class-etelid-service-api.php'],
        ['FR-SSO-01', 'The system shall issue a one-time code (60 seconds, single use, stored as a hash, tied to the app and its state) and send the browser only to a return address registered for that app.', 'class-etelid-sso.php'],
        ['FR-SSO-02', 'The system shall refuse a suspended, revoked, limited or unverified account at both SSO steps.', 'class-etelid-sso.php']])
    req('3.4 Cards, NFC and verification', [
        ['FR-CARD-01', 'The system shall show a printable CR80 ID card to its owner and to admins only.', 'templates/print-page.php'],
        ['FR-CARD-02', 'The system shall provide a public verify page that masks sensitive fields (date of birth year only, last digits of phone, FIN and card number).', '/verify/{id}'],
        ['FR-NFC-01', 'The system shall revoke a member\'s earlier NFC cards when a new one is issued, unless the admin chooses to keep the old one.', 'class-etelid-nfc.php'],
        ['FR-NFC-02', 'The system shall verify NTAG 424 DNA taps by signature and reject a replayed tap (the counter must increase).', 'class-etelid-sun.php']])
    req('3.5 Administration', [
        ['FR-ADM-01', 'The system shall provide company staff roles for the admin console; any console action without a mapped capability shall need the Super Admin.', 'class-etelid-staff.php'],
        ['FR-ADM-02', 'Only the Super Admin shall create demo accounts. Demo accounts shall sign in only while the test period is on, shall not reach other Etel apps through the Service API, and shall never hold the locked capabilities.', 'class-etelid-staff.php'],
        ['FR-ADM-03', 'The system shall write an audit log entry for every issue, verify, suspend, print and sign-in event, with IP address and user agent.', 'etelid_log']])
    b.h1('4. Non-Functional Requirements')
    b.bullet('Security: no password or hash leaves EtelID; secrets live in wp-config.php constants; sign-in and two-step attempts are rate limited and locked out.')
    b.bullet('Privacy: personal pages (print, portal, NFC) send do-not-cache signals; the public verify page masks sensitive fields.')
    b.bullet('Compatibility: PHP 5.6 or later on shared cPanel hosting.')
    b.bullet('Auditability: every important event is logged; the service API logs which app key made a call.')
    b.h1('5. Appendix')
    b.h2('5.1 Open items')
    b.bullet('[Confirm] backup and recovery of the EtelID database, and an uptime target.')
    b.bullet('[Confirm] whether the Content-Security-Policy is enforced on the live site (default is report-only).')
    b.bullet('Inbox, push, official-account and coming-soon modules exist in the plugin and are not specified here.')
    finish(b, out, 'SRS_EtelID', 'EtelID SRS')

# ------------------------------------------------------------------ Security
def sec(out):
    b = new('Security Documentation', 'Security_Documentation_EtelID', 'EtelID Security')
    b.h1('Scope note')
    b.body('This document records the security controls of EtelID as read in the code (EtelId/), together with the findings and fixes in EtelId/SECURITY_WEEK1.md. Method: reading the code and its notes. It is not an INSA audit, it does not include a penetration test, and the live server was not checked.')
    b.h1('1. Passwords and sessions')
    b.bullet('Passwords are hashed with password_hash (bcrypt) and checked with password_verify. The hash never leaves the EtelID server.')
    b.bullet('The session cookie etelid_session lasts 30 days and is HttpOnly with SameSite Lax. A member keeps at most 15 sessions.')
    b.bullet('A password change or reset (self-service, portal or admin) ends the other sessions. An admin reset needs at least 8 characters and uses a secure random temporary password.')
    b.bullet('Sign-in is limited to 30 attempts per IP address and 8 per phone number in 15 minutes. Failed-attempt lockouts count failures only.')
    b.h1('2. Two-step sign-in and passkeys')
    b.bullet('Two-step is opt-in. The secret is stored encrypted, a used code cannot be replayed, 5 wrong codes in 10 minutes lock the account for the window, and set-up needs the current password.')
    b.bullet('There are 8 backup codes, single use, stored as hashes. Turning two-step off or making new backup codes needs a current code.')
    b.bullet('A lost phone is handled by an admin using Reset two-step sign-in.')
    b.bullet('Passkeys use the device\'s own biometric through WebAuthn. The face or fingerprint never reaches the server; only a public key and credential ID are stored.')
    b.h1('3. Service API and Continue with EtelID')
    b.bullet('The Service API needs the X-Etel-Service-Key header and fails closed with no key. Per-app keys carry scopes and an optional IP lock. Each call is logged with the app name. The master key can be switched off with ETELID_DISABLE_MASTER_KEY.')
    b.bullet('authenticate is limited to 30 attempts per IP per minute. pin_hash never leaves the server.')
    b.bullet('The hand-off sign-in has no open redirect (return addresses are registered per app), the code lives 60 seconds, works once, is stored as a hash and is tied to the app and its state. The code travels in the URL fragment, which is not sent to servers or logs.')
    b.h1('4. Privacy of identity data')
    b.bullet('Found and fixed (week 1): the print page /print/{Etel-ID} showed the full card to anyone and IDs are sequential. Now only the owner (EtelID session) or an admin can open it; others are sent to login.')
    b.bullet('The public verify page stays public (it is what the QR code opens) but masks sensitive fields: date of birth shows the year only; phone, FIN and card number show the last digits only; blood type and email are hidden.')
    b.bullet('Personal pages send do-not-cache signals and should also be on the page-cache exclude list, because EtelID sign-ins are not WordPress logins.')
    b.h1('5. IP address trust and rate limits')
    b.body('The client IP is trusted from a proxy header only when the connection really comes from Cloudflare or an address in ETELID_TRUSTED_PROXIES. Before this, rate limits trusted X-Forwarded-For, which can be forged. The NFC step is now limited per account as well as per IP and card.')
    b.h1('6. NFC cards')
    b.bullet('Issuing a new card revokes the member\'s earlier cards unless the admin keeps the old one on purpose.')
    b.bullet('Static URL cards can be cloned. NTAG 424 DNA cards sign every tap (AES-CMAC) and reject an older tap by counter. SUN mode and keys are set by constants in wp-config.php.')
    b.h1('7. Staff roles and demo accounts')
    b.bullet('Console actions map to one capability each; an action not in the map needs the Super Admin, so a new action is closed by default.')
    b.bullet('Demo accounts are flagged is_demo, sign in only while the test period is on, are refused by the Service API (so never reach other Etel apps) and never hold the locked capabilities. Demo passwords are random, shown once, and only the hash is stored.')
    b.h1('8. Headers, CSP and secrets')
    b.bullet('Always on: X-Content-Type-Options nosniff, a trimmed Referrer-Policy and a Permissions-Policy that turns off microphone, payment and USB.')
    b.bullet('A Content-Security-Policy is sent in report-only mode by default. It becomes enforcing with ETELID_CSP_MODE set to enforce. Inline scripts and styles are still allowed, so it is not yet a strict policy.')
    b.bullet('Secrets (service keys, updater secret, SMTP, SMS and WhatsApp credentials) are constants in wp-config.php, not in the repository. The code-patching endpoint locks secret guesses per IP (8 misses in 15 minutes). The updater secret must be 32 or more random characters. A stray EtelPay updater-api.php was removed from the repository.')
    b.h1('9. Tests')
    b.body('The tests in EtelId/tests (for example security_unit.php, sso_unit.php, staff_unit.php, nfc_owner_unit.php) cover spoof-proof IP, lockouts, masked view, per-app key scopes, session revocation, NFC auto-revoke, the hand-off sign-in and staff roles, and run in GitHub CI.')
    b.h1('10. Known open items')
    b.bullet('The week-1 notes list server steps only the owner can do (deploy, per-app keys, cache exclusions, cleaning old NFC cards). [Etel to confirm each was done on the live server.]')
    b.bullet('Sessions that existed before the week-1 change stay valid until their owner changes password or signs in again.')
    b.bullet('Legacy NFC tags are cloneable; plan the move to NTAG 424 DNA.')
    b.bullet('The CSP is report-only until Etel sets enforce; a strict policy needs the inline handlers rewritten first.')
    b.bullet('An INSA audit of EtelID has not been done by this document.')
    finish(b, out, 'Security_Documentation_EtelID', 'EtelID Security')

# ------------------------------------------------------------------ User Guide
def guide(out):
    b = new('User Guide', 'UserGuide_EtelID', 'EtelID User Guide')
    b.h1('1. Getting Started')
    b.h2('1.1 What EtelID is')
    b.body('EtelID is your one Etel account. With it you sign in to the Etel apps without making a new account each time. It gives you an Etel-ID number and an ID card.')
    b.h2('1.2 Creating your account')
    b.body('Use Quick Register: enter your full name, your phone number and, if you like, your email. This makes a limited account that you can use for Ride. To use every Etel app, complete your profile: add a profile photo and both sides of your Fayda ID in the portal. The limit lifts by itself when both are in.')
    b.h2('1.3 Signing in')
    b.bullet('Phone number (or your Etel Code, or your Etel-ID) and your password.')
    b.bullet('A passkey: your phone\'s fingerprint or face unlock, if you set one up.')
    b.bullet('If you turned on two-step sign-in, you also type the 6-digit code from your authenticator app.')
    b.body('After too many wrong tries you must wait a few minutes. Use Forgot password to reset it.')
    b.h1('2. Your Portal')
    b.h2('2.1 Profile and Fayda ID')
    b.body('Update your details and photo. Add the front and back of your Fayda ID so an admin can review it.')
    b.h2('2.2 Etel Code')
    b.body('You can choose a short code (for example E1616) and use it to sign in instead of your phone number.')
    b.h2('2.3 Two-step sign-in (recommended)')
    b.bullet('Open Portal, then Two-step sign-in. Enter your password.', '1.')
    b.bullet('Scan the code with an authenticator app (Google Authenticator, Microsoft Authenticator or Authy).', '2.')
    b.bullet('Type the 6-digit code, then save the 8 backup codes. They are shown once.', '3.')
    b.body('From then on you need your password and a code. If you lose your phone, use a backup code, or ask an admin to reset your two-step sign-in.')
    b.h1('3. Using EtelID in Other Apps')
    b.body('In an Etel app, tap Continue with EtelID. If you are already signed in to EtelID you come straight back to the app signed in. If not, you sign in on EtelID first. You never type your EtelID password inside the other app. If a message says your EtelID is limited to Ride, finish your profile (photo and Fayda ID) in the portal.')
    b.h1('4. Your ID Card and NFC Card')
    b.bullet('Your ID card shows your Etel-ID, FIN, card number and photo. Only you and the admins can open the print page.')
    b.bullet('Anyone who scans the QR code sees a public page with part of your details hidden (date of birth shows the year only; phone, FIN and card number show the last digits).')
    b.bullet('If you get an NFC card, tapping it opens your profile. A new card cancels your old one unless the admin keeps both on purpose. Report a lost card to an admin.')
    b.h1('5. Admin Guide (staff)')
    b.h2('5.1 Staff roles')
    b.table(['Role', 'What it does'], [
        ['Registrar', 'Issues new Etel-IDs and keeps member details right'],
        ['KYC / Fayda Reviewer', 'Checks Fayda ID photos and approves or rejects them'],
        ['Card Printing Officer', 'Prints cards and makes QR images'],
        ['Support Agent', 'Helps members who forgot their password; cannot edit or issue'],
        ['NFC / Biometric Officer', 'Links NFC cards and handles device biometrics and check-ins'],
        ['Security Auditor', 'Looks at the audit log, check-ins and company roles; changes nothing'],
        ['Reporting User', 'Sees members and the audit log; changes nothing']], [1.6, 4.6])
    b.body('Only the Super Admin gives roles and makes demo accounts. Demo accounts sign in only while the Super Admin switches the test period on.')
    b.h2('5.2 Common tasks')
    b.bullet('Register a member from a Fayda ID: photograph the front and back, check the fields the reader found, confirm. A temporary password is made and you give it to the member (Telegram or WhatsApp). The member must change it at first sign-in.')
    b.bullet('Reset a password: open Portal, then Reset Password, find the member, reset. The member\'s other sessions end.')
    b.bullet('Reset two-step sign-in: same page, press Reset two-step sign-in. The member signs in with the password only and can set it up again.')
    b.bullet('Print a card: Admin, View & Print, find the member, Open Print Page. Use margins None, background graphics On, paper A4. Cut at the crop marks.')
    b.h1('6. Getting Help')
    b.body('Forgot password: use Forgot password on the sign-in page. Lost phone with two-step on: use a backup code, or ask an admin. Anything else: contact Etel Group support [insert support phone or Telegram].')
    finish(b, out, 'UserGuide_EtelID', 'EtelID User Guide')

def main(out):
    os.makedirs(out, exist_ok=True)
    sdd(os.path.join(out, 'SDD_EtelID.docx')); srs(os.path.join(out, 'SRS_EtelID.docx'))
    sec(os.path.join(out, 'Security_Documentation_EtelID.docx')); guide(os.path.join(out, 'UserGuide_EtelID.docx'))

if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else '/tmp/etelid_out')
