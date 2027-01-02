<?php
/**
 * (adapted) "Etel Pay asks for my PIN, not the 6-digit code" - the member's own choice (EtelID_2FA::pay_skips_code / set_pay_skip and the service routes
 * authenticate and pay_2fa_mode).
 *
 *   php EtelId/tests/pay_2fa_mode_unit.php
 *
 * Runs the REAL EtelID_Service_API, EtelID_Auth and EtelID_2FA (real TOTP codes) on an in-memory SQLite database (etel_code_harness.php).
 * Only the small helpers around them (rate-limit counters, the log, WordPress functions) are stand-ins.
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
function home_url( $p = '' ) { return 'https://id.etel.et' . $p; }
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
require __DIR__ . '/../includes/class-etelid-sso.php';

function mk( $name, $phone, $pass ) { return etc_member( $name, $phone, array( 'pin_hash' => password_hash( $pass, PASSWORD_BCRYPT, array( 'cost' => 4 ) ) ) ); }
function reset_limits() { $GLOBALS['__counters'] = array(); $GLOBALS['__transients'] = array(); }
function code_of( $r ) { return is_wp_error( $r ) ? $r->get_error_code() : 'ok'; }
function events( $name ) { $n = 0; foreach ( $GLOBALS['__events'] as $e ) if ( $e[1] === $name ) $n++; return $n; }
function svc_auth( $ident, $pass, $more = array() ) { return EtelID_Service_API::authenticate( new WP_REST_Request( array_merge( array( 'identifier' => $ident, 'password' => $pass, 'app' => 'pay' ), $more ) ) ); }
function svc_mode( $ident, $pass, $mode, $more = array() ) { return EtelID_Service_API::pay_2fa_mode( new WP_REST_Request( array_merge( array( 'identifier' => $ident, 'password' => $pass, 'mode' => $mode, 'app' => 'pay' ), $more ) ) ); }
/* turn two-step ON for a member the real way (begin + enable with a real code) and give back a function that makes a fresh valid code */
function enroll( $id ) {
    global $wpdb; $m = $wpdb->get_row( "SELECT * FROM wp_etelid_members WHERE id = $id" );
    $wpdb->pdo->exec( "DELETE FROM wp_etelid_2fa WHERE member_id = $id" );
    $b = EtelID_2FA::begin( $m ); $sec = EtelID_2FA::b32_decode( $b['secret'] ); $step = (int) floor( time() / 30 );
    EtelID_2FA::enable( $m, EtelID_2FA::code_for_step( $sec, $step ) );
    /* a code works once (replay protection), so before each new one the "last used" step is wound back, as if 30 seconds had passed */
    return function () use ( $sec, $id, $wpdb ) { $wpdb->pdo->exec( "UPDATE wp_etelid_2fa SET last_step = 0 WHERE member_id = $id" ); return EtelID_2FA::code_for_step( $sec, (int) floor( time() / 30 ) ); };
}

/* the server sets who is calling from the service key before any route runs: here the default caller is Etel Pay's own key */
$ref = new ReflectionClass( 'EtelID_Service_API' ); $cp = $ref->getProperty( 'caller' ); $cp->setAccessible( true );
$set_caller = function ( $app ) use ( $cp ) { $cp->setValue( null, array( 'app' => $app, 'scopes' => array( 'authenticate' ) ) ); };
$set_caller( 'pay' );


$set_caller = function ( $app ) { $r = new ReflectionClass( 'EtelID_Service_API' ); $p = $r->getProperty( 'caller' ); $p->setAccessible( true ); $p->setValue( null, array( 'app' => $app, 'scopes' => array( 'authenticate' ) ) ); };
$set_caller( 'gebeya' );
$dagi = mk( 'Dagi Test', '0911000001', 'DagiPass#1' );
$GEB = 'https://shop.etel.et/admin.html';
$state = 'abcdefghijklmnopqrstuvwxyz012345';
$m = EtelID_DB::get_member( $dagi );
function code_from( $url ) { return preg_match( '/#etelid_code=([a-f0-9]{64})&etelid_state=/', (string) $url, $x ) ? $x[1] : ''; }
function redeem( $code, $app, $state ) { return EtelID_Service_API::sso_redeem( new WP_REST_Request( array( 'code' => $code, 'app' => $app, 'state' => $state ) ) ); }

