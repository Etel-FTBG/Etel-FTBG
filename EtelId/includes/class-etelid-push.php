<?php
/**
 * Etel-ID - phone alerts (web push) for the admin console bell.
 *
 * What it does: every 5 minutes (WordPress cron) it looks, for each person who turned alerts on, at the same live items as the notification centre
 * (EtelID_Inbox::collect with that person's role). When there is a NEW unread item of severity critical or important, it sends ONE empty push
 * ("tickle") to that person's phones. The phone's service worker then asks the server what to show (etelid_push_latest, signed in by the normal
 * session cookie), so no alert text ever travels through Google / Mozilla / Apple.
 *
 * Secrets: the VAPID key pair is made on the server the first time it is needed and kept in the database option etelid_push_vapid (not autoloaded).
 * It is never in the repo, never logged, never sent to the browser (only the public half is).
 * Only real push services may be called (endpoint_ok): an attacker cannot make the server call an inside address.
 * PHP 5.6 compatible, ASCII only.
 */
if ( ! defined( 'ABSPATH' ) ) exit;

class EtelID_Push {

    const OPT_KEY = 'etelid_push_vapid';
    const OPT_DBV = 'etelid_push_db_version';
    const DBV     = '1';
    const MAX_SUBS_PER_MEMBER = 5;
    const SEVERITIES = 'critical,important';

    /* ---------------- pure rules ---------------- */

    public static function b64u( $bin ) { return rtrim( strtr( base64_encode( $bin ), '+/', '-_' ), '=' ); }

    public static function b64u_dec( $s ) {
        $s = strtr( (string) $s, '-_', '+/' ); $pad = strlen( $s ) % 4; if ( $pad ) $s .= str_repeat( '=', 4 - $pad );
        return base64_decode( $s );
    }

    /** Only real push services, https, port 443, no user info. Anything else is refused (no calls to inside addresses). */
    public static function endpoint_ok( $url ) {
        $url = (string) $url;
        if ( $url === '' || strlen( $url ) > 600 || preg_match( '/[\x00-\x20\x7f]/', $url ) ) return false;
        $p = parse_url( $url );
        if ( ! $p || empty( $p['host'] ) || empty( $p['scheme'] ) || strtolower( $p['scheme'] ) !== 'https' ) return false;
        if ( isset( $p['user'] ) || isset( $p['pass'] ) ) return false;
        if ( isset( $p['port'] ) && (int) $p['port'] !== 443 ) return false;
        $h = strtolower( $p['host'] );
        $ok = array( '/^fcm\.googleapis\.com$/', '/^android\.googleapis\.com$/', '/^updates\.push\.services\.mozilla\.com$/', '/^[a-z0-9-]+\.push\.services\.mozilla\.com$/',
                     '/^[a-z0-9.-]+\.notify\.windows\.com$/', '/^web\.push\.apple\.com$/', '/^[a-z0-9.-]+\.push\.apple\.com$/' );
        foreach ( $ok as $re ) if ( preg_match( $re, $h ) ) return true;
        return false;
    }

    /** scheme://host of an endpoint: the VAPID "aud". */
    public static function audience( $endpoint ) {
        $p = parse_url( (string) $endpoint );
        return ( $p && ! empty( $p['scheme'] ) && ! empty( $p['host'] ) ) ? strtolower( $p['scheme'] ) . '://' . strtolower( $p['host'] ) : '';
    }

    /** openssl gives an ECDSA signature as DER (SEQUENCE of two INTEGERs); JWT ES256 wants the two numbers as 32 bytes each. false on bad input. */
    public static function der_to_raw( $der ) {
        $der = (string) $der; $n = strlen( $der );
        if ( $n < 8 || ord( $der[0] ) !== 0x30 ) return false;
        $i = 2; if ( ord( $der[1] ) & 0x80 ) $i = 2 + ( ord( $der[1] ) & 0x7f );
        $out = '';
        for ( $k = 0; $k < 2; $k++ ) {
            if ( $i + 2 > $n || ord( $der[ $i ] ) !== 0x02 ) return false;
            $len = ord( $der[ $i + 1 ] ); $i += 2;
            if ( $len > 33 || $i + $len > $n ) return false;
            $num = ltrim( substr( $der, $i, $len ), "\x00" ); $i += $len;
            if ( strlen( $num ) > 32 ) return false;
            $out .= str_pad( $num, 32, "\x00", STR_PAD_LEFT );
        }
        return $out;
    }

