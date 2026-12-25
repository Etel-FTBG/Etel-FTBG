<?php
/**
 * EtelID_Card_Block - "Lost card": block the NFC card in one tap, say why, order a new one.
 * Blocking reuses the existing card freeze: the card row status becomes 'frozen', and every NFC check
 * (the tap page, resolve_token, emergency info, tap-to-pay) already needs status 'active', so the card
 * stops working AT ONCE everywhere. It never touches the account, the sessions, the passkeys, two-step or the
 * Etel-ID: they keep working on the phone. Only the signed-in owner can use it, only on their OWN cards.
 * PHP 5.6 compatible, ASCII only.
 *
 * @package EtelID
 */
if ( ! defined( 'ABSPATH' ) ) exit;

class EtelID_Card_Block {

    const OPT = 'etelid_card_block_';

    public static function init() {
        add_action( 'wp_ajax_etelid_card_block',  array( __CLASS__, 'ajax_block' ) );
        add_action( 'wp_ajax_etelid_card_reason', array( __CLASS__, 'ajax_reason' ) );
        add_action( 'wp_ajax_etelid_card_order',  array( __CLASS__, 'ajax_order' ) );
    }

    public static function reasons() {
        return array( 'lost' => 'Lost', 'stolen' => 'Stolen', 'broken' => 'Broken', 'other' => 'Something else' );
    }

    public static function clean_reason( $r ) {
        $r = strtolower( trim( (string) $r ) );
        $all = self::reasons();
        return isset( $all[ $r ] ) ? $r : 'other';
    }

    private static function now() { return strtotime( current_time( 'mysql' ) ); }

    private static function data( $member_id ) {
        $d = get_option( self::OPT . (int) $member_id, array() );
        return is_array( $d ) ? $d : array();
    }

    /** Block (freeze) all active NFC cards of this member. Returns how many were blocked. */
    public static function block( $member, $reason = 'other' ) {
        $reason = self::clean_reason( $reason );
        $n = (int) EtelID_NFC_Owner::set_frozen( (int) $member->id, true );
        if ( $n > 0 ) {
            $all = self::reasons();
            update_option( self::OPT . (int) $member->id, array( 'reason' => $reason, 'at' => current_time( 'mysql' ), 'ordered_at' => '' ), false );
            EtelID_NFC_Owner::record( $member->id, 'block', 'You blocked your card (' . strtolower( $all[ $reason ] ) . ')' );
            EtelID_DB::log( $member->id, $member->etel_id, 'nfc_card_blocked', 'Owner blocked their NFC card (reason: ' . $reason . ')' );
        }
        return $n;
    }

    /** Step 2: tell us what happened (only after a block). */
    public static function set_reason( $member, $reason ) {
        $st = self::state( $member );
        if ( ! $st['blocked'] ) return false;
        $reason = self::clean_reason( $reason );
        $d = self::data( $member->id ); $d['reason'] = $reason;
        update_option( self::OPT . (int) $member->id, $d, false );
        EtelID_DB::log( $member->id, $member->etel_id, 'nfc_card_blocked', 'Owner said the blocked card is: ' . $reason );
        return true;
    }

    /** Step 3: order a new card. Needs a blocked card; once a day at most. */
    public static function order( $member ) {
        $st = self::state( $member );
        if ( ! $st['blocked'] ) return false;
        $d = self::data( $member->id );
        if ( ! empty( $d['ordered_at'] ) && self::now() - strtotime( $d['ordered_at'] ) < 86400 ) return false;
        $d['ordered_at'] = current_time( 'mysql' );
        update_option( self::OPT . (int) $member->id, $d, false );
        EtelID_NFC_Owner::record( $member->id, 'order', 'You asked for a new card' );
        EtelID_DB::log( $member->id, $member->etel_id, 'nfc_card_order', 'New NFC card requested (reason: ' . $st['reason'] . ')' );
        return true;
    }

    /** What the Lost card screen needs. */
    public static function state( $member ) {
        global $wpdb;
        $t = $wpdb->prefix . Etelid_Nfc::TABLE;
        $rows = $wpdb->get_results( $wpdb->prepare( "SELECT status FROM {$t} WHERE member_id = %d AND status IN ('active','frozen')", (int) $member->id ) );
        $act = 0; $fro = 0;
        if ( is_array( $rows ) ) foreach ( $rows as $r ) { if ( $r->status === 'active' ) $act++; else $fro++; }
        $blocked = ( $fro > 0 && $act === 0 );
        $d = $blocked ? self::data( $member->id ) : array();
        return array(
            'has_card' => ( $act + $fro ) > 0,
            'blocked'  => $blocked,
            'reason'   => isset( $d['reason'] ) ? self::clean_reason( $d['reason'] ) : 'other',
            'ordered'  => ! empty( $d['ordered_at'] ),
        );
    }

    private static function who() {
        check_ajax_referer( 'etelid_auth', 'nonce' );
        $m = EtelID_Auth::get_current_member();
        if ( ! $m ) wp_send_json_error( array( 'message' => 'Please sign in again.' ) );
        if ( ! EtelID_Security::rate_limit( 'card_block_' . (int) $m->id, 10, 3600 ) ) wp_send_json_error( array( 'message' => 'Too many tries. Please wait a while.' ) );
        return $m;
    }

    public static function ajax_block() {
        $m = self::who();
        $r = isset( $_POST['reason'] ) ? wp_unslash( $_POST['reason'] ) : '';
        if ( self::block( $m, $r ) < 1 ) wp_send_json_error( array( 'message' => 'There is no active NFC card to block.' ) );
        wp_send_json_success( self::state( $m ) );
    }

    public static function ajax_reason() {
        $m = self::who();
        $r = isset( $_POST['reason'] ) ? wp_unslash( $_POST['reason'] ) : '';
        if ( ! self::set_reason( $m, $r ) ) wp_send_json_error( array( 'message' => 'Block the card first.' ) );
        wp_send_json_success( self::state( $m ) );
    }

    public static function ajax_order() {
        $m = self::who();
        if ( ! self::order( $m ) ) wp_send_json_error( array( 'message' => 'A new card was already asked for today, or the card is not blocked.' ) );
        wp_send_json_success( self::state( $m ) );
    }
}
