<?php
// Phone alerts: the pure rules (endpoint allow-list, VAPID token with a REAL key and signature check, which items buzz) and the wiring (source checks).   php EtelId/tests/push_unit.php
define( 'ABSPATH', '/tmp/x/' );
$GLOBALS['opts'] = array();
function get_option( $k, $d = false ) { return isset( $GLOBALS['opts'][ $k ] ) ? $GLOBALS['opts'][ $k ] : $d; }
function add_option( $k, $v ) { $GLOBALS['opts'][ $k ] = $v; return true; }
function update_option( $k, $v ) { $GLOBALS['opts'][ $k ] = $v; }
require dirname( __DIR__ ) . '/includes/class-etelid-push.php';
$fail = 0;
$t = function ( $name, $got, $want ) use ( &$fail ) { if ( $got === $want ) { echo "  PASS  $name\n"; } else { echo "  FAIL  $name: got " . var_export( $got, true ) . ", wanted " . var_export( $want, true ) . "\n"; $fail++; } };
$P = 'EtelID_Push';

// ---- which addresses may be called (no calls to inside addresses) ----
foreach ( array( 'https://fcm.googleapis.com/fcm/send/abc', 'https://updates.push.services.mozilla.com/wpush/v2/xyz', 'https://wns2-par02p.notify.windows.com/w/?token=1', 'https://web.push.apple.com/Qabc', 'https://android.googleapis.com/gcm/send/1' ) as $u ) $t( "allowed: $u", $P::endpoint_ok( $u ), true );
foreach ( array( 'http://fcm.googleapis.com/x', 'https://127.0.0.1/x', 'https://localhost/x', 'https://169.254.169.254/latest/meta-data', 'https://evil.com/fcm.googleapis.com', 'https://fcm.googleapis.com.evil.com/x', 'https://user:pw@fcm.googleapis.com/x', 'https://fcm.googleapis.com:8443/x', 'https://fcm.googleapis.com/x y', 'ftp://fcm.googleapis.com/x', '', 'https://notify.windows.com.evil.org/x', "https://fcm.googleapis.com/x\r\nHost: evil" ) as $u ) $t( 'refused: ' . json_encode( $u ), $P::endpoint_ok( $u ), false );
$t( 'refused: over 600 characters', $P::endpoint_ok( 'https://fcm.googleapis.com/' . str_repeat( 'a', 700 ) ), false );
$t( 'audience is scheme and host only', $P::audience( 'https://fcm.googleapis.com/fcm/send/abc?x=1' ), 'https://fcm.googleapis.com' );