/* the live admin sign-in page has no ".html": the server removes it, and the page sends its own address as the return address */
foreach ( array( 'https://ethelmarket.com/delivery/admin-login', 'https://ride.etel.et/admin-login', 'https://delivery.etel.et/admin-login' ) as $bare ) {
    check( "delivery-admin may return to $bare", in_array( $bare, EtelID_SSO::apps()['delivery-admin']['returns'], true ) );
}

/* ETEL AI: its sign-in page only, on both site names (the web server may drop ".html") */
$want = array();
foreach ( array( 'ethelmarket.com', 'www.ethelmarket.com', 'etel.et', 'www.etel.et' ) as $h ) { $want[] = "https://$h/EtelAi/login.html"; $want[] = "https://$h/EtelAi/login"; }
$ai = isset( EtelID_SSO::apps()['etel-ai'] ) ? EtelID_SSO::apps()['etel-ai']['returns'] : array();
check( 'etel-ai is registered with exactly its return addresses', $ai === $want, json_encode( $ai ) );

/* ---- start ---- */
reset_limits();
check( 'not signed in: sent to the EtelID login page, no code made', EtelID_SSO::start_target( null, array( 'app' => 'gebeya', 'return' => $GEB, 'state' => $state ) ) === 'https://id.etel.et/login/' && count( $GLOBALS['__transients'] ) === 0 );
$u = EtelID_SSO::start_target( $m, array( 'app' => 'gebeya', 'return' => $GEB, 'state' => $state ) );
check( 'signed in: sent back to the registered address with the code in the #fragment', is_string( $u ) && strpos( $u, $GEB . '#etelid_code=' ) === 0 && strpos( $u, '?' ) === false, (string) $u );
$code = code_from( $u );
check( 'the code is 64 hex characters and only its hash is stored', strlen( $code ) === 64 && !isset( $GLOBALS['__transients'][ 'etelid_sso_' . $code ] ) && isset( $GLOBALS['__transients'][ 'etelid_sso_' . hash( 'sha256', $code ) ] ) );
foreach ( array( 'https://evil.example/admin.html', $GEB . '?x=1', 'https://shop.etel.et/admin.html.evil.com', '//evil.example', 'javascript:alert(1)', '' ) as $bad ) {
    $r = EtelID_SSO::start_target( $m, array( 'app' => 'gebeya', 'return' => $bad, 'state' => $state ) );
    check( 'return address refused (no open redirect): ' . $bad, code_of( $r ) === 'bad_return', code_of( $r ) );
}
check( 'unknown app refused', code_of( EtelID_SSO::start_target( $m, array( 'app' => 'nope', 'return' => $GEB, 'state' => $state ) ) ) === 'bad_app' );
check( 'short or odd state refused', code_of( EtelID_SSO::start_target( $m, array( 'app' => 'gebeya', 'return' => $GEB, 'state' => 'short' ) ) ) === 'bad_state' && code_of( EtelID_SSO::start_target( $m, array( 'app' => 'gebeya', 'return' => $GEB, 'state' => str_repeat( 'a<', 20 ) ) ) ) === 'bad_state' );

