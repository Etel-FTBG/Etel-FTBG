<?php
// ============================================================
// Ready-made company staff roles (ASCII only, PHP5 style).
// Each role gets the SMALLEST set of capabilities that fits its job. They are written to role_permissions ONCE
// (flag pricing_rules.staff_roles_seeded) and are editable afterwards in Admin > Roles. A role that already exists
// (for example the older "Dispatcher") is never overwritten. The Super Admin role is the one exception to "editable":
// it always means everything and cannot be changed or deleted (see etel_staff_role_locked).
// ============================================================
if (!function_exists('etel_staff_standard_roles')) {

/* name => array(capabilities). The order is the order shown on the page. */
function etel_staff_standard_roles() {
    return array(
        'Super Admin'            => array('*'),
        'General Manager'        => array('orders.view', 'orders.manage', 'rides.view', 'rides.manage', 'users.view', 'service_givers.view', 'items.view', 'settings.view', 'finance.view', 'analytics.view', 'support.view', 'agents.view', 'sos.view', 'platform_economics.view', 'planning.view'),
        'Operations Manager'     => array('orders.view', 'orders.manage', 'rides.view', 'rides.manage', 'users.view', 'service_givers.view', 'items.view', 'support.view', 'sos.view', 'analytics.view'),
        'Ride Manager'           => array('rides.view', 'rides.manage', 'users.view', 'sos.view', 'analytics.view'),
        'Delivery Manager'       => array('orders.view', 'orders.manage', 'users.view', 'service_givers.view', 'items.view', 'analytics.view'),
        'Driver Manager'         => array('users.view', 'users.manage', 'rides.view'),
        'Courier Manager'        => array('users.view', 'users.manage', 'orders.view'),
        'Dispatcher'             => array('orders.view', 'orders.manage', 'rides.view', 'rides.manage', 'users.view', 'service_givers.view'),
        'Finance Officer'        => array('finance.view', 'finance.manage', 'orders.view', 'rides.view', 'analytics.view'),
        'Safety / Traffic Officer' => array('sos.view', 'sos.manage', 'rides.view', 'users.view'),
        'Call Center Agent'      => array('support.view', 'support.manage', 'orders.view', 'rides.view', 'rides.book', 'users.view'),
        'Customer Support'       => array('support.view', 'support.manage', 'orders.view', 'rides.view'),
        'Field Agent Manager'    => array('agents.view', 'agents.manage', 'users.view'),
        'Shop (Service giver) Manager' => array('service_givers.view', 'service_givers.manage', 'items.view', 'items.manage', 'orders.view'),
        'Marketing Manager'      => array('analytics.view', 'items.view', 'settings.view'),
        'Reporting User (view only)' => array('orders.view', 'rides.view', 'users.view', 'service_givers.view', 'items.view', 'analytics.view')
    );
}

/* One short line per role, shown on the Staff page. */
function etel_staff_role_note($name) {
    $n = array(
        'Super Admin' => 'Everything. Cannot be deleted or lowered.',
        'General Manager' => 'Sees every part of the company and runs orders and rides. Changes no money and no people.',
        'Operations Manager' => 'Runs orders and rides day to day.',
        'Ride Manager' => 'Runs rides and looks at drivers.',
        'Delivery Manager' => 'Runs delivery orders, shops and menus (view).',
        'Driver Manager' => 'Approves and manages drivers.',
        'Courier Manager' => 'Approves and manages couriers.',
        'Dispatcher' => 'Sends orders and rides to couriers and drivers.',
        'Finance Officer' => 'Sees and confirms payments.',
        'Safety / Traffic Officer' => 'Handles SOS alerts and safety.',
        'Call Center Agent' => 'Answers calls and tickets. Sees orders and rides and books a ride for a caller and can cancel it before a driver accepts. Cannot cancel an accepted ride or change rides.',
        'Customer Support' => 'Answers tickets. Sees orders and rides.',
        'Field Agent Manager' => 'Manages field agents (no payouts).',
        'Shop (Service giver) Manager' => 'Manages shops and their items.',
        'Marketing Manager' => 'Sees reports, items and settings. Changes nothing.',
        'Reporting User (view only)' => 'Looks at numbers. Changes nothing.'
    );
    return isset($n[$name]) ? $n[$name] : '';
}

/* A role whose row cannot be edited or deleted. */
function etel_staff_role_locked($name) {
    return strtolower(trim((string) $name)) === 'super admin';
}

/* Writes the standard roles that are missing. Runs once (flag pricing_rules.staff_roles_seeded = 1); $force = 1 runs it again
   but still never touches a role that already exists. Returns how many roles were added. Never throws. */
function etel_staff_seed_roles($pdo, $force = 0) {
    $added = 0;
    try {
        if (!$force) {
            $f = $pdo->query("SELECT rule_value FROM pricing_rules WHERE rule_key = 'staff_roles_seeded' LIMIT 1")->fetchColumn();
            if ($f !== false && floatval($f) >= 1) { etel_staff_upgrade_roles($pdo); return 0; }
        }
        $ins = $pdo->prepare('INSERT IGNORE INTO role_permissions (role_name, capabilities) VALUES (?, ?)');
        foreach (etel_staff_standard_roles() as $name => $caps) {
            $ins->execute(array($name, json_encode($caps)));
            $added += $ins->rowCount();
        }
        $pdo->prepare("INSERT INTO pricing_rules (rule_key, rule_value, description) VALUES ('staff_roles_seeded', 1, 'Standard staff roles were created once') ON DUPLICATE KEY UPDATE rule_value = 1")->execute();
        etel_staff_upgrade_roles($pdo);
    } catch (Exception $e) { error_log('[ETEL][staff] seed roles: ' . $e->getMessage()); }
    return $added;
}

/* One-time ADDITIVE changes to roles that were seeded earlier (flag pricing_rules.staff_roles_v2). Version 2: the Call Center Agent
   gets rides.book (book a ride for a caller; cancel only before a driver accepts). It is only added when the role has neither rides.book nor rides.manage nor
   everything, and nothing is ever taken away from a role somebody edited. Runs once; never throws. */
function etel_staff_upgrade_roles($pdo) {
    try {
        $f = $pdo->query("SELECT rule_value FROM pricing_rules WHERE rule_key = 'staff_roles_v2' LIMIT 1")->fetchColumn();
        if ($f !== false && floatval($f) >= 1) return;
        $s = $pdo->prepare("SELECT capabilities FROM role_permissions WHERE role_name = 'Call Center Agent' LIMIT 1");
        $s->execute();
        $raw = $s->fetchColumn();
        if ($raw !== false) {
            $c = json_decode($raw, true);
            if (is_array($c) && !in_array('*', $c, true) && !in_array('rides.manage', $c, true) && !in_array('rides.book', $c, true)) {
                $c[] = 'rides.book';
                $pdo->prepare("UPDATE role_permissions SET capabilities = ? WHERE role_name = 'Call Center Agent'")->execute(array(json_encode(array_values($c))));
            }
        }
        $pdo->prepare("INSERT INTO pricing_rules (rule_key, rule_value, description) VALUES ('staff_roles_v2', 1, 'Staff roles upgrade 2: Call Center Agent can book rides') ON DUPLICATE KEY UPDATE rule_value = 1")->execute();
    } catch (Exception $e) { error_log('[ETEL][staff] upgrade roles: ' . $e->getMessage()); }
}

/* Capabilities of a role by name (array), or null when the role does not exist. */
function etel_staff_role_caps($pdo, $name) {
    try {
        $s = $pdo->prepare('SELECT capabilities FROM role_permissions WHERE LOWER(role_name) = LOWER(?) LIMIT 1');
        $s->execute(array($name));
        $r = $s->fetchColumn();
        if ($r === false) return null;
        $c = json_decode($r, true);
        return is_array($c) ? $c : array();
    } catch (Exception $e) { return null; }
}

} // end function_exists guard
