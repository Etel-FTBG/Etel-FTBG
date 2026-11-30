<?php
/* Etel Group "Coming Soon" gate - the shared engine (pure PHP, no WordPress, no database).
 *
 * One master switch for all companies. When it is ON, only these people skip the Coming Soon page:
 *   - the admin and the chosen EtelId members (they get a signed pass cookie when they sign in to EtelId),
 *   - chosen IP addresses (exact or CIDR),
 *   - chosen devices (an admin makes a device code; opening the device link sets a pass cookie on that browser).
 * The settings live in EtelGroup/php/data/coming_soon.data.php (a PHP file that answers 404 if opened in a browser).
 * Emergency switch OFF without any login: create an empty file EtelGroup/php/data/SOON_OFF, or set ETEL_SOON_OFF=1.
 * Every function fails OPEN: if anything is wrong the site stays open. A mistake here must never lock the company out.
 * ASCII only. */

if ( defined( 'ETEL_SOON_LOADED' ) ) { return; }
define( 'ETEL_SOON_LOADED', 1 );

if ( ! defined( 'ETEL_SOON_COOKIE' ) ) { define( 'ETEL_SOON_COOKIE', 'etel_pass' ); }

function etel_soon_file() {
    return defined( 'ETEL_SOON_FILE' ) && ETEL_SOON_FILE ? ETEL_SOON_FILE : __DIR__ . '/data/coming_soon.data.php';
}

function etel_soon_off_file() {
    return dirname( etel_soon_file() ) . '/SOON_OFF';
}

function etel_soon_defaults() {
    return array(
        'on'         => false,
        'message_en' => 'Etel Group is getting ready. Coming soon.',
        'message_am' => '',
        'ips'        => array(),   /* exact IPs or CIDR, one string each */
        'users'      => array(),   /* EtelId codes, for example EG-2026-00002 */
        'devices'    => array(),   /* id => array(label, hash, created) */
        'secret'     => '',
        'updated'    => 0,
    );
}

/* Load the settings. Never throws. A broken or missing file gives the defaults (switch OFF). */
function etel_soon_load() {
    $cfg = etel_soon_defaults();
    $f   = etel_soon_file();
    if ( ! is_file( $f ) || ! is_readable( $f ) ) { return $cfg; }
    $raw = @file_get_contents( $f );
    if ( ! is_string( $raw ) ) { return $cfg; }
    $nl = strpos( $raw, "\n" );
    if ( $nl === false ) { return $cfg; }
    $j = json_decode( substr( $raw, $nl + 1 ), true );
    if ( ! is_array( $j ) ) { return $cfg; }
    foreach ( $cfg as $k => $v ) {
        if ( array_key_exists( $k, $j ) && gettype( $j[ $k ] ) === gettype( $v ) ) { $cfg[ $k ] = $j[ $k ]; }
    }
    return $cfg;
}

function etel_soon_new_secret() {
    if ( function_exists( 'random_bytes' ) ) { return bin2hex( random_bytes( 32 ) ); }
    return hash( 'sha256', uniqid( '', true ) . mt_rand() . microtime( true ) );
}

/* Save the settings (atomic write). Returns true or false. */
function etel_soon_save( $cfg ) {
    $base = etel_soon_defaults();
    $out  = array();
    foreach ( $base as $k => $v ) {
        $out[ $k ] = ( isset( $cfg[ $k ] ) && gettype( $cfg[ $k ] ) === gettype( $v ) ) ? $cfg[ $k ] : $v;
    }
    if ( $out['secret'] === '' ) { $out['secret'] = etel_soon_new_secret(); }
    $out['updated'] = time();
    $f = etel_soon_file();
    $dir = dirname( $f );
    if ( ! is_dir( $dir ) && ! @mkdir( $dir, 0755, true ) ) { return false; }
    $data = "<?php http_response_code(404); exit; ?>\n" . json_encode( $out );
    $tmp  = $f . '.tmp' . mt_rand( 1000, 9999 );
    if ( @file_put_contents( $tmp, $data, LOCK_EX ) === false ) { return false; }
    if ( ! @rename( $tmp, $f ) ) { @unlink( $tmp ); return false; }
    return true;
}

/* The emergency off switch (a file or an environment variable). */
function etel_soon_forced_off() {
    if ( is_file( etel_soon_off_file() ) ) { return true; }
    $e = getenv( 'ETEL_SOON_OFF' );
    return $e !== false && $e !== '' && $e !== '0';
}

/* Is the Coming Soon page switched on right now? */
function etel_soon_active( $cfg ) {
    return ! empty( $cfg['on'] ) && ! etel_soon_forced_off();
}

/* The visitor's address. Only REMOTE_ADDR is trusted (a header could be faked). */
function etel_soon_client_ip() {
    return isset( $_SERVER['REMOTE_ADDR'] ) ? (string) $_SERVER['REMOTE_ADDR'] : '';
}

