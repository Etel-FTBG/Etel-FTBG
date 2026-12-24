<?php
/* ETEL Pay: what happens after EtelID has said who the member is. Plain ASCII.
   Used by BOTH ways in: the password sign-in (ep_login_etelid) and the hand-off sign-in (ep_login_etelid_sso), so they cannot drift apart.
   The wallet PIN rules are not touched here: paying still needs the PIN (or the member's own choice). */

/* Swap a one-time code (and the secret this browser made) for the member, through EtelID's service API.
   Returns the member array, or null when EtelID says no (wrong, used, expired, limited, suspended...). */
function etelid_sso_redeem($code, $state) {
    $code = (string)$code; $state = (string)$state;
    if (!preg_match('/^[a-f0-9]{64}$/', $code) || $state === '' || strlen($state) > 200) return null;
    $r = etelid_call('service/sso_redeem', array('code' => $code, 'state' => $state, 'app' => 'etelpay'));
    if (empty($r['ok']) || empty($r['data']['ok']) || empty($r['data']['member']) || !is_array($r['data']['member'])) return null;
    return $r['data']['member'];
}

/* $mm = the member from EtelID. $typed = what the person typed (password way only; may be empty).
   Finds or makes the wallet, opens a session, returns the array the page needs. Stops with ep_err() when not allowed. */
function ep_etelid_finish_login($mm, $typed) {
    /* Limited (Ride-only) EtelID: EtelID already refuses it when `app` is sent, this is the safety net if that ever changes. */
    if (!empty($mm['profile_limited'])) ep_err('Your Etel-ID is limited to Ride. Add your profile photo and both sides of your Fayda ID in the EtelID portal to unlock ETEL Pay.', 403);
    /* Match by the last 9 digits so a different phone format can never make a second, empty wallet. */
    $canonical_phone = !empty($mm['phone']) ? $mm['phone'] : $typed;
    $digits = preg_replace('/[^0-9]/', '', $canonical_phone);
    $last9  = strlen($digits) >= 9 ? substr($digits, -9) : $digits;
    if ($last9 === '') ep_err('EtelID did not give a phone number.', 401);

    $pdo  = ep_db();
    $stmt = $pdo->prepare(
        'SELECT * FROM ' . EP_TBL_USERS . '
         WHERE RIGHT(REPLACE(REPLACE(REPLACE(phone,\'+\',\'\'),\' \',\'\'),\'-\',\'\'), 9) = ?
         LIMIT 1');
    $stmt->execute(array($last9));
    $user = $stmt->fetch();
    if (!$user) {
        $pdo->prepare('INSERT INTO ' . EP_TBL_USERS .
            ' (phone,full_name,pin_hash,kyc_status,status,created_at) VALUES (?,?,?,?,?,NOW())')
            ->execute(array($canonical_phone, isset($mm['full_name']) ? $mm['full_name'] : '', 'ETELID_SSO', 'verified', 'active'));
        $stmt->execute(array($last9));
        $user = $stmt->fetch();
    }
    if ($user['status'] !== 'active') ep_err('Account suspended', 403);
    $token   = bin2hex(random_bytes(32));
    $expires = date('Y-m-d H:i:s', time() + EP_SESSION_TTL);
    $pdo->prepare('INSERT INTO ' . EP_TBL_SESSIONS . ' (ep_user_id,token,expires_at,created_at) VALUES (?,?,?,NOW())')
        ->execute(array((int)$user['id'], $token, $expires));
    $out = array('token' => $token, 'expires_at' => $expires, 'phone' => $user['phone'], 'via' => 'etelid_sso');
    if (function_exists('ep_pd_after_login')) { try { $out = ep_pd_after_login($pdo, $user, $out); } catch (Exception $e) {} }   // the member's pay choice + this phone remembered
    return $out;
}
