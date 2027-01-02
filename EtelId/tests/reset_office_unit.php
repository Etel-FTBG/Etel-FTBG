<?php
/* Password reset through the ETEL office (includes/class-etelid-reset-office.php). Run: php EtelId/tests/reset_office_unit.php
 * Runs the real public reset actions and the admin actions against an in-memory SQLite copy of the password-reset table. */
define('ABSPATH', '/'); define('DAY_IN_SECONDS', 86400);
$bad = 0;
function t($c, $m) { global $bad; echo ($c ? 'ok   ' : 'FAIL ') . $m . "\n"; if (!$c) $bad++; }
$root = dirname(__FILE__) . '/..';
class Sent extends Exception { public $ok; public $data; function __construct($ok, $data) { parent::__construct('sent'); $this->ok = $ok; $this->data = $data; } }
function wp_send_json_success($d = null) { throw new Sent(true, $d); }
function wp_send_json_error($d = null) { throw new Sent(false, $d); }
function add_action() {} function check_ajax_referer() { return true; } function wp_unslash($v) { return $v; }
function sanitize_text_field($v) { return trim((string) $v); } function sanitize_key($v) { return preg_replace('/[^a-z0-9_]/', '', strtolower((string) $v)); }
function get_option($k, $d = false) { return isset($GLOBALS['opt'][$k]) ? $GLOBALS['opt'][$k] : $d; } function update_option($k, $v) { $GLOBALS['opt'][$k] = $v; }
function wp_rand($a, $b) { return random_int($a, $b); }
function absint($v) { return abs((int) $v); } function get_transient() { return false; } function set_transient() {} function delete_transient() {}

class FakeDb {
    public $pdo;
    function __construct() { $this->pdo = new PDO('sqlite::memory:'); $this->pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
        $this->pdo->exec('CREATE TABLE resets (id INTEGER PRIMARY KEY, member_id INT, code_hash TEXT, channel TEXT, expires_at TEXT, used INT, created_at TEXT)'); }
    function sql($s) {
        $s = preg_replace_callback('/NOW\(\) \+ INTERVAL (\d+) (DAY|MINUTE)/', function ($m) { return "datetime('now','+" . $m[1] . ' ' . strtolower($m[2]) . "')"; }, $s);
        return str_replace('NOW()', "datetime('now')", $s);
    }
    function prepare($s) { $a = func_get_args(); array_shift($a); $pdo = $this->pdo; return preg_replace_callback('/%[sd]/', function ($m) use (&$a, $pdo) { $v = array_shift($a); return $m[0] === '%d' ? (string) (int) $v : $pdo->quote((string) $v); }, $s); }
    function query($s) { return $this->pdo->exec($this->sql($s)); }
    function get_results($s) { return $this->pdo->query($this->sql($s))->fetchAll(PDO::FETCH_OBJ); }
    function get_row($s) { $r = $this->get_results($s); return $r ? $r[0] : null; }
    function get_var($s) { $v = $this->pdo->query($this->sql($s))->fetchColumn(); return $v === false ? null : $v; }
    function update($table, $set, $where) { $this->pdo->exec("UPDATE $table SET used = " . (int) $set['used'] . ' WHERE id = ' . (int) $where['id']); }
}
$wpdb = new FakeDb();
function person($id, $phone) { return (object) array('id' => $id, 'etel_id' => 'EG-' . $id, 'full_name' => 'Person ' . $id, 'phone' => $phone, 'email' => 'a@b.c', 'tg_chat_id' => ''); }
$GLOBALS['members'] = array(1 => person(1, '0911000001'), 2 => person(2, '0911000002'), 3 => person(3, '0911000003'), 9 => person(9, '0911000009'));
$GLOBALS['me'] = 9; $GLOBALS['logs'] = array(); $GLOBALS['pw'] = array(); $GLOBALS['allowed'] = true;
class EtelID_DB {
    static function t_password_resets() { return 'resets'; }
    static function get_by_etel_id($i) { foreach ($GLOBALS['members'] as $m) if ($m->etel_id === $i) return $m; return null; }
    static function find_by_phone($p) { foreach ($GLOBALS['members'] as $m) if ($m->phone === $p) return $m; return null; }
    static function get_member($id) { return isset($GLOBALS['members'][$id]) ? $GLOBALS['members'][$id] : null; }
    static function update_member($id, $d) { $GLOBALS['pw'][$id] = $d['pin_hash']; }
    static function log($id, $e, $event, $detail) { $GLOBALS['logs'][] = $event . ' ' . $detail; }
}
class EtelID_Security { static function get_ip() { return '1.1.1.1'; } static function rate_limit() { return true; } }
class EtelID_Auth { static function get_current_member() { return $GLOBALS['me'] ? $GLOBALS['members'][$GLOBALS['me']] : null; } static function is_site_admin($m) { return $m->id === 9; }
    static function hash_password($p) { return 'H:' . $p; } static function session_seconds() { $d = (int) get_option('etelid_session_days', 30); return $d * 86400; } static function revoke_all_sessions() {} }
