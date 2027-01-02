<?php
/**
 * EtelID hand-off sign-in ("Continue with EtelID").
 *
 * A person already signed in to EtelID (portal cookie, two-step done there) taps "Continue with EtelID" in an Etel app.
 *   1. GET  /wp-json/etelid/v1/sso/start?app=gebeya&return=<registered address>&state=<random from the app>
 *      -> not signed in: sent to the EtelID login page. Signed in: a one-time code is made and the browser is sent back to the
 *         app's REGISTERED address with the code in the #fragment (a fragment is never sent to servers or logs).
 *   2. The app's server calls POST /service/sso_redeem {code, app, state} with its service key and gets the member, exactly like
 *      the normal sign-in answer. The password never goes to the app.
 * Safety: the return address must be one registered for that app here (no open redirect); the code lives 60 seconds, works once,
 * is stored only as a hash, is tied to the app and to the app's own state value; a suspended, revoked, limited or
 * unverified account, or staff without two-step where it is enforced, is refused at both steps.
 */
if ( ! defined( 'ABSPATH' ) ) exit;

class EtelID_SSO {

    const TTL = 60;

    /** app slug => name + the exact addresses the browser may be sent back to. */
    public static function apps() {
        return array(
            'gebeya' => array( 'name' => 'EtelGebeya admin', 'returns' => array(
                'https://shop.etel.et/admin.html',
                'https://ethelmarket.com/EtelGebeya/admin.html',
            ) ),
            /* its own name, NOT "ride": limited (Ride-only) accounts may use the "ride" app, and this is the admin page */
            'delivery-admin' => array( 'name' => 'ETEL Delivery admin', 'returns' => array(
                'https://ethelmarket.com/delivery/admin-login.html',
                'https://ride.etel.et/admin-login.html',
                'https://delivery.etel.et/admin-login.html',
                /* the web server drops ".html", so the page's own address has none */
                'https://ethelmarket.com/delivery/admin-login',
                'https://ride.etel.et/admin-login',
                'https://delivery.etel.et/admin-login',
                /* 21 Dec 2026: the staff and admin names (docs/ETET_NAMES5.md). The page opens on "/" (front door), "/admin-login" or "/admin-login.html" */
                'https://admin.etel.et/',
                'https://admin.etel.et/admin-login',
                'https://admin.etel.et/admin-login.html',
                'https://staff.etel.et/',
                'https://staff.etel.et/admin-login',
                'https://staff.etel.et/admin-login.html',
            ) ),
            /* its own name, NOT "pay": EtelID treats app "pay" specially for the pay two-step choice */
            /* the Madeya ADMIN page only: the controller and driver pages are other apps and are not registered */
            'madeya-admin' => array( 'name' => 'Etel Madeya admin', 'returns' => array(
                'https://gas.etel.et/admin/',
                'https://gas.etel.et/admin/index.php',
                'https://ethelmarket.com/EtelMadeya/admin/',
                'https://ethelmarket.com/EtelMadeya/admin/index.php',
            ) ),
            /* ETEL AI: only its sign-in page. The web server may drop ".html". */
            'etel-ai' => array( 'name' => 'ETEL AI', 'returns' => array(
                'https://ethelmarket.com/EtelAi/login.html',
                'https://ethelmarket.com/EtelAi/login',
                'https://www.ethelmarket.com/EtelAi/login.html',
                'https://www.ethelmarket.com/EtelAi/login',
                'https://etel.et/EtelAi/login.html',
                'https://etel.et/EtelAi/login',
                'https://www.etel.et/EtelAi/login.html',
                'https://www.etel.et/EtelAi/login',
            ) ),
            /* a new driver, courier or shop: creates the Etel-ID, then goes back signed in to the ETEL registration page */
            'delivery-join' => array( 'name' => 'ETEL registration', 'returns' => self::join_returns() ),
            'etelpay' => array( 'name' => 'Etel Pay', 'returns' => array(
                'https://ethelmarket.com/Etel.Pay/wallet/login.html',
                'https://pay.etel.et/wallet/login.html',
            ) ),
        );
    }

    private static function join_returns() {
        $out = array( 'https://sell.etel.et/apply', 'https://sell.etel.et/apply.html' );   /* that name drops "/delivery" too */
        foreach ( array( 'ethelmarket.com', 'www.ethelmarket.com', 'etel.et', 'www.etel.et', 'delivery.etel.et', 'ride.etel.et', 'sell.etel.et' ) as $host ) {
            $out[] = 'https://' . $host . '/delivery/apply';
            $out[] = 'https://' . $host . '/delivery/apply.html';
        }
        return $out;
    }

    private static function key( $code ) { return 'etelid_sso_' . hash( 'sha256', (string) $code ); }

