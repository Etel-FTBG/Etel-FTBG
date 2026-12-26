<?php
/**
 * Signs the Etel-ID page inside the ETEL app in, without the password a second time.
 *
 * The app already holds a normal EtelID session key (it got it at sign-in, through Delivery's server, after the password and
 * any two-step code). Whoever holds that key is already that member, so this adds no new power. It only moves the sign-in into
 * the app's web page without putting the key into the page:
 *   POST /etelid/v1/app/start {token}  -> a one-time code (60 seconds, one use, stored only as a hash)
 *   POST /etelid/v1/app/open  code=... -> EtelID sets its own HttpOnly cookie and goes to the portal
 *   POST /etelid/v1/app/end  {token}   -> sign-out in the app: ends that session and the page's session
 * "open" only accepts a page the app itself opened, so no website can sign somebody's browser in to another account.
 */
if ( ! defined( 'ABSPATH' ) ) exit;

class EtelID_App_Handoff {

    const TTL = 60;
    const RATE = 30; /* per minute and address */

    private static function key( $code ) { return 'etelid_app_' . hash( 'sha256', (string) $code ); }

    private static function refused() { return new WP_Error( 'bad_session', 'Sign in again.', array( 'status' => 401 ) ); }

    private static function member_of( $token ) {
        if ( ! preg_match( '/^[a-f0-9]{64}$/', (string) $token ) ) return null;
        $m = EtelID_Auth::member_from_token( $token );
        if ( ! $m || 'suspended' === $m->status || 'revoked' === $m->status ) return null;
        return $m;
    }

    private static function alive( $token_hash, $member_id ) {
        global $wpdb;
        $table = $wpdb->prefix . EtelID_Auth::TABLE_SESSIONS;
        return (bool) $wpdb->get_row( $wpdb->prepare(
            "SELECT member_id FROM {$table} WHERE token = %s AND member_id = %d AND expires_at > %s LIMIT 1",
            $token_hash, (int) $member_id, date( 'Y-m-d H:i:s' ) ) );
    }

    /* Where the page is signed in: the official address (id.etel.et) when that switch is on, because a cookie belongs to one address. */
    private static function site() {
        return class_exists( 'EtelID_Official' ) ? EtelID_Official::base() : untrailingslashit( home_url() );
    }

    public static function open_address() {
        return self::site() . '/wp-json/etelid/v1/app/open';
    }

    /** A one-time code for the holder of this session key, or a WP_Error. */
    public static function issue( $token ) {
        $m = self::member_of( $token );
        if ( ! $m ) return self::refused();
        $code = bin2hex( random_bytes( 32 ) );
        set_transient( self::key( $code ), array( 'm' => (int) $m->id, 't' => hash( 'sha256', (string) $token ), 'exp' => time() + self::TTL ), self::TTL );
        return $code;
    }

    /** Was the request made by the app opening a page, and not by some web page? Browsers set these headers themselves. */
    public static function from_app( $server ) {
        if ( isset( $server['HTTP_SEC_FETCH_SITE'] ) ) return 'none' === $server['HTTP_SEC_FETCH_SITE'];
        return empty( $server['HTTP_ORIGIN'] );
    }

    /** Use the code and sign the page in. Always answers the portal address: without a sign-in the portal asks for one. */
    public static function open_target( $code, $server ) {
        $portal = self::site() . '/portal/';
        $code = (string) $code;
        if ( ! self::from_app( $server ) || ! preg_match( '/^[a-f0-9]{64}$/', $code ) ) return $portal;
        $k = self::key( $code );
        $row = get_transient( $k );
        delete_transient( $k );   /* gone before anything else is checked: a code is never tried twice */
        if ( ! is_array( $row ) || empty( $row['exp'] ) || time() > (int) $row['exp'] ) return $portal;
        if ( ! self::alive( $row['t'], $row['m'] ) ) return $portal;
        $m = EtelID_DB::get_member( (int) $row['m'] );
        if ( ! $m || 'suspended' === $m->status || 'revoked' === $m->status ) return $portal;
        $now = EtelID_Auth::get_current_member();
        if ( $now && (int) $now->id === (int) $m->id ) return $portal;   /* already signed in */
        if ( $now ) EtelID_Auth::logout();                               /* somebody else was signed in on this phone */
        EtelID_Auth::create_session( $m->id );
        EtelID_DB::log( $m->id, $m->etel_id, 'login', 'Signed in on the Etel-ID page from the ETEL app' );
        return $portal;
    }

    /** Sign-out in the app. */
    public static function end( $token ) {
        global $wpdb;
        if ( preg_match( '/^[a-f0-9]{64}$/', (string) $token ) ) {
            $wpdb->delete( $wpdb->prefix . EtelID_Auth::TABLE_SESSIONS, array( 'token' => hash( 'sha256', (string) $token ) ) );
        }
        if ( isset( $_COOKIE[ EtelID_Auth::SESSION_COOKIE ] ) ) EtelID_Auth::logout();
    }

    private static function too_many() {
        $key = 'etelid_app_rl_' . md5( EtelID_Security::get_ip() );
        $n = (int) get_transient( $key );
        if ( $n >= self::RATE ) return true;
        set_transient( $key, $n + 1, 60 );
        return false;
    }

    public static function init() {
        add_action( 'rest_api_init', array( __CLASS__, 'register' ) );
    }
    public static function register() {
        register_rest_route( 'etelid/v1', '/app/start', array( 'methods' => 'POST', 'permission_callback' => '__return_true', 'callback' => array( __CLASS__, 'rest_start' ) ) );
        register_rest_route( 'etelid/v1', '/app/open', array( 'methods' => 'POST', 'permission_callback' => '__return_true', 'callback' => array( __CLASS__, 'rest_open' ) ) );
        register_rest_route( 'etelid/v1', '/app/end', array( 'methods' => 'POST', 'permission_callback' => '__return_true', 'callback' => array( __CLASS__, 'rest_end' ) ) );
    }
    public static function rest_start( $request ) {
        if ( self::too_many() ) return new WP_Error( 'rate_limited', 'Too many attempts. Try again in a minute.', array( 'status' => 429 ) );
        nocache_headers();
        $code = self::issue( (string) $request->get_param( 'token' ) );
        return is_wp_error( $code ) ? $code : rest_ensure_response( array( 'ok' => true, 'code' => $code, 'open' => self::open_address() ) );
    }
    public static function rest_open( $request ) {
        $to = self::too_many() ? self::site() . '/portal/' : self::open_target( (string) $request->get_param( 'code' ), $_SERVER );
        nocache_headers();
        header( 'Referrer-Policy: no-referrer' );
        header( 'Location: ' . $to, true, 303 );
        exit;
    }
    public static function rest_end( $request ) {
        nocache_headers();
        self::end( (string) $request->get_param( 'token' ) );
        return rest_ensure_response( array( 'ok' => true ) );
    }
}

EtelID_App_Handoff::init();
