<?php
/* ETEL Pay: who is behind this phone number? Shown to the sender before paying. Read only. Plain ASCII.
   The name comes from Etel-ID. If Etel-ID cannot be asked, the wallet's own name is shown and marked so.
   At most 30 phone look-ups an hour per member, so numbers cannot be walked. File based: no schema. */
function ep_phone_lookup_throttled($uid) {
    $f = rtrim(sys_get_temp_dir(), '/\\') . '/ep_phone_' . (int)$uid . '.txt';
    $now = time();
    $hits = array();
    $old = @file_get_contents($f);
    if ($old) { foreach (explode(',', $old) as $t) { if ((int)$t > $now - 3600) $hits[] = (int)$t; } }
    if (count($hits) >= 30) return true;
    $hits[] = $now;
    @file_put_contents($f, implode(',', $hits), LOCK_EX);
    return false;
}

function ep_phone_recipient($uid, $in) {
    $phone = ep_normalize_phone($in);
    if (strlen(preg_replace('/\D/', '', $phone)) < 9) ep_err('Enter a full phone number or an Etel Code.');
    if (ep_phone_lookup_throttled($uid)) ep_err('Too many look-ups. Try again later.', 429);
    $q = ep_db()->prepare('SELECT id, full_name, status FROM ' . EP_TBL_USERS . ' WHERE phone = ? LIMIT 1');
    $q->execute(array($phone));
    $w = $q->fetch();
    if (!$w || $w['status'] !== 'active') ep_err('No active ETEL Pay wallet for this number.', 404);
    if ((int)$w['id'] === (int)$uid) ep_err('This is your own number.');
    $name = (string)$w['full_name'];
    $source = 'wallet';
    $r = etelid_resolve($phone);
    if (!empty($r['ok']) && !empty($r['data']['member']) && is_array($r['data']['member'])) {
        $m = $r['data']['member'];
        $same = isset($m['phone']) && substr(preg_replace('/\D/', '', $m['phone']), -9) === substr(preg_replace('/\D/', '', $phone), -9);
        if ($same && !empty($m['full_name']) && (!isset($m['status']) || $m['status'] === 'active')) {
            $name = (string)$m['full_name'];
            $source = 'etelid';
        }
    }
    return array('kind' => 'phone', 'phone' => $phone, 'name' => $name, 'source' => $source);
}