    /** The 65 byte uncompressed public point (0x04 + X + Y) from a PEM public key of curve prime256v1; false if it is not one. */
    public static function public_point( $pem_public ) {
        $b = base64_decode( preg_replace( '/-----[A-Z ]+-----|\s+/', '', (string) $pem_public ) );
        if ( $b === false || strlen( $b ) < 65 ) return false;
        $pt = substr( $b, -65 );
        return ord( $pt[0] ) === 0x04 ? $pt : false;
    }

    /** The signed VAPID token (JWT, ES256). $sign is a function( $input ) returning the DER signature, so the pure part stays testable. */
    public static function jwt( $aud, $sub, $exp, $sign ) {
        $in = self::b64u( '{"typ":"JWT","alg":"ES256"}' ) . '.' . self::b64u( json_encode( array( 'aud' => $aud, 'exp' => (int) $exp, 'sub' => $sub ) ) );
        $raw = self::der_to_raw( call_user_func( $sign, $in ) );
        return $raw === false ? '' : $in . '.' . self::b64u( $raw );
    }

    /** From $items (EtelID_Inbox::collect) keep what should buzz the phone: critical or important, not read, not already pushed. */
    public static function pick_new( $items, $read, $sent ) {
        $ok = explode( ',', self::SEVERITIES ); $out = array();
        foreach ( (array) $items as $it ) {
            if ( ! in_array( $it['severity'], $ok, true ) ) continue;
            if ( isset( $read[ $it['key'] ] ) || isset( $sent[ $it['key'] ] ) ) continue;
            $out[] = $it;
        }
        return $out;
    }

    /** What the phone shows: the most important newest item, and how many more. $items must be sorted (EtelID_Inbox::sort_items: critical first, newest first). */
    public static function summary( $items ) {
        $items = array_values( (array) $items );
        if ( ! $items ) return array( 'title' => 'Etel-ID', 'body' => 'Open the console to see what needs you.', 'count' => 0 );
        $top = $items[0]; $more = count( $items ) - 1;
        $title = 'Etel-ID: ' . $top['title'];
        $body = (string) $top['detail'] . ( $more > 0 ? ' (+' . $more . ' more)' : '' );
        return array( 'title' => substr( $title, 0, 120 ), 'body' => substr( $body, 0, 220 ), 'count' => count( $items ) );
    }

    /* ---------------- storage ---------------- */

    private static function t_subs() { global $wpdb; return $wpdb->prefix . 'etelid_push_subs'; }
    private static function t_sent() { global $wpdb; return $wpdb->prefix . 'etelid_push_sent'; }

    public static function ensure_tables() {
        if ( get_option( self::OPT_DBV ) === self::DBV ) return;
        global $wpdb; require_once ABSPATH . 'wp-admin/includes/upgrade.php';
        $cs = $wpdb->get_charset_collate();
        dbDelta( 'CREATE TABLE ' . self::t_subs() . " (
            id BIGINT(20) UNSIGNED NOT NULL AUTO_INCREMENT,
            member_id BIGINT(20) UNSIGNED NOT NULL,
            hash CHAR(40) NOT NULL,
            endpoint VARCHAR(600) NOT NULL,
            created_at DATETIME NOT NULL,
            last_ok DATETIME NULL,
            fails INT NOT NULL DEFAULT 0,
            PRIMARY KEY  (id),
            UNIQUE KEY mh (member_id, hash)
        ) $cs;" );
        dbDelta( 'CREATE TABLE ' . self::t_sent() . " (
            member_id BIGINT(20) UNSIGNED NOT NULL,
            item_key VARCHAR(80) NOT NULL,
            sent_at DATETIME NOT NULL,
            PRIMARY KEY  (member_id, item_key)
        ) $cs;" );
        update_option( self::OPT_DBV, self::DBV );
    }

