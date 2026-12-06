<?php
/**
 * Etel-ID Premium - Rewrite Rules v3.8.0
 *
 * URL map:
 *   /apply/          -> apply form
 *   /login/          -> login
 *   /signup/         -> signup
 *   /portal/         -> member portal
 *   /profile/        -> edit profile
 *   /logout/         -> logout
 *   /verify/{ID}     -> public verify page
 *   /print/{ID}      -> print page
 *
 * IMPORTANT: verify and print use [^/]+ to support Ethiopic characters
 * in the ID prefix (e.g. .E-2026-00002). DO NOT use [A-Z0-9\-]+.
 *
 * PHP 5.6 compatible.
 */
if ( ! defined( 'ABSPATH' ) ) exit;

class EtelID_Rewrite {

    public static function init() {
        add_action( 'init',                   array( __CLASS__, 'add_rules'       ) );
        add_filter( 'query_vars',             array( __CLASS__, 'add_vars'        ) );
        add_action( 'template_include',       array( __CLASS__, 'route'           ), 999 );
        add_action( 'template_redirect',      array( __CLASS__, 'redirect_id_root'  ), 0 );
        add_action( 'template_redirect',      array( __CLASS__, 'redirect_wp_pages' ) );
        add_action( 'template_redirect',      array( __CLASS__, 'redirect_long_to_short' ), 1 );
        add_action( 'wp_loaded',              array( __CLASS__, 'maybe_flush'     ) );
    }

    /* -- Add rewrite rules -- */
    public static function add_rules() {
        /* Static pages */
        add_rewrite_rule( '^etel-id/apply/?$',   'index.php?etelid_page=apply',   'top' );
        add_rewrite_rule( '^etel-id/login/?$',   'index.php?etelid_page=login',   'top' );
        add_rewrite_rule( '^etel-id/signup/?$',  'index.php?etelid_page=signup',  'top' );
        add_rewrite_rule( '^etel-id/portal/?$',  'index.php?etelid_page=portal',  'top' );
        add_rewrite_rule( '^console/?$',         'index.php?etelid_page=console', 'top' ); /* standalone admin console */
        add_rewrite_rule( '^etel-id/profile/?$', 'index.php?etelid_page=profile', 'top' );
        add_rewrite_rule( '^etel-id/logout/?$',  'index.php?etelid_page=logout',  'top' );
        add_rewrite_rule( '^etel-id/verify-pass2/?$', 'index.php?etelid_page=verify-pass2', 'top' );
        add_rewrite_rule( '^etel-id/reset-password/?$', 'index.php?etelid_page=reset-password', 'top' );

        /* Same static pages, shorter path without the redundant "etel-id/"
           segment - this whole plugin already lives under the /EtelId/
           folder, so /EtelId/login/ reads just as clearly as
           /EtelId/etel-id/login/ without repeating the name twice. Added
           alongside the originals (not replacing them) so nothing that
           still links to the longer form breaks. This is now the
           canonical form every internal link in this plugin uses. */
        add_rewrite_rule( '^apply/?$',   'index.php?etelid_page=apply',   'top' );
        add_rewrite_rule( '^login/?$',   'index.php?etelid_page=login',   'top' );
        add_rewrite_rule( '^signup/?$',  'index.php?etelid_page=signup',  'top' );
        add_rewrite_rule( '^portal/?$',  'index.php?etelid_page=portal',  'top' );
        add_rewrite_rule( '^profile/?$', 'index.php?etelid_page=profile', 'top' );
        add_rewrite_rule( '^logout/?$',  'index.php?etelid_page=logout',  'top' );
        add_rewrite_rule( '^verify-pass2/?$', 'index.php?etelid_page=verify-pass2', 'top' );
        add_rewrite_rule( '^reset-password/?$', 'index.php?etelid_page=reset-password', 'top' );

        /* Dynamic pages - [^/]+ supports Ethiopic characters in ID prefix */
        add_rewrite_rule( '^etel-id/verify/([^/]+)/?$', 'index.php?etelid_verify=$matches[1]', 'top' );
        add_rewrite_rule( '^etel-id/print/([^/]+)/?$',  'index.php?etelid_print=$matches[1]',  'top' );
        add_rewrite_rule( '^verify/([^/]+)/?$', 'index.php?etelid_verify=$matches[1]', 'top' );
        add_rewrite_rule( '^print/([^/]+)/?$',  'index.php?etelid_print=$matches[1]',  'top' );
    }