/* ---- redeem ---- */
reset_limits();
$code = code_from( EtelID_SSO::start_target( $m, array( 'app' => 'gebeya', 'return' => $GEB, 'state' => $state ) ) );
$r = redeem( $code, 'gebeya', $state );
check( 'the app swaps the code for the member (same answer shape as sign-in)', is_array( $r ) && $r['ok'] === true && $r['member']['etel_id'] === $m->etel_id && array_key_exists( 'twofa_required', $r ) && !isset( $r['member']['pin_hash'] ), json_encode( $r ) );
check( 'the sign-in is written to the log', events( 'login' ) >= 1 && events( 'sso_issued' ) >= 1 );
check( 'a code works ONCE: the second try is refused', code_of( redeem( $code, 'gebeya', $state ) ) === 'bad_code' );
$c2 = code_from( EtelID_SSO::start_target( $m, array( 'app' => 'gebeya', 'return' => $GEB, 'state' => $state ) ) );
check( 'wrong state refused (and the code is burned)', code_of( redeem( $c2, 'gebeya', 'ZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZ' ) ) === 'bad_code' && code_of( redeem( $c2, 'gebeya', $state ) ) === 'bad_code' );
$c3 = code_from( EtelID_SSO::start_target( $m, array( 'app' => 'gebeya', 'return' => $GEB, 'state' => $state ) ) );
check( 'another app cannot use a Gebeya code', code_of( redeem( $c3, 'ride', $state ) ) === 'bad_code' );
check( 'rubbish codes refused', code_of( redeem( 'abc', 'gebeya', $state ) ) === 'bad_code' && code_of( redeem( str_repeat( 'f', 64 ), 'gebeya', $state ) ) === 'bad_code' && code_of( redeem( '', 'gebeya', $state ) ) === 'bad_code' );
$c4 = code_from( EtelID_SSO::start_target( $m, array( 'app' => 'gebeya', 'return' => $GEB, 'state' => $state ) ) );
$GLOBALS['__transients'][ 'etelid_sso_' . hash( 'sha256', $c4 ) ]['exp'] = time() - 1;
check( 'an old code (over 60 seconds) is refused', code_of( redeem( $c4, 'gebeya', $state ) ) === 'bad_code' );
$c5 = code_from( EtelID_SSO::start_target( $m, array( 'app' => 'gebeya', 'return' => $GEB, 'state' => $state ) ) );
$wpdb->pdo->exec( "UPDATE wp_etelid_members SET status = 'suspended' WHERE id = $dagi" );
check( 'suspended after the code was made: refused at redeem', code_of( redeem( $c5, 'gebeya', $state ) ) === 'suspended' );
check( 'suspended cannot even get a code', code_of( EtelID_SSO::start_target( EtelID_DB::get_member( $dagi ), array( 'app' => 'gebeya', 'return' => $GEB, 'state' => $state ) ) ) === 'suspended' );
$wpdb->pdo->exec( "UPDATE wp_etelid_members SET status = 'active' WHERE id = $dagi" );
EtelID_Security::$limited = true;
check( 'a limited (Ride-only) account cannot hand off to Gebeya', code_of( EtelID_SSO::start_target( EtelID_DB::get_member( $dagi ), array( 'app' => 'gebeya', 'return' => $GEB, 'state' => $state ) ) ) === 'profile_incomplete' );
EtelID_Security::$limited = false;
reset_limits();
$last = '';
for ( $i = 0; $i < 31; $i++ ) { $last = code_of( redeem( 'abc', 'gebeya', $state ) ); }
check( 'guessing is rate limited per IP (429 after 30 a minute)', $last === 'rate_limited', $last );

/* ---- the Delivery admin page uses its own app name ---- */
$DEL = 'https://ethelmarket.com/delivery/admin-login.html';
reset_limits();
$ud = EtelID_SSO::start_target( $m, array( 'app' => 'delivery-admin', 'return' => $DEL, 'state' => $state ) );
check( 'Delivery admin: code made for its registered address', is_string( $ud ) && strpos( $ud, $DEL . '#etelid_code=' ) === 0, (string) $ud );
check( 'Delivery admin: a Gebeya address is refused for it', code_of( EtelID_SSO::start_target( $m, array( 'app' => 'delivery-admin', 'return' => $GEB, 'state' => $state ) ) ) === 'bad_return' );
check( 'Gebeya: a Delivery admin address is refused for it', code_of( EtelID_SSO::start_target( $m, array( 'app' => 'gebeya', 'return' => $DEL, 'state' => $state ) ) ) === 'bad_return' );
$r = redeem( code_from( $ud ), 'delivery-admin', $state );
check( 'Delivery admin: the app swaps the code for the member', is_array( $r ) && $r['ok'] === true && $r['member']['etel_id'] === $m->etel_id );
$ud2 = EtelID_SSO::start_target( $m, array( 'app' => 'delivery-admin', 'return' => $DEL, 'state' => $state ) );
check( 'a Delivery admin code cannot be used as a Gebeya or Ride code', code_of( redeem( code_from( $ud2 ), 'gebeya', $state ) ) === 'bad_code' );
EtelID_Security::$limited = true;
check( 'a limited (Ride-only) account cannot hand off to the Delivery admin page', code_of( EtelID_SSO::start_target( EtelID_DB::get_member( $dagi ), array( 'app' => 'delivery-admin', 'return' => $DEL, 'state' => $state ) ) ) === 'profile_incomplete' );
EtelID_Security::$limited = false;

