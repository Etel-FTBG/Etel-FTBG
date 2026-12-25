<?php
/* Unit test for Premium step I6 (Connected apps and "who looked at your details"). Run: php EtelId/tests/premium_i6_unit.php
 * Shows ONLY the signed-in member's own access log, in plain words. Never an IP, never a staff member's Etel-ID,
 * never a self-declared label. Read only: nothing is saved, nothing shown to others changes. */
define('ABSPATH', '/');
$bad = 0;
function t($c, $m, $x = '') { global $bad; echo ($c ? 'ok   ' : 'FAIL ') . $m . ($c || $x === '' ? '' : " [$x]") . "\n"; if (!$c) $bad++; }
$root = dirname(__DIR__);
function rd($p) { return is_file($p) ? file_get_contents($p) : ''; }
function esc_html($s) { return htmlspecialchars((string) $s, ENT_QUOTES); }
function esc_attr($s) { return htmlspecialchars((string) $s, ENT_QUOTES); }
function esc_url($s) { return htmlspecialchars((string) $s, ENT_QUOTES); }
function home_url($p = '') { return 'https://x' . $p; }
function get_option($k, $d = false) { return $d; }
define('ETELID_URL', 'https://x/p/'); define('ETELID_PATH', $root . '/');
class FakeDB { public $prefix = 'wp_'; public $q = array(); public $rows = array();
    function prepare($sql) { $a = func_get_args(); array_shift($a); $i = 0; return preg_replace_callback('/%[sd]/', function ($m) use (&$i, $a) { $v = $a[$i++]; return $m[0] === '%d' ? (int) $v : "'" . addslashes($v) . "'"; }, $sql); }
    function get_results($sql) { $this->q[] = $sql; return $this->rows; } }
$GLOBALS['wpdb'] = new FakeDB();

$cp = "$root/includes/class-etelid-access.php";
t(is_file($cp), 'access class exists');
if (is_file($cp)) {
    require "$root/includes/class-etelid-labels.php"; require "$root/includes/class-etelid-ui.php"; require $cp;
    $cases = array(
        'svc-resolve:delivery'  => array('ETEL Delivery', 'looked up your name and contact details', 'app'),
        'svc-kyc:pay'           => array('ETEL Pay', 'checked your verification details', 'app'),
        'svc-kyc:etelpay'       => array('ETEL Pay', 'checked your verification details', 'app'),
        'svc-age:ride'          => array('ETEL Ride', 'checked that you are 18 or older', 'app'),
        'svc-resolve:madeya'    => array('ETEL Madeya', 'looked up your name and contact details', 'app'),
        'svc-resolve:master-key' => array('An ETEL app', 'looked up your name and contact details', 'app'),
        'svc-resolve:master:<script>alert(1)</script>' => array('An ETEL app', 'looked up your name and contact details', 'app'),
        'svc-resolve:weird app!!' => array('An ETEL app', 'looked up your name and contact details', 'app'),
        'admin-console:EG-2026-00001' => array('Etel staff', 'opened your profile', 'staff'),
        'admin-print:ET-2026-00022' => array('Etel staff', 'printed your card', 'staff'),
        'admin-print:wp-admin'  => array('Etel staff', 'printed your card', 'staff'),
        'self-print'            => array('You', 'printed your card', 'self'),
        'unknown'               => array('Etel system', 'checked your details', 'staff'),
        ''                      => array('Etel system', 'checked your details', 'staff'),
        'something-new:xyz'     => array('Etel system', 'checked your details', 'staff'),
    );
    foreach ($cases as $in => $want) {
        $d = EtelID_Access::describe($in);
        t($d['who'] === $want[0] && $d['what'] === $want[1] && $d['kind'] === $want[2], 'describe(' . substr($in, 0, 34) . ')', json_encode($d));
        t(strpos(json_encode($d), 'EG-2026') === false && strpos(json_encode($d), 'ET-2026') === false && strpos(json_encode($d), '<script') === false && strpos(json_encode($d), 'wp-admin') === false, 'no staff Etel-ID, no markup, no raw label in the words');
    }
    /* recent: own rows only, no IP, grouped by day */
    $db = $GLOBALS['wpdb'];
    $now = strtotime('2026-12-25 12:00:00');
    $db->rows = array();
    for ($i = 0; $i < 5; $i++) $db->rows[] = (object) array('accessor_app' => 'svc-resolve:delivery', 'accessed_at' => '2026-12-25 0' . (9 - $i) . ':12:00');
    $db->rows[] = (object) array('accessor_app' => 'admin-console:EG-2026-00001', 'accessed_at' => '2026-12-24 21:14:00');
    $db->rows[] = (object) array('accessor_app' => 'svc-resolve:delivery', 'accessed_at' => '2026-12-24 08:00:00');
    $g = EtelID_Access::recent(7, 20, $now);
    $sql = $db->q[count($db->q) - 1];
    t(strpos($sql, 'member_id = 7') !== false && strpos($sql, 'etelid_kyc_access_log') !== false, 'log query is limited to the member');
    t(strpos($sql, 'accessor_ip') === false && strpos($sql, 'SELECT *') === false, 'log query never selects the IP column or *', $sql);
    t(count($g) === 3, 'rows are grouped by who, what and day (3 groups)', count($g));
    t($g[0]['count'] === 5 && $g[0]['who'] === 'ETEL Delivery' && $g[0]['when'] === 'Today 09:12', 'first group: 5 times today, latest 09:12', json_encode($g[0]));
    t($g[1]['who'] === 'Etel staff' && $g[1]['when'] === 'Yesterday 21:14', 'staff group says Etel staff, yesterday 21:14');
    t(array_keys($g[0]) === array('who', 'what', 'kind', 'count', 'when'), 'a group has only who, what, kind, count, when');
    t(strpos(json_encode($g), 'EG-2026') === false, 'no staff Etel-ID anywhere in the result');
    $a = EtelID_Access::apps($g);
    t(count($a) === 1 && $a[0]['who'] === 'ETEL Delivery' && $a[0]['count'] === 6, 'connected apps: only apps (not staff or you), counted across days', json_encode($a));
    t(EtelID_Access::when(strtotime('2026-12-18 09:30:00'), $now) === '18 Dec, 09:30', 'older times read like 18 Dec, 09:30');
    $db->rows = array(); t(EtelID_Access::recent(7, 20, $now) === array() && EtelID_Access::apps(array()) === array(), 'empty log: empty lists');
}

