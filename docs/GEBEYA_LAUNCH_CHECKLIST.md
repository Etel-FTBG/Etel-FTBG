# EtelGebeya - Launch Checklist

Tick top to bottom. If a step fails, stop and note its number. Plain steps, one action each.

## 1. Test period OFF (all three systems)
The Test period lets the demo accounts sign in. It must be OFF on launch day.
- [ ] **EtelGebeya**: Admin > Staff and demo team > Test period = OFF. The red bar "TEST PERIOD IS ON" is gone.
- [ ] **EtelGebeya**: Diagnostics has no red "Test period" row.
- [ ] **EtelID**: Portal > Staff and demo team > Test period = OFF.
- [ ] **Delivery and Ride**: Admin > Staff and demo team > Test period = OFF.
- [ ] Try one demo login on each system. It must be refused.

## 2. Accounts and passwords
- [ ] No shared password. Each demo account has its own random password (shown once to the Super Admin).
- [ ] No demo list on any public login page.
- [ ] Remove or disable demo accounts you do not need after launch.
- [ ] Every real admin has their own EtelID account (no shared admin login).
- [ ] Every Super Admin and admin turned on two-step sign-in (EtelID Portal > Two-step sign-in), and saved the 8 backup codes.
- [ ] EtelID Console: staff two-step mode is **enforce** (not log).

## 3. Secrets and files
- [ ] `config.php` and `.env` are on the server only, never in GitHub.
- [ ] Open `https://shop.etel.et/api/config.php` in a browser: it must show nothing (blank page, not code).
- [ ] The database password and VAPID keys were not shared in chat or email.

## 4. Gebeya health
- [ ] Diagnostics: all rows green. Rows starting "Etel:" show the other systems up.
- [ ] Orders, payouts, disputes: no old test rows left. Clear or archive test data.
- [ ] A real payout request goes through once with a small amount.

## 5. Phone alerts and cron
- [ ] cPanel Cron Jobs: `php /home/USER/public_html/EtelGebeya/cron/push_alerts.php` every 5 minutes.
- [ ] Admin > Notifications > turn on phone alerts on one phone. Send a test alert. It arrives.

## 6. Roles
- [ ] Open each role you gave to staff. They see only their own pages.
- [ ] A person with no role cannot open the admin.

## 7. Backups
- [ ] A database backup ran in the last 24 hours and the file opens.
- [ ] You know who restores it and how.

## 8. Day-one watch
- [ ] Diagnostics open on one screen for the first hour.
- [ ] One person owns the phone for support.

## Known gaps (honest)
- Two-step sign-in in EtelID: site admins are already required to have it. For other staff roles the Console setting is `log` by default (it only records who has no two-step); it must be switched to `enforce` before launch. Check this in the EtelID Console: staff two-step mode = enforce. (Corrected: an earlier note said nothing could force it. It can; the default is just not enforcing.)
- Real phones and iPhone were not tested for the Gebeya panel.
- The light theme was not checked on every page with real data.