    /* -- Register query vars -- */
    public static function add_vars( $vars ) {
        $vars[] = 'etelid_page';
        $vars[] = 'etelid_verify';
        $vars[] = 'etelid_print';
        return $vars;
    }

    /* -- Route requests to templates -- */
    public static function route( $template ) {
        $page   = get_query_var( 'etelid_page' );
        $verify = get_query_var( 'etelid_verify' );
        $print  = get_query_var( 'etelid_print' );

        /* Personal pages (card print, portal, login, profile ...) must never
         * be stored by a page cache - see EtelID_Security::no_cache(). The
         * public /verify/ page is masked and may be cached. */
        if ( $print || $page ) {
            EtelID_Security::no_cache();
        }
        if ( $print || $page || $verify ) {
            EtelID_Security::security_headers();
        }

        /* -- Verify page -- */
        if ( $verify ) {
            $tpl = ETELID_PATH . 'templates/verify.php';
            return file_exists( $tpl ) ? $tpl : $template;
        }

        /* -- Print page -- */
        if ( $print ) {
            $etel_id = sanitize_text_field( urldecode( $print ) );
            $member  = EtelID_DB::get_by_etel_id( $etel_id );
            if ( ! $member ) {
                /* Try URL-decoded version */
                $member = EtelID_DB::get_by_etel_id( rawurldecode( $print ) );
            }
            /* SECURITY: the print page renders the FULL card (date of birth,
             * phone, region, FIN, card number ...) and Etel-IDs are
             * sequential, so it used to be readable by anyone who typed
             * /print/EG-2026-00001. Only the card's owner (EtelID session)
             * or an administrator may open it now. */
            if ( $member ) {
                $viewer   = EtelID_Auth::get_current_member();
                $is_owner = $viewer && (int) $viewer->id === (int) $member->id;
                $is_admin = ( $viewer && EtelID_Auth::is_site_admin( $viewer ) )
                         || ( $viewer && EtelID_Staff::can_cap( $viewer, 'cards.print' ) )
                         || ( function_exists( 'current_user_can' ) && current_user_can( 'manage_options' ) );
                if ( ! $is_owner && ! $is_admin ) {
                    status_header( 403 );
                    wp_safe_redirect( home_url( '/login/' ) );
                    exit;
                }
            }
            if ( $member ) {
                EtelID_DB::log_kyc_access( $member->id, $is_owner ? 'self-print' : 'admin-print:' . ( $viewer ? $viewer->etel_id : 'wp-admin' ) );
                /* Make member available to template */
                $GLOBALS['etelid_print_member'] = $member;
                $tpl = ETELID_PATH . 'templates/print-page.php';
                return file_exists( $tpl ) ? $tpl : $template;
            }
            return $template;
        }

        /* -- Named pages -- */
        if ( ! $page ) return $template;

        switch ( $page ) {
            case 'apply':
                $tpl = ETELID_PATH . 'templates/apply-form.php';
                return file_exists( $tpl ) ? $tpl : $template;

            case 'login':
            case 'signup':
                $tpl = ETELID_PATH . 'templates/auth-page.php';
                return file_exists( $tpl ) ? $tpl : $template;

            case 'reset-password':
                $tpl = ETELID_PATH . 'templates/reset-password.php';
                return file_exists( $tpl ) ? $tpl : $template;

            case 'portal':
                if ( ! EtelID_Auth::is_logged_in() ) {
                    wp_redirect( home_url( '/login/' ) );
                    exit;
                }
                $tpl = ETELID_PATH . 'templates/portal.php';
                return file_exists( $tpl ) ? $tpl : $template;

            case 'console':
                /* Standalone Etel-ID admin console - Super Admin, or staff with a role. */
                if ( ! EtelID_Auth::is_logged_in() ) {
                    wp_redirect( home_url( '/login/' ) );
                    exit;
                }
                $viewer = EtelID_Auth::get_current_member();
                if ( ! EtelID_Staff::console_access( $viewer ) ) {
                    wp_redirect( home_url( '/portal/' ) );
                    exit;
                }
                $tpl = ETELID_PATH . 'templates/admin-console.php';
                return file_exists( $tpl ) ? $tpl : $template;

            case 'profile':
                if ( ! EtelID_Auth::is_logged_in() ) {
                    wp_redirect( home_url( '/login/' ) );
                    exit;
                }
                $tpl = ETELID_PATH . 'templates/profile-update.php';
                return file_exists( $tpl ) ? $tpl : $template;

            case 'verify-pass2':
                if ( ! EtelID_Auth::is_logged_in() ) {
                    wp_redirect( home_url( '/login/' ) );
                    exit;
                }
                $tpl = ETELID_PATH . 'templates/verify-pass2.php';
                return file_exists( $tpl ) ? $tpl : $template;

            case 'logout':
                EtelID_Auth::logout();
                wp_redirect( home_url( '/login/' ) );
                exit;
        }

        return $template;
    }