/* Does an IP match one rule? Rule = exact IP, or IPv4/IPv6 CIDR such as 196.188.0.0/16. */
function etel_soon_ip_match( $ip, $rule ) {
    $ip = trim( (string) $ip );
    $rule = trim( (string) $rule );
    if ( $ip === '' || $rule === '' ) { return false; }
    $pos = strpos( $rule, '/' );
    if ( $pos === false ) {
        $a = @inet_pton( $ip );
        $b = @inet_pton( $rule );
        return $a !== false && $b !== false && $a === $b;
    }
    $net  = substr( $rule, 0, $pos );
    $bits = (int) substr( $rule, $pos + 1 );
    $a = @inet_pton( $ip );
    $b = @inet_pton( $net );
    if ( $a === false || $b === false || strlen( $a ) !== strlen( $b ) ) { return false; }
    $max = strlen( $a ) * 8;
    if ( $bits < 0 || $bits > $max ) { return false; }
    $full = intdiv( $bits, 8 );
    if ( substr( $a, 0, $full ) !== substr( $b, 0, $full ) ) { return false; }
    $rest = $bits % 8;
    if ( $rest === 0 ) { return true; }
    $mask = ( 0xFF << ( 8 - $rest ) ) & 0xFF;
    return ( ord( $a[ $full ] ) & $mask ) === ( ord( $b[ $full ] ) & $mask );
}

function etel_soon_ip_allowed( $cfg, $ip ) {
    foreach ( $cfg['ips'] as $rule ) {
        if ( is_string( $rule ) && etel_soon_ip_match( $ip, $rule ) ) { return true; }
    }
    return false;
}

/* A pass cookie: v1.KIND.ID.EXPIRES.HMAC   KIND a = admin, u = chosen user, d = chosen device. */
function etel_soon_sign( $cfg, $kind, $id, $exp ) {
    $id  = preg_replace( '/[^A-Za-z0-9_-]/', '', (string) $id );
    $msg = 'v1.' . $kind . '.' . $id . '.' . (int) $exp;
    return $msg . '.' . hash_hmac( 'sha256', $msg, (string) $cfg['secret'] );
}

/* Returns array(kind, id) when the cookie is good, or false. */
function etel_soon_verify_cookie( $cfg, $value, $now = null ) {
    if ( $now === null ) { $now = time(); }
    if ( ! is_string( $value ) || $cfg['secret'] === '' ) { return false; }
    $p = explode( '.', $value );
    if ( count( $p ) !== 5 || $p[0] !== 'v1' ) { return false; }
    if ( ! in_array( $p[1], array( 'a', 'u', 'd' ), true ) ) { return false; }
    if ( ! ctype_digit( $p[3] ) || (int) $p[3] < $now ) { return false; }
    $want = etel_soon_sign( $cfg, $p[1], $p[2], (int) $p[3] );
    if ( ! hash_equals( $want, $value ) ) { return false; }
    if ( $p[1] === 'd' && ! isset( $cfg['devices'][ $p[2] ] ) ) { return false; }     /* device was removed */
    if ( $p[1] === 'u' ) {
        $ok = false;
        foreach ( $cfg['users'] as $u ) { if ( is_string( $u ) && strcasecmp( preg_replace( '/[^A-Za-z0-9_-]/', '', $u ), $p[2] ) === 0 ) { $ok = true; } }
        if ( ! $ok ) { return false; }                                                  /* user was removed */
    }
    return array( $p[1], $p[2] );
}

/* The decision. Returns array(allow => bool, why => string). */
function etel_soon_decide( $cfg, $ip, $cookie, $now = null ) {
    if ( ! etel_soon_active( $cfg ) )          { return array( 'allow' => true, 'why' => 'off' ); }
    if ( etel_soon_ip_allowed( $cfg, $ip ) )   { return array( 'allow' => true, 'why' => 'ip' ); }
    $v = etel_soon_verify_cookie( $cfg, $cookie, $now );
    if ( $v )                                  { return array( 'allow' => true, 'why' => 'pass-' . $v[0] ); }
    return array( 'allow' => false, 'why' => 'closed' );
}

/* The same decision for the current request. Fails open on any error. */
function etel_soon_request_allowed() {
    try {
        $cfg = etel_soon_load();
        $ck  = isset( $_COOKIE[ ETEL_SOON_COOKIE ] ) ? (string) $_COOKIE[ ETEL_SOON_COOKIE ] : '';
        $d   = etel_soon_decide( $cfg, etel_soon_client_ip(), $ck );
        return $d['allow'];
    } catch ( Exception $e ) { return true; } catch ( Throwable $e ) { return true; }
}

/* A new device code (shown once) and its stored form. */
function etel_soon_make_device_code() {
    $alpha = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    $code  = '';
    for ( $i = 0; $i < 12; $i++ ) { $code .= $alpha[ function_exists( 'random_int' ) ? random_int( 0, strlen( $alpha ) - 1 ) : mt_rand( 0, strlen( $alpha ) - 1 ) ]; }
    return $code;
}

function etel_soon_device_hash( $code ) {
    return hash( 'sha256', strtoupper( preg_replace( '/[^A-Za-z0-9]/', '', (string) $code ) ) );
}

/* Find a device id by its code, or ''. */
function etel_soon_find_device( $cfg, $code ) {
    $h = etel_soon_device_hash( $code );
    foreach ( $cfg['devices'] as $id => $d ) {
        if ( isset( $d['hash'] ) && is_string( $d['hash'] ) && hash_equals( $d['hash'], $h ) ) { return (string) $id; }
    }
    return '';
}

/* The message to show, in the asked language (falls back to English). */
function etel_soon_message( $cfg, $lang = 'en' ) {
    if ( $lang === 'am' && trim( (string) $cfg['message_am'] ) !== '' ) { return (string) $cfg['message_am']; }
    return (string) $cfg['message_en'];
}