$av = rd("$root/templates/portal/apps.php"); $home = rd("$root/templates/portal/home.php"); $portal = rd("$root/templates/portal.php"); $cj = rd("$root/public/js/portal-card.js"); $css = rd("$root/public/css/etelid-apps.css");
t($av !== '' && strpos($portal, 'templates/portal/apps.php') !== false, 'portal includes the Connected apps view');
t(strpos($home, 'data-view="apps"') !== false && strpos($home, "eidView('apps')") !== false, 'the Apps tab opens it');
t(strpos($cj, "'#apps'") !== false, 'view switch knows #apps');
t(preg_match('/[^\x00-\x7F]/', $av) === 0, 'apps.php is ASCII only');
foreach (array('Connected apps', 'Who looked at your details', 'EtelID_Access::recent', 'EtelID_Access::apps', 'Apps never receive your password') as $s) t(strpos($av, $s) !== false, "view has: $s");
t(strpos($av, 'Fayda number') === false, 'no claim about the Fayda number (the KYC answer does carry it for level 1+)');
t(strpos($av, 'ti ti-') === false && substr_count($av, 'EtelID_UI::icon') >= 2, 'icons from the ETEL sprite');
t(strpos($av, 'update_option') === false && strpos($av, '$_POST') === false && strpos($av, 'wp_ajax') === false, 'the view saves and changes nothing');
t(!preg_match('/->(ip|accessor_ip|token)\b/', $av), 'the view never reads an IP or token');
t(strpos($css . $av, 'gradient') === false && !preg_match('#https?://#', $css) && !preg_match('/Syne|Cormorant|JetBrains|Manrope|Poppins|Oswald/', $css), 'css: no gradient, outside host or old font');
$n = preg_match_all('/font-size:\s*(\d+(?:\.\d+)?)px/', $css, $fm) ? count(array_filter($fm[1], function ($v) { return (float) $v < 13; })) : 0;
t($n === 0, 'no font-size under 13px');
t(strpos(rd("$root/etel-id.php"), 'class-etelid-access.php') !== false, 'plugin loads the access class');
t(filesize("$root/templates/portal.php") <= 166987 + 300, 'portal.php grew by less than 300 bytes (' . filesize("$root/templates/portal.php") . ')');
foreach (array('class-etelid-service-api.php', 'class-etelid-service-kyc.php', 'class-etelid-security.php', 'class-etelid-auth.php', 'class-etelid-rewrite.php', 'class-etelid-db.php') as $f) t(strpos(rd("$root/includes/$f"), 'EtelID_Access') === false, "$f is untouched (the log is written exactly as before)");

/* rendered view with sample rows */
if (is_file($cp) && $av !== '') {
    $db->rows = array((object) array('accessor_app' => 'svc-resolve:delivery', 'accessed_at' => date('Y-m-d H:i:s', time() - 3600)), (object) array('accessor_app' => 'admin-console:EG-2026-00001', 'accessed_at' => date('Y-m-d H:i:s', time() - 90000)));
    $member = (object) array('id' => 7, 'etel_id' => 'EG-2026-00007');
    ob_start(); include "$root/templates/portal/apps.php"; $out = ob_get_clean();
    t(strpos($out, 'EG-2026-00001') === false && strpos($out, 'accessor') === false && !preg_match('/\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/', $out), 'rendered view: no staff Etel-ID, no IP');
    t(strpos($out, 'ETEL Delivery') !== false && strpos($out, 'Etel staff') !== false, 'rendered view lists the app and Etel staff');
    $db->rows = array(); ob_start(); include "$root/templates/portal/apps.php"; $out2 = ob_get_clean();
    t(strpos($out2, 'No ETEL app has asked') !== false && strpos($out2, 'Nobody has looked') !== false, 'empty log: calm empty texts');
}
exit($bad ? 1 : 0);
