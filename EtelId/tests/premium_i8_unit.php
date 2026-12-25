<?php
/* Unit test for Premium step I8 (Lost card: block, say why, order a new card). Run: php EtelId/tests/premium_i8_unit.php
 * Blocking must stop every NFC use of the card AT ONCE and must never touch the member's account, sessions or Etel-ID.
 * Only the signed-in owner can block or order, only their OWN cards, and the reason is a fixed list. */
define('ABSPATH', '/');
$bad = 0;
function t($c, $m, $x = '') { global $bad; echo ($c ? 'ok   ' : 'FAIL ') . $m . ($c || $x === '' ? '' : " [$x]") . "\n"; if (!$c) $bad++; }
$root = realpath(dirname($_SERVER['SCRIPT_FILENAME']) . '/..');
function rd($p) { return is_file($p) ? file_get_contents($p) : ''; }
function esc_html($s) { return htmlspecialchars((string) $s, ENT_QUOTES); }
function esc_attr($s) { return htmlspecialchars((string) $s, ENT_QUOTES); }
function esc_url($s) { return htmlspecialchars((string) $s, ENT_QUOTES); }
function home_url($p = '') { return 'https://x' . $p; }
function sanitize_text_field($s) { return trim(strip_tags((string) $s)); } function sanitize_key($s) { return strtolower(preg_replace('/[^a-z0-9_\-]/i', '', (string) $s)); }
function wp_unslash($s) { return $s; } function current_time($t) { return '2026-12-25 12:00:00'; }
$GLOBALS['__opt'] = array(); $GLOBALS['__act'] = array(); $GLOBALS['__tr'] = array(); $GLOBALS['__nonce'] = array();
function get_option($k, $d = false) { return isset($GLOBALS['__opt'][$k]) ? $GLOBALS['__opt'][$k] : $d; }
function update_option($k, $v, $a = null) { $GLOBALS['__opt'][$k] = $v; return true; }
function add_action($n, $cb) { $GLOBALS['__act'][] = $n; } function add_filter() {}
function get_transient($k) { return isset($GLOBALS['__tr'][$k]) ? $GLOBALS['__tr'][$k] : false; } function set_transient($k, $v, $e = 0) { $GLOBALS['__tr'][$k] = $v; }
function check_ajax_referer($a, $k, $d = true) { $GLOBALS['__nonce'][] = array($a, $k); return true; }
class Done extends Exception { public $ok; public $data; }
function wp_send_json_success($d = null) { $e = new Done('ok'); $e->ok = true; $e->data = $d; throw $e; }
function wp_send_json_error($d = null) { $e = new Done('err'); $e->ok = false; $e->data = $d; throw $e; }
define('ETELID_URL', 'https://x/p/'); define('ETELID_PATH', $root . '/');
/* a tiny in-memory database that really applies the UPDATEs on the card table */
class FakeDB { public $prefix = 'wp_'; public $q = array(); public $cards = array();
    function prepare($sql) { $a = func_get_args(); array_shift($a); $i = 0; return preg_replace_callback('/%[sdf]/', function ($m) use (&$i, $a) { $v = $a[$i++]; return $m[0] === '%d' ? (int) $v : "'" . addslashes($v) . "'"; }, $sql); }
    function get_results($sql) { $this->q[] = $sql; if (preg_match("/FROM wp_etelid_nfc_cards WHERE member_id = (\d+) AND status IN/", $sql, $m)) { $o = array(); foreach ($this->cards as $c) if ((int) $c->member_id === (int) $m[1] && in_array($c->status, array('active', 'frozen'))) $o[] = $c; return $o; } return array(); } function get_var($sql) { $this->q[] = $sql; return null; }
    function insert($t, $row, $f = null) { $this->q[] = 'INSERT ' . $t . ' ' . json_encode($row); return 1; }
    function get_row($sql) { $this->q[] = $sql; if (preg_match("/token = '([^']*)'/", $sql, $m)) foreach ($this->cards as $c) if ($c->token === $m[1]) return $c; return null; }
    function query($sql) { $this->q[] = $sql; $n = 0;
        if (preg_match("/UPDATE wp_etelid_nfc_cards SET status = '(\w+)' WHERE member_id = (\d+) AND status = '(\w+)'/", $sql, $m)) { foreach ($this->cards as $c) if ((int) $c->member_id === (int) $m[2] && $c->status === $m[3]) { $c->status = $m[1]; $n++; } }
        return $n; } }
