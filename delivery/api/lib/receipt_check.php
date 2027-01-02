<?php
// ============================================================
// Receipt check (3 Jan 2027): ask the bank itself about a payment a customer says they made.
//   etel_rc_parse_input()  what staff pasted (link, receipt id or reference) -> the one bank address to ask, or why not
//   etel_rc_run()          asks the bank, compares the answer with OUR account, the amount due, the date and earlier payments, and saves the result
//   etel_rc_saved()        the last saved result of a payment (read only)
//   etel_rc_used_before()  was this bank transaction already taken for another payment? (read only)
// CBE and Abyssinia are asked from this server. Telebirr answers only inside Ethiopia, so staff get the official page to open.
// This never confirms a payment: staff still decide. A "no" from a bank is "not confirmed", never "fake" (CBE only answers for recent receipts).
// The addresses and answer shapes of the banks were learned from the open source project cheki (MIT licence, Copyright (c) 2026 1RB).
// PHP5-style on purpose (shared host). ASCII only.
// ============================================================
require_once dirname(__FILE__) . '/manual_pay_guard.php';

function etel_rc_table($pdo) {
    $pdo->exec("CREATE TABLE IF NOT EXISTS receipt_checks (
        id INT AUTO_INCREMENT PRIMARY KEY,
        pay_type VARCHAR(10) NOT NULL,
        pay_id INT NOT NULL,
        bank VARCHAR(20) NOT NULL,
        bank_ref VARCHAR(100) NOT NULL DEFAULT '',
        verdict VARCHAR(20) NOT NULL,
        result_json TEXT NULL,
        checked_by INT NULL,
        checked_at DATETIME NOT NULL,
        UNIQUE KEY uq_pay (pay_type, pay_id),
        KEY idx_ref (bank, bank_ref)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
}

// Pure. $bank: cbe | abysinia | telebirr. $own = our account number at that bank.
// Returns array(url, ref, open) or array(error, message).
function etel_rc_parse_input($bank, $raw, $own) {
    $raw = trim((string) $raw);
    $host = ''; $path = ''; $q = array();
    if (preg_match('~https?://[^\s]+~i', $raw, $m)) {
        $u = parse_url($m[0]);
        $host = isset($u['host']) ? strtolower($u['host']) : '';
        $path = isset($u['path']) ? rawurldecode($u['path']) : '';
        if (isset($u['query'])) parse_str($u['query'], $q);
    }
    $bad = array('error' => 'bad_input', 'message' => 'This is not a receipt link or number of this bank. Paste the receipt link the customer got from the bank.');
    if ($bank === 'cbe') {
        $id = $raw;
        if ($host !== '') {
            if ($host !== 'mbreciept.cbe.com.et' && $host !== 'mb.cbe.com.et') return $bad;
            $parts = explode('/', rtrim($path, '/'));
            $id = end($parts);
        }
        if (preg_match('/^FT[A-Za-z0-9]{8,12}(-\d{8})?$/i', preg_replace('/\s+/', '', $id)))
            return array('error' => 'need_link', 'message' => 'CBE does not answer for an FT number alone. Ask the customer for the receipt link (it starts with https://mbreciept.cbe.com.et/), then paste it here.');
        if (!preg_match('/^(v\d{1,2}-)?[A-Za-z0-9]{10,64}$/', $id)) return $bad;
        return array('url' => 'https://mbreciept.cbe.com.et/api/receipt/' . rawurlencode($id), 'ref' => '', 'open' => 'https://mbreciept.cbe.com.et/' . rawurlencode($id));
    }
    if ($bank === 'abysinia') {
        $id = $raw;
        if ($host !== '') {
            if ($host !== 'cs.bankofabyssinia.com') return $bad;
            $id = isset($q['trx']) && is_string($q['trx']) ? $q['trx'] : (isset($q['id']) && is_string($q['id']) ? $q['id'] : '');
        }
        $id = etel_mp_norm_ref($id);
        if (!preg_match('/^[A-Z]{2}\d[A-Z0-9]{5,22}$/', $id)) return $bad;
        $tail = substr(preg_replace('/\D/', '', (string) $own), -5);
        $ref = $id;
        if (preg_match('/^(FT[A-Z0-9]{10})\d{5}$/', $id, $m)) $ref = $m[1];   // the link already ends with five account digits
        else {
            if (strlen($tail) < 5) return array('error' => 'no_account', 'message' => 'Our Abyssinia account number is not set. Enter it in Pricing > Bank accounts first.');
            $id .= $tail;
        }
        return array('url' => 'https://cs.bankofabyssinia.com/api/onlineSlip/getDetails/?id=' . rawurlencode($id), 'ref' => $ref, 'open' => 'https://cs.bankofabyssinia.com/slip/?trx=' . rawurlencode($id));
    }
    if ($bank === 'telebirr') {
        $id = $raw;
        if ($host !== '') {
            if ($host !== 'transactioninfo.ethiotelecom.et') return $bad;
            $parts = explode('/', rtrim($path, '/'));
            $id = end($parts);
        }
        $id = etel_mp_norm_ref($id);
        if (!preg_match('/^[A-Z0-9]{8,14}$/', $id)) return array('error' => 'bad_input', 'message' => 'Type the Telebirr transaction number from the customer SMS (10 letters and numbers).');
        return array('url' => '', 'ref' => $id, 'open' => 'https://transactioninfo.ethiotelecom.et/receipt/' . rawurlencode($id));
    }
    return array('error' => 'bad_input', 'message' => 'This bank cannot be checked yet.');
}

// GET one fixed bank address. No redirects, the certificate is checked, at most 200 KB. Returns array(status, body); status 0 = no answer.
// Tests replace this function (tests/ci/pay_stub_prepend.php): no test talks to a bank.
if (!function_exists('etel_rc_http')) {
    function etel_rc_http($url) {
        $body = '';
        $ch = curl_init($url);
        curl_setopt_array($ch, array(
            CURLOPT_FOLLOWLOCATION => false, CURLOPT_CONNECTTIMEOUT => 6, CURLOPT_TIMEOUT => 12,
            CURLOPT_SSL_VERIFYPEER => true, CURLOPT_SSL_VERIFYHOST => 2, CURLOPT_PROTOCOLS => CURLPROTO_HTTPS,
            CURLOPT_HTTPHEADER => array('Accept: application/json'), CURLOPT_USERAGENT => 'Mozilla/5.0 (compatible; receipt-check)',
            CURLOPT_WRITEFUNCTION => function ($c, $part) use (&$body) {
                $body .= $part;
                return strlen($body) > 204800 ? 0 : strlen($part);
            }
        ));
        $ok = curl_exec($ch);
        $st = intval(curl_getinfo($ch, CURLINFO_HTTP_CODE));
        if ($ok === false) { error_log('[ETEL] receipt check, no answer from the bank: ' . curl_error($ch)); $st = 0; }
        curl_close($ch);
        return array($st, $body);
    }
}

function etel_rc_text($v) { return (is_string($v) || is_int($v) || is_float($v)) ? substr(trim((string) $v), 0, 160) : ''; }

// "1,250.50 ETB" or 1250.5 -> 1250.5; null when there is no number.
function etel_rc_money($v) {
    if (is_int($v) || is_float($v)) return floatval($v);
    if (!is_string($v) || !preg_match('/\d[\d,]{0,30}(?:\.\d{1,2})?/', substr($v, 0, 200), $m)) return null;
    return floatval(str_replace(',', '', $m[0]));
}

// Pure. The bank's answer in one shape. state: found | none (no such receipt) | failed (not completed) | unreadable.
function etel_rc_read($bank, $status, $body) {
    $j = json_decode((string) $body, true);
    if ($bank === 'cbe') {
        if ($status === 404 || ($status === 502 && is_array($j) && stripos((string) $body, 'could not retrieve the transaction') !== false)) return array('state' => 'none');
        $p = ($status >= 200 && $status < 300 && is_array($j) && isset($j['payment']) && is_array($j['payment'])) ? $j['payment'] : null;
        if (!$p) return array('state' => 'unreadable');
        $g = function ($k) use ($p) { return isset($p[$k]) ? etel_rc_text($p[$k]) : ''; };
        $sub = function ($k, $f) use ($p) { return isset($p[$k]) && is_array($p[$k]) && isset($p[$k][$f]) ? etel_rc_text($p[$k][$f]) : ''; };
        $st = strtoupper($g('status')); $third = strtoupper($g('thirdPartyStatus'));
        $done = $st !== 'FAILED' && strtoupper($g('statusDesc')) !== 'FAILURE' && ($third !== '' ? $third === 'SUCCESS' : ($st === '' || $st === 'COMPLETED'));
        $to = $g('receiver'); if ($to === '') $to = $sub('otherBank', 'accountHolderName');
        $acc = $g('receiverAccount'); if ($acc === '') $acc = $sub('otherBank', 'accountNumber');
        $r = array('state' => $done ? 'found' : 'failed', 'ref' => $g('referenceNo'), 'amount' => etel_rc_money(isset($p['amount']) ? $p['amount'] : null),
            'currency' => $g('currency') !== '' ? $g('currency') : $g('amount'), 'from' => $g('payer'), 'to' => $to, 'to_account' => $acc, 'date' => $g('dateTime'));
    } else {
        $row = ($status >= 200 && $status < 300 && is_array($j) && isset($j['body'][0]) && is_array($j['body'][0])) ? $j['body'][0] : null;
        if (!$row) return array('state' => 'unreadable');
        $g = function ($k) use ($row) { return isset($row[$k]) ? etel_rc_text($row[$k]) : ''; };
        if ($g("Payer's Name") === 'Invalid reference number') return array('state' => 'none');
        $r = array('state' => 'found', 'ref' => $g('Transaction Reference'), 'amount' => etel_rc_money(isset($row['Transferred Amount']) ? $row['Transferred Amount'] : null),
            'currency' => $g('currency') !== '' ? $g('currency') : $g('Transferred Amount'), 'from' => $g('Source Account Name') !== '' ? $g('Source Account Name') : $g("Payer's Name"),
            'to' => $g("Receiver's Name"), 'to_account' => $g("Receiver's Account"), 'date' => $g('Transaction Date'));
    }
    $r['ref'] = etel_mp_norm_ref($r['ref']);
    $r['currency'] = preg_match('/\b(USD|EUR|GBP)\b/i', $r['currency'], $m) ? strtoupper($m[1]) : 'ETB';
    if ($r['ref'] === '' || $r['amount'] === null || $r['amount'] <= 0) return array('state' => $r['state'] === 'failed' ? 'failed' : 'unreadable');
    return $r;
}

// Is the (often masked, "1****5236") account on the receipt ours? 1 yes, 0 no, -1 cannot tell (fewer than 4 end digits shown).
function etel_rc_account_is($shown, $own) {
    $own = preg_replace('/\D/', '', (string) $own);
    $s = preg_replace('/[^0-9*xX]/', '', (string) $shown);
    if ($own === '' || $s === '') return -1;
    if (!preg_match('/[*xX]/', $s)) return ltrim($s, '0') === ltrim($own, '0') ? 1 : 0;
    preg_match('/^\d*/', $s, $a); preg_match('/\d*$/', $s, $b);
    if ($a[0] !== '' && strpos($own, $a[0]) !== 0) return 0;
    if ($b[0] !== '' && substr($own, -strlen($b[0])) !== $b[0]) return 0;
    return strlen($b[0]) >= 4 ? 1 : -1;
}

// Receipt date -> time, or 0 when the day and month could be mixed up (for example 03/10/2026).
function etel_rc_time($s) {
    if (!preg_match('/^\d{4}-\d{2}-\d{2}/', $s) && !preg_match('/^[A-Za-z]{3,9} \d{1,2}, \d{4}/', $s)) return 0;
    $t = strtotime(str_replace(', ', ' ', preg_replace('/^([A-Za-z]+ \d{1,2}), /', '$1 ', $s)));
    return $t ? $t : 0;
}

// Pure. What does not fit. $want: account, says (customer), due, since (time the payment was entered), used (array or false).
function etel_rc_problems($r, $want) {
    $p = array();
    $is = etel_rc_account_is($r['to_account'], $want['account']);
    if ($is === 0) $p[] = 'other_account';
    if ($is < 0) $p[] = 'account_unknown';
    if ($r['currency'] !== 'ETB') $p[] = 'currency';
    if (etel_mp_too_low($r['amount'], $want['due'])) $p[] = 'amount_low';
    elseif (etel_mp_too_low($r['amount'], $want['says'])) $p[] = 'amount_differs';
    $t = etel_rc_time($r['date']);
    if (!$t) $p[] = 'date_unknown';
    elseif ($want['since'] && $t < $want['since'] - 86400) $p[] = 'old';
    if ($want['used']) $p[] = 'ref_used';
    return $p;
}

// The same bank transaction on another payment that staff already accepted. Returns array(order_code, at, who) or false. Read only.
function etel_rc_used_before($pdo, $type, $id, $bank = null, $ref = null) {
    try {
        if ($ref === null) {
            $s = $pdo->prepare('SELECT bank, bank_ref FROM receipt_checks WHERE pay_type = ? AND pay_id = ?');
            $s->execute(array($type, intval($id)));
            $c = $s->fetch(PDO::FETCH_ASSOC);
            if (!$c) return false;
            $bank = $c['bank']; $ref = $c['bank_ref'];
        }
        if ((string) $ref === '') return false;
        if ($type === 'bank') {
            $s = $pdo->prepare("SELECT o.order_code, bp.verified_at AS at, u.name AS who FROM bank_payments bp
                                  LEFT JOIN receipt_checks rc ON rc.pay_type = 'bank' AND rc.pay_id = bp.id
                                  LEFT JOIN orders o ON o.id = bp.order_id LEFT JOIN users u ON u.id = bp.verified_by
                                 WHERE bp.id <> ? AND bp.status = 'verified' AND bp.bank = ?
                                   AND (rc.bank_ref = ? OR UPPER(REPLACE(REPLACE(REPLACE(bp.reference_no, ' ', ''), '-', ''), CHAR(9), '')) = ?) LIMIT 1");
            $s->execute(array(intval($id), $bank, $ref, $ref));
        } else {
            $s = $pdo->prepare("SELECT o.order_code, tp.completed_at AS at, '' AS who FROM telebirr_payments tp
                                  JOIN receipt_checks rc ON rc.pay_type = 'telebirr' AND rc.pay_id = tp.id
                                  LEFT JOIN orders o ON o.id = tp.order_id
                                 WHERE tp.id <> ? AND tp.status = 'completed' AND rc.bank_ref = ? LIMIT 1");
            $s->execute(array(intval($id), $ref));
        }
        $r = $s->fetch(PDO::FETCH_ASSOC);
        return $r ? array('order_code' => (string) $r['order_code'], 'at' => (string) $r['at'], 'who' => (string) $r['who']) : false;
    } catch (Exception $e) { return false; }   // no receipt_checks table yet: nothing was ever checked
}

function etel_rc_saved($pdo, $type, $id) {
    try {
        $s = $pdo->prepare('SELECT result_json, checked_at FROM receipt_checks WHERE pay_type = ? AND pay_id = ?');
        $s->execute(array($type, intval($id)));
        $r = $s->fetch(PDO::FETCH_ASSOC);
        $j = $r ? json_decode((string) $r['result_json'], true) : null;
        if (!is_array($j)) return null;
        $j['checked_at'] = (string) $r['checked_at'];
        return $j;
    } catch (Exception $e) { return null; }
}

// $pay: id, bank, amount, due, created_at. Returns verdict: match | problem | not_confirmed | no_answer | open_page, or an input error that is not saved.
function etel_rc_run($pdo, $type, $pay, $input, $staff_id) {
    $bank = $type === 'telebirr' ? 'telebirr' : (string) $pay['bank'];
    $own = '';
    if ($type === 'bank') {
        $s = $pdo->prepare('SELECT account_number FROM bank_accounts WHERE bank_key = ? LIMIT 1');
        $s->execute(array($bank));
        $own = (string) $s->fetchColumn();
    }
    $in = etel_rc_parse_input($bank, $input, $own);
    if (isset($in['error'])) return array('verdict' => $in['error'], 'message' => $in['message']);
    $out = array('verdict' => 'open_page', 'open_url' => $in['open'], 'problems' => array(), 'receipt' => null);
    $ref = $in['ref'];
    if ($in['url'] === '') {
        if (etel_rc_used_before($pdo, $type, $pay['id'], $bank, $ref)) $out['problems'][] = 'ref_used';
    } else {
        $a = etel_rc_http($in['url']);
        if ($bank === 'cbe' && $a[0] === 404) { usleep(1200000); $a = etel_rc_http($in['url']); }   // CBE sometimes says 404 once for a receipt it has
        $r = etel_rc_read($bank, $a[0], $a[1]);
        if ($r['state'] === 'found' && $bank === 'abysinia' && strpos($r['ref'], $ref) !== 0) $r = array('state' => 'unreadable');
        if ($r['state'] === 'none') $out['verdict'] = 'not_confirmed';
        elseif ($r['state'] === 'unreadable') $out['verdict'] = 'no_answer';
        elseif (!isset($r['ref'])) { $out['verdict'] = 'problem'; $out['problems'] = array('not_completed'); }
        else {
            $ref = $r['ref'];
            $out['problems'] = etel_rc_problems($r, array('account' => $own, 'says' => $pay['amount'], 'due' => $pay['due'], 'since' => strtotime((string) $pay['created_at']),
                'used' => etel_rc_used_before($pdo, $type, $pay['id'], $bank, $ref)));
            if ($r['state'] === 'failed') array_unshift($out['problems'], 'not_completed');
            unset($r['state']);
            $out['receipt'] = $r;
            $out['verdict'] = $out['problems'] ? 'problem' : 'match';
        }
    }
    // an answer without a receipt (CBE stops answering after about a day) must not wipe a receipt that was read before
    $old = $out['receipt'] === null ? etel_rc_saved($pdo, $type, $pay['id']) : null;
    if ($old && !empty($old['receipt'])) return $out;
    $s = $pdo->prepare('REPLACE INTO receipt_checks (pay_type, pay_id, bank, bank_ref, verdict, result_json, checked_by, checked_at) VALUES (?, ?, ?, ?, ?, ?, ?, NOW())');
    $s->execute(array($type, intval($pay['id']), $bank, $ref, $out['verdict'], json_encode($out), intval($staff_id)));
    return $out;
}