    /** The member may use this app through a hand-off. Same rules as the password sign-in. Returns true or a WP_Error. */
    public static function member_ok( $m, $app ) {
        if ( ! $m ) return new WP_Error( 'not_found', 'No EtelID account.', array( 'status' => 404 ) );
        if ( 'suspended' === $m->status ) return new WP_Error( 'suspended', 'This EtelID is suspended.', array( 'status' => 403 ) );
        if ( 'revoked' === $m->status )   return new WP_Error( 'revoked', 'This EtelID has been revoked.', array( 'status' => 403 ) );
        if ( class_exists( 'EtelID_Phone_Verify' ) && ! EtelID_Phone_Verify::trusted( $m ) ) {
            return new WP_Error( 'phone_unverified', 'Please verify your phone number in the EtelID portal first.', array( 'status' => 403 ) );
        }
        if ( class_exists( 'EtelID_Security' ) && EtelID_Security::member_is_limited( $m ) && 'ride' !== $app ) {
            return new WP_Error( 'profile_incomplete', 'Your Etel-ID is limited to Ride. Finish your profile in the EtelID portal.', array( 'status' => 403 ) );
        }
        if ( class_exists( 'EtelID_2FA' ) && ! EtelID_2FA::is_enabled( $m->id ) && EtelID_2FA::required_for( $m ) ) {
            return new WP_Error( 'twofa_setup_required', 'Set up two-step sign-in in the EtelID portal first.', array( 'status' => 403 ) );
        }
        return true;
    }

    /** Make a code for a signed-in member. Returns the address to send the browser to, or a WP_Error. */
    public static function issue( $m, $app, $return, $state ) {
        $apps = self::apps();
        $app = strtolower( trim( (string) $app ) );
        if ( ! isset( $apps[ $app ] ) ) return new WP_Error( 'bad_app', 'Unknown app.', array( 'status' => 400 ) );
        if ( ! in_array( (string) $return, $apps[ $app ]['returns'], true ) ) return new WP_Error( 'bad_return', 'That return address is not registered for this app.', array( 'status' => 400 ) );
        if ( ! preg_match( '/^[A-Za-z0-9_-]{16,64}$/', (string) $state ) ) return new WP_Error( 'bad_state', 'Bad state value.', array( 'status' => 400 ) );
        $ok = self::member_ok( $m, $app );
        if ( is_wp_error( $ok ) ) return $ok;
        $code = bin2hex( random_bytes( 32 ) );
        set_transient( self::key( $code ), array( 'm' => (int) $m->id, 'app' => $app, 's' => hash( 'sha256', (string) $state ), 'exp' => time() + self::TTL ), self::TTL );
        if ( class_exists( 'EtelID_DB' ) ) EtelID_DB::log( $m->id, $m->etel_id, 'sso_issued', 'Hand-off code for ' . $app );
        return $return . '#etelid_code=' . $code . '&etelid_state=' . rawurlencode( (string) $state );
    }

    /** Exchange a code for the member. One use only. Returns the member row or a WP_Error. */
    public static function redeem( $code, $app, $state ) {
        $code = (string) $code; $app = strtolower( trim( (string) $app ) );
        if ( ! preg_match( '/^[a-f0-9]{64}$/', $code ) ) return new WP_Error( 'bad_code', 'Invalid or expired code.', array( 'status' => 401 ) );
        $k = self::key( $code );
        $row = get_transient( $k );
        delete_transient( $k );   /* gone before anything else is checked: a code can never be tried twice */
        if ( ! is_array( $row ) || empty( $row['exp'] ) || time() > (int) $row['exp'] ) return new WP_Error( 'bad_code', 'Invalid or expired code.', array( 'status' => 401 ) );
        if ( $row['app'] !== $app || ! hash_equals( (string) $row['s'], hash( 'sha256', (string) $state ) ) ) {
            return new WP_Error( 'bad_code', 'Invalid or expired code.', array( 'status' => 401 ) );
        }
        $m = EtelID_DB::get_member( (int) $row['m'] );
        $ok = self::member_ok( $m, $app );
        if ( is_wp_error( $ok ) ) return $ok;
        return $m;
    }

    /** Where the browser should go for a start request: the app (code made), the EtelID login page (not signed in), or an error. */
    public static function start_target( $m, $params ) {
        if ( ! $m ) return home_url( '/login/' );
        $r = self::issue( $m, isset( $params['app'] ) ? $params['app'] : '', isset( $params['return'] ) ? $params['return'] : '',
            isset( $params['state'] ) ? $params['state'] : '' );
        /* registration: a refusal goes back to the form, which says in plain words what is missing (only to a registered address) */
        if ( is_wp_error( $r ) && isset( $params['app'], $params['return'], $params['state'] ) && 'delivery-join' === $params['app']
            && in_array( (string) $params['return'], self::join_returns(), true ) && preg_match( '/^[A-Za-z0-9_-]{16,64}$/', (string) $params['state'] ) ) {
            return $params['return'] . '#etelid_error=' . rawurlencode( $r->get_error_code() ) . '&etelid_state=' . rawurlencode( (string) $params['state'] );
        }
        return $r;
    }

    public static function init() {
        add_action( 'rest_api_init', array( __CLASS__, 'register' ) );
    }
    public static function register() {
        register_rest_route( 'etelid/v1', '/sso/start', array(
            'methods' => 'GET', 'permission_callback' => '__return_true', 'callback' => array( __CLASS__, 'start' ),
        ) );
    }
    public static function start( $request ) {
        $m = class_exists( 'EtelID_Auth' ) ? EtelID_Auth::get_current_member() : null;
        $t = self::start_target( $m, array( 'app' => $request->get_param( 'app' ), 'return' => $request->get_param( 'return' ), 'state' => $request->get_param( 'state' ) ) );
        if ( is_wp_error( $t ) ) return $t;
        nocache_headers();
        header( 'Referrer-Policy: no-referrer' );
        header( 'Location: ' . $t, true, 302 );
        exit;
    }
}

EtelID_SSO::init();
