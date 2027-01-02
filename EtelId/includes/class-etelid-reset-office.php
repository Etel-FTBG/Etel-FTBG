<?php
/**
 * Etel-ID - password reset through the ETEL office (while SMS is not ready, and for anyone who can not get a code).
 *
 * The member picks "ETEL office" on the reset page. That only writes a request. An admin with the "password.reset" right sees it in the
 * console, presses "Make code", calls the phone number ON FILE and reads the 6-digit code. The member types it on the same reset page,
 * which is the normal step 2 (EtelID_Password_Reset::reset_password). Every step is written to the audit log; the code itself never is.
 * Accounts of the site admin and of staff are refused: their passwords are not reset this way.
 *
 * No new table: rows in the password-reset table. channel "office_req" = waiting (its empty code_hash can never match), "office" = code.
 * PHP 5.6+ compatible. ASCII only.
 */
if ( ! defined( 'ABSPATH' ) ) exit;

class EtelID_Reset_Office {

    const CODE_MINUTES = 30;

    public static function init() {
        foreach ( array( 'etelid_panel_reset_requests' => 'requests', 'etelid_panel_reset_code' => 'make_code', 'etelid_panel_reset_dismiss' => 'dismiss',
                'etelid_panel_reset_ways' => 'ways', 'etelid_panel_reset_ways_save' => 'ways_save',
                'etelid_panel_session_get' => 'session_get', 'etelid_panel_session_save' => 'session_save' ) as $action => $method ) {
            add_action( 'wp_ajax_' . $action, array( __CLASS__, $method ) );
            add_action( 'wp_ajax_nopriv_' . $action, array( __CLASS__, $method ) ); /* Etel-ID staff are not WordPress users; guard() is the gate */
        }
    }

    /* The ways to get a code that the owner can switch. SMS starts OFF until the provider is ready. */
    public static function all_ways() {
        return array( 'email' => 'Email', 'telegram' => 'Telegram', 'sms' => 'SMS to the phone', 'office' => 'ETEL office calls' );
    }

    public static function off_ways() {
        $off = get_option( 'etelid_reset_ways_off', array( 'sms' ) );
        return is_array( $off ) ? $off : array( 'sms' );
    }

    public static function is_on( $way ) {
        return ! in_array( $way, self::off_ways(), true );
    }

    public static function ways() {
        self::guard();
        $out = array();
        foreach ( self::all_ways() as $key => $label ) $out[] = array( 'key' => $key, 'label' => $label, 'on' => self::is_on( $key ) );
        wp_send_json_success( array( 'ways' => $out ) );
    }

    public static function ways_save() {
        $admin = self::guard();
        $on = isset( $_POST['on'] ) ? array_map( 'sanitize_key', explode( ',', (string) wp_unslash( $_POST['on'] ) ) ) : array();
        $off = array_values( array_diff( array_keys( self::all_ways() ), $on ) );
        if ( count( $off ) === count( self::all_ways() ) ) wp_send_json_error( array( 'message' => 'Keep at least one way on, or nobody can reset a password.' ) );
        update_option( 'etelid_reset_ways_off', $off );
        EtelID_DB::log( $admin->id, $admin->etel_id, 'updated', 'Password reset ways switched off: ' . ( $off ? implode( ', ', $off ) : 'none' ) );
        wp_send_json_success( array( 'message' => 'Saved.' ) );
    }

    /* Sign-in time (site admin only, like the switches above: these actions are not in the staff map). */
    public static function session_get() {
        self::guard();
        wp_send_json_success( array( 'days' => (int) round( EtelID_Auth::session_seconds() / 86400 ) ) );
    }

    public static function session_save() {
        $admin = self::guard();
        $days = isset( $_POST['days'] ) ? trim( (string) wp_unslash( $_POST['days'] ) ) : '';
        if ( ! ctype_digit( $days ) || (int) $days < 1 || (int) $days > 90 ) wp_send_json_error( array( 'message' => 'Type a number of days from 1 to 90.' ) );
        update_option( 'etelid_session_days', (int) $days );
        EtelID_DB::log( $admin->id, $admin->etel_id, 'updated', 'Sign-in time set to ' . (int) $days . ' days' );
        wp_send_json_success( array( 'message' => 'Saved. It counts from the next sign-in.' ) );
    }

    /* The one answer of the public reset page, whether or not the account exists. */
    public static function message() {
        return 'If that account exists, your request was sent to the ETEL office. We will call the phone number on your account and give you a code.';
    }

