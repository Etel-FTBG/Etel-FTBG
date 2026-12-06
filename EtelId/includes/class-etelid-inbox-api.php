<?php
/**
 * Etel-ID - notification centre endpoints for the admin console.
 *
 *   etelid_inbox        list (tab, severity, q) or counts only (count_only=1, used by the bell every minute)
 *   etelid_inbox_mark   mark items read: keys=a,b,c or all=1 (all = every item in the current tab)
 *
 * Any console user may call them, but they only ever get the items their role may see (EtelID_Inbox::sources_for),
 * and read marks are per person. PHP 5.6 compatible, ASCII only.
 */
if ( ! defined( 'ABSPATH' ) ) exit;

class EtelID_Inbox_API {

    public static function init() {
        $map = array( 'etelid_inbox' => 'inbox', 'etelid_inbox_mark' => 'mark' );
        foreach ( $map as $action => $method ) {
            add_action( 'wp_ajax_'        . $action, array( __CLASS__, $method ) );
            add_action( 'wp_ajax_nopriv_' . $action, array( __CLASS__, $method ) );
        }
    }

    private static function guard() {
        if ( ! check_ajax_referer( 'etelid_auth', 'nonce', false ) ) {
            wp_send_json_error( array( 'message' => 'Your session has expired. Please refresh the page and try again.' ) );
        }
        $member = EtelID_Auth::get_current_member();
        $caps = $member ? EtelID_Staff::caps_for( $member ) : array();
        if ( ! $member || ! $caps ) wp_send_json_error( array( 'message' => 'Not authorized.' ) );
        return array( $member, $caps );
    }

    private static function post( $k ) {
        return isset( $_POST[ $k ] ) ? trim( sanitize_text_field( wp_unslash( $_POST[ $k ] ) ) ) : '';
    }

    public static function inbox() {
        list( $member, $caps ) = self::guard();
        $items = EtelID_Inbox::collect( $caps );
        $read  = EtelID_Inbox::read_set( $member->id );
        $c = EtelID_Inbox::counts( $items, $read );
        if ( self::post( 'count_only' ) === '1' ) wp_send_json_success( array( 'unread' => $c['unread'], 'critical' => $c['critical'] ) );
        $tab = self::post( 'tab' ); if ( ! isset( EtelID_Inbox::tabs()[ $tab ] ) ) $tab = 'all';
        $sev = self::post( 'severity' ); if ( ! in_array( $sev, array( 'critical', 'important', 'info' ), true ) ) $sev = '';
        $rows = EtelID_Inbox::filter_items( $items, $read, $tab, $sev, self::post( 'q' ) );
        wp_send_json_success( array( 'items' => array_slice( $rows, 0, 100 ), 'counts' => $c, 'tabs' => EtelID_Inbox::tabs() ) );
    }

    public static function mark() {
        list( $member, $caps ) = self::guard();
        $items = EtelID_Inbox::collect( $caps );
        $allowed = array();
        foreach ( $items as $it ) $allowed[ $it['key'] ] = $it['tab'];
        $keys = array();
        if ( self::post( 'all' ) === '1' ) {
            $tab = self::post( 'tab' );
            foreach ( $allowed as $k => $tb ) { if ( $tab === '' || $tab === 'all' || $tab === 'unread' || $tab === $tb ) $keys[] = $k; }
        } else {
            foreach ( explode( ',', self::post( 'keys' ) ) as $k ) { $k = trim( $k ); if ( isset( $allowed[ $k ] ) ) $keys[] = $k; }
        }
        $n = EtelID_Inbox::mark( $member->id, $keys );
        $items2 = EtelID_Inbox::read_set( $member->id );
        $c = EtelID_Inbox::counts( $items, $items2 );
        wp_send_json_success( array( 'marked' => $n, 'unread' => $c['unread'], 'critical' => $c['critical'] ) );
    }
}
