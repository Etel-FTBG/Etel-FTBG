<?php
// ============================================================
// ETEL - brand colours the admin can change (Phase 2, colours C1). ASCII only, PHP5 style.
// Four colour "slots", each with a light-screen value and a dark-screen value:
//   primary = the ONE main button and money (default gold)   accent = Ride colour, links, selected, active tab (default blue)
//   good    = good news, paid, done (default green)           nav    = menus and headers (default navy)
// Stored in app_hub_settings, one row per value: brand_<slot>_l and brand_<slot>_d ("#RRGGBB"). A value equal to the
// default is not stored. SOS red, error red, text and page colours are NOT customisable (safety and reading).
// Every colour is checked for contrast (WCAG AA) before it is saved; the apps get ready-made CSS variables.
//   etel_bc_slots()                      slot names, labels, defaults
//   etel_bc_load($pdo)                   saved values (slot => array(l, d)) and the newest change time
//   etel_bc_validate($in)                array(clean, errors) - clean has every slot and mode, errors are plain sentences
//   etel_bc_vars($slot, $hex, $dark)     the CSS variables of one slot in one mode
//   etel_bc_payload($pdo)                what the public get_brand_colors returns
//   etel_bc_save($pdo, $adminId, $clean) writes the values (defaults are removed)
// ============================================================

function etel_bc_slots() {
    return array(
        'primary' => array('label' => 'Main button and money', 'l' => '#F6C22B', 'd' => '#F6C22B'),
        'accent'  => array('label' => 'Ride colour, links and selected', 'l' => '#1F7BFF', 'd' => '#4D94FF'),
        'good'    => array('label' => 'Good news and paid', 'l' => '#12936A', 'd' => '#4CC796'),
        'nav'     => array('label' => 'Menus and headers', 'l' => '#061230', 'd' => '#0A0F1C'),
    );
}
function etel_bc_surface($dark) { return $dark ? '#151922' : '#FFFFFF'; }

/* ---- colour maths ---- */
function etel_bc_clean_hex($h) {
    $h = strtoupper(trim((string) $h));
    if (!preg_match('/^#[0-9A-F]{6}$/', $h)) return '';
    return $h;
}
function etel_bc_rgb($h) { return array(hexdec(substr($h, 1, 2)), hexdec(substr($h, 3, 2)), hexdec(substr($h, 5, 2))); }
function etel_bc_hex($rgb) { return sprintf('#%02X%02X%02X', max(0, min(255, round($rgb[0]))), max(0, min(255, round($rgb[1]))), max(0, min(255, round($rgb[2])))); }
function etel_bc_lum($h) {
    $c = etel_bc_rgb($h); $o = array();
    foreach ($c as $v) { $v = $v / 255; $o[] = ($v <= 0.03928) ? $v / 12.92 : pow(($v + 0.055) / 1.055, 2.4); }
    return 0.2126 * $o[0] + 0.7152 * $o[1] + 0.0722 * $o[2];
}
function etel_bc_contrast($a, $b) {
    $x = etel_bc_lum($a); $y = etel_bc_lum($b);
    return (max($x, $y) + 0.05) / (min($x, $y) + 0.05);
}
/* $a moved toward $b by $t (0..1) */
function etel_bc_mix($a, $b, $t) {
    $p = etel_bc_rgb($a); $q = etel_bc_rgb($b);
    return etel_bc_hex(array($p[0] + ($q[0] - $p[0]) * $t, $p[1] + ($q[1] - $p[1]) * $t, $p[2] + ($q[2] - $p[2]) * $t));
}
/* A text colour from $fg that reads on $bg (ratio $min or more): $fg is pushed toward black (light screen) or white (dark screen) until it does. */
function etel_bc_text_on($fg, $bg, $min, $dark) {
    $to = $dark ? '#FFFFFF' : '#000000';
    for ($i = 0; $i <= 20; $i++) {
        $c = etel_bc_mix($fg, $to, $i / 20);
        if (etel_bc_contrast($c, $bg) >= $min) return $c;
    }
    return $to;
}
/* The text colour on a main button: navy or white, whichever reads better */
function etel_bc_on_primary($p) {
    $n = '#061230'; $w = '#FFFFFF';
    return (etel_bc_contrast($n, $p) >= etel_bc_contrast($w, $p)) ? $n : $w;
}

