<?php
/**
 * Etel Group "Coming Soon" gate - the EtelId side.
 * The engine and the settings file live in EtelGroup/php (coming_soon.php); this class
 *  - gives the admin and the chosen members a signed pass cookie when they sign in,
 *  - turns a device link (?etelid_soon=CODE) into a pass cookie on that browser,
 *  - saves the settings panel (Etel-ID > Settings).
 * EtelId itself is never closed: people must be able to sign in. Everything fails OPEN.
 */
if ( ! defined( 'ABSPATH' ) ) exit;

class EtelID_Soon {

    const ADMIN_DAYS  = 14;
    const USER_DAYS   = 30;
    const DEVICE_DAYS = 180;

    public static function init() {
        add_action( 'init',              array( __CLASS__, 'device_link' ), 1 );
        add_action( 'template_redirect', array( __CLASS__, 'issue_pass' ),  1 );
    }

    /* Load the shared engine. False when it is not installed (then nothing happens). */
    public static function engine() {
        static $ok = null;
        if ( $ok !== null ) return $ok;
        $path = defined( 'ETELID_SOON_ENGINE' ) ? ETELID_SOON_ENGINE : dirname( untrailingslashit( ABSPATH ) ) . '/EtelGroup/php/coming_soon.php';
        $ok = false;
        if ( is_file( $path ) ) { try { require_once $path; $ok = function_exists( 'etel_soon_load' ); } catch ( \Throwable $e ) { $ok = false; } }
        return $ok;
    }

    /* One pass for every name under etel.et (etel.et, www, id, ride, delivery, pay, gas ...): the cookie is set for .etel.et. ethelmarket.com keeps a host-only cookie. */
    public static function cookie_domain( $host ) {
        $host = strtolower( preg_replace( '/:\d+$/', '', (string) $host ) );
        return ( $host === 'etel.et' || preg_match( '/^[a-z0-9-]+(\.[a-z0-9-]+)*\.etel\.et$/', $host ) ) ? '.etel.et' : '';
    }

    private static function set_cookie( $kind, $id, $days ) {
        $cfg = etel_soon_load();
        if ( $cfg['secret'] === '' ) return false;
        $exp = time() + $days * 86400;
        $val = etel_soon_sign( $cfg, $kind, $id, $exp );
        if ( headers_sent() ) return false;
        $dom = self::cookie_domain( isset( $_SERVER['HTTP_HOST'] ) ? $_SERVER['HTTP_HOST'] : '' );
        $opt = array( 'expires' => $exp, 'path' => '/', 'secure' => is_ssl(), 'httponly' => true, 'samesite' => 'Lax' );
        if ( $dom !== '' ) { $opt['domain'] = $dom; }
        if ( version_compare( PHP_VERSION, '7.3.0', '>=' ) ) { setcookie( ETEL_SOON_COOKIE, $val, $opt ); }
        else { setcookie( ETEL_SOON_COOKIE, $val, $exp, '/; samesite=Lax', $dom, is_ssl(), true ); }
        $_COOKIE[ ETEL_SOON_COOKIE ] = $val;
        return true;
    }

    /* A signed-in admin or chosen member gets the pass. Runs only while the gate is ON and the browser has no good pass. */
    public static function issue_pass() {
        try {
            if ( ! self::engine() ) return;
            $cfg = etel_soon_load();
            if ( ! etel_soon_active( $cfg ) ) return;
            $ck = isset( $_COOKIE[ ETEL_SOON_COOKIE ] ) ? (string) $_COOKIE[ ETEL_SOON_COOKIE ] : '';
            if ( $ck !== '' && etel_soon_verify_cookie( $cfg, $ck ) ) return;
            if ( ! isset( $_COOKIE[ EtelID_Auth::SESSION_COOKIE ] ) ) return;
            $m = EtelID_Auth::get_current_member();
            if ( ! $m ) return;
            if ( EtelID_Auth::is_site_admin( $m ) ) { self::set_cookie( 'a', (string) (int) $m->id, self::ADMIN_DAYS ); return; }
            $code = strtoupper( preg_replace( '/[^A-Za-z0-9_-]/', '', (string) $m->etel_id ) );
            foreach ( $cfg['users'] as $u ) {
                if ( is_string( $u ) && strcasecmp( preg_replace( '/[^A-Za-z0-9_-]/', '', $u ), $code ) === 0 ) { self::set_cookie( 'u', $code, self::USER_DAYS ); return; }
            }
        } catch ( \Throwable $e ) { /* fail open */ }
    }

