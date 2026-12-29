<?php
// Staff roles + demo team: the pure rules, the access decision (WordPress and the database faked), and the wiring (source checks).   php EtelId/tests/staff_unit.php
define( 'ABSPATH', '/tmp/x/' );
$GLOBALS['opts'] = array( 'etelid_staff_db_version' => '1.0' );
function get_option( $k, $d = false ) { return isset( $GLOBALS['opts'][ $k ] ) ? $GLOBALS['opts'][ $k ] : $d; }
function update_option( $k, $v ) { $GLOBALS['opts'][ $k ] = $v; }
function wp_json_encode( $v ) { return json_encode( $v ); }
class FakeDB { public $prefix = 'wp_'; public $rows = array(); public $roles = array();
  function prepare( $q, $a = null ) { return array( $q, $a ); }
  function get_row( $p ) { return isset( $this->rows[ $p[1] ] ) ? $this->rows[ $p[1] ] : null; }
  function get_var( $p ) { return isset( $this->roles[ $p[1] ] ) ? json_encode( $this->roles[ $p[1] ] ) : null; } }
$wpdb = new FakeDB();
class EtelID_Auth { static $admin = false; static function is_site_admin( $m ) { return self::$admin; } }
class EtelID_2FA { static $on = true; static function admin_required() { return true; } static function is_enabled( $id ) { return self::$on; } }
require dirname( __DIR__ ) . '/includes/class-etelid-staff.php';
$fail = 0;
$t = function ( $name, $got, $want ) use ( &$fail ) { if ( $got === $want ) { echo "  PASS  $name\n"; } else { echo "  FAIL  $name: got " . var_export( $got, true ) . ", wanted " . var_export( $want, true ) . "\n"; $fail++; } };
$S = 'EtelID_Staff';

// ---- the action map ----
$t( 'issue needs members.issue', $S::action_cap( 'etelid_console_issue' ), 'members.issue' );
$t( 'an action NOT in the map is Super Admin only', $S::action_cap( 'etelid_panel_members_delete' ), 'owner.only' );
$t( 'a made-up new action is closed by default', $S::action_cap( 'etelid_panel_brand_new_thing' ), 'owner.only' );
foreach ( array( 'etelid_staff_overview', 'etelid_staff_add', 'etelid_staff_test', 'etelid_staff_demo_end', 'etelid_staff_demo_create', 'etelid_panel_pages_save', 'etelid_panel_branding_save', 'etelid_panel_company_roles_set', 'etelid_panel_reset_2fa', 'etelid_console_settings_save', 'etelid_console_2fa_set' ) as $a ) $t( "$a is Super Admin only", $S::action_cap( $a ), 'owner.only' );
$t( 'staff unfreeze of a member card needs biometric.manage', $S::action_cap( 'etelid_panel_biometric_nfc_unfreeze' ), 'biometric.manage' );
$all = $S::all_caps();
foreach ( $S::action_map() as $a => $c ) $t( "map: $a uses a known capability", isset( $all[ $c ] ), true );

// ---- ready-made roles ----
$roles = $S::standard_roles();
foreach ( array( 'NFC / Biometric Officer' => true, 'Support Agent' => false, 'Registrar' => false, 'Security Auditor' => false, 'Card Printing Officer' => false ) as $rn => $may ) $t( "$rn " . ( $may ? 'may' : 'may not' ) . ' unfreeze a member card (biometric.manage)', in_array( 'biometric.manage', $roles[ $rn ][1], true ), $may );
$t( 'seven ready-made roles', count( $roles ), 7 );
foreach ( $roles as $n => $r ) { $bad = array_diff( $r[1], array_keys( $all ) ); $t( "role $n holds only known capabilities", $bad, array() ); $t( "role $n never holds owner.only", in_array( 'owner.only', $r[1], true ), false ); }
$t( 'Security Auditor and Reporting User cannot change anything', array_filter( array_merge( $roles['Security Auditor'][1], $roles['Reporting User'][1] ), function ( $c ) { return preg_match( '/manage|issue|review|reset/', $c ); } ), array() );

