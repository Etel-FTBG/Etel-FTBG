<?php
/**
 * Etel-ID: id.etel.et as the OFFICIAL address (switch in Etel-ID > Settings, OFF by default).
 * When ON:
 *  - a visit to a PAGE of EtelId on another name (ethelmarket.com, etel.et, ride / delivery / pay / gas .etel.et) goes to id.etel.et (302, GET only):
 *    apply, login, signup, portal, profile. NEVER: /m/ (NFC taps), /verify/, /print/, wp-json, wp-admin, admin-ajax, any POST.
 *  - NEW NFC card links and QR verify links are made with https://id.etel.et. Cards and QR codes already in the field keep working: both names answer.
 * ASCII only.
 */
if ( ! defined( 'ABSPATH' ) ) exit;

class EtelID_Official {

    const OPTION = 'etelid_official_id_host';
    const HOST   = 'id.etel.et';

    public static function init() {
        add_action( 'template_redirect', array( __CLASS__, 'redirect' ), 2 );
    }

    public static function on() {
        return (bool) get_option( self::OPTION, 0 );
    }

    /* The address for NEW card and QR links. */
    public static function base() {
        return self::on() ? 'https://' . self::HOST : untrailingslashit( home_url() );
    }

    /* Pure: where a request should go, or '' for "stay". $on = the switch. */
    public static function target( $host, $uri, $method, $on ) {
        if ( ! $on ) return '';
        $method = strtoupper( (string) $method );
        if ( $method !== 'GET' && $method !== 'HEAD' ) return '';
        $host = strtolower( preg_replace( '/:\d+$/', '', (string) $host ) );
        if ( ! in_array( $host, array( 'ethelmarket.com', 'www.ethelmarket.com', 'etel.et', 'www.etel.et', 'ride.etel.et', 'delivery.etel.et', 'pay.etel.et', 'gas.etel.et' ), true ) ) return '';
        $path  = (string) parse_url( (string) $uri, PHP_URL_PATH );
        $query = (string) parse_url( (string) $uri, PHP_URL_QUERY );
        $path  = preg_replace( '#^/EtelId(?=/|$)#i', '', $path );
        if ( ! preg_match( '#^/(apply|login|signup|portal|profile)/?$#i', $path, $m ) ) return '';
        return 'https://' . self::HOST . '/' . strtolower( $m[1] ) . '/' . ( $query !== '' ? '?' . $query : '' );
    }

    public static function redirect() {
        try {
            if ( ! self::on() ) return;
            $to = self::target( isset( $_SERVER['HTTP_HOST'] ) ? $_SERVER['HTTP_HOST'] : '', isset( $_SERVER['REQUEST_URI'] ) ? $_SERVER['REQUEST_URI'] : '/', isset( $_SERVER['REQUEST_METHOD'] ) ? $_SERVER['REQUEST_METHOD'] : 'GET', true );
            if ( $to !== '' ) { wp_redirect( $to, 302 ); exit; }
        } catch ( \Throwable $e ) { /* stay */ }
    }
}
EtelID_Official::init();
