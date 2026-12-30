<?php
/* Unit test: Etel-ID Home shows the role apps (Courier, Service Giver, Agent, Equb, Investor) only to members who hold that role.   php EtelId/tests/role_apps_unit.php */
define('ABSPATH', '/tmp/x/'); define('ETELID_URL', 'https://id.example/p/');
$bad = 0;
function t($c, $m) { global $bad; echo ($c ? 'ok   ' : 'FAIL ') . $m . "\n"; if (!$c) $bad++; }
$root = realpath(dirname(__FILE__) . '/..');
function rd($p) { return is_file($p) ? file_get_contents($p) : ''; }
$GLOBALS['opt'] = array(); $GLOBALS['rows'] = array();
function get_option($k, $d = false) { return array_key_exists($k, $GLOBALS['opt']) ? $GLOBALS['opt'][$k] : $d; }
function etelid_short_app_url($u) { return $u; } function etelid_sibling_url($u) { return $u; }
class EtelID_DB { static function get_companies($id) { return $GLOBALS['rows']; } }
require "$root/includes/class-etelid-role-apps.php";
$A = 'EtelID_Role_Apps';
t(array_keys($A::catalog()) === array('courier', 'servicegiver', 'agent', 'equb', 'investor'), 'the five role apps');
t($A::slugs_for(array('Member'), false) === array() && $A::slugs_for(array(), false) === array(), 'an ordinary member sees none of them');
t($A::slugs_for(array('Courier'), false) === array('courier'), 'Courier role shows Courier only');
t($A::slugs_for(array('service_giver'), false) === array('servicegiver') && $A::slugs_for(array('Service-Giver'), false) === array('servicegiver') && $A::slugs_for(array('Service Giver'), false) === array('servicegiver'), 'Service Giver in any spelling (space, _ , -)');
t($A::slugs_for(array('Field Agent'), false) === array('agent') && $A::slugs_for(array('EQUB manager'), false) === array('equb') && $A::slugs_for(array('Investor'), false) === array('investor'), 'Agent, Equb and Investor match inside a longer role name, any case');
t($A::slugs_for(array('Member', 'Courier', 'Equb member'), false) === array('courier', 'equb'), 'several roles show several apps, in a fixed order');
t($A::slugs_for(array('Driver', 'Dispatcher', 'Finance', 'Traffic Officer', 'Admin', 'Boss', 'Customer'), false) === array(), 'staff and driver roles do not unlock the role apps by accident');
t($A::slugs_for(array('Member'), true) === array('courier', 'servicegiver', 'agent', 'equb', 'investor'), 'an admin sees all five');
t($A::slugs_for(array('<b>courier</b>', null, ''), false) === array('courier'), 'odd values do not break it');
/* roles_of: primary role + role at each company */
$GLOBALS['rows'] = array((object) array('role_at' => 'Equb'), (object) array('role_at' => ''), (object) array('role_at' => 'Member'));
$m = (object) array('id' => 5, 'role' => 'Courier');
t($A::roles_of($m) === array('Courier', 'Equb', 'Member'), 'the roles are the primary role and the role at each company');
$h = $A::for_member($m, false);
t(count($h) === 2 && $h[0][0] === 'courier' && $h[1][0] === 'equb', 'for_member gives Courier and Equb');
t($h[0][1] === 'Courier' && $h[0][2] === 'https://id.example/p/public/images/logo-courier.webp' && $h[0][3] === 'https://ethelmarket.com/delivery/courier/', 'each entry has name, picture and the default address');
$GLOBALS['opt']['etelid_courier_app_url'] = 'https://courier.example/';
$h = $A::for_member($m, false); t($h[0][3] === 'https://courier.example/', 'the address can be changed with the option etelid_courier_app_url');
$GLOBALS['rows'] = array(); $none = $A::for_member((object) array('id' => 6, 'role' => 'Member'), false);
t($none === array(), 'a member with no role app gets nothing extra');
foreach ($A::catalog() as $slug => $a) t(is_file("$root/public/images/" . $a[1]), "the picture of $slug exists");
/* wiring */
$home = rd("$root/templates/portal/home.php"); $main = rd("$root/etel-id.php");
t(strpos($home, 'EtelID_Role_Apps::for_member( $member, ! empty( $is_admin ) )') !== false, 'Home asks for the role apps with the member and the admin flag');
t(strpos($main, 'class-etelid-role-apps.php') !== false, 'the plugin loads the class');
t(preg_match('/^(?:Ride|Delivery|Driver)/m', '') === 0 && strpos($home, "array( 'driver',   'Driver'") !== false && strpos($home, "array( 'ride',     'Ride'") !== false && strpos($home, "array( 'delivery', 'Delivery'") !== false, 'Ride, Delivery and Driver are still shown to everybody');
t(strpos(rd("$root/includes/class-etelid-admin-panels.php"), "'courier' => 'Courier', 'servicegiver' => 'Service Giver'") !== false, 'the admin can also mark a role app as coming soon');
t(!preg_match('/[^\x00-\x7F]/', rd("$root/includes/class-etelid-role-apps.php")), 'the class is ASCII only');
t(strpos(rd("$root/includes/class-etelid-role-apps.php"), 'wpdb') === false && strpos(rd("$root/includes/class-etelid-role-apps.php"), 'delivery_') === false, 'nothing is read from another system and no personal data is used beyond the role text');
exit($bad ? 1 : 0);