/* ---- the CSS variables of one slot in one mode ---- */
function etel_bc_vars($slot, $hex, $dark) {
    $s = etel_bc_surface($dark); $v = array();
    if ($slot === 'primary') {
        $hover = $dark ? etel_bc_mix($hex, '#FFFFFF', 0.15) : etel_bc_mix($hex, '#000000', 0.12);
        $soft = etel_bc_mix($hex, $s, $dark ? 0.85 : 0.8);
        $v['--primary'] = $hex; $v['--gold-500'] = $hex; $v['--primary-hover'] = $hover; $v['--gold-600'] = $hover;
        $v['--on-primary'] = etel_bc_on_primary($hex); $v['--gold-100'] = $soft; $v['--gold-ink'] = etel_bc_text_on($hex, $soft, 4.5, $dark);
        $v['--brand-primary'] = $hex; $v['--brand-primary-hover'] = $hover; $v['--brand-on-primary'] = $v['--on-primary'];
        $v['--brand-primary-soft'] = $soft; $v['--brand-primary-ink'] = $v['--gold-ink'];
    } elseif ($slot === 'accent') {
        $soft = etel_bc_mix($hex, $s, $dark ? 0.85 : 0.88);
        $txt = etel_bc_text_on($hex, $s, 4.5, $dark);
        $v['--blue-500'] = $hex; $v['--acc-ride'] = $hex; $v['--focus'] = $hex; $v['--blue-600'] = $txt; $v['--link'] = $txt; $v['--info'] = $txt;
        $v['--blue-100'] = $soft; $v['--info-bg'] = $soft;
        $v['--brand-accent'] = $hex; $v['--brand-accent-text'] = $txt; $v['--brand-accent-soft'] = $soft;
    } elseif ($slot === 'good') {
        $soft = etel_bc_mix($hex, $s, $dark ? 0.85 : 0.9);
        $txt = etel_bc_text_on($hex, $soft, 4.5, $dark);
        $v['--ok'] = $txt; $v['--ok-bg'] = $soft; $v['--acc-shop'] = $txt; $v['--acc-shop-bg'] = $soft;
        $v['--brand-good'] = $hex; $v['--brand-good-text'] = $txt; $v['--brand-good-soft'] = $soft;
    } elseif ($slot === 'nav') {
        $v['--nav-bg'] = $hex; $v['--navy-900'] = $hex; $v['--brand-nav'] = $hex;
    }
    return $v;
}

/* ---- checks ---- */
function etel_bc_check_one($slot, $hex, $dark) {
    $where = $dark ? 'dark screen' : 'light screen'; $s = etel_bc_surface($dark); $lab = '';
    $sl = etel_bc_slots(); $lab = $sl[$slot]['label'];
    if ($slot === 'primary') {
        $on = etel_bc_on_primary($hex);
        if (etel_bc_contrast($on, $hex) < 4.5) return $lab . ' (' . $where . '): the words on this button would be hard to read. Pick a lighter or a darker colour.';
    } elseif ($slot === 'accent' || $slot === 'good') {
        if (etel_bc_contrast($hex, $s) < 3.0) return $lab . ' (' . $where . '): this colour is too close to the screen colour. Pick a ' . ($dark ? 'lighter' : 'darker') . ' one.';
    } elseif ($slot === 'nav') {
        if (etel_bc_contrast('#FFFFFF', $hex) < 7.0) return $lab . ' (' . $where . '): this colour is too light for white words. Pick a darker one.';
    }
    return '';
}
/* $in: slot => array('l' => '#hex', 'd' => '#hex'). Missing values take the default. Returns array(clean, errors). */
function etel_bc_validate($in) {
    $clean = array(); $errors = array();
    if (!is_array($in)) $in = array();
    foreach (etel_bc_slots() as $slot => $def) {
        $row = (isset($in[$slot]) && is_array($in[$slot])) ? $in[$slot] : array();
        foreach (array('l', 'd') as $m) {
            $raw = isset($row[$m]) ? $row[$m] : '';
            if ($raw === '' || $raw === null) { $clean[$slot][$m] = $def[$m]; continue; }
            $h = etel_bc_clean_hex($raw);
            if ($h === '') { $errors[] = $def['label'] . ': "' . substr(preg_replace('/[^A-Za-z0-9#]/', '', (string) $raw), 0, 12) . '" is not a colour. Use the form #RRGGBB.'; $clean[$slot][$m] = $def[$m]; continue; }
            $clean[$slot][$m] = $h;
            $e = etel_bc_check_one($slot, $h, $m === 'd');
            if ($e !== '') $errors[] = $e;
        }
    }
    foreach ($in as $k => $x) { if (!isset($clean[$k])) $errors[] = 'Unknown colour: ' . substr(preg_replace('/[^A-Za-z0-9_]/', '', (string) $k), 0, 30); }
    return array($clean, $errors);
}