/* Etel Pay: its own app name, its own return addresses */
$PAY = 'https://ethelmarket.com/Etel.Pay/wallet/login.html';
$up = EtelID_SSO::start_target( $m, array( 'app' => 'etelpay', 'return' => $PAY, 'state' => $state ) );
check( 'Etel Pay: its registered sign-in page gets a code', is_string( $up ) && strpos( $up, '#etelid_code=' ) !== false && strpos( $up, $PAY ) === 0 );
check( 'Etel Pay: the short address pay.etel.et is registered too', is_string( EtelID_SSO::start_target( $m, array( 'app' => 'etelpay', 'return' => 'https://pay.etel.et/wallet/login.html', 'state' => $state ) ) ) );
check( 'Etel Pay: a Delivery or Gebeya address is refused for it', code_of( EtelID_SSO::start_target( $m, array( 'app' => 'etelpay', 'return' => $DEL, 'state' => $state ) ) ) === 'bad_return' && code_of( EtelID_SSO::start_target( $m, array( 'app' => 'etelpay', 'return' => $GEB, 'state' => $state ) ) ) === 'bad_return' );
check( 'Etel Pay: another path on the same site is refused', code_of( EtelID_SSO::start_target( $m, array( 'app' => 'etelpay', 'return' => 'https://ethelmarket.com/Etel.Pay/wallet/send.html', 'state' => $state ) ) ) === 'bad_return' );
$r = redeem( code_from( $up ), 'etelpay', $state );
check( 'Etel Pay: the code gives back the member once', ! is_wp_error( $r ) && code_of( redeem( code_from( $up ), 'etelpay', $state ) ) === 'bad_code' );
$up2 = EtelID_SSO::start_target( $m, array( 'app' => 'etelpay', 'return' => $PAY, 'state' => $state ) );
check( 'Etel Pay: a Pay code cannot be used as a Delivery or Gebeya code', code_of( redeem( code_from( $up2 ), 'delivery-admin', $state ) ) === 'bad_code' );
$up3 = EtelID_SSO::start_target( $m, array( 'app' => 'etelpay', 'return' => $PAY, 'state' => $state ) );
check( 'Etel Pay: a wrong secret is refused', code_of( redeem( code_from( $up3 ), 'etelpay', 'not-the-secret' ) ) === 'bad_code' );
EtelID_Security::$limited = true;
check( 'Etel Pay: a limited (Ride-only) account cannot hand off to Pay', code_of( EtelID_SSO::start_target( EtelID_DB::get_member( $dagi ), array( 'app' => 'etelpay', 'return' => $PAY, 'state' => $state ) ) ) === 'profile_incomplete' );
EtelID_Security::$limited = false;

/* ---- registration: a new Etel-ID goes back, signed in, to the Delivery "Work with ETEL" page ---- */
reset_limits();
$JOIN = 'https://delivery.etel.et/delivery/apply';
$uj = EtelID_SSO::start_target( $m, array( 'app' => 'delivery-join', 'return' => $JOIN, 'state' => $state ) );
check( 'join: the apply page (no ".html") gets a code', is_string( $uj ) && strpos( $uj, $JOIN . '#etelid_code=' ) === 0, is_string( $uj ) ? $uj : code_of( $uj ) );
check( 'join: sell.etel.et/apply is registered too', in_array( 'https://sell.etel.et/apply', EtelID_SSO::apps()['delivery-join']['returns'], true ) );
$r = redeem( code_from( $uj ), 'delivery-join', $state );
check( 'join: the code gives back the member once', ! is_wp_error( $r ) && code_of( redeem( code_from( $uj ), 'delivery-join', $state ) ) === 'bad_code' );
$uj2 = EtelID_SSO::start_target( $m, array( 'app' => 'delivery-join', 'return' => $JOIN, 'state' => $state ) );
check( 'join: its code is no good for the admin page', code_of( redeem( code_from( $uj2 ), 'delivery-admin', $state ) ) === 'bad_code' );
EtelID_Security::$limited = true;
$bad = EtelID_SSO::start_target( EtelID_DB::get_member( $dagi ), array( 'app' => 'delivery-join', 'return' => $JOIN, 'state' => $state ) );
check( 'join: a refusal goes back to the form with its reason and no code', $bad === $JOIN . '#etelid_error=profile_incomplete&etelid_state=' . $state, is_string( $bad ) ? $bad : code_of( $bad ) );
check( 'join: a refusal never goes to an unregistered address', code_of( EtelID_SSO::start_target( EtelID_DB::get_member( $dagi ), array( 'app' => 'delivery-join', 'return' => 'https://evil.example/apply', 'state' => $state ) ) ) === 'bad_return' );
EtelID_Security::$limited = false;

