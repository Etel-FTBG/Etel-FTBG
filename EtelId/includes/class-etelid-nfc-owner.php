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
    const DB_VER  = '1.1';
    const KEEP    = 300;  // events kept per member
    const LIMIT_MAX = 1000000;   // ETB, upper bound of the daily limit a member can set

    public static function init() {
        add_action( 'plugins_loaded', array( __CLASS__, 'maybe_install' ), 20 );
        add_action( 'wp_ajax_etelid_nfc_owner_state',  array( __CLASS__, 'ajax_state' ) );
        add_action( 'wp_ajax_etelid_nfc_owner_freeze', array( __CLASS__, 'ajax_freeze' ) );
        add_action( 'wp_ajax_etelid_nfc_owner_limit',  array( __CLASS__, 'ajax_limit' ) );
        add_action( 'wp_ajax_etelid_nfc_tap_freeze', array( __CLASS__, 'ajax_tap_freeze' ) );
        add_action( 'wp_ajax_nopriv_etelid_nfc_tap_freeze', array( __CLASS__, 'ajax_tap_freeze' ) );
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
            amount DECIMAL(12,2) NULL DEFAULT NULL,
            created_at DATETIME NOT NULL,
            PRIMARY KEY  (id),
            KEY member_id (member_id)
        ) {$cc};";
        require_once ABSPATH . 'wp-admin/includes/upgrade.php';
        dbDelta( $sql );
        update_option( 'etelid_nfc_owner_db', self::DB_VER );
    }

    /* Store one event; trims the member's list to the newest KEEP rows. */
    public static function record( $member_id, $kind, $summary, $amount = null ) {
        global $wpdb;
        $member_id = (int) $member_id;
        if ( $member_id <= 0 ) return;
        $table = $wpdb->prefix . self::TABLE;
        $row = array(
            'member_id'  => $member_id,
            'kind'       => substr( sanitize_key( $kind ), 0, 20 ),
            'summary'    => substr( sanitize_text_field( $summary ), 0, 200 ),
            'created_at' => current_time( 'mysql' ),
        );
        $fmt = array( '%d', '%s', '%s', '%s' );
        if ( null !== $amount && is_numeric( $amount ) && $amount >= 0 ) {
            $row['amount'] = round( (float) $amount, 2 );
            $fmt[] = '%f';
        }
        $wpdb->insert( $table, $row, $fmt );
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

    /* ---------- daily pay limit (money that leaves the OWNER's wallet by tap-to-pay) ---------- */

    public static function limit_get( $member_id ) {
        return max( 0.0, (float) get_option( 'etelid_nfc_limit_' . (int) $member_id, 0 ) );
    }

    /* 0 = no limit. Anything else is clamped to 0.01 .. LIMIT_MAX. */
    public static function limit_set( $member_id, $value ) {
        $v = is_numeric( $value ) ? (float) $value : 0.0;
        if ( $v <= 0 ) { $v = 0.0; }
        elseif ( $v < 0.01 ) { $v = 0.01; }
        elseif ( $v > self::LIMIT_MAX ) { $v = (float) self::LIMIT_MAX; }
        update_option( 'etelid_nfc_limit_' . (int) $member_id, round( $v, 2 ), 'no' );
        return round( $v, 2 );
    }

    public static function spent_today( $member_id ) {
        $raw = (string) get_option( 'etelid_nfc_spent_' . (int) $member_id, '' );
        $p = explode( '|', $raw );
        if ( 2 === count( $p ) && $p[0] === current_time( 'Y-m-d' ) ) { return max( 0.0, (float) $p[1] ); }
        return 0.0;
    }

    public static function spent_add( $member_id, $amount ) {
        $total = self::spent_today( $member_id ) + max( 0.0, (float) $amount );
        update_option( 'etelid_nfc_spent_' . (int) $member_id, current_time( 'Y-m-d' ) . '|' . round( $total, 2 ), 'no' );
        return $total;
    }

    /* '' when the payment is allowed, else the message to show. */
    public static function limit_error( $member_id, $amount ) {
        $lim = self::limit_get( $member_id );
        if ( $lim <= 0 ) return '';
        $used = self::spent_today( $member_id );
        if ( $used + (float) $amount > $lim + 0.00001 ) {
            return 'Daily tap-to-pay limit reached. Limit ' . number_format( $lim, 2 ) . ' ETB, already used today ' . number_format( $used, 2 ) . ' ETB.';
        }
        return '';
    }

    /* Today's numbers for the card: taps, services, money received, money paid. */
    public static function today_summary( $member_id ) {
        global $wpdb;
        $t = $wpdb->prefix . self::TABLE;
        $rows = $wpdb->get_results( $wpdb->prepare(
            "SELECT kind, COUNT(*) AS c, COALESCE(SUM(amount),0) AS s FROM {$t} WHERE member_id = %d AND created_at >= %s GROUP BY kind",
            (int) $member_id, current_time( 'Y-m-d' ) . ' 00:00:00'
        ) );
        $o = array( 'taps' => 0, 'services' => 0, 'received' => 0, 'received_etb' => 0.0, 'paid' => 0, 'paid_etb' => 0.0 );
        if ( is_array( $rows ) ) {
            foreach ( $rows as $r ) {
                if ( ! isset( $r->kind ) ) continue;
                if ( 'tap' === $r->kind ) { $o['taps'] = (int) $r->c; }
                elseif ( 'service' === $r->kind ) { $o['services'] = (int) $r->c; }
                elseif ( 'received' === $r->kind ) { $o['received'] = (int) $r->c; $o['received_etb'] = round( (float) $r->s, 2 ); }
                elseif ( 'paid' === $r->kind ) { $o['paid'] = (int) $r->c; $o['paid_etb'] = round( (float) $r->s, 2 ); }
            }
        }
        return $o;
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
            'limit'       => self::limit_get( $member_id ),
            'spent_today' => self::spent_today( $member_id ),
            'today'       => self::today_summary( $member_id ),
        );
    }

    public static function ajax_state() {
        $member = self::member_or_die();
        wp_send_json_success( self::state_for( $member->id ) );
    }

    public static function ajax_limit() {
        $member = self::member_or_die();
        $raw = isset( $_POST['limit'] ) ? trim( (string) wp_unslash( $_POST['limit'] ) ) : '';
        if ( '' !== $raw && ! is_numeric( $raw ) ) {
            wp_send_json_error( array( 'message' => 'Enter a number, or 0 for no limit.' ) );
        }
        $v = self::limit_set( $member->id, $raw );
        self::record( $member->id, 'limit', $v > 0 ? 'Daily tap-to-pay limit set to ' . number_format( $v, 2 ) . ' ETB' : 'Daily tap-to-pay limit removed' );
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
        /* Freezing stays one tap (a lost card must stop at once). UNFREEZING needs the member's current password: a thief with the
         * phone or an open session must not be able to switch a blocked card back on. Staff can still unfreeze from the console. */
        if ( ! $freeze ) {
            $pwk = 'unfreeze_' . (int) $member->id;
            if ( EtelID_Security::fail_blocked( $pwk, 5, 900 ) ) {
                wp_send_json_error( array( 'message' => 'Too many wrong passwords. Try again in 15 minutes.' ) );
            }
            $cur = isset( $_POST['current_password'] ) ? (string) wp_unslash( $_POST['current_password'] ) : '';
            if ( $cur === '' ) {
                wp_send_json_error( array( 'message' => 'To unfreeze your card, enter your current password.', 'need_password' => true ) );
            }
            if ( ! EtelID_Auth::verify_password( $cur, $member->pin_hash ) ) {
                EtelID_Security::fail_hit( $pwk, 900 );
                EtelID_DB::log( $member->id, $member->etel_id, 'login_failed', 'Wrong password when unfreezing card' );
                wp_send_json_error( array( 'message' => 'Your current password is not correct.' ) );
            }
            EtelID_Security::fail_clear( $pwk );
        }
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

    /* Freeze from the tap page: the OWNER taps their own card, signs in with
       their own EtelID (password checked again here), and may freeze it.
       Freeze only: to unfreeze, the card is off, so the owner uses the portal (and types the password there). */
    public static function ajax_tap_freeze() {
        if ( ! check_ajax_referer( 'etelid_public', 'nonce', false ) ) {
            wp_send_json_error( array( 'message' => 'Session expired, please reload the page.' ) );
        }
        $token = isset( $_POST['token'] ) ? sanitize_text_field( wp_unslash( $_POST['token'] ) ) : '';
        $ident = isset( $_POST['identifier'] ) ? sanitize_text_field( wp_unslash( $_POST['identifier'] ) ) : '';
        $pass  = isset( $_POST['password'] ) ? (string) $_POST['password'] : '';
        if ( '' === $token || '' === $ident || '' === $pass ) {
            wp_send_json_error( array( 'message' => 'Missing required fields.' ) );
        }
        $r = Etelid_Nfc::resolve_token( $token );
        if ( ! $r ) wp_send_json_error( array( 'message' => 'This card is not active.' ) );
        $ip = class_exists( 'EtelID_Security' ) ? EtelID_Security::get_ip() : '';
        if ( class_exists( 'EtelID_Security' ) && ! EtelID_Security::rate_limit( 'nfc_tapfreeze_' . md5( $ip . $token ), 10, 900 ) ) {
            wp_send_json_error( array( 'message' => 'Too many attempts. Please wait a few minutes.' ) );
        }
        $who = EtelID_DB::get_by_etel_id( strtoupper( $ident ) );
        if ( ! $who ) $who = EtelID_DB::find_by_phone( $ident );
        if ( ! $who || ! Etelid_Nfc::verify_member_password( $who, $pass ) ) {
            wp_send_json_error( array( 'message' => 'Incorrect Etel-ID or password.' ) );
        }
        if ( (int) $who->id !== (int) $r['member']->id ) {
            wp_send_json_error( array( 'message' => 'Only the owner of this card can freeze it.' ) );
        }
        $n = self::set_frozen( $who->id, true );
        if ( $n < 1 ) wp_send_json_error( array( 'message' => 'No active card to freeze.' ) );
        self::record( $who->id, 'freeze', 'You froze your card from a tap' );
        if ( class_exists( 'EtelID_DB' ) ) {
            EtelID_DB::log( $who->id, $who->etel_id, 'nfc_card_frozen', 'Owner froze their NFC card from the tap page' );
        }
        wp_send_json_success( array( 'frozen' => true ) );
    }
}