// ---- the pure decision ----
$t( 'no staff row = no', $S::decide( false, true, false, true, array( 'members.view' ), 'members.view' ), false );
$t( 'inactive = no', $S::decide( true, false, false, true, array( 'members.view' ), 'members.view' ), false );
$t( 'role with the capability = yes', $S::decide( true, true, false, false, array( 'members.view' ), 'members.view' ), true );
$t( 'role without it = no', $S::decide( true, true, false, false, array( 'members.view' ), 'members.issue' ), false );
$t( 'owner.only is never granted to staff', $S::decide( true, true, false, true, array( 'owner.only' ), 'owner.only' ), false );
$t( 'demo while Test period OFF = no', $S::decide( true, true, true, false, array( 'members.view' ), 'members.view' ), false );
$t( 'demo while Test period ON = yes (view)', $S::decide( true, true, true, true, array( 'members.view' ), 'members.view' ), true );
foreach ( array( 'password.reset', 'kyc.review', 'members.manage', 'biometric.manage' ) as $c ) $t( "demo never holds $c even when its role does", $S::decide( true, true, true, true, array( $c ), $c ), false );
$t( 'a real staff member with that cap can', $S::decide( true, true, false, true, array( 'password.reset' ), 'password.reset' ), true );

// ---- demo helpers ----
$t( 'demo phone 1', $S::demo_phone( 1 ), '0900200001' );
$t( 'demo phone 12', $S::demo_phone( 12 ), '0900200012' );
$p1 = $S::make_password(); $p2 = $S::make_password();
$t( 'password is 16 characters, no look-alikes', (bool) preg_match( '/^[A-HJ-NP-Za-km-z2-9]{16}$/', $p1 ), true );
$t( 'two passwords differ', $p1 !== $p2, true );
$t( 'refusal text only for a demo account with the test period OFF', array( $S::refusal_text( true, false ) !== '', $S::refusal_text( true, true ), $S::refusal_text( false, false ) ), array( true, '', '' ) );

// ---- the access decision with the database and WordPress faked ----
$m = (object) array( 'id' => 7, 'etel_id' => 'EG-2026-00007' );
$wpdb->roles['Registrar'] = array( 'members.view', 'members.issue', 'password.reset' );
$wpdb->rows[7] = (object) array( 'member_id' => 7, 'staff_role' => 'Registrar', 'is_demo' => 0, 'active' => 1 );
EtelID_Auth::$admin = true;
$t( 'Super Admin may run any action, even unknown ones', $S::can( $m, 'etelid_whatever' ), true );
EtelID_Auth::$admin = false; $S::forget_cache();
$t( 'staff may do what the role holds', $S::can( $m, 'etelid_console_issue' ), true );
$t( 'staff may NOT do what it lacks', $S::can( $m, 'etelid_panel_members_update' ), false );
$t( 'staff may NOT do a Super Admin only action', $S::can( $m, 'etelid_panel_members_delete' ), false );
$t( 'staff may NOT reach the Staff page actions', $S::can( $m, 'etelid_staff_add' ), false );
EtelID_2FA::$on = false;
$t( 'real staff without two-step is refused', $S::can( $m, 'etelid_console_issue' ), false );
EtelID_2FA::$on = true;
$wpdb->rows[8] = (object) array( 'member_id' => 8, 'staff_role' => 'Registrar', 'is_demo' => 1, 'active' => 1 );
$d = (object) array( 'id' => 8, 'etel_id' => 'EG-2026-00008' ); $S::forget_cache(); EtelID_2FA::$on = false;
$t( 'demo is refused while the Test period is OFF', $S::can( $d, 'etelid_console_issue' ), false );
$t( 'demo is blocked from sign-in while OFF', $S::demo_blocked( $d ), true );
$t( 'sign-in refusal text is shown to a demo account while OFF', $S::login_refusal( $d ) !== '', true );
$t( 'a normal staff member is never blocked by the Test period', $S::demo_blocked( $m ), false );
update_option( 'etelid_demo_test_period', 1 );
$t( 'demo may issue while the Test period is ON (two-step not needed)', $S::can( $d, 'etelid_console_issue' ), true );
$t( 'demo still cannot reset a password while ON', $S::can( $d, 'etelid_panel_reset_password' ), false );
$t( 'demo is not blocked from sign-in while ON', $S::demo_blocked( $d ), false );
update_option( 'etelid_demo_test_period', 0 );
$t( 'caps_for a demo account is empty while OFF', $S::caps_for( $d ), array() );
$t( 'a member with no staff row has no capabilities', $S::caps_for( (object) array( 'id' => 99 ) ), array() );
// ---- who may open /console/ (the redirect bug: staff were sent back to the portal) ----
$t( 'console: nobody signed in = no', $S::console_access( null ), false );
$t( 'console: a plain member = no', $S::console_access( (object) array( 'id' => 99 ) ), false );
EtelID_2FA::$on = true; $S::forget_cache();
$t( 'console: staff with a role = yes', $S::console_access( $m ), true );
EtelID_2FA::$on = false; $S::forget_cache();
$t( 'console: real staff without two-step = no', $S::console_access( $m ), false );
$t( 'console: demo while Test period OFF = no', $S::console_access( $d ), false );
update_option( 'etelid_demo_test_period', 1 );
$t( 'console: demo while Test period ON = yes', $S::console_access( $d ), true );
update_option( 'etelid_demo_test_period', 0 );
EtelID_Auth::$admin = true;
$t( 'console: Super Admin = yes', $S::console_access( (object) array( 'id' => 1 ) ), true );
EtelID_Auth::$admin = false;

