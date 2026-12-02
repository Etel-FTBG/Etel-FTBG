<?php
/**
 * Etel-ID - the card OWNER's own NFC tools (shown in the portal "My NFC card").
 *
 *  - Freeze / unfreeze my card. Frozen = the card row status is 'frozen'.
 *    Every NFC check in class-etelid-nfc.php already needs status 'active',
 *    so a frozen card stops working everywhere with no other change.
 *    A 'revoked' card is never touched here.
 *  - Recent activity: the last events on the owner's card (tap, service,
 *    money received or paid, blocked tap), kept in its own small table.
 *
 * PHP 5.6+ compatible. ASCII only.
 */
if ( ! defined( 'ABSPATH' ) ) exit;

class EtelID_NFC_Owner {

    const TABLE   = 'etelid_nfc_events';
    const DB_VER  = '1.0';
    const KEEP    = 60;   // events kept per member

    public static function init() {
        add_action( 'plugins_loaded', array( __CLASS__, 'maybe_install' ), 20 );
        add_action( 'wp_ajax_etelid_nfc_owner_state',  array( __CLASS__, 'ajax_state' ) );
        add_action( 'wp_ajax_etelid_nfc_owner_freeze', array( __CLASS__, 'ajax_freeze' ) );
    }

    public static function maybe_install() {
        if ( self::DB_VER === get_option( 'etelid_nfc_owner_db' ) ) return;
        global $wpdb;
        $table = $wpdb->prefix . self::TABLE;
        $cc = $wpdb->get_charset_collate();
        $sql = "CREATE TABLE {$table} (
            id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
            member_id BIGINT UNSIGNED NOT NULL,
            kind VARCHAR(20) NOT NULL DEFAULT 'tap',
            summary VARCHAR(200) NOT NULL DEFAULT '',
            created_at DATETIME NOT NULL,
            PRIMARY KEY  (id),
            KEY member_id (member_id)
        ) {$cc};";
        require_once ABSPATH . 'wp-admin/includes/upgrade.php';
        dbDelta( $sql );
        update_option( 'etelid_nfc_owner_db', self::DB_VER );
    }

    /* Store one event; trims the member's list to the newest KEEP rows. */
    public static function record( $member_id, $kind, $summary ) {
        global $wpdb;
        $member_id = (int) $member_id;
        if ( $member_id <= 0 ) return;
        $table = $wpdb->prefix . self::TABLE;
        $wpdb->insert( $table, array(
            'member_id'  => $member_id,
            'kind'       => substr( sanitize_key( $kind ), 0, 20 ),
            'summary'    => substr( sanitize_text_field( $summary ), 0, 200 ),
            'created_at' => current_time( 'mysql' ),
        ), array( '%d', '%s', '%s', '%s' ) );
        $old = $wpdb->get_var( $wpdb->prepare(
            "SELECT id FROM {$table} WHERE member_id = %d ORDER BY id DESC LIMIT 1 OFFSET %d",
            $member_id, self::KEEP
        ) );
        if ( $old ) {
            $wpdb->query( $wpdb->prepare( "DELETE FROM {$table} WHERE member_id = %d AND id <= %d", $member_id, (int) $old ) );
        }
    }

    protected static function member_or_die() {
        check_ajax_referer( 'etelid_auth', 'nonce' );
        $member = EtelID_Auth::get_current_member();
        if ( ! $member ) wp_send_json_error( array( 'message' => 'Please sign in again.' ) );
        return $member;
    }

    /* Cards that can be frozen or unfrozen (never the revoked ones). */
    public static function cards_for( $member_id ) {
        global $wpdb;
        $t = $wpdb->prefix . Etelid_Nfc::TABLE;
        return $wpdb->get_results( $wpdb->prepare(
            "SELECT status, tap_count, last_tapped_at, issued_at FROM {$t} WHERE member_id = %d AND status IN ('active','frozen') ORDER BY id DESC",
            (int) $member_id
        ) );
    }

    public static function events_for( $member_id, $limit = 15 ) {
        global $wpdb;
        $t = $wpdb->prefix . self::TABLE;
        $rows = $wpdb->get_results( $wpdb->prepare(
            "SELECT kind, summary, created_at FROM {$t} WHERE member_id = %d ORDER BY id DESC LIMIT %d",
            (int) $member_id, (int) $limit
        ) );
        return is_array( $rows ) ? $rows : array();
    }

    public static function state_for( $member_id ) {
        $cards  = self::cards_for( $member_id );
        $frozen = false; $active = false; $taps = 0; $last = '';
        foreach ( $cards as $c ) {
            if ( 'frozen' === $c->status ) $frozen = true;
            if ( 'active' === $c->status ) $active = true;
            $taps += (int) $c->tap_count;
            if ( $c->last_tapped_at && $c->last_tapped_at > $last ) $last = $c->last_tapped_at;
        }
        return array(
            'has_card'    => ( $frozen || $active ),
            'frozen'      => ( $frozen && ! $active ),
            'tap_count'   => $taps,
            'last_tapped' => $last,
            'events'      => self::events_for( $member_id ),
        );
    }

    public static function ajax_state() {
        $member = self::member_or_die();
        wp_send_json_success( self::state_for( $member->id ) );
    }

    /* freeze=1 : active -> frozen.   freeze=0 : frozen -> active. */
    public static function set_frozen( $member_id, $freeze ) {
        global $wpdb;
        $t = $wpdb->prefix . Etelid_Nfc::TABLE;
        $from = $freeze ? 'active' : 'frozen';
        $to   = $freeze ? 'frozen' : 'active';
        $n = $wpdb->query( $wpdb->prepare(
            "UPDATE {$t} SET status = %s WHERE member_id = %d AND status = %s",
            $to, (int) $member_id, $from
        ) );
        return (int) $n;
    }

    public static function ajax_freeze() {
        $member = self::member_or_die();
        $freeze = ! empty( $_POST['freeze'] ) && '0' !== $_POST['freeze'];
        $n = self::set_frozen( $member->id, $freeze );
        if ( $n < 1 ) {
            wp_send_json_error( array( 'message' => $freeze ? 'No active card to freeze.' : 'No frozen card to unfreeze.' ) );
        }
        self::record( $member->id, 'freeze', $freeze ? 'You froze your card' : 'You unfroze your card' );
        if ( class_exists( 'EtelID_DB' ) ) {
            EtelID_DB::log( $member->id, $member->etel_id, $freeze ? 'nfc_card_frozen' : 'nfc_card_unfrozen', 'Owner ' . ( $freeze ? 'froze' : 'unfroze' ) . ' their NFC card from the portal' );
        }
        wp_send_json_success( self::state_for( $member->id ) );
    }
}
