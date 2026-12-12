<?php
/* ETEL Ride - does each peak window's NAME match its times? (audit C6)
 * The 17 Nov 2026 live schedule had a window called "Morning rush" at 18:00-20:00 and one called "Evening" from 12:00:
 * the labels were written on the Ethiopian clock and the times on the international clock. Surge was then on at the wrong hours.
 * Returns plain-English warnings (English labels only). It only warns, it never blocks a save.
 * The system clock for windows is the 24-hour Hawassa clock (Africa/Addis_Ababa), the same as rides_active_peak_multiplier().
 * Ethiopian clock: 1 o'clock Ethiopian = 07:00 international, so the Ethiopian hour is the international hour minus 6.
 * Plain PHP5 style, ASCII only.
 */
if (!function_exists('rides_peak_label_warnings')) {

function rides_peak_day_names() { return array('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'); }

/* "Mon-Fri 06:00 to 09:00" style summary of one window, for the admin screen. */
function rides_peak_window_summary($w) {
    $names = rides_peak_day_names();
    $days = (isset($w['days']) && is_array($w['days'])) ? array_values(array_unique(array_map('intval', $w['days']))) : array();
    sort($days);
    if (count($days) === 7) $d = 'Every day';
    elseif ($days === array(1, 2, 3, 4, 5)) $d = 'Mon-Fri';
    elseif ($days === array(6, 7)) $d = 'Sat-Sun';
    else {
        $p = array();
        foreach ($days as $x) { if ($x >= 1 && $x <= 7) $p[] = substr($names[$x - 1], 0, 3); }
        $d = implode(', ', $p);
    }
    $s = isset($w['start']) ? $w['start'] : '';
    $e = isset($w['end']) ? $w['end'] : '';
    $m = isset($w['multiplier']) ? floatval($w['multiplier']) : 0;
    return $d . ', ' . $s . ' to ' . $e . ($m > 0 ? ' (x' . $m . ')' : '');
}

/* Hour (0-23) of a "HH:MM" string. */
function rides_peak_hour($t) {
    $p = explode(':', trim((string)$t));
    $h = intval($p[0]);
    return ($h >= 24) ? 0 : max(0, $h);
}

/* Is $h (0-23) inside [$a, $b) on a circular clock? */
function rides_peak_hour_in($h, $a, $b) {
    if ($a <= $b) return ($h >= $a && $h < $b);
    return ($h >= $a || $h < $b);
}

function rides_peak_label_warnings($windows) {
    $out = array();
    if (!is_array($windows)) return $out;
    $names = rides_peak_day_names();
    foreach ($windows as $i => $w) {
        if (!is_array($w)) continue;
        $label = isset($w['label']) ? trim((string)$w['label']) : '';
        if ($label === '') continue;
        $l = strtolower($label);
        $q = '"' . $label . '"';
        $start = rides_peak_hour(isset($w['start']) ? $w['start'] : '00:00');
        $days = (isset($w['days']) && is_array($w['days'])) ? array_map('intval', $w['days']) : array();
        $when = rides_peak_window_summary($w);

        /* 1. a time range in the name, like "6-9am", "4pm to 8pm" or "06:00-09:00" */
        if (preg_match('/(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s*(?:-|to|until)\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/', $l, $m)) {
            $a = intval($m[1]); $b = intval($m[4]);
            $sa = isset($m[3]) ? $m[3] : ''; $sb = isset($m[6]) ? $m[6] : '';
            if ($sa === '' && $sb !== '') $sa = $sb;
            if ($sb === '' && $sa !== '') $sb = $sa;
            $endH = rides_peak_hour(isset($w['end']) ? $w['end'] : '00:00');
            if (isset($w['end']) && $w['end'] === '24:00') $endH = 0;
            $okS = false; $okE = false;
            if ($a <= 24 && $b <= 24) {
                if ($sa === '' && $a >= 13) { $okS = ($a % 24 === $start); $okE = ($b % 24 === $endH); }
                else {
                    $ha = ($sa === 'pm') ? ($a % 12) + 12 : (($sa === 'am') ? ($a % 12) : $a);
                    $hb = ($sb === 'pm') ? ($b % 12) + 12 : (($sb === 'am') ? ($b % 12) : $b);
                    if ($sa === '') { $okS = ($ha % 12 === $start % 12); $okE = ($hb % 12 === $endH % 12); }
                    else { $okS = ($ha % 24 === $start); $okE = ($hb % 24 === $endH); }
                }
                if (!($okS && $okE)) {
                    $msg = $q . ' says ' . $a . ' to ' . $b . ' but the times are ' . $w['start'] . ' to ' . $w['end'] . '.';
                    if ((($a + 6) % 12) === ($start % 12) || (($a + 6) % 12) === (($start + 12) % 12)) {
                        $msg .= ' This looks like the Ethiopian clock (it is 6 hours behind). The schedule uses the international 24-hour clock: 06:00 here is 12 o\'clock in the Ethiopian morning.';
                    } else {
                        $msg .= ' Change the name or the times so they say the same.';
                    }
                    $out[] = $msg;
                }
            }
        }

        /* 2. a part of the day in the name must match the start time */
        $parts = array(
            'morning'   => array('/\bmorning\b/', 4, 12),
            'afternoon' => array('/\bafternoon\b/', 11, 18),
            'evening'   => array('/\bevening\b/', 15, 23),
            'night'     => array('/\bnights?\b|\bovernight\b/', 18, 5)
        );
        $named = array(); $fits = false;
        foreach ($parts as $k => $p) {
            if (preg_match($p[0], $l)) { $named[] = $k; if (rides_peak_hour_in($start, $p[1], $p[2])) $fits = true; }
        }
        if ($named && !$fits) {
            $out[] = $q . ' is named for the ' . implode(' / ', $named) . ' but it starts at ' . $w['start'] . ' (' . $when . '). Check the name, or check that you did not use the Ethiopian clock (6 hours behind the international clock).';
        }

        /* 3. days in the name must match the days that are ticked */
        $hasSat = in_array(6, $days); $hasSun = in_array(7, $days);
        if (preg_match('/\bweekdays?\b/', $l) && ($hasSat || $hasSun)) {
            $out[] = $q . ' says weekdays but ' . ($hasSat ? 'Saturday' : 'Sunday') . ' is ticked (' . $when . ').';
        }
        if (preg_match('/\bweekends?\b/', $l) && (in_array(1, $days) || in_array(2, $days) || in_array(3, $days) || in_array(4, $days))) {
            $out[] = $q . ' says weekend but Monday to Thursday is ticked (' . $when . ').';
        }
        if (preg_match('/\bdaily\b|\bevery ?day\b/', $l) && count(array_unique($days)) < 7) {
            $out[] = $q . ' says every day but only ' . count(array_unique($days)) . ' day(s) are ticked (' . $when . ').';
        }
        $named_days = array();
        $abbr = array('mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun');
        foreach ($abbr as $di => $ab) {
            $re = '/\b' . $ab . '(?:' . substr(strtolower($names[$di]), 3) . ')?s?\b/';
            if ($ab === 'tue') $re = '/\btue(?:s|sday)?s?\b/';
            if ($ab === 'thu') $re = '/\bthu(?:r|rs|rsday)?s?\b/';
            if (preg_match($re, $l)) $named_days[] = $di + 1;
        }
        if ($named_days && !preg_match('/\bweekdays?\b|\bweekends?\b/', $l)) {
            $miss = array();
            foreach ($named_days as $d) { if (!in_array($d, $days)) $miss[] = $names[$d - 1]; }
            if ($miss) $out[] = $q . ' names ' . implode(', ', $miss) . ' but that day is not ticked (' . $when . ').';
        }
    }
    return $out;
}

}