/* ---- storage ---- */
function etel_bc_ensure($pdo) {
    static $done = false;
    if ($done) return;
    try { $pdo->exec("CREATE TABLE IF NOT EXISTS `app_hub_settings` (`setting_key` VARCHAR(40) NOT NULL, `setting_value` VARCHAR(500) NOT NULL DEFAULT '', `updated_by` INT(11) NOT NULL DEFAULT 0, `updated_at` DATETIME DEFAULT NULL, PRIMARY KEY (`setting_key`)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4"); $done = true; }
    catch (Exception $e) { /* the select below reports it */ }
}
/* array(saved, version): saved = slot => array('l' => hex or '', 'd' => hex or ''); version = newest change as a number (0 = never changed) */
function etel_bc_load($pdo) {
    etel_bc_ensure($pdo);
    $saved = array(); $ver = 0;
    foreach (etel_bc_slots() as $slot => $def) $saved[$slot] = array('l' => '', 'd' => '');
    try {
        $rows = $pdo->query("SELECT setting_key, setting_value, UNIX_TIMESTAMP(updated_at) AS ts FROM app_hub_settings WHERE LEFT(setting_key, 6) = 'brand_'")->fetchAll(PDO::FETCH_ASSOC);
        foreach ($rows as $r) {
            if (!preg_match('/^brand_([a-z]+)_([ld])$/', $r['setting_key'], $m)) continue;
            if (!isset($saved[$m[1]])) continue;
            $h = etel_bc_clean_hex($r['setting_value']); if ($h === '') continue;
            $saved[$m[1]][$m[2]] = $h; $ver = max($ver, intval($r['ts']));
        }
    } catch (Exception $e) { /* nothing saved: the apps keep the ETEL colours */ }
    return array($saved, $ver);
}
function etel_bc_save($pdo, $adminId, $clean) {
    etel_bc_ensure($pdo);
    $up = $pdo->prepare('INSERT INTO app_hub_settings (setting_key, setting_value, updated_by, updated_at) VALUES (?,?,?,NOW()) ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), updated_by = VALUES(updated_by), updated_at = NOW()');
    $del = $pdo->prepare('DELETE FROM app_hub_settings WHERE setting_key = ?');
    foreach (etel_bc_slots() as $slot => $def) {
        foreach (array('l', 'd') as $m) {
            $key = 'brand_' . $slot . '_' . $m; $val = isset($clean[$slot][$m]) ? $clean[$slot][$m] : $def[$m];
            if ($val === $def[$m]) $del->execute(array($key)); else $up->execute(array($key, $val, intval($adminId)));
        }
    }
}
function etel_bc_reset($pdo) {
    etel_bc_ensure($pdo);
    try { $pdo->exec("DELETE FROM app_hub_settings WHERE LEFT(setting_key, 6) = 'brand_'"); } catch (Exception $e) { /* nothing to remove */ }
}

/* What get_brand_colors returns. vars hold only the slots that differ from the ETEL colours, so an untouched system sends almost nothing. */
function etel_bc_payload($pdo) {
    list($saved, $ver) = etel_bc_load($pdo);
    $slots = array(); $vars = array('light' => array(), 'dark' => array()); $custom = false;
    foreach (etel_bc_slots() as $slot => $def) {
        $l = $saved[$slot]['l'] !== '' ? $saved[$slot]['l'] : $def['l'];
        $d = $saved[$slot]['d'] !== '' ? $saved[$slot]['d'] : $def['d'];
        $slots[$slot] = array('label' => $def['label'], 'light' => $l, 'dark' => $d, 'default_light' => $def['l'], 'default_dark' => $def['d'], 'custom' => ($l !== $def['l'] || $d !== $def['d']));
        if ($l !== $def['l']) { $vars['light'] = array_merge($vars['light'], etel_bc_vars($slot, $l, false)); $custom = true; }
        if ($d !== $def['d']) { $vars['dark'] = array_merge($vars['dark'], etel_bc_vars($slot, $d, true)); $custom = true; }
    }
    /* empty lists must be sent as {} (not []), so the apps can always read vars.light and vars.dark as objects */
    $vars['light'] = (object) $vars['light']; $vars['dark'] = (object) $vars['dark'];
    return array('custom' => $custom, 'version' => $ver, 'slots' => $slots, 'vars' => $vars);
}
