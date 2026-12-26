<?php
/**
 * The ETEL app signs its Etel-ID tile in by itself: it swaps its own EtelID session for a one-time code, and the WebView
 * opens that code so EtelID sets its OWN cookie. Also: sign-out in the app ends both.
 *
 *   php EtelId/tests/app_handoff_unit.php
 *
 * Runs the REAL EtelID_App_Handoff and EtelID_Auth on an in-memory SQLite database (etel_code_harness.php).
 */
require __DIR__ . '/etel_code_harness.php';

$GLOBALS['__counters'] = array(); $GLOBALS['__transients'] = array(); $GLOBALS['__events'] = array();
class EtelID_Security {
    static $limited = false;
    static function get_ip() { return '10.0.0.9'; }
    static function rate_limit( $k, $max, $win ) { $c = &$GLOBALS['__counters']; $c[ 'rl_' . $k ] = ( isset( $c[ 'rl_' . $k ] ) ? $c[ 'rl_' . $k ] : 0 ) + 1; return $c[ 'rl_' . $k ] <= $max; }
    static function fail_blocked( $k, $max, $win ) { return ( isset( $GLOBALS['__counters'][ 'f_' . $k ] ) ? $GLOBALS['__counters'][ 'f_' . $k ] : 0 ) >= $max; }
    static function fail_hit( $k, $win ) { $GLOBALS['__counters'][ 'f_' . $k ] = ( isset( $GLOBALS['__counters'][ 'f_' . $k ] ) ? $GLOBALS['__counters'][ 'f_' . $k ] : 0 ) + 1; }
    static function fail_clear( $k ) { unset( $GLOBALS['__counters'][ 'f_' . $k ] ); }
    static function member_is_limited( $m ) { return self::$limited; }
    static function member_missing_items( $m ) { return array(); }
}
class EtelID_DB {
    static function t_members() { return 'wp_etelid_members'; }
    static function t_companies() { return 'wp_etelid_companies'; }
    static function get_by_etel_id( $id ) { global $wpdb; return $wpdb->get_row( $wpdb->prepare( 'SELECT * FROM wp_etelid_members WHERE etel_id = %s', $id ) ); }
    static function find_by_phone( $p ) {
        global $wpdb; $d = preg_replace( '/[^0-9]/', '', $p ); if ( strlen( $d ) < 9 ) return null;
        return $wpdb->get_row( $wpdb->prepare( "SELECT * FROM wp_etelid_members WHERE RIGHT(REPLACE(REPLACE(REPLACE(phone,' ',''),'-',''),'+',''), 9) = %s LIMIT 1", substr( $d, -9 ) ) );
    }
    static function log( $mid, $eid, $event, $detail = '' ) { $GLOBALS['__events'][] = array( (int) $mid, $event, $detail ); }
    static function get_member( $id ) { global $wpdb; return $wpdb->get_row( $wpdb->prepare( 'SELECT * FROM wp_etelid_members WHERE id = %d', $id ) ); }
    static function log_kyc_access( $mid, $why ) {}
    static function update_member( $id, $data ) {}
}
class WP_REST_Request { private $p; function __construct( $p ) { $this->p = $p; } function get_param( $k ) { return isset( $this->p[ $k ] ) ? $this->p[ $k ] : null; } }
function sanitize_text_field( $s ) { return trim( strip_tags( (string) $s ) ); }
function sanitize_key( $s ) { return strtolower( preg_replace( '/[^a-z0-9_\-]/i', '', (string) $s ) ); }
function rest_ensure_response( $x ) { return $x; }
function get_transient( $k ) { return isset( $GLOBALS['__transients'][ $k ] ) ? $GLOBALS['__transients'][ $k ] : false; }
function set_transient( $k, $v, $t = 0 ) { $GLOBALS['__transients'][ $k ] = $v; return true; }
function delete_transient( $k ) { unset( $GLOBALS['__transients'][ $k ] ); return true; }
function home_url( $p = '' ) { return 'https://ethelmarket.com/EtelId' . $p; }
function untrailingslashit( $s ) { return rtrim( $s, '/' ); }
function wp_unslash( $x ) { return $x; }
function wp_json_encode( $v ) { return json_encode( $v ); }
function esc_sql( $s ) { return str_replace( "'", "''", (string) $s ); }
function is_ssl() { return true; }
define( 'DAY_IN_SECONDS', 86400 ); define( 'COOKIEPATH', '/' ); define( 'COOKIE_DOMAIN', '' );
ob_start();

