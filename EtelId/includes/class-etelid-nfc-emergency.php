<?php
/**
 * EtelId - NFC emergency info (opt-in).
 *
 *  - The owner chooses what to show: blood type, allergies or conditions,
 *    one emergency contact. It is OFF until the owner turns it on.
 *  - Only the fields the owner filled in are ever shown. No full name, no picture,
 *    no address, no Etel-ID number.
 *  - A person who taps the card sees it WITHOUT signing in (a first
 *    responder has no account) by pressing "Emergency info" on the card.
 *  - Needs a real tap of an ACTIVE card (resolve_token). A frozen or
 *    revoked card shows nothing.
 *  - Every view is written to the owner's Recent activity.
 */
if ( ! defined( 'ABSPATH' ) ) { exit; }

class EtelID_NFC_Emergency {

    const OPT = 'etelid_nfc_emerg_';

    public static function init() {
        add_action( 'wp_ajax_etelid_nfc_emerg_get',  array( __CLASS__, 'ajax_get' ) );
        add_action( 'wp_ajax_etelid_nfc_emerg_save', array( __CLASS__, 'ajax_save' ) );
        add_action( 'wp_ajax_etelid_nfc_emerg_view', array( __CLASS__, 'ajax_view' ) );
        add_action( 'wp_ajax_nopriv_etelid_nfc_emerg_view', array( __CLASS__, 'ajax_view' ) );
    }

    public static function blood_types() {
        return array( 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-' );
    }

    /* Clean a settings array. Returns the stored shape. */
    public static function clean( $in ) {
        $in = is_array( $in ) ? $in : array();
        $blood = isset( $in['blood'] ) ? trim( (string) $in['blood'] ) : '';
        if ( ! in_array( $blood, self::blood_types(), true ) ) $blood = '';
        $txt = function ( $k, $max ) use ( $in ) {
            $v = isset( $in[ $k ] ) ? (string) $in[ $k ] : '';
            $v = preg_replace( '/[\x00-\x1F\x7F]+/', ' ', $v );
            $v = trim( preg_replace( '/[<>]/', '', $v ) );
            return function_exists( 'mb_substr' ) ? mb_substr( $v, 0, $max ) : substr( $v, 0, $max );
        };
        $phone = isset( $in['c_phone'] ) ? preg_replace( '/[^0-9+ ]/', '', (string) $in['c_phone'] ) : '';
        return array(
            'on'      => ! empty( $in['on'] ) && '0' !== (string) $in['on'] ? 1 : 0,
            'blood'   => $blood,
            'notes'   => $txt( 'notes', 200 ),
            'c_name'  => $txt( 'c_name', 60 ),
            'c_phone' => substr( trim( $phone ), 0, 20 ),
            /* Per-field switches (Premium v2). Default and every old save = shown (as before); only the exact value 0 hides a field. */
            'show_blood'   => ( isset( $in['show_blood'] )   && '0' === (string) $in['show_blood'] )   ? 0 : 1,
            'show_notes'   => ( isset( $in['show_notes'] )   && '0' === (string) $in['show_notes'] )   ? 0 : 1,
            'show_contact' => ( isset( $in['show_contact'] ) && '0' === (string) $in['show_contact'] ) ? 0 : 1,
        );
    }

    public static function get( $member_id ) {
        $v = get_option( self::OPT . (int) $member_id, array() );
        return self::clean( $v );
    }

    public static function set( $member_id, $in ) {
        $v = self::clean( $in );
        update_option( self::OPT . (int) $member_id, $v, false );
        return $v;
    }

    /* What a finder may see: only filled fields, and only when ON. */
    public static function public_view( $member_id ) {
        $v = self::get( $member_id );
        if ( empty( $v['on'] ) ) return null;
        $out = array();
        if ( '' !== $v['blood'] && $v['show_blood'] )   $out['blood']   = $v['blood'];
        if ( '' !== $v['notes'] && $v['show_notes'] )   $out['notes']   = $v['notes'];
        if ( '' !== $v['c_phone'] && $v['show_contact'] ) {
            $out['c_phone'] = $v['c_phone'];
            if ( '' !== $v['c_name'] ) $out['c_name'] = $v['c_name'];
        }
        return $out ? $out : null;
    }

    protected static function member_or_die() {
        check_ajax_referer( 'etelid_auth', 'nonce' );
        $member = EtelID_Auth::get_current_member();
        if ( ! $member ) wp_send_json_error( array( 'message' => 'Please sign in again.' ) );
        return $member;
    }

    public static function ajax_get() {
        $m = self::member_or_die();
        wp_send_json_success( self::get( $m->id ) );
    }

    public static function ajax_save() {
        $m = self::member_or_die();
        $raw = array(
            'on'      => isset( $_POST['on'] ) ? wp_unslash( $_POST['on'] ) : '0',
            'blood'   => isset( $_POST['blood'] ) ? wp_unslash( $_POST['blood'] ) : '',
            'notes'   => isset( $_POST['notes'] ) ? wp_unslash( $_POST['notes'] ) : '',
            'c_name'  => isset( $_POST['c_name'] ) ? wp_unslash( $_POST['c_name'] ) : '',
            'c_phone' => isset( $_POST['c_phone'] ) ? wp_unslash( $_POST['c_phone'] ) : '',
        );
        /* A switch that is not sent (an old page in a cache) keeps its stored value: a save can never un-hide a field by accident. */
        $old = self::get( $m->id );
        foreach ( array( 'show_blood', 'show_notes', 'show_contact' ) as $k ) {
            $raw[ $k ] = isset( $_POST[ $k ] ) ? wp_unslash( $_POST[ $k ] ) : (string) $old[ $k ];
        }
        $v = self::set( $m->id, $raw );
        if ( class_exists( 'EtelID_NFC_Owner' ) ) {
            EtelID_NFC_Owner::record( $m->id, 'emergency', $v['on'] ? 'Emergency info is ON' : 'Emergency info is OFF' );
        }
        wp_send_json_success( $v );
    }

    /* Public: a finder pressed "Emergency info" after tapping the card. */
    public static function ajax_view() {
        $token = isset( $_POST['token'] ) ? sanitize_text_field( wp_unslash( $_POST['token'] ) ) : '';
        $ip = isset( $_SERVER['REMOTE_ADDR'] ) ? (string) $_SERVER['REMOTE_ADDR'] : '';
        $key = 'etelid_nfc_em_' . md5( $ip . '|' . $token );
        $n = (int) get_transient( $key );
        if ( $n >= 20 ) wp_send_json_error( array( 'message' => 'Too many tries. Please wait a while.' ) );
        set_transient( $key, $n + 1, HOUR_IN_SECONDS );

        $r = ( '' !== $token && class_exists( 'Etelid_Nfc' ) ) ? Etelid_Nfc::resolve_token( $token ) : null;
        if ( ! $r ) wp_send_json_error( array( 'message' => 'Please tap the card again.' ) );
        $data = self::public_view( $r['card']->member_id );
        if ( ! $data ) wp_send_json_error( array( 'message' => 'The owner has not shared emergency information.' ) );
        if ( class_exists( 'EtelID_NFC_Owner' ) ) {
            EtelID_NFC_Owner::record( $r['card']->member_id, 'emergency', 'Your emergency info was viewed from a tap' );
        }
        wp_send_json_success( $data );
    }
}
