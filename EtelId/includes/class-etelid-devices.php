<?php
/**
 * EtelID_Devices - "Devices signed in" for the Security center.
 * Lists ONLY the signed-in member's own sessions (no token, no hash, no IP is ever returned) and signs a device out.
 * It reuses the existing session table and EtelID_Auth::revoke_all_sessions(); it does not change how sessions are made or checked.
 * PHP 5.6 compatible, ASCII only.
 *
 * @package EtelID
 */
if ( ! defined( 'ABSPATH' ) ) exit;

class EtelID_Devices {

    public static function init() {
        add_action( 'wp_ajax_etelid_devices_revoke',               array( __CLASS__, 'ajax_revoke' ) );
        add_action( 'wp_ajax_nopriv_etelid_devices_revoke',        array( __CLASS__, 'ajax_revoke' ) );
        add_action( 'wp_ajax_etelid_devices_revoke_others',        array( __CLASS__, 'ajax_revoke_others' ) );
        add_action( 'wp_ajax_nopriv_etelid_devices_revoke_others', array( __CLASS__, 'ajax_revoke_others' ) );
    }

    private static function table() {
        global $wpdb;
        return $wpdb->prefix . EtelID_Auth::TABLE_SESSIONS;
    }

    /** "Chrome on Windows". Text only, never markup. */
    public static function device_name( $ua ) {
        $ua = (string) $ua;
        $b = '';
        if ( strpos( $ua, 'Edg/' ) !== false || strpos( $ua, 'EdgA/' ) !== false ) $b = 'Edge';
        elseif ( strpos( $ua, 'OPR/' ) !== false || strpos( $ua, 'Opera' ) !== false ) $b = 'Opera';
        elseif ( strpos( $ua, 'Firefox/' ) !== false || strpos( $ua, 'FxiOS' ) !== false ) $b = 'Firefox';
        elseif ( strpos( $ua, 'Chrome/' ) !== false || strpos( $ua, 'CriOS' ) !== false ) $b = 'Chrome';
        elseif ( strpos( $ua, 'Safari/' ) !== false ) $b = 'Safari';
        $o = '';
        if ( strpos( $ua, 'Windows' ) !== false ) $o = 'Windows';
        elseif ( strpos( $ua, 'Android' ) !== false ) $o = 'Android';
        elseif ( strpos( $ua, 'iPhone' ) !== false ) $o = 'iPhone';
        elseif ( strpos( $ua, 'iPad' ) !== false ) $o = 'iPad';
        elseif ( strpos( $ua, 'Macintosh' ) !== false || strpos( $ua, 'Mac OS X' ) !== false ) $o = 'Mac';
        elseif ( strpos( $ua, 'Linux' ) !== false || strpos( $ua, 'X11' ) !== false ) $o = 'Linux';
        if ( $b !== '' && $o !== '' ) return $b . ' on ' . $o;
        if ( $b !== '' ) return $b;
        if ( $o !== '' ) return $o;
        return 'Unknown device';
    }

    /** The member's own live sessions, newest first. Keys: id, device, signed_in, current. */
    public static function list_for( $member_id, $raw_token = '' ) {
        global $wpdb;
        $t = self::table();
        $cur = $raw_token !== '' ? hash( 'sha256', $raw_token ) : '';
        $rows = $wpdb->get_results( $wpdb->prepare(
            "SELECT id, ua, created_at, expires_at, (token = %s) AS is_current FROM {$t} WHERE member_id = %d AND expires_at > %s ORDER BY id DESC LIMIT 20",
            $cur, (int) $member_id, date( 'Y-m-d H:i:s' )
        ) );
        $out = array();
        if ( is_array( $rows ) ) {
            foreach ( $rows as $r ) {
                $out[] = array(
                    'id'        => (int) $r->id,
                    'device'    => self::device_name( $r->ua ),
                    'signed_in' => date( 'd M, H:i', strtotime( $r->created_at ) ),
                    'current'   => ( $cur !== '' && (int) $r->is_current === 1 ),
                );
            }
        }
        return $out;
    }

    /** Sign out ONE other device of this member. Never the current session. */
    public static function revoke( $member_id, $session_id, $raw_token ) {
        global $wpdb;
        $session_id = (int) $session_id;
        if ( $session_id <= 0 || $raw_token === '' ) return false;
        $n = $wpdb->query( $wpdb->prepare(
            "DELETE FROM " . self::table() . " WHERE id = %d AND member_id = %d AND token <> %s",
            $session_id, (int) $member_id, hash( 'sha256', $raw_token )
        ) );
        return (int) $n > 0;
    }

    /** Sign out every other device. Without the current cookie it does nothing (it must never sign this device out by mistake). */
    public static function revoke_others( $member_id, $raw_token ) {
        if ( $raw_token === '' ) return 0;
        return (int) EtelID_Auth::revoke_all_sessions( (int) $member_id, $raw_token );
    }

    private static function who() {
        check_ajax_referer( 'etelid_auth', 'nonce' );
        $m = EtelID_Auth::get_current_member();
        if ( ! $m ) wp_send_json_error( array( 'message' => 'Please sign in again.' ) );
        return $m;
    }

    private static function cookie() {
        return isset( $_COOKIE[ EtelID_Auth::SESSION_COOKIE ] ) ? sanitize_text_field( wp_unslash( $_COOKIE[ EtelID_Auth::SESSION_COOKIE ] ) ) : '';
    }

    public static function ajax_revoke() {
        $m  = self::who();
        $id = isset( $_POST['id'] ) ? (int) $_POST['id'] : 0;
        if ( ! self::revoke( $m->id, $id, self::cookie() ) ) {
            wp_send_json_error( array( 'message' => 'Could not sign that device out. It may already be signed out.' ) );
        }
        EtelID_DB::log( $m->id, $m->etel_id, 'device_signout', 'Signed out one device from the Security center' );
        wp_send_json_success( array( 'message' => 'Device signed out.' ) );
    }

    public static function ajax_revoke_others() {
        $m = self::who();
        $n = self::revoke_others( $m->id, self::cookie() );
        EtelID_DB::log( $m->id, $m->etel_id, 'device_signout', 'Signed out all other devices from the Security center' );
        wp_send_json_success( array( 'message' => 'Other devices signed out.', 'count' => $n ) );
    }
}