/* the harness $wpdb has no update(): add it, and the tables the real classes read */
class Wpdb2 extends FakeWpdb {
    public function update( $table, $data, $where ) {
        $set = array(); foreach ( $data as $k => $v ) $set[] = "$k = " . ( $v === null ? 'NULL' : $this->pdo->quote( (string) $v ) );
        $c = array(); foreach ( $where as $k => $v ) $c[] = "$k = " . $this->pdo->quote( (string) $v );
        return $this->pdo->exec( "UPDATE $table SET " . implode( ', ', $set ) . ' WHERE ' . implode( ' AND ', $c ) );
    }
}
$GLOBALS['wpdb'] = new Wpdb2(); $wpdb = $GLOBALS['wpdb'];
$wpdb->pdo->exec( "CREATE TABLE wp_etelid_2fa (member_id INTEGER PRIMARY KEY, secret_enc TEXT NOT NULL, enabled INT NOT NULL DEFAULT 0, backup_codes TEXT NULL, last_step INT NOT NULL DEFAULT 0, created_at TEXT NULL, enabled_at TEXT NULL, pay_skip INT NOT NULL DEFAULT 0)" );
$wpdb->pdo->exec( "CREATE TABLE wp_etelid_companies (id INTEGER PRIMARY KEY AUTOINCREMENT, member_id INT, active INT DEFAULT 1, role_at VARCHAR(40) DEFAULT '')" );
$wpdb->pdo->exec( "CREATE TABLE wp_etelid_sessions (id INTEGER PRIMARY KEY AUTOINCREMENT, member_id INT NOT NULL, token VARCHAR(64) NOT NULL, ip VARCHAR(45) NOT NULL DEFAULT '', ua VARCHAR(255) NOT NULL DEFAULT '', created_at TEXT, expires_at TEXT)" );
$GLOBALS['__opts']['etelid_2fa_db_version'] = '1.1';   // the table exists: skip dbDelta

require __DIR__ . '/../includes/class-etelid-code.php';
require __DIR__ . '/../includes/class-etelid-auth.php';
require __DIR__ . '/../includes/class-etelid-2fa.php';
require __DIR__ . '/../includes/class-etelid-service-api.php';
$file = __DIR__ . '/../includes/class-etelid-app-handoff.php';
if ( ! file_exists( $file ) ) { echo "FAIL: includes/class-etelid-app-handoff.php does not exist\n"; exit( 1 ); }
require $file;
require __DIR__ . '/../includes/class-etelid-official.php';

$pass = 0; $fail = 0;
function ok( $name, $cond ) { global $pass, $fail; if ( $cond ) $pass++; else { $fail++; echo "FAIL: $name\n"; } }
function rows() { global $wpdb; return (int) $wpdb->pdo->query( 'SELECT COUNT(*) FROM wp_etelid_sessions' )->fetchColumn(); }
function fresh() { $GLOBALS['__transients'] = array(); unset( $_COOKIE['etelid_session'] ); }
$app = array( 'HTTP_SEC_FETCH_SITE' => 'none' );          /* what a WebView sends for a page the app itself opens */
$portal = 'https://ethelmarket.com/EtelId/portal/';
$mk = function ( $name, $phone ) { return etc_member( $name, $phone, array( 'pin_hash' => password_hash( 'x', PASSWORD_BCRYPT, array( 'cost' => 4 ) ) ) ); };
$a = $mk( 'Person A', '0911000001' ); $b = $mk( 'Person B', '0911000002' );

fresh();
$tokA = EtelID_Auth::create_session( $a );
$code = EtelID_App_Handoff::issue( $tokA );
ok( 'a signed-in app gets a code', is_string( $code ) && preg_match( '/^[a-f0-9]{64}$/', $code ) );
ok( 'the code is not the session key, and only its hash is stored', $code !== $tokA && false === strpos( json_encode( array_keys( $GLOBALS['__transients'] ) ), $code ) && false === strpos( json_encode( $GLOBALS['__transients'] ), $tokA ) );
ok( 'a wrong or empty key gets nothing', is_wp_error( EtelID_App_Handoff::issue( str_repeat( 'a', 64 ) ) ) && is_wp_error( EtelID_App_Handoff::issue( '' ) ) );

$before = rows();
ok( 'opening the code goes to the portal', EtelID_App_Handoff::open_target( $code, $app ) === $portal );
ok( 'and makes one new session for the web page', rows() === $before + 1 );
$before = rows(); EtelID_App_Handoff::open_target( $code, $app );
ok( 'a code works once', rows() === $before );

