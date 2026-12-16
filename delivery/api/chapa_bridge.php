<?php
// ============================================================
// ETEL Delivery & Ride - Chapa hosted checkout  v1.0
//
// Pays a ride fare or a delivery order through Chapa
// (https://developer.chapa.co). Money is only ever treated as received
// after Chapa's verify API confirms status, ETB currency and the exact
// amount THIS server expects (never a client-supplied figure).
// Secret key: saved in Admin -> Payments & banks, or CHAPA_SECRET_KEY in api/.env.
//
// Shared by controllers/ChapaController.php (chapa_init / chapa_status)
// and chapa-callback.php (Chapa webhook) - both settle through
// chapa_settle(), whose status flip makes it safe to run twice.
// ============================================================

require_once __DIR__ . '/lib/schema_helpers.php';
require_once __DIR__ . '/lib/ride_fare.php';
require_once __DIR__ . '/lib/integrations.php';

function chapa_secret() {
    // Saved in Admin (Payments & banks) first, then the old api/.env value.
    $k = etel_integration_get('chapa', 'secret_key', '');
    if ($k === '' && function_exists('etel_env')) $k = etel_env('CHAPA_SECRET_KEY', 'CFG_CHAPA_SECRET_KEY', '');
    elseif ($k === '' && defined('CHAPA_SECRET_KEY')) $k = CHAPA_SECRET_KEY;
    if ($k === '' || strpos($k, 'CHASECK_TEST-xxxx') === 0 || strtolower($k) === 'change_me') return '';
    return $k;
}
function chapa_enabled() { return chapa_secret() !== ''; }

function chapa_base_url() {
    $b = function_exists('etel_env') ? etel_env('ETEL_BASE_URL', 'CFG_ETEL_BASE_URL', '') : '';
    return rtrim($b !== '' ? $b : 'https://ethelmarket.com/delivery', '/');
}

function chapa_request($method, $path, $body = null) {
    $ch = curl_init('https://api.chapa.co/v1' . $path);
    $headers = array('Authorization: Bearer ' . chapa_secret(), 'Accept: application/json');
    $opts = array(CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 20, CURLOPT_CUSTOMREQUEST => $method);
    if ($body !== null) {
        $headers[] = 'Content-Type: application/json';
        $opts[CURLOPT_POSTFIELDS] = json_encode($body);
    }
    $opts[CURLOPT_HTTPHEADER] = $headers;
    curl_setopt_array($ch, $opts);
    $raw  = curl_exec($ch);
    $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $err  = curl_error($ch);
    curl_close($ch);
    if ($raw === false) { error_log('[Delivery-Chapa] ' . $path . ' curl error: ' . $err); return array(); }
    $json = json_decode($raw, true);
    if (!is_array($json)) { error_log('[Delivery-Chapa] ' . $path . ' HTTP ' . $code . ' non-JSON'); return array(); }
    if ($code >= 400) error_log('[Delivery-Chapa] ' . $path . ' HTTP ' . $code . ': ' . substr($raw, 0, 300));
    return $json;
}