$GLOBALS['wpdb'] = new FakeDB();
class EtelID_DB { static $log = array(); static $mem = null; static function log($id, $e, $ev, $d = '') { self::$log[] = array($id, $ev, $d); } static function get_member($id) { return self::$mem; } static function t_log() { return 'wp_etelid_log'; } }
class EtelID_Auth { static $member = null; static function get_current_member() { return self::$member; } }
class EtelID_Security { static function get_ip() { return '1.2.3.4'; } static function rate_limit($k, $m, $w) { $GLOBALS['__rl'][] = $k; return true; } }
require "$root/includes/class-etelid-nfc.php"; require "$root/includes/class-etelid-nfc-owner.php";

$cp = "$root/includes/class-etelid-card-block.php";
t(is_file($cp), 'card-block class exists');
if (is_file($cp)) {
    require $cp;
    $db = $GLOBALS['wpdb'];
    $db->cards = array(
        'a' => (object) array('id' => 1, 'member_id' => 7, 'token' => 'TOK7', 'status' => 'active', 'tap_count' => 3, 'last_tapped_at' => '2026-12-20 08:40:00', 'issued_at' => '2026-11-02 00:00:00'),
        'b' => (object) array('id' => 2, 'member_id' => 8, 'token' => 'TOK8', 'status' => 'active', 'tap_count' => 0, 'last_tapped_at' => null, 'issued_at' => '2026-11-03 00:00:00'),
        'c' => (object) array('id' => 3, 'member_id' => 7, 'token' => 'TOK7B', 'status' => 'active', 'tap_count' => 0, 'last_tapped_at' => null, 'issued_at' => '2026-12-01 00:00:00'));
    $m7 = (object) array('id' => 7, 'etel_id' => 'EG-2026-00007', 'status' => 'active'); EtelID_DB::$mem = $m7;
    $before = Etelid_Nfc::resolve_token('TOK7');
    t($before && $before['member']->id === 7, 'before blocking: the card works (resolve_token finds it)');
    t(EtelID_Card_Block::reasons() === array('lost' => 'Lost', 'stolen' => 'Stolen', 'broken' => 'Broken', 'other' => 'Something else'), 'the reasons are a fixed list');
    t(EtelID_Card_Block::clean_reason('lost') === 'lost' && EtelID_Card_Block::clean_reason('<script>') === 'other' && EtelID_Card_Block::clean_reason('') === 'other', 'any other reason becomes "other"');
    $n = EtelID_Card_Block::block($m7, 'stolen');
    t($n === 2, 'block freezes ALL the member\'s active cards (2)', $n);
    t(Etelid_Nfc::resolve_token('TOK7') === null && Etelid_Nfc::resolve_token('TOK7B') === null, 'AT ONCE: no NFC use of a blocked card (resolve_token gives nothing)');
    t(Etelid_Nfc::resolve_token('TOK8') !== null, 'another member\'s card is NOT touched');
    t(strpos(implode(' ', $db->q), 'member_id = 7') !== false && !preg_match('/UPDATE wp_etelid_nfc_cards SET status = \'frozen\' WHERE member_id = 8/', implode(' ', $db->q)), 'only the signed-in member\'s cards are changed');
    $q = implode("\n", $db->q);
    t(!preg_match('/UPDATE wp_etelid_(members|sessions)|DELETE FROM wp_etelid_(members|sessions)|etelid_passkeys|etelid_2fa/', $q), 'blocking never touches the account, the sessions, passkeys or two-step');
    $logs = array_map(function ($r) { return $r[1]; }, EtelID_DB::$log);
    t(in_array('nfc_card_blocked', $logs, true) && strpos(json_encode(EtelID_DB::$log), 'stolen') !== false, 'blocking is written to the audit log with the reason');
    t(strpos($q, 'INSERT') !== false && strpos($q, 'You blocked your card') !== false, 'and to the owner\'s own activity list');
    $st = EtelID_Card_Block::state($m7);
    t($st['has_card'] === true && $st['blocked'] === true && $st['reason'] === 'stolen' && $st['ordered'] === false, 'state: blocked, reason stolen, not ordered', json_encode($st));
    t(EtelID_Card_Block::block($m7, 'lost') === 0, 'blocking again does nothing (no active card left)');
    t(EtelID_Card_Block::set_reason($m7, 'lost') === true && EtelID_Card_Block::state($m7)['reason'] === 'lost', 'the reason can be set after the block (step 2)');
    /* order a new card */
    t(EtelID_Card_Block::order($m7) === true, 'order a new card works after a block');
    t(in_array('nfc_card_order', array_map(function ($r) { return $r[1]; }, EtelID_DB::$log), true), 'the order is written to the audit log (staff see it in the console inbox)');
    t(EtelID_Card_Block::order($m7) === false, 'a second order within a day is refused (no spam)');
    t(EtelID_Card_Block::state($m7)['ordered'] === true, 'state: ordered');
    $m9 = (object) array('id' => 9, 'etel_id' => 'EG-9', 'status' => 'active'); $db->cards['d'] = (object) array('id' => 4, 'member_id' => 9, 'token' => 'TOK9', 'status' => 'active', 'tap_count' => 0, 'last_tapped_at' => null, 'issued_at' => 'x');
    t(EtelID_Card_Block::order($m9) === false, 'no order for a card that is not blocked');
    $m10 = (object) array('id' => 10, 'etel_id' => 'EG-10', 'status' => 'active');
    t(EtelID_Card_Block::block($m10, 'lost') === 0 && EtelID_Card_Block::state($m10)['has_card'] === false, 'a member with no NFC card: nothing to block, state says no card');
    /* ajax */
    $_POST = array('reason' => 'lost'); EtelID_Auth::$member = null; $db->q = array();
    try { EtelID_Card_Block::ajax_block(); t(false, 'x'); } catch (Done $e) { t(!$e->ok && !preg_grep('/UPDATE/', $db->q), 'ajax block: not signed in = refused, nothing changed'); }
    t(isset($GLOBALS['__nonce'][0]) && $GLOBALS['__nonce'][0] === array('etelid_auth', 'nonce'), 'ajax checks the etelid_auth nonce first');
    EtelID_Auth::$member = $m9; $_POST = array('reason' => '<b>x</b>', 'member_id' => '7'); $db->q = array();
    try { EtelID_Card_Block::ajax_block(); } catch (Done $e) { t($e->ok === true, 'ajax block works for the signed-in member'); }
    t(strpos(implode(' ', $db->q), 'member_id = 9') !== false && strpos(implode(' ', $db->q), 'member_id = 7') === false, 'the member comes from the session; a member_id in the request is ignored');
    t(!empty($GLOBALS['__rl']) && strpos(implode(',', $GLOBALS['__rl']), 'card_block_9') !== false, 'blocking is rate limited per member');
    $acts = array(); EtelID_Card_Block::init(); $acts = implode(',', $GLOBALS['__act']);
    foreach (array('etelid_card_block', 'etelid_card_reason', 'etelid_card_order') as $a) t(strpos($acts, 'wp_ajax_' . $a) !== false, "ajax action $a is registered");
    t(strpos($acts, 'nopriv_etelid_card') === false, 'none of them is open to people who are not signed in (no nopriv)');
}
/* every way a card can be used checks that it is active */
$nfc = rd("$root/includes/class-etelid-nfc.php");
t(substr_count($nfc, 'get_card_row(') === 3, 'a card row is read in only 2 places (the page and resolve_token)');
preg_match('/function maybe_render_profile.*?\n    }\n/s', $nfc, $mr);
t(isset($mr[0]) && strpos($mr[0], "'active' !== \$card->status") !== false, 'the tap page refuses a card that is not active');
t(strpos($nfc, "if (!\$card || 'active' !== \$card->status) return null;") !== false, 'resolve_token refuses a card that is not active');
$emg = rd("$root/includes/class-etelid-nfc-emergency.php");
t(strpos($emg, 'Etelid_Nfc::resolve_token') !== false, 'emergency info for a finder needs resolve_token (so a blocked card shows nothing)');
t(strpos(rd("$root/includes/class-etelid-nfc-owner.php"), 'resolve_token') !== false, 'owner tap tools use resolve_token');