fresh(); $code = EtelID_App_Handoff::issue( $tokA );
$before = rows();
EtelID_App_Handoff::open_target( $code, array( 'HTTP_SEC_FETCH_SITE' => 'cross-site' ) );
ok( 'a form on another website cannot sign a browser in', rows() === $before );
fresh(); $code = EtelID_App_Handoff::issue( $tokA );
EtelID_App_Handoff::open_target( $code, array( 'HTTP_SEC_FETCH_SITE' => 'same-origin' ) );
ok( 'nor a form on the same website', rows() === $before );
fresh(); $code = EtelID_App_Handoff::issue( $tokA );
EtelID_App_Handoff::open_target( $code, array( 'HTTP_ORIGIN' => 'https://evil.example' ) );
ok( 'an old browser with a page origin is refused too', rows() === $before );
fresh(); $code = EtelID_App_Handoff::issue( $tokA );
EtelID_App_Handoff::open_target( $code, array() );
ok( 'an old WebView without these headers still works', rows() === $before + 1 );

fresh(); $code = EtelID_App_Handoff::issue( $tokA );
$GLOBALS['__transients'] = array_map( function ( $v ) { $v['exp'] = time() - 1; return $v; }, $GLOBALS['__transients'] );
$before = rows(); EtelID_App_Handoff::open_target( $code, $app );
ok( 'an old code (over 60 seconds) is refused', rows() === $before );

/* a phone that still has person B signed in on the web, and person A in the app */
fresh(); $tokB = EtelID_Auth::create_session( $b ); $code = EtelID_App_Handoff::issue( $tokA );
$_COOKIE['etelid_session'] = $tokB;
EtelID_App_Handoff::open_target( $code, $app );
ok( 'the other person is signed out of the page first', null === EtelID_Auth::member_from_token( $tokB ) );
/* already signed in as the same person: no pile of sessions */
fresh(); $code = EtelID_App_Handoff::issue( $tokA ); $_COOKIE['etelid_session'] = EtelID_Auth::create_session( $a ); $before = rows();
EtelID_App_Handoff::open_target( $code, $app );
ok( 'already signed in: no new session', rows() === $before );

/* the app signs out between asking and opening */
fresh(); $code = EtelID_App_Handoff::issue( $tokA ); EtelID_App_Handoff::end( $tokA ); $before = rows();
EtelID_App_Handoff::open_target( $code, $app );
ok( 'a code of an ended session is refused', rows() === $before );

fresh(); $tokA = EtelID_Auth::create_session( $a ); $web = EtelID_Auth::create_session( $a ); $other = EtelID_Auth::create_session( $b );
$_COOKIE['etelid_session'] = $web;
EtelID_App_Handoff::end( $tokA );
ok( 'sign-out ends the app session and the web page session', null === EtelID_Auth::member_from_token( $tokA ) && null === EtelID_Auth::member_from_token( $web ) );
ok( 'and nothing else', null !== EtelID_Auth::member_from_token( $other ) );

fresh(); $tokA = EtelID_Auth::create_session( $a );
$wpdb->pdo->exec( "UPDATE wp_etelid_members SET status = 'suspended' WHERE id = $a" );
ok( 'a suspended account gets no code', is_wp_error( EtelID_App_Handoff::issue( $tokA ) ) );

/* the live site: id.etel.et is the official address, so the cookie must be made there (a cookie of ethelmarket.com is not sent to it) */
$addr = method_exists( 'EtelID_App_Handoff', 'open_address' ) ? array( 'EtelID_App_Handoff', 'open_address' ) : function () { return ''; };
ok( 'switch off: the code is opened on this site', call_user_func( $addr ) === 'https://ethelmarket.com/EtelId/wp-json/etelid/v1/app/open' );
$GLOBALS['__opts']['etelid_official_id_host'] = 1;
ok( 'switch on: the code is opened on id.etel.et', call_user_func( $addr ) === 'https://id.etel.et/wp-json/etelid/v1/app/open' );
$wpdb->pdo->exec( "UPDATE wp_etelid_members SET status = 'active' WHERE id = $a" );
fresh(); $code = EtelID_App_Handoff::issue( EtelID_Auth::create_session( $a ) );
ok( 'and the portal is the one on id.etel.et', EtelID_App_Handoff::open_target( (string) $code, $app ) === 'https://id.etel.et/portal/' );

$main = file_get_contents( __DIR__ . '/../etel-id.php' );
ok( 'the plugin loads the file', false !== strpos( $main, "'includes/class-etelid-app-handoff.php'" ) );
$src = file_get_contents( $file );
ok( 'all three routes are POST only', 3 === substr_count( $src, "'methods' => 'POST'" ) && false === strpos( $src, "'GET'" ) );

echo "app_handoff: $pass passed, $fail failed\n";
exit( $fail ? 1 : 0 );
