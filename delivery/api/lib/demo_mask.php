<?php
// ============================================================
// Demo accounts: hide private person data (audit C2). ASCII only, PHP5 style.
// A demo staff account (staff_members.kind = 'demo') can open real data. In every answer it gets:
//  - phone numbers are masked: 0911223344 -> 0911****44 (the first 4 and the last 2 digits stay);
//  - email addresses are masked: abebe@mail.com -> a***@mail.com;
//  - private document pictures (licences, receipts, driver documents) are removed: the link becomes an empty text.
// It works on the finished answer (boot.php ok()), so every screen is covered, also new ones.
// Real staff and Super Admin are never changed. Fails open: on any error the answer is sent as it was.
// ============================================================
if (!function_exists('etel_demo_mask_json')) {

    function etel_demo_mask_phone($v) {
        $s = (string) $v;
        if (strpos($s, '*') !== false) return $s;                  // already a hint such as ***1234
        $digits = preg_match_all('/[0-9]/', $s, $m);
        if ($digits < 7) return $s;                                 // not a phone number
        $seen = 0;
        $out = '';
        $n = strlen($s);
        for ($i = 0; $i < $n; $i++) {
            $c = $s[$i];
            if ($c >= '0' && $c <= '9') {
                $seen++;
                $out .= ($seen <= 4 || $seen > $digits - 2) ? $c : '*';
            } else {
                $out .= $c;
            }
        }
        return $out;
    }

    function etel_demo_mask_email($v) {
        $s = (string) $v;
        $at = strpos($s, '@');
        if ($at === false || $at < 1 || strpos($s, '*') !== false) return $s;
        return substr($s, 0, 1) . '***' . substr($s, $at);
    }

    function etel_demo_mask_is_phone_key($k) {
        return (bool) preg_match('/(^|_)(phone|mobile|msisdn|whatsapp|tel)(_|$)|phone$|phones$/i', (string) $k);
    }

    function etel_demo_mask_is_email_key($k) {
        return (bool) preg_match('/(^|_)email(_|$)|email$/i', (string) $k);
    }

    function etel_demo_mask_is_private_file($s) {
        return strpos($s, 'uploads/driver_licenses/') !== false || strpos($s, 'uploads/topup_receipts/') !== false || strpos($s, 'uploads/driver_documents/') !== false;
    }

    /* Walks a decoded answer (objects and arrays) and masks it. */
    function etel_demo_mask_walk($x, $key = '', $depth = 0) {
        if ($depth > 40) return $x;
        if (is_object($x)) {
            foreach (get_object_vars($x) as $k => $v) { $x->$k = etel_demo_mask_walk($v, (string) $k, $depth + 1); }
            return $x;
        }
        if (is_array($x)) {
            foreach ($x as $k => $v) { $x[$k] = etel_demo_mask_walk($v, is_string($k) ? $k : $key, $depth + 1); }
            return $x;
        }
        if (!is_string($x) || $x === '') return $x;
        if (etel_demo_mask_is_private_file($x)) return '';
        if (etel_demo_mask_is_phone_key($key)) return etel_demo_mask_phone($x);
        if (etel_demo_mask_is_email_key($key)) return etel_demo_mask_email($x);
        return $x;
    }

    /* Takes the finished JSON text of an answer and returns it masked. */
    function etel_demo_mask_json($json) {
        if (!is_string($json) || $json === '') return $json;
        $d = @json_decode($json);
        if ($d === null) return $json;
        $out = @json_encode(etel_demo_mask_walk($d));
        return ($out === false || $out === null) ? $json : $out;
    }
}