function chapa_ensure_table($pdo) {
    $pdo->exec("CREATE TABLE IF NOT EXISTS chapa_payments (
        id INT UNSIGNED NOT NULL AUTO_INCREMENT,
        tx_ref VARCHAR(60) NOT NULL,
        kind VARCHAR(10) NOT NULL,
        target_id INT UNSIGNED NOT NULL,
        user_id INT UNSIGNED NOT NULL,
        amount DECIMAL(12,2) NOT NULL,
        status VARCHAR(12) NOT NULL DEFAULT 'pending',
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        completed_at DATETIME NULL,
        PRIMARY KEY (id),
        UNIQUE KEY uk_tx_ref (tx_ref),
        KEY idx_target (kind, target_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
}

// Returns the hosted checkout URL, or null on failure.
function chapa_initialize($txRef, $amount, $user, $returnUrl, $callbackUrl) {
    $parts = preg_split('/\s+/', trim(isset($user['name']) ? $user['name'] : ''), 2);
    // Chapa wants a local mobile number (09xxxxxxxx / 07xxxxxxxx). Accounts store
    // +2519..., 2519... or 09...; reduce to the last 9 digits, and send nothing
    // rather than a value Chapa would reject (which fails the whole checkout).
    $digits = preg_replace('/\D+/', '', isset($user['phone']) ? $user['phone'] : '');
    $last9  = strlen($digits) >= 9 ? substr($digits, -9) : '';
    $phone  = preg_match('/^[79]\d{8}$/', $last9) ? '0' . $last9 : '';
    $res = chapa_request('POST', '/transaction/initialize', array(
        'amount'       => number_format((float)$amount, 2, '.', ''),
        'currency'     => 'ETB',
        'first_name'   => $parts[0] !== '' ? $parts[0] : 'Etel',
        'last_name'    => isset($parts[1]) ? $parts[1] : 'Customer',
        'phone_number' => $phone,
        'tx_ref'       => $txRef,
        'callback_url' => $callbackUrl,
        'return_url'   => $returnUrl,
        // Chapa rejects the whole request if the title is over 16 characters or the
        // description has anything but letters, numbers, spaces, - _ and . (e.g. a '/').
        'customization' => array('title' => 'Etel Delivery', 'description' => 'Ride and order payment'),
    ));
    if (isset($res['status']) && $res['status'] === 'success' && !empty($res['data']['checkout_url'])) {
        return $res['data']['checkout_url'];
    }
    // Say WHY in the server error log (Chapa's message has no secrets) so a
    // failed checkout can be diagnosed without guessing.
    $why = isset($res['message']) ? (is_array($res['message']) ? json_encode($res['message']) : (string)$res['message']) : 'no response from Chapa';
    error_log('[Delivery-Chapa] initialize failed for ' . $txRef . ': ' . substr($why, 0, 300));
    return null;
}

// Returns array(status, amount, currency) or null.
if (!function_exists('chapa_verify')) {
function chapa_verify($txRef) {
    $res = chapa_request('GET', '/transaction/verify/' . rawurlencode($txRef));
    if (!isset($res['status']) || $res['status'] !== 'success' || !isset($res['data'])) return null;
    return array(
        'status'   => strtolower((string)(isset($res['data']['status']) ? $res['data']['status'] : '')),
        'amount'   => (float)(isset($res['data']['amount']) ? $res['data']['amount'] : 0),
        'currency' => strtoupper((string)(isset($res['data']['currency']) ? $res['data']['currency'] : '')),
    );
}
}

// Verify with Chapa, then settle the ride/order exactly once.
// Returns 'completed' | 'already' | 'pending' | 'failed' | 'unknown'.
function chapa_settle($pdo, $txRef) {
    chapa_ensure_table($pdo);
    $s = $pdo->prepare('SELECT * FROM chapa_payments WHERE tx_ref = ? LIMIT 1');
    $s->execute(array($txRef));
    $p = $s->fetch();
    if (!$p) return 'unknown';
    if ($p['status'] === 'completed') return 'already';

    $v = chapa_verify($txRef);
    if (!$v || $v['status'] === 'pending') return 'pending';
    if ($v['status'] !== 'success') {
        $pdo->prepare("UPDATE chapa_payments SET status='failed' WHERE id=? AND status='pending'")->execute(array($p['id']));
        return 'failed';
    }
    if ($v['currency'] !== 'ETB' || abs($v['amount'] - (float)$p['amount']) > 0.01) {
        error_log('[Delivery-Chapa] amount/currency mismatch for ' . $txRef);
        return 'failed';
    }

    // Claim first: only one of webhook/return proceeds past this point.
    $claim = $pdo->prepare("UPDATE chapa_payments SET status='completed', completed_at=NOW() WHERE id=? AND status <> 'completed'");
    $claim->execute(array($p['id']));
    if ($claim->rowCount() < 1) return 'already';

    $target = intval($p['target_id']);
    try {
        if ($p['kind'] === 'ride') {
            try { $pdo->exec("ALTER TABLE rides ADD COLUMN wallet_tx_ref VARCHAR(40) NULL"); } catch (Exception $e) {}
            $r = $pdo->prepare("SELECT id, driver_id, fare_final FROM rides WHERE id=?");
            $r->execute(array($target));
            $ride = $r->fetch();
            if ($ride) {
                // 'chapa' + a verified tx_ref is what makes rides_complete_and_pay
                // credit the driver as a platform-collected (non-cash) fare.
                rides_complete_and_pay($pdo, $target, $ride['driver_id'], (float)$p['amount'], 'chapa', substr($txRef, 0, 40));
            }
        } elseif ($p['kind'] === 'topup') {
            // A driver top-up of the Etel Money balance. Chapa confirmed the exact amount with THIS server's own record, so it is credited at once.
            // The tx_ref column is UNIQUE: a second run cannot add a second row, and the claim above already stops a second credit.
            rides_add_missing_cols($pdo, 'ride_drivers', array('etel_money_balance' => "etel_money_balance DECIMAL(12,2) DEFAULT 0"));   // DDL first: it would end the transaction
            $pdo->beginTransaction();
            try {
                $pdo->prepare("INSERT INTO driver_etel_money_topups (user_id, amount, tx_ref, source, status, approved_at) VALUES (?, ?, ?, 'chapa', 'approved', NOW())")
                    ->execute(array((int)$p['user_id'], (float)$p['amount'], substr($txRef, 0, 40)));
                $up = $pdo->prepare("UPDATE ride_drivers SET etel_money_balance = etel_money_balance + ? WHERE user_id=?");
                $up->execute(array((float)$p['amount'], (int)$p['user_id']));
                if ($up->rowCount() < 1) throw new Exception('driver row not found for top-up ' . $txRef);
                $pdo->commit();
            } catch (Exception $te) { $pdo->rollBack(); throw $te; }
        } elseif ($p['kind'] === 'tip') {
            require_once __DIR__ . '/lib/ride_tip.php';
            rides_tip_settle_chapa($pdo, $target, (int)$p['user_id'], (float)$p['amount'], $txRef);
        } else {
            $paid = $pdo->prepare("UPDATE orders SET payment_status='paid' WHERE id=? AND payment_status <> 'paid'");
            $paid->execute(array($target));
            if ($paid->rowCount() > 0) {
                // Chapa orders were held without a courier until now (see order_dispatch.php).
                try {
                    require_once __DIR__ . '/lib/order_dispatch.php';
                    etel_dispatch_order($pdo, $target);
                } catch (Exception $de) { error_log('[Delivery-Chapa] dispatch after payment failed for order ' . $target . ': ' . $de->getMessage()); }
                  catch (Throwable $de) { error_log('[Delivery-Chapa] dispatch after payment failed for order ' . $target . ': ' . $de->getMessage()); }
            }
        }
        try {
            $pdo->prepare("UPDATE customer_referral_rewards SET status='paid', paid_at=NOW() WHERE referred_user_id=? AND status='pending'")
                ->execute(array($p['user_id']));
        } catch (Exception $e) { /* table may not exist on an unmigrated install */ }
    } catch (Exception $e) {
        // Money is confirmed but fulfilment failed: release the claim so a retry can finish it.
        $pdo->prepare("UPDATE chapa_payments SET status='pending', completed_at=NULL WHERE id=?")->execute(array($p['id']));
        error_log('[Delivery-Chapa] settle failed for ' . $txRef . ': ' . $e->getMessage());
        return 'failed';
    }
    return 'completed';
}
