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

    /* The order of the "next step" nudges. */
    public static function order() {
        return array( 'phone', 'twofa', 'passkey' );
    }

    /** $states: array of key => bool. Returns array( score 0-100, next key or '', done list ). */
    public static function compute( $states ) {
        $w = self::weights(); $score = 0; $done = array();
        foreach ( $w as $k => $pts ) {
            if ( ! empty( $states[ $k ] ) ) { $score += $pts; $done[] = $k; }
        }
        $next = '';
        foreach ( self::order() as $k ) {
            if ( empty( $states[ $k ] ) ) { $next = $k; break; }
        }
        return array( 'score' => $score, 'next' => $next, 'done' => $done );
    }

    /** The real states of one member. Read only. */
    public static function states( $member ) {
        $id = (int) $member->id;
        $s = array( 'password' => false, 'phone' => false, 'twofa' => false, 'passkey' => false );
        $s['password'] = ! empty( $member->pin_hash );
        if ( class_exists( 'EtelID_Phone_Verify' ) ) $s['phone'] = (bool) EtelID_Phone_Verify::is_verified( $member );
        if ( class_exists( 'EtelID_2FA' ) ) $s['twofa'] = (bool) EtelID_2FA::is_enabled( $id );
        if ( class_exists( 'EtelID_Webauthn' ) ) {
            $d = EtelID_Webauthn::devices_for_member( $id );
            $s['passkey'] = is_array( $d ) && count( $d ) > 0;
        }
        return $s;
    }
}
