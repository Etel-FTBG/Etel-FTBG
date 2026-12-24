<?php
/**
 * EtelID_Score - the account safety score shown on Home (from REAL states, never a guess).
 * password 40 + phone verified 20 + two-step 30 + passkey 10 = 100. A state that is unknown counts as NOT done.
 * PHP 5.6 compatible, ASCII only.
 *
 * @package EtelID
 */
if ( ! defined( 'ABSPATH' ) ) exit;

class EtelID_Score {

    public static function weights() {
        return array( 'password' => 40, 'phone' => 20, 'twofa' => 30, 'passkey' => 10 );
    }

    /* The order of the "next step" nudges. An old password comes last. */
    public static function order() {
        return array( 'phone', 'twofa', 'passkey' );
    }

    const OLD_DAYS = 365;
    const OLD_PASSWORD_POINTS = 25;

    /** $states: array of key => bool. Returns array( score 0-100, next key or '', done list ). */
    public static function compute( $states ) {
        $w = self::weights(); $score = 0; $done = array();
        foreach ( $w as $k => $pts ) {
            if ( ! empty( $states[ $k ] ) ) {
                if ( $k === 'password' && ! empty( $states['password_old'] ) ) $pts = self::OLD_PASSWORD_POINTS;
                $score += $pts; $done[] = $k;
            }
        }
        $next = '';
        foreach ( self::order() as $k ) {
            if ( empty( $states[ $k ] ) ) { $next = $k; break; }
        }
        if ( $next === '' && ! empty( $states['password'] ) && ! empty( $states['password_old'] ) ) $next = 'password';
        return array( 'score' => $score, 'next' => $next, 'done' => $done );
    }

    /** The score after the next step is done. */
    public static function after( $c ) {
        $w = self::weights(); $n = $c['next'];
        if ( $n === '' ) return $c['score'];
        if ( $n === 'password' ) return min( 100, $c['score'] + $w['password'] - self::OLD_PASSWORD_POINTS );
        return min( 100, $c['score'] + ( isset( $w[ $n ] ) ? $w[ $n ] : 0 ) );
    }

    /** Days since the last password change (from the audit log; else since the account was made). -1 = unknown. */
    public static function password_days( $member, $now = null ) {
        global $wpdb;
        $now = $now ? $now : time();
        $t = EtelID_DB::t_log();
        $last = $wpdb->get_var( $wpdb->prepare(
            "SELECT created_at FROM {$t} WHERE member_id = %d AND ( event = 'password_reset' OR ( event = 'updated' AND detail LIKE %s ) ) ORDER BY id DESC LIMIT 1",
            (int) $member->id, 'Password changed%'
        ) );
        if ( ! $last && isset( $member->created_at ) ) $last = $member->created_at;
        $ts = $last ? strtotime( $last ) : 0;
        if ( ! $ts ) return -1;
        return max( 0, (int) floor( ( $now - $ts ) / 86400 ) );
    }

    /** The real states of one member. Read only. */
    public static function states( $member ) {
        $id = (int) $member->id;
        $s = array( 'password' => false, 'password_old' => false, 'phone' => false, 'twofa' => false, 'passkey' => false );
        $s['password'] = ! empty( $member->pin_hash );
        $days = $s['password'] ? self::password_days( $member ) : -1;
        $s['password_old'] = $days > self::OLD_DAYS;
        if ( class_exists( 'EtelID_Phone_Verify' ) ) $s['phone'] = (bool) EtelID_Phone_Verify::is_verified( $member );
        if ( class_exists( 'EtelID_2FA' ) ) $s['twofa'] = (bool) EtelID_2FA::is_enabled( $id );
        if ( class_exists( 'EtelID_Webauthn' ) ) {
            $d = EtelID_Webauthn::devices_for_member( $id );
            $s['passkey'] = is_array( $d ) && count( $d ) > 0;
        }
        return $s;
    }
}
