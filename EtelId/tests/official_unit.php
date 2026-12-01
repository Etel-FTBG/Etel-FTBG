<?php
// id.etel.et as the official address: where a request goes (target) and the address of NEW card / QR links (base).   php EtelId/tests/official_unit.php
define( 'ABSPATH', '/tmp/x/' );
$GLOBALS['__opt'] = 0; $GLOBALS['__home'] = 'https://ethelmarket.com/EtelId';
function add_action() {} function get_option( $k, $d = 0 ) { return $GLOBALS['__opt']; } function home_url() { return $GLOBALS['__home']; } function untrailingslashit( $s ) { return rtrim( $s, '/' ); }
require dirname( __DIR__ ) . '/includes/class-etelid-official.php';
$fail = 0;
$t = function ( $name, $got, $want ) use ( &$fail ) { if ( $got === $want ) { echo "  PASS  $name\n"; } else { echo "  FAIL  $name: got " . var_export( $got, true ) . ", wanted " . var_export( $want, true ) . "\n"; $fail++; } };
$go = function ( $host, $uri, $method = 'GET', $on = true ) { return EtelID_Official::target( $host, $uri, $method, $on ); };

$t( 'switch OFF: nothing moves', $go( 'ethelmarket.com', '/EtelId/login/', 'GET', false ), '' );
$t( 'login on ethelmarket.com goes to id.etel.et', $go( 'ethelmarket.com', '/EtelId/login/' ), 'https://id.etel.et/login/' );
$t( 'portal without the last slash', $go( 'ethelmarket.com', '/EtelId/portal' ), 'https://id.etel.et/portal/' );
$t( 'apply, signup and profile move too', array( $go( 'etel.et', '/EtelId/apply/' ), $go( 'www.etel.et', '/EtelId/signup/' ), $go( 'ride.etel.et', '/EtelId/profile/' ) ), array( 'https://id.etel.et/apply/', 'https://id.etel.et/signup/', 'https://id.etel.et/profile/' ) );
$t( 'the query part is kept', $go( 'ethelmarket.com', '/EtelId/login/?redirect=%2Fportal%2F&x=1' ), 'https://id.etel.et/login/?redirect=%2Fportal%2F&x=1' );
$t( 'upper case host and path', $go( 'ETHELMARKET.COM', '/etelid/LOGIN/' ), 'https://id.etel.et/login/' );
$t( 'host with a port', $go( 'ethelmarket.com:443', '/EtelId/login/' ), 'https://id.etel.et/login/' );
$t( 'a site on the root path (no /EtelId)', $go( 'etel.et', '/login/' ), 'https://id.etel.et/login/' );

$t( 'NFC tap /m/ is NEVER moved', $go( 'ethelmarket.com', '/EtelId/m/abc123?picc_data=1&cmac=2' ), '' );
$t( 'verify page is not moved', $go( 'ethelmarket.com', '/EtelId/verify/EG-2026-00001' ), '' );
$t( 'print page is not moved', $go( 'ethelmarket.com', '/EtelId/print/EG-2026-00001' ), '' );
$t( 'wp-json (service API) is not moved', $go( 'ethelmarket.com', '/EtelId/wp-json/etelid/v1/member' ), '' );
$t( 'wp-admin is not moved', $go( 'ethelmarket.com', '/EtelId/wp-admin/admin.php?page=etel-id-settings' ), '' );
$t( 'admin-ajax is not moved', $go( 'ethelmarket.com', '/EtelId/wp-admin/admin-ajax.php' ), '' );
$t( 'console is not moved', $go( 'ethelmarket.com', '/EtelId/console/' ), '' );
$t( 'a POST is never moved', $go( 'ethelmarket.com', '/EtelId/login/', 'POST' ), '' );
$t( 'HEAD is moved like GET', $go( 'ethelmarket.com', '/EtelId/login/', 'HEAD' ), 'https://id.etel.et/login/' );
$t( 'id.etel.et itself stays', $go( 'id.etel.et', '/login/' ), '' );
$t( 'an unknown host stays', $go( 'example.com', '/EtelId/login/' ), '' );
$t( 'a look-alike host stays', $go( 'ethelmarket.com.evil.test', '/EtelId/login/' ), '' );
$t( 'a path that only starts like a page stays', $go( 'ethelmarket.com', '/EtelId/login-help/' ), '' );

$GLOBALS['__opt'] = 0;
$t( 'switch OFF: new card links use the address the admin is on', EtelID_Official::base(), 'https://ethelmarket.com/EtelId' );
$GLOBALS['__home'] = 'https://id.etel.et';
$t( 'switch OFF on id.etel.et: new card links use id.etel.et', EtelID_Official::base(), 'https://id.etel.et' );
$GLOBALS['__opt'] = 1; $GLOBALS['__home'] = 'https://ethelmarket.com/EtelId';
$t( 'switch ON: new card and QR links use id.etel.et whatever name the admin is on', EtelID_Official::base(), 'https://id.etel.et' );
$t( 'switch ON is read as on', EtelID_Official::on(), true );
$nfc = file_get_contents( dirname( __DIR__ ) . '/includes/class-etelid-nfc.php' ); $qr = file_get_contents( dirname( __DIR__ ) . '/includes/class-etelid-qr.php' );
$t( 'the NFC card link is built with the official base', strpos( $nfc, "EtelID_Official::base() : untrailingslashit( home_url() ) ) . '/m/' . \$token" ) !== false, true );
$t( 'the QR verify link is built with the official base', strpos( $qr, "EtelID_Official::base() : untrailingslashit( home_url() ) ) . '/verify/'" ) !== false, true );
echo $fail ? "FAILED: $fail\n" : "ALL PASS\n"; exit( $fail ? 1 : 0 );
