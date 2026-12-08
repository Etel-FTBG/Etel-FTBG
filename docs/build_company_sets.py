# Builds the v1.1 sets for EtelPay and Etel Delivery in the Etel group look (see build_company_docs.py).
# Run from this folder:  python3 build_company_sets.py OUT_DIR
import os, sys
import build_company_docs as C
import build_ride_v13 as R

AUDIT = ('Audit status: these changes were made after v1.0. They are described from the code in the repository. Etel has reviewed them, '
         'but INSA has not re-audited them, and this document does not confirm what is running on the live server today.')

# ---------------------------------------------------------------- EtelPay
def pay_extra(kind):
    def f(b):
        b.h1('Changes since v1.0 (version 1.1)')
        b.body(AUDIT)
        if kind == 'sdd':
            b.h2('Continue with EtelID (hand-off sign-in)')
            b.body('The sign-in page has a second way in. The button sends the browser to EtelID with a random secret (state) that only that browser tab knows. EtelID, where the person is already signed in and has done any two-step check, sends the browser back with a one-time code in the URL fragment, which is never sent to a server. The page wipes the fragment from the address bar at once. It then sends the code and the secret to the wallet server (ep_login_etelid_sso), which swaps them for the member through the EtelID service API (etelid_sso_redeem, service/sso_redeem, app etelpay). No password or PIN is typed or sent on this path.')
            b.h2('One shared finish for both ways in')
            b.body('The code that runs after EtelID has said who the member is now lives in one function, ep_etelid_finish_login (api/etelid_sso.php), used by the password sign-in (ep_login_etelid) and the hand-off sign-in, so they cannot drift apart. It refuses a limited (Ride-only) EtelID, matches the wallet by the last 9 digits of the phone so no second empty wallet is made, refuses a suspended account, and opens a session with a random 64-hex token. Paying still needs the wallet PIN or the member\'s own choice.')
        elif kind == 'srs':
            b.table(['ID', 'Requirement', 'Source'], [
                ['FR-NEW-01', 'The system shall let a member sign in with Continue with EtelID using a one-time code (64 hex characters) and a secret made by the same browser, without typing a password.', 'ep_login_etelid_sso (ep_r3.php), pay-sso.js'],
                ['FR-NEW-02', 'The system shall refuse an expired, used or mismatched code, a limited (Ride-only) EtelID and a suspended wallet.', 'etelid_sso_redeem, ep_etelid_finish_login'],
                ['FR-NEW-03', 'Both EtelID sign-in paths shall use one shared finish routine, and paying shall still require the wallet PIN or the member\'s own choice.', 'api/etelid_sso.php']])
        elif kind == 'sec':
            b.h2('Review of Continue with EtelID (verified in the code)')
            b.bullet('The code must be 64 hex characters and the secret at most 200 characters, or the server refuses before calling EtelID.')
            b.bullet('The browser compares the returned secret with the one it stored (sessionStorage) and removes it, so a code from another tab or a replay is refused. The code travels in the URL fragment, which is not sent to any server, and is wiped from the address bar at once.')
            b.bullet('The server swaps the code for the member with its service key. EtelID refuses a used, expired, limited or suspended case. A limited Ride-only EtelID is refused again on the wallet side as a safety net.')
            b.bullet('The wallet is matched by the last 9 digits of the phone, so a different phone format cannot make a second empty wallet. A suspended wallet is refused. The session token is 64 random hex characters.')
            b.bullet('No password or PIN is typed or sent on this path. Paying still needs the PIN or the member\'s own choice.')
            b.bullet('Limits: the live server was not checked, and the Amharic text and Ethiopian legal items are unchanged.')
        else:
            b.h2('Continue with EtelID')
            b.body('On the sign-in page you now see a second button, Continue with EtelID (no password here). Tap it, sign in on EtelID (and finish the two-step check there if you use one), and you come back to the wallet signed in. You do not type your EtelID password or your wallet PIN on this path. If you see "Sign-in expired", tap the button again. If your EtelID is limited to Ride, add your profile photo and both sides of your Fayda ID in the EtelID portal first. Paying still needs your wallet PIN.')
    return f

