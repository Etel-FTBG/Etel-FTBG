<?php
/**
 * Etel-ID - phone alerts: endpoints and the service worker file.
 *
 *   etelid_push_key          public key + whether this person has phones on (console people only, nonce)
 *   etelid_push_subscribe    save this phone (endpoint must be a real push service, see EtelID_Push::endpoint_ok)
 *   etelid_push_unsubscribe  forget this phone
 *   etelid_push_test         send a test alert to this person's own phones
 *   etelid_push_latest       what the phone should show (called by the service worker; read only; needs the signed-in session cookie, no nonce)
 *   etelid_sw                the service worker script itself (served with Service-Worker-Allowed: /)
 *
 * Only people who may open the console (EtelID_Staff::console_access) can use them. PHP 5.6 compatible, ASCII only.
 */
if ( ! defined( 'ABSPATH' ) ) exit;

class EtelID_Push_API {

    public static function init() {
        $map = array( 'etelid_push_key' => 'key', 'etelid_push_subscribe' => 'subscribe', 'etelid_push_unsubscribe' => 'unsubscribe', 'etelid_push_test' => 'test',
                      'etelid_push_latest' => 'latest', 'etelid_sw' => 'worker' );
        foreach ( $map as $action => $method ) {
            add_action( 'wp_ajax_'        . $action, array( __CLASS__, $method ) );
            add_action( 'wp_ajax_nopriv_' . $action, array( __CLASS__, $method ) );
        }
    }

    private static function post( $k ) { return isset( $_POST[ $k ] ) ? trim( wp_unslash( (string) $_POST[ $k ] ) ) : ''; }

    /** nonce + a person who may open the console. */
    private static function guard() {
        if ( ! check_ajax_referer( 'etelid_auth', 'nonce', false ) ) wp_send_json_error( array( 'message' => 'Your session has expired. Please refresh the page and try again.' ) );
        $m = EtelID_Auth::get_current_member();
        if ( ! $m || ! EtelID_Staff::console_access( $m ) ) wp_send_json_error( array( 'message' => 'Not authorized.' ) );
        return $m;
    }

    public static function key() {
        $m = self::guard(); $k = EtelID_Push::keys();
        if ( ! $k ) wp_send_json_error( array( 'message' => 'This server cannot make push keys (OpenSSL with elliptic curves is needed).' ) );
        wp_send_json_success( array( 'key' => $k['public'], 'phones' => count( EtelID_Push::subs_of( $m->id ) ) ) );
    }

    public static function subscribe() {
        $m = self::guard(); $ep = self::post( 'endpoint' );
        if ( ! EtelID_Push::subscribe( $m->id, $ep ) ) wp_send_json_error( array( 'message' => 'This phone address is not accepted.' ) );
        EtelID_Staff::audit( $m->etel_id, 'push_on', $m->etel_id, 'Phone alerts turned on' );
        wp_send_json_success( array( 'phones' => count( EtelID_Push::subs_of( $m->id ) ) ) );
    }

    public static function unsubscribe() {
        $m = self::guard(); EtelID_Push::unsubscribe( $m->id, self::post( 'endpoint' ) );
        EtelID_Staff::audit( $m->etel_id, 'push_off', $m->etel_id, 'Phone alerts turned off' );
        wp_send_json_success( array( 'phones' => count( EtelID_Push::subs_of( $m->id ) ) ) );
    }

    public static function test() {
        $m = self::guard();
        if ( ! EtelID_Push::subs_of( $m->id ) ) wp_send_json_error( array( 'message' => 'Turn on phone alerts first.' ) );
        set_transient( 'etelid_push_test_' . (int) $m->id, 1, 300 );
        $n = EtelID_Push::tickle_member( $m->id );
        wp_send_json_success( array( 'reached' => $n ) );
    }

    /** For the service worker: the text of the alert. Read only; works with the session cookie. Never says more than the notification centre would. */
    public static function latest() {
        nocache_headers();
        $m = EtelID_Auth::get_current_member(); $caps = $m ? EtelID_Staff::caps_for( $m ) : array();
        $out = array( 'title' => 'Etel-ID', 'body' => 'Open the console to see what needs you.', 'count' => 0, 'url' => home_url( '/console/' ) );
        if ( $m && $caps ) {
            if ( get_transient( 'etelid_push_test_' . (int) $m->id ) ) {
                delete_transient( 'etelid_push_test_' . (int) $m->id );
                $out['title'] = 'Etel-ID: test alert'; $out['body'] = 'Phone alerts work on this phone.';
            } else {
                $items = EtelID_Push::pick_new( EtelID_Inbox::collect( $caps ), EtelID_Inbox::read_set( $m->id ), array() );
                $s = EtelID_Push::summary( $items ); $out['title'] = $s['title']; $out['body'] = $s['body']; $out['count'] = $s['count'];
            }
        }
        wp_send_json_success( $out );
    }

    /** The service worker file, with this site's addresses in front. */
    public static function worker() {
        $f = ETELID_PATH . 'public/js/etelid-sw.js';
        $cfg = array( 'ajax' => admin_url( 'admin-ajax.php' ), 'console' => home_url( '/console/' ), 'icon' => ETELID_URL . 'public/images/etel-id-coin.webp' );
        nocache_headers();
        header( 'Content-Type: text/javascript; charset=utf-8' );
        header( 'Service-Worker-Allowed: /' );
        header( 'X-Content-Type-Options: nosniff' );
        echo 'var EID=' . wp_json_encode( $cfg ) . ";\n";
        if ( file_exists( $f ) ) readfile( $f );
        exit;
    }
}