    /* The device link: any EtelId address with ?etelid_soon=CODE. */
    public static function device_link() {
        if ( empty( $_GET['etelid_soon'] ) ) return;
        try {
            if ( ! self::engine() ) return;
            $cfg = etel_soon_load();
            $id  = etel_soon_find_device( $cfg, sanitize_text_field( wp_unslash( $_GET['etelid_soon'] ) ) );
            if ( $id === '' ) return;
            self::set_cookie( 'd', $id, self::DEVICE_DAYS );
            wp_safe_redirect( etelid_sites_root() . '/', 302 );
            exit;
        } catch ( \Throwable $e ) { /* fail open */ }
    }

    /* A text box, one entry per line, to a clean array. */
    public static function lines( $text, $pattern ) {
        $out = array();
        foreach ( preg_split( '/[\r\n,;]+/', (string) $text ) as $l ) {
            $l = trim( $l );
            if ( $l !== '' && preg_match( $pattern, $l ) ) $out[] = $l;
        }
        return array_values( array_unique( $out ) );
    }

    /* Save the panel. Returns array(saved => bool, new_link => string, note => string). */
    public static function save_from_post( $post ) {
        $res = array( 'saved' => false, 'new_link' => '', 'note' => '' );
        if ( ! self::engine() ) { $res['note'] = 'The shared Coming Soon engine (EtelGroup/php/coming_soon.php) is not on this server.'; return $res; }
        $cfg = etel_soon_load();
        $cfg['on']         = ! empty( $post['soon_on'] );
        $cfg['message_en'] = sanitize_text_field( wp_unslash( isset( $post['soon_msg_en'] ) ? $post['soon_msg_en'] : '' ) );
        if ( $cfg['message_en'] === '' ) $cfg['message_en'] = 'Etel Group is getting ready. Coming soon.';
        $cfg['message_am'] = sanitize_text_field( wp_unslash( isset( $post['soon_msg_am'] ) ? $post['soon_msg_am'] : '' ) );
        $cfg['ips']   = self::lines( wp_unslash( isset( $post['soon_ips'] )   ? $post['soon_ips']   : '' ), '/^[0-9a-fA-F:.]+(\/[0-9]{1,3})?$/' );
        $cfg['users'] = self::lines( wp_unslash( isset( $post['soon_users'] ) ? $post['soon_users'] : '' ), '/^[A-Za-z0-9_-]{4,24}$/' );
        if ( ! empty( $post['soon_remove'] ) && is_array( $post['soon_remove'] ) ) {
            foreach ( $post['soon_remove'] as $rid ) { unset( $cfg['devices'][ preg_replace( '/[^A-Za-z0-9_-]/', '', (string) $rid ) ] ); }
        }
        $label = sanitize_text_field( wp_unslash( isset( $post['soon_new_device'] ) ? $post['soon_new_device'] : '' ) );
        if ( $label !== '' ) {
            $code = etel_soon_make_device_code();
            $id   = 'd' . substr( hash( 'sha256', $code . microtime( true ) ), 0, 8 );
            $cfg['devices'][ $id ] = array( 'label' => $label, 'hash' => etel_soon_device_hash( $code ), 'created' => time() );
            $res['new_link'] = etelid_sites_root() . '/EtelId/?etelid_soon=' . $code;
        }
        if ( ! empty( $post['soon_signout'] ) ) { $cfg['secret'] = ''; }   /* a new secret: every pass cookie stops working */
        $res['saved'] = etel_soon_save( $cfg );
        if ( ! $res['saved'] ) $res['note'] = 'Could not write EtelGroup/php/data/coming_soon.data.php (check the folder is writable).';
        return $res;
    }
}
EtelID_Soon::init();