class EtelID_Staff { static function can($m, $a) { return $GLOBALS['allowed']; } static function staff_row($id) { return $id === 3 ? (object) array('staff_role' => 'x') : null; } }
class EtelID_Mailer { static $sent = 0; static function send_reset_code() { self::$sent++; return true; } }
require $root . '/includes/class-etelid-password-reset.php';
require $root . '/includes/class-etelid-reset-office.php';
function call($class, $method, $post) { $_POST = $post; try { call_user_func(array($class, $method)); } catch (Sent $s) { return $s; } return null; }
function ask($id) { return call('EtelID_Password_Reset', 'request_code', array('identifier' => $id, 'channel' => 'office')); }
function waiting() { $r = call('EtelID_Reset_Office', 'requests', array()); return $r->data['requests']; }

$a = ask('0911000001'); $b = ask('0999999999');
t($a->ok && $a->data === $b->data, 'the same answer whether the account exists or not');
ask('0911000001');
t(count(waiting()) === 1 && waiting()[0]['phone'] === '0911000001', 'one waiting request, with the phone on file');
t(EtelID_Mailer::$sent === 0, 'nothing is sent by e-mail or SMS');
$try = call('EtelID_Password_Reset', 'reset_password', array('identifier' => '0911000001', 'code' => '000000', 'new_password' => 'newpassword1'));
t(!$try->ok, 'a waiting request is not a code');
$id = waiting()[0]['id'];
$GLOBALS['allowed'] = false;
t(!call('EtelID_Reset_Office', 'make_code', array('id' => $id))->ok && !call('EtelID_Reset_Office', 'requests', array())->ok, 'without the password.reset right: nothing');
$GLOBALS['allowed'] = true;
$c = call('EtelID_Reset_Office', 'make_code', array('id' => $id));
t($c->ok && preg_match('/^\d{6}$/', $c->data['code']) === 1 && $c->data['phone'] === '0911000001', 'the admin gets a 6-digit code and the phone to call');
t(count(waiting()) === 0 && !call('EtelID_Reset_Office', 'make_code', array('id' => $id))->ok, 'the request is answered once');
t(strpos(implode("\n", $GLOBALS['logs']), $c->data['code']) === false && strpos(implode("\n", $GLOBALS['logs']), 'admin #9') !== false, 'the log names the admin, never the code');
$ok = call('EtelID_Password_Reset', 'reset_password', array('identifier' => '0911000001', 'code' => $c->data['code'], 'new_password' => 'newpassword1'));
t($ok->ok && $GLOBALS['pw'][1] === 'H:newpassword1', 'the member sets a new password with the code');
t(!call('EtelID_Password_Reset', 'reset_password', array('identifier' => '0911000001', 'code' => $c->data['code'], 'new_password' => 'another12345'))->ok, 'the code works once');
foreach (array(3 => 'staff', 9 => 'site admin') as $who => $label) {
    ask($GLOBALS['members'][$who]->phone); $w = waiting();
    t(!call('EtelID_Reset_Office', 'make_code', array('id' => $w[0]['id']))->ok, "no code for a $label account");
    call('EtelID_Reset_Office', 'dismiss', array('id' => $w[0]['id']));
}
t(count(waiting()) === 0, 'Close removes a request');
/* the owner's switches */
$GLOBALS['opt'] = array(); $GLOBALS['sms'] = 0;
t(!EtelID_Reset_Office::is_on('sms') && EtelID_Reset_Office::is_on('email') && EtelID_Reset_Office::is_on('office'), 'SMS starts off, the others on');
call('EtelID_Reset_Office', 'ways_save', array('on' => 'telegram,office'));
$before = EtelID_Mailer::$sent; $r = call('EtelID_Password_Reset', 'request_code', array('identifier' => '0911000002', 'channel' => 'email'));
t(EtelID_Mailer::$sent === $before && strpos($r->data['message'], 'sent via') === false, 'a way that is off sends nothing and does not say it was sent');
$u = call('EtelID_Password_Reset', 'request_code', array('identifier' => '0999999999', 'channel' => 'email'));
t($u->data === $r->data, 'and the answer is the same as for an unknown number');
t(!call('EtelID_Reset_Office', 'ways_save', array('on' => ''))->ok, 'at least one way stays on');
call('EtelID_Reset_Office', 'ways_save', array('on' => 'email,telegram'));
call('EtelID_Password_Reset', 'request_code', array('identifier' => '0911000002', 'channel' => 'office'));
t(count(waiting()) === 0, 'office off: no request is made');
/* sign-in time */
$GLOBALS['allowed'] = true;
t(call('EtelID_Reset_Office', 'session_get', array())->data['days'] === 30, 'a sign-in lasts 30 days unless changed');
foreach (array('0', '91', '-3', 'abc', '') as $v) t(!call('EtelID_Reset_Office', 'session_save', array('days' => $v))->ok, "sign-in time '$v' is refused");
t(call('EtelID_Reset_Office', 'session_save', array('days' => '7'))->ok && call('EtelID_Reset_Office', 'session_get', array())->data['days'] === 7, 'the owner sets 7 days');
$src = file_get_contents($root . '/includes/class-etelid-auth.php');
t(substr_count($src, 'time() + self::session_seconds()') === 3 && strpos($src, "get_option( 'etelid_session_days'") !== false, 'the sign-in record and cookie use the setting');
exit($bad ? 1 : 0);