    /* Called by the reset page. One waiting request per member; it stays one day. */
    public static function request( $member ) {
        global $wpdb;
        $t = EtelID_DB::t_password_resets();
        $waiting = $wpdb->get_var( $wpdb->prepare( "SELECT id FROM $t WHERE member_id = %d AND channel = 'office_req' AND used = 0 AND expires_at > NOW() LIMIT 1", $member->id ) );
        if ( $waiting ) return;
        $wpdb->query( $wpdb->prepare( "INSERT INTO $t (member_id, code_hash, channel, expires_at, used, created_at) VALUES (%d, '', 'office_req', NOW() + INTERVAL 1 DAY, 0, NOW())", $member->id ) );
        EtelID_DB::log( $member->id, $member->etel_id, 'reset_requested', 'Asked the ETEL office for a password reset code' );
    }

    private static function guard() {
        if ( ! check_ajax_referer( 'etelid_auth', 'nonce', false ) ) wp_send_json_error( array( 'message' => 'Your session has expired. Please refresh the page and try again.' ) );
        $admin  = EtelID_Auth::get_current_member();
        $action = isset( $_REQUEST['action'] ) ? sanitize_key( wp_unslash( $_REQUEST['action'] ) ) : '';
        if ( ! $admin || ! EtelID_Staff::can( $admin, $action ) ) wp_send_json_error( array( 'message' => 'Not authorized.' ) );
        return $admin;
    }

    /* The waiting request behind an id, with its member; ends the call when it is gone. */
    private static function waiting_one() {
        global $wpdb;
        $id  = absint( isset( $_POST['id'] ) ? $_POST['id'] : 0 );
        $row = $wpdb->get_row( $wpdb->prepare( "SELECT * FROM " . EtelID_DB::t_password_resets() . " WHERE id = %d AND channel = 'office_req' AND used = 0 AND expires_at > NOW()", $id ) );
        $member = $row ? EtelID_DB::get_member( $row->member_id ) : null;
        if ( ! $member ) wp_send_json_error( array( 'message' => 'This request is no longer waiting. Refresh the list.' ) );
        return array( $row, $member );
    }

    public static function requests() {
        self::guard();
        global $wpdb;
        $rows = $wpdb->get_results( "SELECT * FROM " . EtelID_DB::t_password_resets() . " WHERE channel = 'office_req' AND used = 0 AND expires_at > NOW() ORDER BY id ASC LIMIT 200" );
        $out = array();
        foreach ( $rows as $row ) {
            $m = EtelID_DB::get_member( $row->member_id );
            if ( $m ) $out[] = array( 'id' => (int) $row->id, 'etel_id' => $m->etel_id, 'name' => $m->full_name, 'phone' => $m->phone, 'time' => $row->created_at );
        }
        wp_send_json_success( array( 'requests' => $out ) );
    }

    public static function make_code() {
        $admin = self::guard();
        list( $row, $member ) = self::waiting_one();
        if ( EtelID_Auth::is_site_admin( $member ) || EtelID_Staff::staff_row( $member->id ) ) {
            wp_send_json_error( array( 'message' => 'This is an admin or staff account. Its password is not reset with an office code.' ) );
        }
        global $wpdb;
        $t    = EtelID_DB::t_password_resets();
        $code = str_pad( (string) random_int( 0, 999999 ), 6, '0', STR_PAD_LEFT );
        /* two admins pressing at once: only the one who closes the request makes a code */
        if ( ! $wpdb->query( $wpdb->prepare( "UPDATE $t SET used = 1 WHERE id = %d AND used = 0", $row->id ) ) ) wp_send_json_error( array( 'message' => 'Someone else just answered this request.' ) );
        $wpdb->query( $wpdb->prepare( "INSERT INTO $t (member_id, code_hash, channel, expires_at, used, created_at) VALUES (%d, %s, 'office', NOW() + INTERVAL %d MINUTE, 0, NOW())",
            $member->id, password_hash( $code, PASSWORD_DEFAULT ), self::CODE_MINUTES ) );
        EtelID_DB::log( $member->id, $member->etel_id, 'reset_admin_issued', 'Office reset code made by ' . $admin->full_name . ' (admin #' . $admin->id . ')' );
        wp_send_json_success( array( 'code' => $code, 'name' => $member->full_name, 'phone' => $member->phone, 'minutes' => self::CODE_MINUTES ) );
    }

    public static function dismiss() {
        $admin = self::guard();
        list( $row, $member ) = self::waiting_one();
        global $wpdb;
        $wpdb->update( EtelID_DB::t_password_resets(), array( 'used' => 1 ), array( 'id' => $row->id ) );
        EtelID_DB::log( $member->id, $member->etel_id, 'updated', 'Office reset request closed without a code by ' . $admin->full_name );
        wp_send_json_success( array( 'message' => 'Request closed.' ) );
    }
}
EtelID_Reset_Office::init();
