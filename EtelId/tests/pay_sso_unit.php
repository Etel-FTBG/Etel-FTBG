<?php
/**
 * Etel Pay hand-off sign-in (Etel.Pay/wallet/api/etelid_sso.php): the REAL etelid_sso_redeem + ep_etelid_finish_login
 * over real HTTP to a stand-in EtelID, with an in-memory SQLite wallet database.
 *   php EtelId/tests/pay_sso_unit.php
 */
if ( ! function_exists( 'curl_init' ) || ! in_array( 'sqlite', PDO::getAvailableDrivers(), true ) ) { echo "SKIP: curl or pdo_sqlite is missing\n"; exit( 0 ); }
define( 'EP_TBL_SESSIONS', 'T_ep_sessions' ); define( 'EP_TBL_USERS', 'T_ep_users' ); define( 'EP_SESSION_TTL', 604800 );
$fails = 0;
function check( $name, $cond ) { global $fails; echo ( $cond ? '  PASS  ' : '  FAIL  ' ) . $name . "\n"; if ( ! $cond ) $fails++; }
class EpErr extends Exception {}
function ep_err( $m, $c = 400 ) { throw new EpErr( $m, $c ); }
$tmp = sys_get_temp_dir() . '/etel_pay_sso_' . getmypid(); @mkdir( $tmp, 0700, true );
$key = 'test-service-key-0123456789abcdef0123456789';
file_put_contents( $tmp . '/router.php', '<?php
$path = parse_url( $_SERVER["REQUEST_URI"], PHP_URL_PATH );
$hdr = isset( $_SERVER["HTTP_X_ETEL_SERVICE_KEY"] ) ? $_SERVER["HTTP_X_ETEL_SERVICE_KEY"] : "";
$in = json_decode( file_get_contents( "php://input" ), true );
file_put_contents( ' . var_export( $tmp . '/calls.log', true ) . ', json_encode( $in ) . "\n", FILE_APPEND );
header( "Content-Type: application/json" );
if ( $hdr !== ' . var_export( $key, true ) . ' || $path !== "/etelid/v1/service/sso_redeem" ) { http_response_code( 403 ); echo json_encode( array( "code" => "forbidden" ) ); return; }
$c = isset( $in["code"] ) ? $in["code"] : "";
if ( $in["app"] !== "etelpay" || $in["state"] !== "STATE1" ) { http_response_code( 401 ); echo json_encode( array( "code" => "bad_code", "message" => "Invalid or expired code." ) ); return; }
$who = array( str_repeat( "a", 64 ) => array( "phone" => "+251911000001", "full_name" => "Old Wallet" ),
              str_repeat( "b", 64 ) => array( "phone" => "0922000002", "full_name" => "New Person" ),
              str_repeat( "c", 64 ) => array( "phone" => "+251933000003", "full_name" => "Limited", "profile_limited" => true ),
              str_repeat( "d", 64 ) => array( "phone" => "+251944000004", "full_name" => "Suspended" ) );
if ( ! isset( $who[ $c ] ) ) { http_response_code( 401 ); echo json_encode( array( "code" => "bad_code", "message" => "Invalid or expired code." ) ); return; }
echo json_encode( array( "ok" => true, "member" => $who[ $c ] ) );
' );
$port = 18000 + ( getmypid() % 2000 );
$proc = proc_open( array( PHP_BINARY, '-S', "127.0.0.1:$port", $tmp . '/router.php' ), array( 0 => array( 'pipe', 'r' ), 1 => array( 'file', $tmp . '/out.log', 'w' ), 2 => array( 'file', $tmp . '/err.log', 'w' ) ), $pipes );
for ( $i = 0; $i < 50; $i++ ) { $f = @fsockopen( '127.0.0.1', $port ); if ( $f ) { fclose( $f ); break; } usleep( 100000 ); }
define( 'ETELID_SERVICE_URL', "http://127.0.0.1:$port/etelid/v1" ); define( 'ETELID_SERVICE_KEY', $key );
define( 'EP_DB_HOST', 'unused' );
require __DIR__ . '/../../Etel.Pay/wallet/api/etelid_kyc.php';
require __DIR__ . '/../../Etel.Pay/wallet/api/etelid_sso.php';

$pdo = new PDO( 'sqlite::memory:' ); $pdo->setAttribute( PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION ); $pdo->setAttribute( PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC );
$pdo->sqliteCreateFunction( 'RIGHT', function ( $s, $n ) { return substr( (string) $s, -(int) $n ); }, 2 );
$pdo->sqliteCreateFunction( 'NOW', function () { return date( 'Y-m-d H:i:s' ); }, 0 );
$pdo->exec( 'CREATE TABLE T_ep_sessions (ep_user_id INTEGER, token TEXT, expires_at TEXT, created_at TEXT)' );
$pdo->exec( 'CREATE TABLE T_ep_users (id INTEGER PRIMARY KEY, phone TEXT, full_name TEXT, pin_hash TEXT, kyc_status TEXT, status TEXT, created_at TEXT)' );
$pdo->exec( "INSERT INTO T_ep_users (phone,full_name,pin_hash,kyc_status,status) VALUES ('+251 91 100 0001','Old Wallet','HASHED','verified','active'), ('+251944000004','Suspended','HASHED','verified','suspended')" );
function ep_db() { global $pdo; return $pdo; }

$A = str_repeat( 'a', 64 ); $B = str_repeat( 'b', 64 ); $C = str_repeat( 'c', 64 ); $D = str_repeat( 'd', 64 );
$m = etelid_sso_redeem( $A, 'STATE1' );
check( 'a good code and secret give the member', is_array( $m ) && $m['full_name'] === 'Old Wallet' );
check( 'a wrong secret gives nobody', etelid_sso_redeem( $A, 'OTHER' ) === null );
check( 'an unknown code gives nobody', etelid_sso_redeem( str_repeat( 'e', 64 ), 'STATE1' ) === null );
$before = substr_count( (string) @file_get_contents( $tmp . '/calls.log' ), "\n" );
check( 'a code that is not 64 hex characters never even reaches EtelID', etelid_sso_redeem( 'abc', 'STATE1' ) === null && etelid_sso_redeem( $A, '' ) === null && substr_count( (string) file_get_contents( $tmp . '/calls.log' ), "\n" ) === $before );
check( 'the call to EtelID uses the app name etelpay', strpos( (string) file_get_contents( $tmp . '/calls.log' ), '"app":"etelpay"' ) !== false );

$out = ep_etelid_finish_login( $m, '' );
check( 'an existing wallet is matched by the last 9 digits (different phone format)', $out['phone'] === '+251 91 100 0001' && (int) $pdo->query( 'SELECT COUNT(*) FROM T_ep_users' )->fetchColumn() === 2 );
check( 'a 64-character random session token is made and stored', preg_match( '/^[0-9a-f]{64}$/', $out['token'] ) === 1 && (int) $pdo->query( "SELECT COUNT(*) FROM T_ep_sessions WHERE token = '" . $out['token'] . "'" )->fetchColumn() === 1 );
check( 'the sign-in says it came by EtelID', $out['via'] === 'etelid_sso' );

$m2 = etelid_sso_redeem( $B, 'STATE1' ); $out2 = ep_etelid_finish_login( $m2, '' );
$row = $pdo->query( "SELECT * FROM T_ep_users WHERE full_name = 'New Person'" )->fetch();
check( 'a new member gets a wallet with the phone EtelID has', $row && $row['phone'] === '0922000002' && $row['status'] === 'active' );
check( '... with NO wallet PIN yet (single sign-on marker, not a PIN)', $row['pin_hash'] === 'ETELID_SSO' );

$code = 0; try { ep_etelid_finish_login( etelid_sso_redeem( $C, 'STATE1' ), '' ); } catch ( EpErr $e ) { $code = $e->getCode(); }
check( 'a limited (Ride-only) member is refused (403) and gets no wallet', $code === 403 && (int) $pdo->query( "SELECT COUNT(*) FROM T_ep_users WHERE full_name = 'Limited'" )->fetchColumn() === 0 );
$code = 0; try { ep_etelid_finish_login( etelid_sso_redeem( $D, 'STATE1' ), '' ); } catch ( EpErr $e ) { $code = $e->getCode(); }
check( 'a suspended wallet is refused (403) and gets no session', $code === 403 && (int) $pdo->query( 'SELECT COUNT(*) FROM T_ep_sessions s JOIN T_ep_users u ON u.id = s.ep_user_id WHERE u.status = \'suspended\'' )->fetchColumn() === 0 );
$code = 0; try { ep_etelid_finish_login( array( 'full_name' => 'No phone' ), '' ); } catch ( EpErr $e ) { $code = $e->getCode(); }
check( 'a member with no phone is refused', $code === 401 );

/* wiring, by reading the source */
$r3 = file_get_contents( __DIR__ . '/../../Etel.Pay/wallet/api/ep_r3.php' );
check( 'password sign-in and hand-off both end in the same function', substr_count( $r3, 'ep_etelid_finish_login(' ) === 2 && strpos( $r3, "case 'ep_login_etelid_sso'" ) !== false );
$v2 = file_get_contents( __DIR__ . '/../../Etel.Pay/wallet/api/v2_verify.php' );
check( 'the new file loads before ep_r3', strpos( $v2, "require_once __DIR__ . '/etelid_sso.php'" ) !== false && strpos( $v2, "require_once __DIR__ . '/etelid_sso.php'" ) < strpos( $v2, "require_once __DIR__ . '/ep_r3.php'" ) );
$src = file_get_contents( __DIR__ . '/../../Etel.Pay/wallet/api/etelid_sso.php' );
check( 'the hand-off never reads a password or a wallet PIN', ! preg_match( '/in_str\(\s*.pin|password/i', preg_replace( '#/\*.*?\*/#s', '', $src ) ) );
check( 'new PHP file is ASCII and under 30KB', ! preg_match( '/[^\x00-\x7F]/', $src ) && strlen( $src ) < 30000 );

proc_terminate( $proc ); array_map( 'unlink', glob( $tmp . '/*' ) ); @rmdir( $tmp );
echo $fails ? "\n$fails FAILED\n" : "\nALL PASS\n"; exit( $fails ? 1 : 0 );