/* --- inbox, view --- */
$inb = rd("$root/includes/class-etelid-inbox.php");
t(strpos($inb, 'nfc_card_order') !== false && strpos($inb, 'nfc_card_blocked') !== false, 'staff inbox shows blocked cards and card orders');
$v = rd("$root/templates/portal/lost.php"); $mc = rd("$root/templates/portal/mycard.php"); $portal = rd("$root/templates/portal.php"); $js = rd("$root/public/js/portal-lost.js"); $css = rd("$root/public/css/etelid-lost.css"); $cj = rd("$root/public/js/portal-card.js");
t($v !== '' && strpos($portal, 'templates/portal/lost.php') !== false, 'portal includes the Lost card view');
t(strpos($mc, "eidView('lost')") !== false && strpos($mc, 'Lost your card?') !== false, 'My card has the "Lost your card? Block it now" row');
t(strpos($cj, "'#lost'") !== false, 'view switch knows #lost');
foreach (array('Block your card in one tap', 'Block my card', 'Block it now', 'Tell us what happened', 'Order a new card', 'EtelID_Card_Block::state', 'eidCardBlock', 'eidCardOrder', 'eidCardReason') as $s) t(strpos($v . $js, $s) !== false, "view has: $s");
t(strpos($v, 'keep working on your phone') !== false, 'it says the Etel-ID and apps keep working on the phone');
t(strpos($js, 'confirm(') === false, 'no window.confirm (it fails in app web views); the block is one tap');
t(strpos($js, 'etelid_card_block') !== false && strpos($js, 'etelid_card_order') !== false && strpos($js, 'etelid_card_reason') !== false, 'script calls the 3 new actions');
t(preg_match('/[^\x00-\x7F]/', $v) === 0 && strpos($v, 'ti ti-') === false && substr_count($v, 'EtelID_UI::icon') >= 2, 'lost.php: ASCII, sprite icons');
t(strpos($css . $js . $v, 'gradient') === false && !preg_match('#https?://#', $css . $js) && !preg_match('/Syne|Cormorant|JetBrains|Manrope|Poppins|Oswald/', $css), 'no gradient, no outside host, no old font');
$n = preg_match_all('/font-size:\s*(\d+(?:\.\d+)?)px/', $css, $fm) ? count(array_filter($fm[1], function ($x) { return (float) $x < 13; })) : 0; t($n === 0, 'no font-size under 13px');
t(strpos($css, '#B3261E') !== false, 'the block button is the calm red (#B3261E)');
t(strpos(rd("$root/etel-id.php"), 'class-etelid-card-block.php') !== false && strpos(rd("$root/etel-id.php"), 'EtelID_Card_Block::init()') !== false, 'plugin loads and starts the class');
t(filesize("$root/templates/portal.php") <= 166313, 'portal.php did not grow (' . filesize("$root/templates/portal.php") . ')');
foreach (array('class-etelid-auth.php', 'class-etelid-2fa.php', 'class-etelid-webauthn.php', 'class-etelid-service-api.php', 'class-etelid-service-kyc.php') as $f) t(strpos(rd("$root/includes/$f"), 'EtelID_Card_Block') === false, "$f untouched");
exit($bad ? 1 : 0);