/* ---- wiring ---- */
/* Etel Madeya admin: its own app name, only the admin pages */
$MAD = 'https://ethelmarket.com/EtelMadeya/admin/index.php';
$um = EtelID_SSO::start_target( $m, array( 'app' => 'madeya-admin', 'return' => $MAD, 'state' => $state ) );
check( 'Madeya admin: its registered page gets a code', is_string( $um ) && strpos( $um, $MAD . '#etelid_code=' ) === 0, (string) $um );
check( 'Madeya admin: the short address gas.etel.et/admin/ is registered too', is_string( EtelID_SSO::start_target( $m, array( 'app' => 'madeya-admin', 'return' => 'https://gas.etel.et/admin/', 'state' => $state ) ) ) );
check( 'Madeya admin: the controller page is refused', code_of( EtelID_SSO::start_target( $m, array( 'app' => 'madeya-admin', 'return' => 'https://ethelmarket.com/EtelMadeya/controller.php', 'state' => $state ) ) ) === 'bad_return' );
check( 'Madeya admin: a Delivery or Pay address is refused for it', code_of( EtelID_SSO::start_target( $m, array( 'app' => 'madeya-admin', 'return' => $DEL, 'state' => $state ) ) ) === 'bad_return' && code_of( EtelID_SSO::start_target( $m, array( 'app' => 'madeya-admin', 'return' => $PAY, 'state' => $state ) ) ) === 'bad_return' );
$r = redeem( code_from( $um ), 'madeya-admin', $state );
check( 'Madeya admin: the code gives back the member once', ! is_wp_error( $r ) && code_of( redeem( code_from( $um ), 'madeya-admin', $state ) ) === 'bad_code' );
$um2 = EtelID_SSO::start_target( $m, array( 'app' => 'madeya-admin', 'return' => $MAD, 'state' => $state ) );
check( 'Madeya admin: its code cannot be used as a Delivery admin code', code_of( redeem( code_from( $um2 ), 'delivery-admin', $state ) ) === 'bad_code' );
EtelID_Security::$limited = true;
check( 'Madeya admin: a limited (Ride-only) account cannot hand off', code_of( EtelID_SSO::start_target( EtelID_DB::get_member( $dagi ), array( 'app' => 'madeya-admin', 'return' => $MAD, 'state' => $state ) ) ) === 'profile_incomplete' );
EtelID_Security::$limited = false;

$svc = file_get_contents( __DIR__ . '/../includes/class-etelid-service-api.php' );
check( 'sso_redeem is a service route and uses the authenticate key scope', strpos( $svc, "'sso_redeem'          => 'sso_redeem'" ) !== false && strpos( $svc, "'sso_redeem' => 'authenticate'" ) !== false );
$ss = file_get_contents( __DIR__ . '/../includes/class-etelid-sso.php' );
check( 'sso file is ASCII only and under 30KB', !preg_match( '/[^\x00-\x7F]/', $ss ) && strlen( $ss ) < 30000 );
check( 'start sends no-referrer and never takes the return address on trust', strpos( $ss, 'Referrer-Policy: no-referrer' ) !== false && strpos( $ss, 'in_array( (string) $return' ) !== false );
check( 'plugin loads the sso class', strpos( file_get_contents( __DIR__ . '/../etel-id.php' ), 'class-etelid-sso.php' ) !== false );
check( 'the staff two-step rule is part of the hand-off rules', strpos( $ss, 'required_for' ) !== false );
etc_done();