// ---- the key and the token, with real OpenSSL ----
if ( ! function_exists( 'openssl_pkey_new' ) ) { echo "  SKIP  OpenSSL is not here\n"; }
else {
    $k = $P::keys();
    $t( 'keys: made once, private part and public part', is_array( $k ) && strpos( $k['pem'], 'PRIVATE KEY' ) !== false && strlen( $k['public'] ) === 87, true );
    $t( 'keys: the same pair comes back next time', $P::keys(), $k );
    $pt = $P::b64u_dec( $k['public'] );
    $t( 'public key is a 65 byte uncompressed point', strlen( $pt ) === 65 && ord( $pt[0] ) === 4, true );
    $t( 'public key is not the private key', strpos( $k['public'], 'PRIVATE' ) === false && $k['public'] !== $k['pem'], true );
    $pem = $k['pem']; $res = openssl_pkey_get_public( openssl_pkey_get_details( openssl_pkey_get_private( $pem ) )['key'] );
    $bad = 0; $der_ok = 0;
    for ( $i = 0; $i < 40; $i++ ) {
        $tok = $P::jwt( 'https://fcm.googleapis.com', 'https://id.etel.et/', 2000000000 + $i, function ( $in ) use ( $pem ) { $s = ''; openssl_sign( $in, $s, $pem, OPENSSL_ALGO_SHA256 ); return $s; } );
        $parts = explode( '.', $tok ); if ( count( $parts ) !== 3 ) { $bad++; continue; }
        $raw = $P::b64u_dec( $parts[2] ); if ( strlen( $raw ) !== 64 ) { $bad++; continue; }
        // back to DER and ask OpenSSL whether the signature is good
        $enc = function ( $n ) { $n = ltrim( $n, "\x00" ); if ( $n === '' || ord( $n[0] ) > 127 ) $n = "\x00" . $n; return "\x02" . chr( strlen( $n ) ) . $n; };
        $body = $enc( substr( $raw, 0, 32 ) ) . $enc( substr( $raw, 32 ) ); $der = "\x30" . chr( strlen( $body ) ) . $body;
        if ( openssl_verify( $parts[0] . '.' . $parts[1], $der, $res, OPENSSL_ALGO_SHA256 ) === 1 ) $der_ok++;
    }
    $t( 'jwt: 40 tokens all have 3 parts and a 64 byte signature', $bad, 0 );
    $t( 'jwt: 40 signatures all verify with the public key', $der_ok, 40 );
    $c = json_decode( $P::b64u_dec( $parts[1] ), true ); $h = json_decode( $P::b64u_dec( $parts[0] ), true );
    $t( 'jwt: header is ES256', $h, array( 'typ' => 'JWT', 'alg' => 'ES256' ) );
    $t( 'jwt: claims are aud, exp, sub only (no member data)', array_keys( $c ), array( 'aud', 'exp', 'sub' ) );
}
$t( 'der_to_raw refuses rubbish', array( $P::der_to_raw( '' ), $P::der_to_raw( 'abc' ), $P::der_to_raw( "\x30\x03\x02\x01\x01" ) ), array( false, false, false ) );
$t( 'jwt gives nothing when the signature is bad', $P::jwt( 'a', 'b', 1, function () { return 'bad'; } ), '' );
$t( 'public_point refuses a non key', $P::public_point( 'not a key' ), false );
$t( 'b64u round trip', $P::b64u_dec( $P::b64u( "\xff\xfe\x00abc" ) ), "\xff\xfe\x00abc" );

// ---- which items buzz the phone ----
$it = function ( $k, $sev, $title = 't', $detail = 'd' ) { return array( 'key' => $k, 'tab' => 'security', 'severity' => $sev, 'title' => $title, 'detail' => $detail, 'time' => '2026-12-06 10:00:00', 'view' => 'audit' ); };
$items = array( $it( 'a', 'critical' ), $it( 'b', 'important' ), $it( 'c', 'info' ), $it( 'd', 'critical' ), $it( 'e', 'important' ) );
$keys = function ( $l ) { return array_map( function ( $x ) { return $x['key']; }, $l ); };
$t( 'pick: only critical and important', $keys( $P::pick_new( $items, array(), array() ) ), array( 'a', 'b', 'd', 'e' ) );
$t( 'pick: a read item does not buzz', $keys( $P::pick_new( $items, array( 'a' => true ), array() ) ), array( 'b', 'd', 'e' ) );
$t( 'pick: an item already pushed does not buzz again', $keys( $P::pick_new( $items, array(), array( 'b' => true, 'd' => true ) ) ), array( 'a', 'e' ) );
$t( 'pick: info never buzzes', $keys( $P::pick_new( array( $it( 'x', 'info' ) ), array(), array() ) ), array() );
$t( 'pick: nothing new = nothing', $P::pick_new( array(), array(), array() ), array() );
$s = $P::summary( array( $it( 'a', 'critical', 'Test period is ON', 'Demo accounts can sign in.' ), $it( 'b', 'important' ), $it( 'c', 'important' ) ) );
$t( 'summary: top item and how many more', array( $s['title'], $s['body'], $s['count'] ), array( 'Etel-ID: Test period is ON', 'Demo accounts can sign in. (+2 more)', 3 ) );
$t( 'summary: nothing = a plain line, count 0', $P::summary( array() )['count'], 0 );
$t( 'summary: long text is cut', strlen( $P::summary( array( $it( 'a', 'critical', str_repeat( 'x', 400 ), str_repeat( 'y', 400 ) ) ) )['body'] ) <= 220, true );