// ---- wiring (source checks) ----
$root = dirname( __DIR__ );
$src = function ( $f ) use ( $root ) { return file_get_contents( $root . '/' . $f ); };
foreach ( array( 'includes/class-etelid-console-api.php', 'includes/class-etelid-admin-panels.php' ) as $f ) {
    $s = $src( $f );
    $t( "$f: the guard asks EtelID_Staff::can for the action", strpos( $s, 'EtelID_Staff::can( $member, $action )' ) !== false, true );
    $t( "$f: the old all-admin check is gone from the guard", strpos( $s, "! EtelID_Auth::is_site_admin( \$member ) ) {\n            wp_send_json_error( array( 'message' => 'Not authorized.'" ), false );
}
$t( 'login refuses a demo account while OFF', strpos( $src( 'includes/class-etelid-auth.php' ), 'EtelID_Staff::login_refusal' ) !== false, true );
$t( 'an open session is cut at once while OFF', strpos( $src( 'includes/class-etelid-auth.php' ), 'EtelID_Staff::demo_blocked( $found )' ) !== false, true );
$t( 'the Service API never finds a demo account', strpos( $src( 'includes/class-etelid-service-api.php' ), 'EtelID_Staff::is_demo_member( $m )' ) !== false, true );
$api = $src( 'includes/class-etelid-staff-api.php' );
$t( 'every Staff page action needs the Super Admin and refuses a demo account', substr_count( $api, 'private static function guard()' ) === 1 && strpos( $api, '! EtelID_Auth::is_site_admin( $member ) || EtelID_Staff::is_demo_member( $member )' ) !== false, true );
preg_match_all( "/'(etelid_staff_[a-z_]+)'\s*=>/", $api, $mm ); $fns = array(); preg_match_all( '/public static function ([a-z_]+)\(\)/', $api, $fm );
$t( 'nine Staff page actions', count( $mm[1] ), 9 );
foreach ( $fm[1] as $f ) if ( $f !== 'init' ) $t( "Staff API $f calls guard()", (bool) preg_match( '/function ' . $f . '\(\) \{\s*\$admin = self::guard\(\);/', $api ), true );
$t( 'passwords are never logged', preg_match( '/(audit|log)\([^;]*\$pw/', $api ), 0 );
$t( 'the console page opens for Super Admin or staff with a capability', strpos( $src( 'templates/admin-console.php' ), 'EtelID_Staff::console_access( $member )' ) !== false, true );
$rw = $src( 'includes/class-etelid-rewrite.php' ); $cs = strpos( $rw, "case 'console':" ); $ce = strpos( $rw, "case 'profile':" ); $route = substr( $rw, $cs, $ce - $cs );
$t( 'the /console/ route lets staff in (not Super Admin only)', strpos( $route, 'EtelID_Staff::console_access( $viewer )' ) !== false && strpos( $route, 'is_site_admin' ) === false, true );
$t( 'the portal shows a Console button to staff (since A1: on the Admin tools page and the Home row)', strpos( $src( 'templates/portal/admin.php' ), 'EtelID_Staff::console_access( $member )' ) !== false && strpos( $src( 'templates/portal/home.php' ), 'EtelID_Staff::console_access( $member )' ) !== false, true );
$t( 'the print page opens for staff who may print', strpos( $src( 'includes/class-etelid-rewrite.php' ), "can_cap( \$viewer, 'cards.print' )" ) !== false, true );
foreach ( array( 'includes/class-etelid-staff.php', 'includes/class-etelid-staff-api.php', 'public/js/etelid-console-staff.js' ) as $f ) {
    $t( "$f is under 30KB", filesize( $root . '/' . $f ) < 30720, true );
}
foreach ( array( 'includes/class-etelid-staff.php', 'includes/class-etelid-staff-api.php' ) as $f ) $t( "$f is ASCII only", preg_match( '/[^\x00-\x7F]/', $src( $f ) ), 0 );
echo $fail ? "FAILED: $fail\n" : "ALL PASS\n"; exit( $fail ? 1 : 0 );
