<?php
/**
 * Which ETEL apps one account can open (used by the sign-in page "Which app?" screen, G4).
 * Read only. Never changes an account, a role or a token. Never throws: on any error the list is empty and the sign-in page
 * does what it always did (opens the app for the account's role).
 *
 * Each entry: key, url (a page the sign-in page already knows), ready (false = the account has it but it is not open yet).
 * ask = true only when the person really has a choice (more than one app that is ready).
 * A plain customer is NOT asked: Ride and Delivery are for everyone, so only an EXTRA app (courier, driver, shop, agent) makes a question.
 */
function etel_user_apps($pdo, $u) {
    $out = array('apps' => array(), 'ask' => false);
    try {
        if (!is_array($u) || empty($u['id'])) return $out;
        $uid = intval($u['id']);
        $role = isset($u['role']) ? $u['role'] : 'customer';
        if ($role === 'admin') return $out;                       // staff have their own page
        $scoped = function_exists('etel_ride_scoped') ? etel_ride_scoped($pdo, $u) : false;
        $extra = array();
        $has = function ($sql) use ($pdo, $uid) {
            try { $q = $pdo->prepare($sql); $q->execute(array($uid)); return (bool) $q->fetchColumn(); } catch (Exception $e) { return false; }
        };
        if ($role === 'courier' || $has('SELECT 1 FROM couriers WHERE user_id = ? LIMIT 1')) $extra[] = array('key' => 'courier', 'url' => 'courier/', 'ready' => true);
        if ($role === 'driver' || $has('SELECT 1 FROM ride_drivers WHERE user_id = ? LIMIT 1')) $extra[] = array('key' => 'driver', 'url' => 'driver/', 'ready' => true);
        if ($role === 'service_giver' || $has('SELECT 1 FROM service_givers WHERE user_id = ? LIMIT 1')) $extra[] = array('key' => 'service', 'url' => 'servicegiver.html', 'ready' => true);
        $ag = false;
        try { $q = $pdo->prepare('SELECT status FROM fa_agents WHERE user_id = ? LIMIT 1'); $q->execute(array($uid)); $st = $q->fetchColumn(); if ($st !== false) $ag = ($st === 'approved') ? 'ready' : 'wait'; } catch (Exception $e) {}
        if ($ag !== false) $extra[] = array('key' => 'agent', 'url' => 'agent/', 'ready' => ($ag === 'ready'));
        $apps = array();
        if (!$scoped) $apps[] = array('key' => 'delivery', 'url' => 'customer.html', 'ready' => true);
        $apps[] = array('key' => 'ride', 'url' => 'ride/', 'ready' => true);
        $apps = array_merge($apps, $extra);
        $readyExtra = 0;
        foreach ($extra as $e) { if ($e['ready']) $readyExtra++; }
        $out['apps'] = $apps;
        $out['ask'] = ($readyExtra >= 1);                          // customer apps + at least one extra app, or two extras
        if ($role !== 'customer' && $readyExtra < 2) $out['ask'] = false;   // a courier/driver/shop account with nothing else: no question
    } catch (Exception $e) { return array('apps' => array(), 'ask' => false); } catch (Throwable $e) { return array('apps' => array(), 'ask' => false); }
    return $out;
}
