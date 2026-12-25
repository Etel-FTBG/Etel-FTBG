<?php
/* ETEL Pay: where members send top-up money. The numbers come ONLY from Admin > Settings:
   nothing is made up, and a way with no number is not offered. Plain ASCII. */
function ep_topup_keys() {
    return array('pay_telebirr', 'pay_cbebirr', 'pay_bank_name', 'pay_bank_account', 'pay_bank_holder');
}

function ep_topup_accounts() {
    $s = _ep_get_settings();
    $v = array();
    foreach (ep_topup_keys() as $k) $v[$k] = isset($s[$k]) ? (string)$s[$k] : '';
    return array(
        'telebirr'        => $v['pay_telebirr'],
        'cbe'             => $v['pay_cbebirr'],
        'bank_name'       => $v['pay_bank_name'],
        'bank_account'    => $v['pay_bank_account'],
        'bank_holder'     => $v['pay_bank_holder'],
        // the live telebirr payment page, only when its keys are in config
        'telebirr_online' => (bool)((defined('TELEBIRR_APP_ID') ? TELEBIRR_APP_ID : getenv('TELEBIRR_APP_ID')) && (defined('TELEBIRR_APP_KEY') ? TELEBIRR_APP_KEY : getenv('TELEBIRR_APP_KEY'))),
    );
}

/* Admin only (the caller checks). A field that is sent empty is cleared; a field not sent stays. */
function ep_topup_save_accounts($pdo) {
    $new = array();
    global $_body;
    foreach (ep_topup_keys() as $k) {
        if (!isset($_body[$k])) continue;
        $v = in_str($k);
        if (strlen($v) > 90 || preg_match('/[<>"\\\\]/', $v)) ep_err('This account box has a sign that is not allowed, or is too long.');
        $new[$k] = $v;
    }
    foreach ($new as $k => $v) _ep_set_setting($pdo, $k, $v);
}
