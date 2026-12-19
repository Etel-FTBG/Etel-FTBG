<?php
// ============================================================
// ETEL TRACK - a very small PDF writer (one table, A4 landscape). No library needed.
// Text is Latin-1 only (Helvetica); other characters show as "?".
// ============================================================

function trk_pdf_txt($s) {
    $o = '';
    $s = (string)$s;
    $n = strlen($s);
    for ($i = 0; $i < $n; $i++) {
        $c = ord($s[$i]);
        if ($c >= 0x20 && $c < 0x7F) { $o .= $s[$i]; }
        elseif ($c >= 0xC0) { $o .= '?'; while ($i + 1 < $n && (ord($s[$i + 1]) & 0xC0) === 0x80) { $i++; } }
        elseif ($c >= 0x80) { }
        else { $o .= ' '; }
    }
    return $o;
}

function trk_pdf_esc($s) { return str_replace(array('\\', '(', ')'), array('\\\\', '\\(', '\\)'), $s); }

// Rough text width in points for Helvetica (good enough for right alignment and cutting long text).
function trk_pdf_w($s, $size) {
    $w = 0;
    $n = strlen($s);
    for ($i = 0; $i < $n; $i++) {
        $c = $s[$i];
        if ($c >= '0' && $c <= '9') { $w += 556; }
        elseif ($c >= 'A' && $c <= 'Z') { $w += 667; }
        elseif ($c >= 'a' && $c <= 'z') { $w += ($c === 'i' || $c === 'l' || $c === 't' || $c === 'f' || $c === 'j' || $c === 'r') ? 300 : 520; }
        else { $w += 300; }
    }
    return $w * $size / 1000;
}

function trk_pdf_cut($s, $maxW, $size) {
    $s = trk_pdf_txt($s);
    while ($s !== '' && trk_pdf_w($s, $size) > $maxW) { $s = substr($s, 0, -1); }
    return $s;
}

// $cols: array(array(label, width, 'l'|'r')). $rows: array of arrays of strings. $sum: array of short lines under the title.
function trk_pdf_table($title, $sub, $cols, $rows, $sum) {
    $W = 842; $H = 595; $M = 36; $rh = 18; $top = 118;
    $perPage = (int)floor(($H - $top - 2 * $rh - 36) / $rh) + 1;   // rows that fit above the footer
    $pages = max(1, (int)ceil(count($rows) / $perPage));
    $objs = array();   // object bodies, numbered from 1
    $objs[1] = '<< /Type /Catalog /Pages 2 0 R >>';
    $objs[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
    $objs[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>';
    $kids = array();
    for ($p = 0; $p < $pages; $p++) {
        $c = '';
        $txt = function ($x, $y, $s, $size, $bold, $rgb) {
            return $rgb . ' rg BT /' . ($bold ? 'F2' : 'F1') . ' ' . $size . ' Tf ' . round($x, 1) . ' ' . round($y, 1) . ' Td (' . trk_pdf_esc($s) . ") Tj ET\n";
        };
        // gold bar and title (first page: big; later pages: small)
        $c .= "0.79 0.64 0.15 rg 0 " . ($H - 14) . " $W 14 re f\n";
        if ($p === 0) {
            $c .= $txt($M, $H - 52, 'ETEL TRACK', 11, true, '0.79 0.64 0.15');
            $c .= $txt($M, $H - 78, trk_pdf_cut($title, $W - 2 * $M, 20), 20, true, '0.04 0.12 0.23');
            $c .= $txt($M, $H - 94, trk_pdf_cut($sub, $W - 2 * $M, 10), 10, false, '0.35 0.4 0.47');
            $c .= $txt($M, $H - 108, trk_pdf_cut(implode('     ', $sum), $W - 2 * $M, 10), 10, true, '0.04 0.12 0.23');
        }
        $y0 = $p === 0 ? $H - $top - $rh : $H - 50 - $rh;
        // header row
        $c .= "0.04 0.12 0.23 rg $M " . ($y0 - 5) . ' ' . ($W - 2 * $M) . " $rh re f\n";
        $x = $M;
        foreach ($cols as $col) {
            $lab = trk_pdf_cut($col[0], $col[1] - 8, 8);
            $tx = $col[2] === 'r' ? $x + $col[1] - 4 - trk_pdf_w($lab, 8) : $x + 4;
            $c .= $txt($tx, $y0, $lab, 8, true, '1 1 1');
            $x += $col[1];
        }
        $chunk = array_slice($rows, $p * $perPage, $perPage);
        $yy = $y0 - $rh;
        $i = 0;
        foreach ($chunk as $r) {
            if ($i % 2 === 1) { $c .= "0.96 0.95 0.92 rg $M " . ($yy - 5) . ' ' . ($W - 2 * $M) . " $rh re f\n"; }
            $x = $M;
            foreach ($cols as $k => $col) {
                $v = trk_pdf_cut(isset($r[$k]) ? $r[$k] : '', $col[1] - 8, 9);
                $tx = $col[2] === 'r' ? $x + $col[1] - 4 - trk_pdf_w($v, 9) : $x + 4;
                $c .= $txt($tx, $yy, $v, 9, $k === 0, '0.1 0.13 0.2');
                $x += $col[1];
            }
            $yy -= $rh; $i++;
        }
        if (!$rows && $p === 0) { $c .= $txt($M + 4, $yy, 'No vehicles yet.', 9, false, '0.35 0.4 0.47'); }
        $c .= $txt($M, 20, 'Etel Track - Etel Family Technology and Business Group', 8, false, '0.5 0.5 0.5');
        $pg = 'Page ' . ($p + 1) . ' of ' . $pages;
        $c .= $txt($W - $M - trk_pdf_w($pg, 8), 20, $pg, 8, false, '0.5 0.5 0.5');
        $cid = 5 + $p * 2; $pid = 6 + $p * 2;
        $objs[$cid] = '<< /Length ' . strlen($c) . " >>\nstream\n" . $c . 'endstream';
        $objs[$pid] = "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 $W $H] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents $cid 0 R >>";
        $kids[] = $pid . ' 0 R';
    }
    $objs[2] = '<< /Type /Pages /Kids [' . implode(' ', $kids) . '] /Count ' . count($kids) . ' >>';
    ksort($objs);
    $out = "%PDF-1.4\n"; $off = array();
    foreach ($objs as $n => $body) { $off[$n] = strlen($out); $out .= $n . " 0 obj\n" . $body . "\nendobj\n"; }
    $xr = strlen($out); $max = max(array_keys($objs));
    $out .= "xref\n0 " . ($max + 1) . "\n0000000000 65535 f \n";
    for ($n = 1; $n <= $max; $n++) { $out .= sprintf("%010d 00000 n \n", $off[$n]); }
    $out .= "trailer\n<< /Size " . ($max + 1) . " /Root 1 0 R >>\nstartxref\n" . $xr . "\n%%EOF\n";
    return $out;
}
