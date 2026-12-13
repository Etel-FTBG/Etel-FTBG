<?php
// ============================================================
// ETEL - brand colours the admin can change (Phase 2, colours C1). Rules: api/lib/brand_colors.php. ASCII only.
//   get_brand_colors           (public, the apps ask it at start) the four colour slots and ready-made CSS variables
//   admin_brand_colors_check   (settings.view)   { colors } -> the checks and the CSS variables, nothing is saved
//   admin_brand_colors_save    (settings.manage) { colors } -> saved only when every check passes
//   admin_brand_colors_reset   (settings.manage) back to the ETEL colours
// ============================================================
require_once __DIR__ . '/../lib/brand_colors.php';

switch ($action) {

case 'get_brand_colors': {
    $pdo = db();
    try { $p = etel_bc_payload($pdo); } catch (Exception $e) { fail_ex($e, 'Could not load the colours', 500); }
    ok($p);
    break;
}

case 'admin_brand_colors_check': {
    $pdo = db(); require_admin($pdo, 'settings.view');
    list($clean, $errors) = etel_bc_validate(isset($body['colors']) ? $body['colors'] : array());
    $vars = array('light' => array(), 'dark' => array());
    foreach ($clean as $slot => $row) {
        $vars['light'] = array_merge($vars['light'], etel_bc_vars($slot, $row['l'], false));
        $vars['dark'] = array_merge($vars['dark'], etel_bc_vars($slot, $row['d'], true));
    }
    $vars['light'] = (object) $vars['light']; $vars['dark'] = (object) $vars['dark'];
    ok(array('ok' => count($errors) === 0, 'errors' => $errors, 'colors' => $clean, 'vars' => $vars));
    break;
}

case 'admin_brand_colors_save': {
    $pdo = db(); $u = require_admin($pdo, 'settings.manage');
    list($clean, $errors) = etel_bc_validate(isset($body['colors']) ? $body['colors'] : array());
    if (count($errors) > 0) fail($errors[0], 400);
    try { etel_bc_save($pdo, $u['id'], $clean); } catch (Exception $e) { fail_ex($e, 'Could not save the colours', 500); }
    require_once __DIR__ . '/../lib/staff_demo.php';
    etel_staff_log($pdo, $u, 'brand_colors_save', 0, 'Brand colours changed');
    ok(etel_bc_payload($pdo));
    break;
}

case 'admin_brand_colors_reset': {
    $pdo = db(); $u = require_admin($pdo, 'settings.manage');
    etel_bc_reset($pdo);
    require_once __DIR__ . '/../lib/staff_demo.php';
    etel_staff_log($pdo, $u, 'brand_colors_reset', 0, 'Brand colours put back to ETEL colours');
    ok(etel_bc_payload($pdo));
    break;
}

}