# ---------------------------------------------------------------- Delivery
ROLE_ROWS = R.ROLE_ROWS

def deliv_extra(kind):
    def f(b):
        b.h1('Changes since v1.0 (version 1.1)')
        b.body(AUDIT)
        if kind == 'sdd':
            b.h2('Staff roles and capabilities')
            b.body('Admin access is given through ready-made company roles, each with the smallest set of capabilities that fits its job. They are written once to the role_permissions table and are editable afterwards, except Super Admin, which always means everything. Roles that already exist, such as Dispatcher, are never overwritten. The table shows the main roles.')
            b.table(['Role', 'Capabilities', 'Use'], [list(r) for r in ROLE_ROWS], [1.4, 2.6, 2.2])
            b.h2('Per-action authorization: rides.book')
            b.body('The capability rides.book lets a call center agent book a ride by phone (admin_phone_book_ride). It is enough for that action only. admin_cancel_ride lets rides.manage cancel a searching or accepted ride, and lets a role with only rides.book cancel only while the ride is still searching. All other ride changes need rides.manage.')
            b.h2('Admin notification centre')
            b.body('A bell and a Notifications page list what needs attention: SOS alerts, ride and order issues, support tickets, client errors, System health and people waiting for approval. Items are read live; only read marks are stored, per staff member (admin_notif_reads). A source is read only when the caller holds the capability that opens its page. No password, hash or token is returned.')
            b.h2('Staff and demo team')
            b.body('Staff accounts are recorded in staff_members (real or demo) and every change in staff_audit_log. Only the Super Admin creates them. Demo accounts sign in only while the test period is on (pricing_rules.demo_test_period, default off) and never hold the roles, system, backup, money or integration capabilities, even if their role is edited later (etel_demo_denied_caps and etel_demo_denied_action).')
            b.h2('Admin sign-in')
            b.body('The admin page offers Continue with EtelID (admin_etelid_sso): a one-time code (64 hex characters, 60 seconds, single use) plus a browser secret, swapped for the member with the service key, then the same checks as the password path (admin_etelid_login). Staff and demo accounts that have no EtelID fall back to phone and password. No password reaches the server on the EtelID path, and attempts are rate limited per IP address.')
            b.h2('Etel Market link (off by default)')
            b.body('Since v1.0, read-only and switched-off links for Etel Market were added: a parcel price quote, creating the Delivery job for a paid Market order, returning PINs and a read-only job status, a list of what the Market owes Delivery, and re-asking for a cancelled job. They are off by default. The delivery terms no longer fix a platform fee percentage; the launch rates and then the standard rate are shown in the driver app.')
        elif kind == 'srs':
            b.table(['ID', 'Requirement', 'Source'], [
                ['FR-NEW-01', 'The system shall provide ready-made company staff roles with the smallest capability set for each job, editable by the Super Admin except the Super Admin role.', 'lib/staff_roles.php'],
                ['FR-NEW-02', 'An admin with rides.book shall be able to book a ride for a caller by phone and cancel it only while it is searching.', 'RideAdminController: admin_phone_book_ride, admin_cancel_ride'],
                ['FR-NEW-03', 'The system shall show each admin a notification centre limited to what that admin may open, with read marks per person.', 'NotificationController, lib/admin_notifications.php'],
                ['FR-NEW-04', 'Only the Super Admin shall create staff and demo accounts. A demo account shall sign in only during the test period and never hold money, roles, system or key capabilities.', 'lib/staff_demo.php'],
                ['FR-NEW-05', 'An admin shall be able to sign in with Continue with EtelID using a one-time code. Staff and demo accounts without an EtelID shall fall back to phone and password.', 'AuthController: admin_etelid_sso, admin_etelid_login'],
                ['FR-NEW-06', 'The Etel Market links (parcel quote, job creation, PIN return, job status, owes list, re-ask) shall be off by default.', 'delivery/api (Market link actions)']], [1.0, 4.0, 2.2])
        elif kind == 'sec':
            b.h2('Review of the changes (verified in the code)')
            b.bullet('rides.book is narrow: a role with only rides.book can cancel a ride only while its status is searching (the SQL limits the status) and is refused with 403 otherwise. Only these two actions were read in detail.')
            b.bullet('Demo accounts: sign in only while pricing_rules.demo_test_period is on (default off). They never hold owner.only, system.reset, system.backup, finance.manage, agents.pay, equity.manage, platform_economics.manage or integrations.manage, and the matching actions are refused by name even if the role is edited.')
            b.bullet('The notification centre reads each source only for a caller holding the capability that opens it, keeps read marks per person and returns no password, hash or token.')
            b.bullet('Continue with EtelID on the admin page: the code must be 64 hex characters, single use and valid 60 seconds, a limited Ride-only EtelID is refused, attempts are rate limited per IP address, and the result passes the same checks as the password path.')
            b.bullet('staff_audit_log records who changed staff and roles, and flags a demo actor.')
            b.bullet('The Etel Market links are off by default; they were not reviewed in detail.')
            b.bullet('Limits: the live server was not checked, and the Amharic text and Ethiopian legal items are unchanged.')
        else:
            b.h2('Staff roles, notification bell and signing in (admins)')
            b.body('Admins now have company roles (for example Call Center Agent, Ride Manager, Customer Support). You see only the pages your role allows. The bell at the top shows what needs attention, limited to what your role may open; reading an item hides it only for you. On the admin sign-in page choose Continue with EtelID. Staff and demo accounts without an EtelID use phone and password.')
            b.h2('Call Center Agent: book a ride for a caller')
            b.body('Enter the caller\'s mobile number and name, choose the vehicle type, enter the distance in km or choose Open Trip, place the pickup on the map and add a pickup note. The ride starts as Searching and nearby drivers see it. You can cancel it only while it is still Searching; after a driver accepts, ask a Ride Manager.')
            b.h2('Staff and demo team (Super Admin only)')
            b.body('The Super Admin gives roles to staff and can make demo accounts for training. Demo accounts sign in only while the test period is on and can never change roles, money, system settings or keys.')
    return f