    /** The VAPID key pair. Made once. Returns array( 'pem' => private key (SECRET), 'public' => base64url public point ) or false when OpenSSL cannot make an EC key. */
    public static function keys() {
        $k = get_option( self::OPT_KEY );
        if ( is_array( $k ) && ! empty( $k['pem'] ) && ! empty( $k['public'] ) ) return $k;
        if ( ! function_exists( 'openssl_pkey_new' ) ) return false;
        $res = @openssl_pkey_new( array( 'curve_name' => 'prime256v1', 'private_key_type' => OPENSSL_KEYTYPE_EC ) );
        if ( ! $res ) return false;
        $pem = ''; openssl_pkey_export( $res, $pem );
        $d = openssl_pkey_get_details( $res ); $pt = $d && ! empty( $d['key'] ) ? self::public_point( $d['key'] ) : false;
        if ( $pem === '' || $pt === false ) return false;
        $k = array( 'pem' => $pem, 'public' => self::b64u( $pt ), 'made' => gmdate( 'Y-m-d H:i:s' ) );
        add_option( self::OPT_KEY, $k, '', 'no' );
        return $k;
    }

    public static function subscribe( $member_id, $endpoint ) {
        if ( ! self::endpoint_ok( $endpoint ) ) return false;
        self::ensure_tables(); global $wpdb; $h = sha1( $endpoint );
        $n = (int) $wpdb->get_var( $wpdb->prepare( 'SELECT COUNT(*) FROM ' . self::t_subs() . ' WHERE member_id = %d AND hash <> %s', (int) $member_id, $h ) );
        if ( $n >= self::MAX_SUBS_PER_MEMBER ) $wpdb->query( $wpdb->prepare( 'DELETE FROM ' . self::t_subs() . ' WHERE member_id = %d AND hash <> %s ORDER BY id ASC LIMIT 1', (int) $member_id, $h ) );
        $wpdb->query( $wpdb->prepare( 'REPLACE INTO ' . self::t_subs() . ' (member_id, hash, endpoint, created_at, fails) VALUES (%d, %s, %s, %s, 0)', (int) $member_id, $h, $endpoint, current_time( 'mysql' ) ) );
        return true;
    }

    public static function unsubscribe( $member_id, $endpoint ) {
        self::ensure_tables(); global $wpdb;
        return (int) $wpdb->query( $wpdb->prepare( 'DELETE FROM ' . self::t_subs() . ' WHERE member_id = %d AND hash = %s', (int) $member_id, sha1( (string) $endpoint ) ) );
    }

    public static function subs_of( $member_id ) {
        self::ensure_tables(); global $wpdb;
        return (array) $wpdb->get_results( $wpdb->prepare( 'SELECT id, endpoint FROM ' . self::t_subs() . ' WHERE member_id = %d', (int) $member_id ) );
    }

    public static function sent_set( $member_id ) {
        self::ensure_tables(); global $wpdb; $set = array();
        foreach ( (array) $wpdb->get_col( $wpdb->prepare( 'SELECT item_key FROM ' . self::t_sent() . ' WHERE member_id = %d', (int) $member_id ) ) as $k ) $set[ $k ] = true;
        return $set;
    }

    public static function mark_sent( $member_id, $keys ) {
        self::ensure_tables(); global $wpdb;
        foreach ( array_slice( (array) $keys, 0, 100 ) as $k ) $wpdb->query( $wpdb->prepare( 'REPLACE INTO ' . self::t_sent() . ' (member_id, item_key, sent_at) VALUES (%d, %s, %s)', (int) $member_id, substr( (string) $k, 0, 80 ), current_time( 'mysql' ) ) );
        $wpdb->query( $wpdb->prepare( 'DELETE FROM ' . self::t_sent() . ' WHERE sent_at < %s', gmdate( 'Y-m-d H:i:s', time() - 14 * 86400 ) ) );
    }

    /* ---------------- sending ---------------- */

