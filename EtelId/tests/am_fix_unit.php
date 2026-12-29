<?php
/* Unit test: the admin can correct any Amharic word (Admin tools > Amharic words).   php EtelId/tests/am_fix_unit.php */
define('ABSPATH', '/tmp/x/');
$bad = 0;
function t($c, $m) { global $bad; echo ($c ? 'ok   ' : 'FAIL ') . $m . "\n"; if (!$c) $bad++; }
$root = realpath(dirname(__FILE__) . '/..');
function rd($p) { return is_file($p) ? file_get_contents($p) : ''; }
class Stop extends Exception { public $out; function __construct($o) { $this->out = $o; } }
$GLOBALS['opt'] = array(); $GLOBALS['autoload'] = array(); $GLOBALS['logs'] = array(); $GLOBALS['allowed'] = true; $GLOBALS['actions'] = array();
function add_action($h, $cb) { $GLOBALS['actions'][] = $h; }
function get_option($k, $d = false) { return array_key_exists($k, $GLOBALS['opt']) ? $GLOBALS['opt'][$k] : $d; }
function update_option($k, $v) { $GLOBALS['opt'][$k] = $v; return true; }
function add_option($k, $v, $dep = '', $auto = 'yes') { $GLOBALS['opt'][$k] = $v; $GLOBALS['autoload'][$k] = $auto; return true; }
function admin_url($p = '') { return 'https://x/wp-admin/' . $p; }
function sanitize_key($s) { return strtolower(preg_replace('/[^a-z0-9_\-]/i', '', $s)); } function wp_unslash($s) { return $s; }
function check_ajax_referer() { return true; }
function wp_send_json_error($d) { throw new Stop(array('ok' => false) + $d); } function wp_send_json_success($d) { throw new Stop(array('ok' => true, 'data' => $d)); }
class EtelID_Auth { static function get_current_member() { return (object) array('id' => 1, 'etel_id' => 'EG-ADMIN'); } }
class EtelID_Staff { static function can($m, $a) { return $GLOBALS['allowed']; } }
class EtelID_DB { static function log($id, $e, $ev, $d) { $GLOBALS['logs'][] = $ev . ' ' . $d; } }
require "$root/includes/class-etelid-am-fix.php";
EtelID_Am_Fix::init();
function call($fn, $post = array()) { $_POST = $post; $_REQUEST = array('action' => 'x'); try { EtelID_Am_Fix::$fn(); } catch (Stop $s) { return $s->out; } return null; }
$b = EtelID_Am_Fix::base();
t(count($b['etelid']) > 700 && count($b['shared']) > 1000, 'the word list is there: ' . count($b['etelid']) . ' Etel-ID words, ' . count($b['shared']) . ' Delivery words');
$k = null; foreach ($b['etelid'] as $en => $am) { if ($am !== '' && strpos($en, '{') === false && strpos($en, '<') === false && strlen($en) < 40) { $k = $en; break; } }
$ph = null; foreach ($b['etelid'] as $en => $am) { if (strpos($en, '{t}') !== false && strpos($am, '{t}') !== false) { $ph = $en; break; } }
t(EtelID_Am_Fix::build_js() === "/* no Amharic corrections */\n", 'with no corrections the page script is just a comment');
$r = call('ajax_save', array('en' => $k, 'am' => '  ' . "\xe1\x88\xb0\xe1\x88\x8b\xe1\x88\x9d" . '  '));
t($r && $r['ok'] && $r['data']['edit'] === "\xe1\x88\xb0\xe1\x88\x8b\xe1\x88\x9d", 'a correction is saved (spaces trimmed)');
t(EtelID_Am_Fix::edits() === array($k => "\xe1\x88\xb0\xe1\x88\x8b\xe1\x88\x9d"), 'it is stored as English => Amharic');
t(isset($GLOBALS['autoload'][EtelID_Am_Fix::OPT]) && $GLOBALS['autoload'][EtelID_Am_Fix::OPT] === 'no', 'the setting is NOT loaded on every request (autoload no)');
t(EtelID_Am_Fix::version() > 0 && strpos(EtelID_Am_Fix::fix_url(), 'action=etelid_am_fix&v=' . EtelID_Am_Fix::version()) !== false, 'the address every page loads changes with each save (so a fix shows at once)');
$js = EtelID_Am_Fix::build_js();
t(strpos($js, 'EtelLangs.fix("am",{') === 0 && preg_match('/^[\x20-\x7e\n]*$/', $js) === 1, 'the page script calls EtelLangs.fix, and is plain ASCII (Amharic as \\u escapes)');
t(in_array('updated Amharic word corrected: ' . substr($k, 0, 80), $GLOBALS['logs'], true), 'the change is written to the audit log');
$r = call('ajax_save', array('en' => $k, 'am' => '<b>x</b><script>alert(1)</script>ab'));
t($r && $r['ok'] && strpos($r['data']['edit'], '<') === false && strpos(EtelID_Am_Fix::build_js(), '<') === false, 'tags are removed; the script can never contain < or >');
$r = call('ajax_save', array('en' => 'Not a real word of the dictionary', 'am' => 'x'));
t($r && !$r['ok'] && strpos($r['message'], 'not in the dictionary') !== false, 'a word that is not in the dictionary cannot be added');
if ($ph) {
  $r = call('ajax_save', array('en' => $ph, 'am' => 'no mark here'));
  t($r && !$r['ok'] && strpos($r['message'], '{n}') !== false, 'a correction that drops the {t} / {n} mark is refused');
  $r = call('ajax_save', array('en' => $ph, 'am' => 'ab {t} cd'));
  t($r && $r['ok'], 'one that keeps the mark is accepted');
}
$r = call('ajax_save', array('en' => $k, 'am' => str_repeat('a', 700)));
t($r && !$r['ok'] && strpos($r['message'], 'too long') !== false, 'a very long text is refused');
$r = call('ajax_save', array('en' => $k, 'am' => ''));
t($r && $r['ok'] && !isset(EtelID_Am_Fix::edits()[$k]) && $r['data']['edit'] === '', 'an empty text removes the correction (the built word shows again)');
$r = call('ajax_save', array('en' => $k, 'am' => $b['etelid'][$k]));
t($r && $r['ok'] && !isset(EtelID_Am_Fix::edits()[$k]), 'typing exactly the built word also removes it (nothing is kept twice)');
/* the list */
call('ajax_save', array('en' => $k, 'am' => 'ab'));
$p = EtelID_Am_Fix::page('', 'etelid', 'all', 1);
t(count($p['rows']) === 25 && $p['total'] === count($b['etelid']) && $p['pages'] === (int) ceil($p['total'] / 25) && $p['edited_total'] >= 1, 'the list gives 25 words a page, with the total and the number you corrected');
$p2 = EtelID_Am_Fix::page('', 'etelid', 'all', 2); t($p2['page'] === 2 && $p2['rows'][0]['en'] !== $p['rows'][0]['en'], 'page 2 is different');
$pe = EtelID_Am_Fix::page('', 'etelid', 'edited', 1); t($pe['total'] === count(EtelID_Am_Fix::edits()) && $pe['rows'][0]['edit'] !== '', '"only my corrections" lists just those');
$pa = EtelID_Am_Fix::page('', 'all', 'all', 1); t($pa['total'] === count($b['etelid']) + count($b['shared']), '"all words" adds the Delivery words');
$ps = EtelID_Am_Fix::page(substr($k, 0, 6), 'etelid', 'all', 1); $found = false; foreach ($ps['rows'] as $row) if ($row['en'] === $k) $found = true;
t($found && $ps['total'] < $p['total'], 'search finds a word by its English');
$pz = EtelID_Am_Fix::page('ab', 'etelid', 'edited', 1); t($pz['total'] >= 1, 'search also looks inside the corrected Amharic');
$pg = EtelID_Am_Fix::page('', 'etelid', 'all', 9999); t($pg['page'] === $pg['pages'], 'a page number too high gives the last page');
t(strpos(EtelID_Am_Fix::export_tsv(), $k . "\tab") === 0 || strpos(EtelID_Am_Fix::export_tsv(), "\tab") !== false, 'export gives English TAB Amharic lines');
/* access */
$GLOBALS['allowed'] = false; $before = EtelID_Am_Fix::edits();
$r = call('ajax_save', array('en' => $k, 'am' => 'zz')); t($r && !$r['ok'] && EtelID_Am_Fix::edits() === $before, 'someone without permission is refused and nothing changes');
$r = call('ajax_list'); t($r && !$r['ok'], 'the list is refused too');
$r = call('ajax_export'); t($r && !$r['ok'], 'and the export');
$st = rd("$root/includes/class-etelid-staff.php"); t(strpos($st, 'am_list') === false && strpos($st, 'am_save') === false && strpos($st, 'am_export') === false, 'the actions are NOT in the staff capability map: Super Admin only');
t(in_array('wp_ajax_nopriv_etelid_am_fix', $GLOBALS['actions'], true) && !in_array('wp_ajax_nopriv_etelid_panel_am_save', $GLOBALS['actions'], true), 'only the read-only script is public; the editor actions need a signed-in admin');
/* wiring */
$main = rd("$root/etel-id.php"); t(strpos($main, 'class-etelid-am-fix.php') !== false && strpos($main, 'EtelID_Am_Fix::init()') !== false && strpos($main, 'data-fix=') !== false, 'the plugin loads the class and every page gets data-fix');
$lj = rd("$root/public/js/etel-langs.js"); t(strpos($lj, "getAttribute('data-fix')") !== false && strpos($lj, 'function fix(code, map)') !== false && strpos($lj, 'fix: fix,') !== false && strpos($lj, 's.onload = loadFix') !== false, 'the language script loads the corrections AFTER the dictionary and merges them over it');
t(strpos($lj, 'fixPending') !== false && strpos($lj, 'setTimeout(releaseFix, 3000)') !== false && strpos($lj, "if (code === 'am' && code === cur && fixPending) { heldAm") !== false, 'the built dictionary is held back until the corrections arrive (or fail, or 3 seconds pass): no page shows an uncorrected word first');
t(strpos(rd("$root/public/i18n/am.js"), 'etelid_am_edits') === false, 'the built dictionary files are untouched (corrections live in the setting, not the files)');
$tp = rd("$root/templates/portal/admin-amharic.php"); t(strpos($tp, '<details class="eap-amhelp">') !== false && strpos($tp, 'How to use this') !== false && strpos($tp, 'Back to the built word') !== false, 'the editor has a short "How to use this" help');
exit($bad ? 1 : 0);