JOBS = [
    ('SDD_EtelPay', 'EtelPay', 'SDD', 'sdd', pay_extra),
    ('SRS_EtelPay', 'EtelPay', 'SRS', 'srs', pay_extra),
    ('Security_Documentation_EtelPay', 'EtelPay', 'Security', 'sec', pay_extra),
    ('UserGuide_EtelPay', 'EtelPay', 'User Guide', 'guide', pay_extra),
    ('SDD_Etel_Delivery_Ride', 'Delivery', 'SDD', 'sdd', deliv_extra),
    ('SRS_Etel_Delivery_Ride', 'Delivery', 'SRS', 'srs', deliv_extra),
    ('Security_Documentation_Etel_Delivery_Ride', 'Delivery', 'Security', 'sec', deliv_extra),
    ('UserGuide_Etel_Delivery_Ride', 'Delivery', 'User Guide', 'guide', deliv_extra),
]

REV = ('Version 1.1 (%s) restyles this document in the Etel group look and adds the section "Changes since v1.0". The v1.0 text is carried over '
       'unchanged and was not re-checked against the code in this revision.' % C.DATE)

def main(src, out):
    os.makedirs(out, exist_ok=True)
    for name, who, short, kind, ex in JOBS:
        key = name
        C.build_from_source(os.path.join(src, name + '.docx'), os.path.join(out, name + '.docx'), key, who + ' ' + short, '1.1', ex(kind), REV)
        print('wrote', name)

if __name__ == '__main__':
    main(os.path.dirname(os.path.abspath(__file__)), sys.argv[1] if len(sys.argv) > 1 else '/tmp/company_out')