    /** One empty push to one phone. Returns 'ok', 'gone' (the phone left: forget it) or 'fail' (try again next time). The private key never leaves this function. */
    public static function tickle( $endpoint ) {
        if ( ! self::endpoint_ok( $endpoint ) ) return 'gone';
        $k = self::keys(); if ( ! $k ) return 'fail';
        $pem = $k['pem'];
        $tok = self::jwt( self::audience( $endpoint ), home_url( '/' ), time() + 12 * 3600, function ( $in ) use ( $pem ) { $sig = ''; openssl_sign( $in, $sig, $pem, OPENSSL_ALGO_SHA256 ); return $sig; } );
        if ( $tok === '' ) return 'fail';
        $r = wp_remote_post( $endpoint, array( 'timeout' => 8, 'redirection' => 0, 'body' => '', 'headers' => array(
            'Authorization' => 'vapid t=' . $tok . ', k=' . $k['public'], 'TTL' => '3600', 'Urgency' => 'high', 'Content-Length' => '0' ) ) );
        if ( is_wp_error( $r ) ) return 'fail';
        $code = (int) wp_remote_retrieve_response_code( $r );
        if ( $code >= 200 && $code < 300 ) return 'ok';
        return ( $code === 404 || $code === 410 ) ? 'gone' : 'fail';
    }

    /** Tickle every phone of one person. Returns the number of phones reached. A phone that left is forgotten; one that keeps failing (10 times) too. */
    public static function tickle_member( $member_id ) {
        global $wpdb; $reached = 0;
        foreach ( self::subs_of( $member_id ) as $s ) {
            $res = self::tickle( $s->endpoint );
            if ( $res === 'ok' ) { $reached++; $wpdb->query( $wpdb->prepare( 'UPDATE ' . self::t_subs() . ' SET last_ok = %s, fails = 0 WHERE id = %d', current_time( 'mysql' ), (int) $s->id ) ); }
            elseif ( $res === 'gone' ) $wpdb->query( $wpdb->prepare( 'DELETE FROM ' . self::t_subs() . ' WHERE id = %d', (int) $s->id ) );
            else { $wpdb->query( $wpdb->prepare( 'UPDATE ' . self::t_subs() . ' SET fails = fails + 1 WHERE id = %d', (int) $s->id ) ); $wpdb->query( $wpdb->prepare( 'DELETE FROM ' . self::t_subs() . ' WHERE id = %d AND fails >= 10', (int) $s->id ) ); }
        }
        return $reached;
    }

    /** The cron job (every 5 minutes). At most 40 people and about 20 seconds per run. */
    public static function tick() {
        self::ensure_tables(); global $wpdb; $t0 = time();
        $ids = (array) $wpdb->get_col( 'SELECT DISTINCT member_id FROM ' . self::t_subs() . ' LIMIT 40' );
        foreach ( $ids as $mid ) {
            if ( time() - $t0 > 20 ) break;
            $m = EtelID_DB::get_member( (int) $mid );
            $caps = $m ? EtelID_Staff::caps_for( $m ) : array();
            if ( ! $m || ! $caps ) { $wpdb->query( $wpdb->prepare( 'DELETE FROM ' . self::t_subs() . ' WHERE member_id = %d', (int) $mid ) ); continue; }   /* no longer staff, or a demo account while the Test period is OFF */
            $new = self::pick_new( EtelID_Inbox::collect( $caps ), EtelID_Inbox::read_set( $mid ), self::sent_set( $mid ) );
            if ( ! $new ) continue;
            $keys = array(); foreach ( $new as $it ) $keys[] = $it['key'];
            if ( self::tickle_member( $mid ) > 0 || ! self::subs_of( $mid ) ) self::mark_sent( $mid, $keys );
        }
    }

    public static function add_interval( $s ) { $s['etelid_5min'] = array( 'interval' => 300, 'display' => 'Every 5 minutes (Etel-ID alerts)' ); return $s; }

    public static function init() {
        add_filter( 'cron_schedules', array( __CLASS__, 'add_interval' ) );
        add_action( 'etelid_push_tick', array( __CLASS__, 'tick' ) );
        if ( function_exists( 'wp_next_scheduled' ) && ! wp_next_scheduled( 'etelid_push_tick' ) ) wp_schedule_event( time() + 120, 'etelid_5min', 'etelid_push_tick' );
    }
}
