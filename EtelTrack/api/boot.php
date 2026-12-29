<?php
// ============================================================
// ETEL TRACK - API entrypoint. ?action=NAME routes to one function.
// Same pattern as Delivery and Taxi: ok() / fail() are the only answers.
// Every action needs a signed-in user, except the few marked "open".
// ============================================================

require_once __DIR__ . '/lib/core.php';
trk_headers_json();

$trkOpen = array('login' => 'auth', 'login_etelid' => 'auth', 'login_totp' => 'security', 'setup' => 'auth', 'setup_status' => 'auth');
$trkAuth = array(
    'logout' => 'auth', 'sec_status' => 'security', 'totp_setup' => 'security', 'totp_confirm' => 'security', 'totp_disable' => 'security', 'recovery_new' => 'security', 'session_revoke' => 'security', 'session_revoke_others' => 'security', 'user_totp_reset' => 'security', 'backup_list' => 'backup', 'backup_run' => 'backup', 'backup_download' => 'backup', 'backup_delete' => 'backup', 'me' => 'auth', 'password_change' => 'admin',
    'fleet_live' => 'fleet', 'vehicle_get' => 'fleet', 'vehicle_save' => 'fleet', 'vehicle_rekey' => 'fleet',
    'vehicle_delete' => 'fleet', 'history' => 'fleet', 'report' => 'fleet',
    'alerts_list' => 'ops', 'alert_ack' => 'ops', 'vehicle_alarm_save' => 'ops', 'geo_list' => 'ops', 'geo_save' => 'ops', 'geo_delete' => 'ops',
    'demo_start' => 'ops', 'demo_stop' => 'ops',
    'agencies_list' => 'admin', 'agency_save' => 'admin', 'users_list' => 'admin', 'user_save' => 'admin',
    'user_delete' => 'admin', 'audit_list' => 'admin',
    'drivers_list' => 'profile', 'driver_get' => 'profile', 'driver_save' => 'profile', 'driver_delete' => 'profile',
    'vehicle_profile' => 'profile', 'vehicle_profile_save' => 'profile', 'doc_save' => 'profile', 'doc_delete' => 'profile',
    'docs_due' => 'profile', 'etelid_lookup' => 'admin',
    'notify_get' => 'notify', 'notify_save' => 'notify', 'notify_tg_link' => 'notify', 'notify_tg_check' => 'notify',
    'notify_tg_unlink' => 'notify', 'trips_list' => 'care', 'score_get' => 'care', 'scores_list' => 'care', 'maint_list' => 'care',
    'maint_save' => 'care', 'maint_done' => 'care', 'maint_delete' => 'care', 'odo_set' => 'care', 'maint_due' => 'care', 'sens_get' => 'sensors', 'share_create' => 'connect', 'share_list' => 'connect', 'share_revoke' => 'connect', 'apikey_list' => 'connect', 'apikey_create' => 'connect', 'apikey_delete' => 'connect', 'hook_list' => 'connect', 'hook_save' => 'connect', 'hook_rotate' => 'connect', 'hook_delete' => 'connect', 'hook_test' => 'connect', 'traccar_info' => 'sensors', 'notify_test' => 'notify', 'report_pdf' => 'notify', 'report_mail_me' => 'notify'
);

$action = isset($_GET['action']) ? preg_replace('/[^a-z_]/', '', $_GET['action']) : '';
if ($action === 'ping') { ok(array('app' => 'EtelTrack')); }

if (isset($trkOpen[$action])) { $file = $trkOpen[$action]; $user = null; }
elseif (isset($trkAuth[$action])) { $file = $trkAuth[$action]; $user = null; }
else { fail('Unknown action', 404); }

try {
    require_once __DIR__ . '/ctl/' . $file . '.php';
    // Order matters: password_change lives in admin.php, which needs auth.php for trk_password_ok
    if ($file === 'admin') { require_once __DIR__ . '/ctl/auth.php'; }
    if (!isset($trkOpen[$action])) {
        $user = trk_user('viewer');
        // Settings may require two-step login: until it is set up, only the set-up pages work
        require_once __DIR__ . '/lib/totp.php';
        if (trk_2fa_blocked($user) && !in_array($action, array('me', 'logout', 'sec_status', 'totp_setup', 'totp_confirm', 'password_change'), true)) {
            fail('Set up two-step login first (menu: My security)', 403, array('must_2fa' => true));
        }
    }
    $fn = 'act_' . $action;
    $fn($user);
    fail('Nothing returned', 500);
} catch (Exception $e) {
    fail_ex($e, 'Server error. Try again.', 500);
}