    /* -- Redirect the old /etel-id/xxx/ URLs to the shorter canonical
       /xxx/ form, so the address bar always ends up showing the short
       version regardless of which link/bookmark someone used to get
       here. Runs before add_rules' own routing, so both old and new
       links still reach the right page - this just cleans up the URL
       shown afterward. -- */
    public static function redirect_long_to_short() {
        $uri = isset( $_SERVER['REQUEST_URI'] ) ? $_SERVER['REQUEST_URI'] : '';
        if ( preg_match( '#^(.*?)/etel-id/(apply|login|signup|portal|profile|logout|verify-pass2|reset-password)/?(\?.*)?$#i', $uri, $m ) ) {
            wp_redirect( home_url( '/' . $m[2] . '/' ) . ( isset( $m[3] ) ? $m[3] : '' ), 301 );
            exit;
        }
        if ( preg_match( '#^(.*?)/etel-id/(verify|print)/([^/?]+)/?(\?.*)?$#i', $uri, $m ) ) {
            wp_redirect( home_url( '/' . $m[2] . '/' . $m[3] . '/' ) . ( isset( $m[4] ) ? $m[4] : '' ), 301 );
            exit;
        }
    }

    /* -- On id.etel.et the front page opens the Etel-ID sign-in (the portal if the member is already signed in),
       on id.etel.et itself. Elsewhere the front page keeps its old job (it leads to the apply form). -- */
    public static function redirect_id_root() {
        $host = isset( $_SERVER['HTTP_HOST'] ) ? strtolower( $_SERVER['HTTP_HOST'] ) : '';
        if ( $host !== 'id.etel.et' ) return;
        $uri  = isset( $_SERVER['REQUEST_URI'] ) ? $_SERVER['REQUEST_URI'] : '/';
        $path = parse_url( $uri, PHP_URL_PATH );
        if ( $path !== '/' && $path !== '' && $path !== '/index.php' ) return;
        wp_safe_redirect( home_url( '/portal/' ), 302 );   /* /portal/ sends a signed-out visitor on to /login/ */
        exit;
    }

    /* -- Redirect WP pages with matching slugs -- */
    public static function redirect_wp_pages() {
        if ( ! is_page() && ! is_singular() ) return;

        global $post;
        if ( ! $post ) return;

        /* CRITICAL: Never intercept real Etel-ID routes - both the
           original long form and the shorter canonical form */
        $uri = isset( $_SERVER['REQUEST_URI'] ) ? $_SERVER['REQUEST_URI'] : '';
        if ( preg_match( '#/(etel-id/)?(profile|portal|console|login|signup|apply|logout|verify|print|verify-pass2|reset-password)(/|$|\?)#i', $uri ) ) {
            return;
        }

        $slug = strtolower( $post->post_name );

        $map = array(
            'etelid'         => '/apply/',
            'etel-id-apply'  => '/apply/',
            'apply-for-id'   => '/apply/',
            'etelid-login'   => '/login/',
            'etel-id-signin' => '/login/',
            'member-login'   => '/login/',
            'etelid-portal'  => '/portal/',
            'member-portal'  => '/portal/',
        );

        if ( isset( $map[ $slug ] ) ) {
            wp_redirect( home_url( $map[ $slug ] ), 301 );
            exit;
        }
    }

    /* -- Flush rewrite rules once after plugin update -- */
    public static function maybe_flush() {
        /* One-off flush so the new /console/ route works right after this update. */
        if ( get_option( 'etelid_rules_ver' ) !== 'console1' ) {
            update_option( 'etelid_rules_ver', 'console1' );
            update_option( 'etelid_flush_needed', 1 );
        }
        if ( get_option( 'etelid_flush_needed' ) ) {
            flush_rewrite_rules();
            delete_option( 'etelid_flush_needed' );
        }
    }

    /* -- Called from admin to force flush -- */
    public static function flush() {
        flush_rewrite_rules();
    }
}
