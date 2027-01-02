<?php
// ============================================================
// Admin "New phone order": staff book a package for a customer who phoned in.
// It reuses etel_package_create(), so the price, the checks, the pins and the dispatch are exactly the same as in the customer app.
// What is new here: find (or create) the customer from the phone number, and mark the order as a phone order.
//   etel_po_options($pdo)               -> zones, sizes, vehicles for the form
//   etel_po_find($pdo, $phone)          -> array(ok, found, id, name) - read only
//   etel_po_create($pdo, $admin, $body) -> array(ok, ...) like etel_package_create plus customer_id, customer_created
// ASCII only. Needs lib/package_orders.php and validate.php.
// ============================================================
require_once __DIR__ . '/package_orders.php';
require_once __DIR__ . '/zones.php';
require_once __DIR__ . '/../validate.php';

// The marker at the start of the order notes. The Orders page shows a "Phone" badge for it.
function etel_po_marker() { return '[Phone order]'; }

function etel_po_options($pdo) {
    $zones = array_keys(etel_zone_centroids());
    $sizes = array();
    foreach (etel_package_sizes() as $k => $v) $sizes[] = array('size' => $k, 'label' => $v['label']);
    $vehicles = array();
    foreach (etel_package_rates($pdo, true) as $r) {
        $vehicles[] = array('vehicle_class' => $r['vehicle_class'], 'label' => $r['label'], 'max_weight_kg' => floatval($r['max_weight_kg']));
    }
    return array('zones' => $zones, 'sizes' => $sizes, 'vehicles' => $vehicles,
        'pay_methods' => array('cash', 'telebirr', 'abysinia', 'cbe'));
}

function etel_po_find($pdo, $phone_in) {
    $phone = etel_validate_phone($phone_in);
    if (!$phone) return array('ok' => false, 'message' => 'Enter a valid Ethiopian mobile number, e.g. 0911234567');
    $u = etel_find_user_by_phone($pdo, $phone, 'id,phone,name,role');
    if (!$u) return array('ok' => true, 'found' => false, 'phone' => $phone);
    return array('ok' => true, 'found' => true, 'phone' => $phone, 'id' => intval($u['id']), 'name' => (string) $u['name'], 'role' => (string) $u['role']);
}

// Make a customer account from a phone number. It has a random password nobody knows: the person claims the account later
// (sign-in code or reset), the same as any account an admin opens for them.
function etel_po_new_customer($pdo, $phone, $name) {
    $hash = password_hash(bin2hex(random_bytes(16)), PASSWORD_DEFAULT);
    $cols = etel_table_columns($pdo, 'users');
    $fields = array('name', 'phone', 'password_hash', 'role');
    $marks = array('?', '?', '?', '?');
    $values = array($name, $phone, $hash, 'customer');
    if (in_array('active', $cols, true)) { $fields[] = 'active'; $marks[] = '1'; }
    $fields[] = 'created_at'; $marks[] = 'NOW()';
    $pdo->prepare('INSERT INTO users (' . implode(',', $fields) . ') VALUES (' . implode(',', $marks) . ')')->execute($values);
    return intval($pdo->lastInsertId());
}

function etel_po_create($pdo, $admin, $in) {
    if (!is_array($in)) return array('ok' => false, 'message' => 'Missing order details.');
    $phone = etel_validate_phone(isset($in['phone']) ? $in['phone'] : '');
    if (!$phone) return array('ok' => false, 'message' => 'Enter a valid Ethiopian mobile number for the caller, e.g. 0911234567');
    $name = isset($in['name']) ? trim((string) $in['name']) : '';
    if (strlen($name) > 120) return array('ok' => false, 'message' => 'The name is too long.');
    $created = false;
    $locked = etel_phone_lock($pdo, $phone);   // two staff typing the same new number must not make two accounts
    try {
        $u = etel_find_user_by_phone($pdo, $phone, 'id,phone,name,role');
        if (!$u) {
            if ($name === '') $name = $phone;
            $id = etel_po_new_customer($pdo, $phone, $name);
            if (!$id) return array('ok' => false, 'message' => 'Could not open the customer account.');
            $u = array('id' => $id, 'phone' => $phone, 'name' => $name, 'role' => 'customer');
            $created = true;
        } elseif ($name !== '' && trim((string) $u['name']) === '') {
            $u['name'] = $name;
        }
    } catch (Exception $e) {
        error_log('[ETEL] phone order customer: ' . $e->getMessage());
        return array('ok' => false, 'message' => 'Could not find or open the customer account.');
    }
    if ($locked) etel_phone_unlock($pdo, $phone);
    if (!in_array($u['role'], array('customer', 'driver', 'courier', 'service_giver'), true)) {
        return array('ok' => false, 'message' => 'That number belongs to a staff account. Use the customer number.');
    }
    $pkg = $in;
    unset($pkg['_allow_chapa']);   // a phone order is paid by cash or a bank / Telebirr transfer, never an online checkout
    $pkg['ack_prohibited'] = !empty($in['ack_prohibited']) ? 1 : 0;
    $method = isset($in['payment_method']) ? trim((string) $in['payment_method']) : 'cash';
    $pkg['payment_method'] = in_array($method, array('cash', 'telebirr', 'abysinia', 'cbe'), true) ? $method : 'cash';
    $sender = isset($in['sender_phone']) ? trim((string) $in['sender_phone']) : '';
    if ($sender === '') $pkg['sender_phone'] = $u['phone'];
    $note = isset($in['notes']) ? trim((string) $in['notes']) : '';
    $pkg['notes'] = trim(etel_po_marker() . ' ' . $note);
    $r = etel_package_create($pdo, $u, $pkg);
    if (!$r['ok']) {
        // The booking was refused (bad address, missing tick...): do not leave a new, empty account behind.
        if ($created) {
            try { $pdo->prepare("DELETE FROM users WHERE id = ? AND role = 'customer'")->execute(array(intval($u['id']))); }
            catch (Exception $e) { error_log('[ETEL] phone order cleanup: ' . $e->getMessage()); }
        }
        return $r;
    }
    require_once __DIR__ . '/package_guard.php';
    if (!etel_package_phone_payment($pdo, $u['id'], $u['phone'], $r['order_id'], $r['order_code'], $r['payment_method'], $r['total'])) {
        $r['message'] = 'Package booked, but its payment could not be listed in Payments. Cancel it and book it again as cash.';
    }
    $r['customer_id'] = intval($u['id']);
    $r['customer_created'] = $created;
    $r['customer_name'] = (string) $u['name'];
    return $r;
}