// ---- wiring (source checks) ----
$root = dirname( __DIR__ ); $src = function ( $f ) use ( $root ) { return file_get_contents( $root . '/' . $f ); };
$api = $src( 'includes/class-etelid-push-api.php' ); $core = $src( 'includes/class-etelid-push.php' ); $main = $src( 'etel-id.php' );
foreach ( array( 'key', 'subscribe', 'unsubscribe', 'test' ) as $f ) $t( "api $f needs the nonce and a console person", (bool) preg_match( '/function ' . $f . '\(\) \{\s*\$m = self::guard\(\);/', $api ), true );
$t( 'guard: nonce and EtelID_Staff::console_access', strpos( $api, "check_ajax_referer( 'etelid_auth'" ) !== false && strpos( $api, 'EtelID_Staff::console_access( $m )' ) !== false, true );
$t( 'latest: needs a signed-in console person (caps), read only', strpos( $api, 'function latest()' ) !== false && preg_match( '/function latest\(\)[\s\S]*?\$caps = \$m \? EtelID_Staff::caps_for/', $api ) === 1, true );
$t( 'latest: the alert text comes from the same items as the notification centre (role caps)', strpos( $api, 'EtelID_Inbox::collect( $caps )' ) !== false, true );
$t( 'worker: Service-Worker-Allowed and a JS content type', strpos( $api, 'Service-Worker-Allowed: /' ) !== false && strpos( $api, 'text/javascript' ) !== false, true );
$t( 'the private key is never sent to the browser (only ["public"])', strpos( $api, "['pem']" ) === false && strpos( $api, "'key' => \$k['public']" ) !== false, true );
$t( 'the private key is never logged or audited', ! preg_match( '/(audit|log|error_log)\([^;]*(pem|\$k\b)/', $core . $api ), true );
$t( 'the key is kept in a non-autoloaded option, not a file', strpos( $core, "add_option( self::OPT_KEY, \$k, '', 'no' )" ) !== false, true );
$t( 'tickle: endpoint is checked first and redirects are off', preg_match( '/function tickle\( \$endpoint \) \{\s*if \( ! self::endpoint_ok\( \$endpoint \) \) return \'gone\';/', $core ) === 1 && strpos( $core, "'redirection' => 0" ) !== false, true );
$t( 'subscribe refuses a bad endpoint before saving', preg_match( '/function subscribe\([^)]*\) \{\s*if \( ! self::endpoint_ok\( \$endpoint \) \) return false;/', $core ) === 1, true );
$t( 'a person who is no longer staff loses the phones (cron)', strpos( $core, 'no longer staff' ) !== false && strpos( $core, 'EtelID_Staff::caps_for( $m )' ) !== false, true );
$t( 'cron: every 5 minutes, event etelid_push_tick', strpos( $core, "'interval' => 300" ) !== false && strpos( $core, "wp_schedule_event( time() + 120, 'etelid_5min', 'etelid_push_tick' )" ) !== false, true );
$t( 'a push is marked sent only after a phone was reached', strpos( $core, 'if ( self::tickle_member( $mid ) > 0 || ! self::subs_of( $mid ) ) self::mark_sent' ) !== false, true );
$t( 'etel-id.php loads and starts both classes', strpos( $main, "'includes/class-etelid-push.php'" ) !== false && strpos( $main, "'includes/class-etelid-push-api.php'" ) !== false && strpos( $main, 'EtelID_Push::init();' ) !== false && strpos( $main, 'EtelID_Push_API::init();' ) !== false, true );
$tpl = $src( 'templates/admin-console.php' );
$t( 'console loads the push script after the card and before the console', strpos( $tpl, 'etelid-console-card.js' ) < strpos( $tpl, 'etelid-console-push.js' ) && strpos( $tpl, 'etelid-console-push.js' ) < strpos( $tpl, "'public/js/etelid-console.js'" ), true );
foreach ( array( 'includes/class-etelid-push.php', 'includes/class-etelid-push-api.php', 'public/js/etelid-sw.js', 'public/js/etelid-console-push.js' ) as $f ) {
    $s = $src( $f );
    $t( "$f is ASCII only", preg_match( '/[^\x00-\x7F]/', $s ), 0 );
    $t( "$f is under 30 KB", strlen( $s ) < 30000, true );
}
$t( 'PHP 5.6 safe: no ?? and no scalar type hints in the push classes', ! preg_match( '/\?\?|function [a-z_]+\([^)]*\b(string|int|array) \$/i', $core . $api ), true );
echo $fail ? "\nFAILED: $fail\n" : "\nALL PASS\n"; exit( $fail ? 1 : 0 );
