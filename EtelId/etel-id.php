<?php
/**
 * Plugin Name:  Etel-ID Premium
 * Plugin URI:   https://etelgroup.com/etel-id
 * Description:  Premium corporate identity system for Etel Group. Issues biometric-grade ID cards linked across all 8 companies with unique QR codes, FIN numbers, and a full member portal.
 * Version:      3.10.0
 * Author:       Etel Group · ኢትኤል ቡድን
 * Author URI:   https://etelgroup.com
 * Text Domain:  etel-id
 * Requires PHP: 5.6
 * Requires at least: 5.0
 */

if ( ! defined( 'ABSPATH' ) ) exit;

/* ── Constants ─────────────────────────────────────────────── */
define( 'ETELID_VERSION', '3.10.0' );
define( 'ETELID_PATH',      plugin_dir_path( __FILE__ ) );
define( 'ETELID_URL',       plugin_dir_url( __FILE__ ) );
define( 'ETELID_SLUG',      'etel-id' );

/* The address of the MAIN site, where the sibling systems live (Delivery, Pay, Ai, Gebeya, Madeya, the Group icons ...).
 * EtelID answers on ethelmarket.com/EtelId, on etel.et/EtelId and the app names ride / delivery / pay / gas .etel.et (all the same site under other names: siblings are next to it) and on id.etel.et (a name of its own, web root = the EtelId folder: the siblings are on the main site).
 * Set ETELID_SITES_ROOT in wp-config.php to force an address. */
function etelid_sites_root() {
    if ( defined( 'ETELID_SITES_ROOT' ) && ETELID_SITES_ROOT ) return rtrim( ETELID_SITES_ROOT, '/' );
    $p    = wp_parse_url( home_url() );
    $host = isset( $p['host'] ) ? $p['host'] : ( isset( $_SERVER['HTTP_HOST'] ) ? $_SERVER['HTTP_HOST'] : 'ethelmarket.com' );
    if ( preg_match( '/^id\.etel\.et$/i', $host ) ) return 'https://ethelmarket.com';   /* id.etel.et: a name of its own, the siblings are on the main site */
    return ( isset( $p['scheme'] ) ? $p['scheme'] : 'https' ) . '://' . $host;
}

/* The language switcher (picker + dictionaries) is served from the plugin itself, NOT from the main site: id.etel.et sits under the main site's
 * security rule (CSP) that only lets scripts load from 'self' and a short list, so the picker from ethelmarket.com was blocked on every EtelID page.
 * The files are made by tools/i18n/build_etelid_langs.py. The ?v= is the newest file time, so a changed word shows at once. */
function etelid_langs_script() {
    $v = 0;
    foreach ( array_merge( array( ETELID_PATH . 'public/js/etel-langs.js' ), (array) glob( ETELID_PATH . 'public/i18n/*.js' ) ) as $f ) {
        $t = (int) @filemtime( $f ); if ( $t > $v ) $v = $t;
    }
    /* data-fix: the admin's Amharic corrections, loaded after the built dictionary (class-etelid-am-fix.php) */
    $fix = class_exists( 'EtelID_Am_Fix' ) ? ' data-fix="' . esc_url( EtelID_Am_Fix::fix_url() ) . '"' : '';
    echo '<script src="' . esc_url( ETELID_URL . 'public/js/etel-langs.js?v=' . $v ) . '" data-walk-am="1"' . $fix . ' defer></script>' . "\n";
}

/* A saved sibling-system address (Driver / Rider / Customer app ...) made safe for every name EtelID is opened on:
 * a path that starts with "/" and an address on id.etel.et itself both point to the main site, where the siblings live. */
function etelid_sibling_url( $url ) {
    $url = trim( (string) $url );
    if ( $url === '' ) return $url;
    $root = etelid_sites_root();
    if ( $url[0] === '/' && substr( $url, 0, 2 ) !== '//' ) return $root . $url;
    if ( preg_match( '#^https?://id\.etel\.et(/|$)#i', $url ) ) return $root . preg_replace( '#^https?://id\.etel\.et#i', '', $url );
    return $url;
}

/* The portal buttons (Driver / Rider / Customer app): on the etel.et names the known ethelmarket.com app addresses are shown as the short addresses
 * (ride.etel.et, delivery.etel.et). On ethelmarket.com they stay as they are (a Coming Soon pass belongs to one name). The saved Settings are not changed. */
function etelid_short_app_url( $url ) {
    $p    = wp_parse_url( home_url() );
    $host = isset( $p['host'] ) ? $p['host'] : '';
    if ( ! preg_match( '/(^|\.)etel\.et$/i', $host ) ) return $url;
    if ( preg_match( '#^https?://(?:www\.)?ethelmarket\.com/delivery/ride/?$#i', $url ) ) return 'https://ride.etel.et/';
    if ( preg_match( '#^https?://(?:www\.)?ethelmarket\.com/delivery/(driver/|customer\.html)$#i', $url, $m ) ) return 'https://delivery.etel.et/delivery/' . $m[1];
    return $url;
}

/* ── Autoload includes ──────────────────────────────────────── */
$includes = array(
    'includes/etel-logo-b64.php',
    'includes/class-etelid-db.php',
    'includes/class-etelid-ui.php',             /* Premium v2: icons from the ETEL sprite */
    'includes/class-etelid-devices.php',        /* Premium v2: devices signed in (own sessions only) */
    'includes/class-etelid-privacy.php',        /* Premium v2: who can see each detail (read only table) */
    'includes/class-etelid-access.php',         /* Premium v2: who looked at your details (own log, read only) */
    'includes/class-etelid-card-block.php',     /* Premium v2: lost card, block in one tap */
    'includes/class-etelid-card.php',           /* Premium v2: the one premium card */
    'includes/class-etelid-score.php',          /* Premium v2: account safety score */
    'includes/class-etelid-labels.php',         /* readable company / role names, footer site */
    'includes/class-etelid-biometric.php',      /* NEW v3.0.0 */
    'includes/class-etelid-webauthn.php',       /* NEW v3.12.0 — real device Face ID/Touch ID/fingerprint via WebAuthn */
    'includes/class-etelid-generator.php',
    'includes/class-etelid-fayda.php',          /* NEW v3.10.0 — Fayda photo quick-register (Pass 1) */
    'includes/class-etelid-notify.php',         /* NEW v3.10.0 — Telegram/WhatsApp/email credential delivery */
    'includes/class-etelid-telegram.php',       /* NEW — Telegram account linking (deep link + webhook) */
    'includes/class-etelid-links.php',          /* NEW - member's own social/bank accounts, shown on NFC card */
    'includes/class-etelid-qr.php',
    'includes/class-etelid-sun.php',        /* NTAG 424 DNA signed-tap verifier */
    'includes/class-etelid-nfc-owner.php',  /* owner's own NFC tools: freeze card, recent activity */
    'includes/class-etelid-nfc-emergency.php', /* opt-in emergency info shown on a card tap */
    'includes/class-etelid-nfc.php',        /* NEW - NFC card: /m/{token} service-selector, courier pickup/delivery confirmation */
    'includes/class-etelid-barcode.php',    /* v3.9.2 — pure PHP Code128, no TEC-IT */
    'includes/class-etelid-security.php',
    'includes/class-etelid-mailer.php',
    'includes/class-etelid-smtp.php',           /* NEW — real Gmail SMTP delivery, see wp-config.php setup note in the file itself */
    'includes/class-etelid-2fa.php',           /* two-step sign-in (authenticator app) */
    'includes/class-etelid-auth.php',
    'includes/class-etelid-auth-ajax.php',
    'includes/class-etelid-staff.php',         /* staff roles + demo team for the console (Super Admin controls it) */
    'includes/class-etelid-staff-api.php',
    'includes/class-etelid-inbox.php',         /* notification centre: items read live, read marks per person */
    'includes/class-etelid-inbox-api.php',
    'includes/class-etelid-push.php',          /* phone alerts (web push) for the console bell: keys, phones, the 5-minute check */
    'includes/class-etelid-push-api.php',
    'includes/class-etelid-console-api.php',   /* standalone admin console: issue / check-in / QR / settings */
    'includes/class-etelid-role-apps.php',     /* Home: apps shown by the member's role (Courier, Service Giver, Agent, Equb, Investor) */
    'includes/class-etelid-am-fix.php',        /* admin-editable Amharic corrections (Admin tools > Amharic words) */
    'includes/class-etelid-admin-panels.php',  /* NEW v3.11.0 — in-portal Members/Pages/Media/Menus/Branding controller */
    'includes/class-etelid-service-api.php',   /* NEW v3.9.1 - SSO service endpoints */
    'includes/class-etelid-sso.php',           /* hand-off sign-in: one-time code from the signed-in EtelID to an app */
    'includes/class-etelid-app-handoff.php',    /* signs the Etel-ID page inside the ETEL app in (one-time code) */
    'includes/class-etelid-service-kyc.php',   /* v3.10.0 — fixed & wired up: EtelPay/Delivery/Ride eligibility */
    'includes/class-etelid-login-interceptor.php',
    'includes/class-etelid-updater.php',
    'includes/etel-coin-b64.php',
    'includes/class-etelid-nav.php',
    'includes/class-etelid-auto-inject.php',
    'admin/class-etelid-admin.php',
    'includes/class-etelid-shortcodes.php',
    'includes/class-etelid-ajax.php',
    'includes/class-etelid-password-reset.php',   /* self-service Forgot Password (email + Telegram) */
    'includes/class-etelid-reset-office.php',   /* password reset through the ETEL office: an admin reads the code out */
    'includes/class-etelid-phone-verify.php',     /* prove a new member owns their phone number (code by SMS / WhatsApp) */
    'includes/class-etelid-rewrite.php',
    'includes/class-etelid-official.php',         /* id.etel.et as the official address (switch in Settings, OFF by default) */
    'includes/class-etelid-soon.php',             /* Coming Soon gate: pass cookie for the admin, chosen members and chosen devices */
    'includes/class-etelid-rest-hardening.php',   /* audit Oct 2026: no public REST index / user list */
    'includes/class-etelid-code.php',             /* Etel Code: member-chosen short login code (E1616) */
);
foreach ( $includes as $file ) {
    require_once ETELID_PATH . $file;
}

/* ── Lifecycle hooks ────────────────────────────────────────── */
register_activation_hook(   __FILE__, array( 'EtelID_DB',   'install' ) );
register_activation_hook(   __FILE__, array( 'EtelID_Auth', 'install' ) );
register_deactivation_hook( __FILE__, array( 'EtelID_DB',   'deactivate' ) );
register_uninstall_hook(    __FILE__, array( 'EtelID_DB',   'uninstall' ) );

/* ── Boot on plugins_loaded ─────────────────────────────────── */
add_action( 'plugins_loaded', 'etelid_boot', 5 );

function etelid_boot() {
    /* Intercept ALL WordPress login URLs first — priority 1 */
    EtelID_Login_Interceptor::init();

    /* Run DB upgrades (idempotent — checks column type before altering) */
    EtelID_DB::upgrade_schema();

    EtelID_Admin::init();
    EtelID_Shortcodes::init();
    EtelID_Ajax::init();
    EtelID_Auth_Ajax::init();
    EtelID_Admin_Panels::init();
    EtelID_Am_Fix::init();
    EtelID_Console_API::init();
    EtelID_Staff_API::init();
    EtelID_Inbox_API::init();
    EtelID_Push::init();
    EtelID_Push_API::init();
    Etelid_Nfc::init();
    EtelID_NFC_Owner::init();
    EtelID_Devices::init();
    EtelID_Card_Block::init();
    EtelID_NFC_Emergency::init();
    EtelID_Rewrite::init();
    EtelID_Updater::init();
    EtelID_Nav::init();
    EtelID_Auto_Inject::init();

    add_action( 'wp_enqueue_scripts',    'etelid_frontend_assets' );
    add_action( 'admin_enqueue_scripts', 'etelid_admin_assets' );
}

function etelid_frontend_assets() {
    wp_enqueue_style( 'etelid-fonts', ETELID_URL . 'public/css/etelid-fonts.css', array(), ETELID_VERSION );
    wp_enqueue_style(
        'etelid-card',
        ETELID_URL . 'public/css/etelid-card.css',
        array(),
        ETELID_VERSION
    );
    wp_enqueue_style(
        'etelid-public',
        ETELID_URL . 'public/css/etelid-public.css',
        array( 'etelid-card' ),
        ETELID_VERSION
    );
    wp_enqueue_style(
        'etelid-front',
        ETELID_URL . 'public/css/etelid-front.css',
        array( 'etelid-card', 'etelid-public' ),
        ETELID_VERSION
    );
    /* Print stylesheet — media=print, loads on all pages but only activates on print */
    wp_enqueue_style(
        'etelid-print',
        ETELID_URL . 'public/css/etelid-print.css',
        array( 'etelid-card' ),
        ETELID_VERSION,
        'print'
    );
    wp_enqueue_script(
        'etelid-front',
        ETELID_URL . 'public/js/etelid-front.js',
        array( 'jquery' ),
        ETELID_VERSION,
        true
    );
    wp_localize_script( 'etelid-front', 'EtelIDConfig', array(
        'ajax'      => admin_url( 'admin-ajax.php' ),
        'nonce'     => wp_create_nonce( 'etelid_public' ),
        'verify_base' => home_url( '/verify/' ),
        'version'   => ETELID_VERSION,
    ));
}

function etelid_admin_assets( $hook ) {
    if ( strpos( $hook, 'etel-id' ) === false ) return;
    wp_enqueue_style( 'etelid-fonts', ETELID_URL . 'public/css/etelid-fonts.css', array(), ETELID_VERSION );
    wp_enqueue_style(
        'etelid-admin',
        ETELID_URL . 'admin/css/etelid-admin.css',
        array(),
        ETELID_VERSION
    );
    /* Premium ETEL overlay (light/dark theme) - separate files so a stale cached copy of the old ones cannot hide it. */
    wp_enqueue_style(
        'etelid-admin-pro',
        ETELID_URL . 'admin/css/etelid-admin-pro.css',
        array( 'etelid-admin' ),
        ETELID_VERSION
    );
    wp_enqueue_script(
        'etelid-admin-pro',
        ETELID_URL . 'admin/js/etelid-admin-pro.js',
        array(),
        ETELID_VERSION . '-' . (int) @filemtime( ETELID_PATH . 'admin/js/etelid-admin-pro.js' ),
        false
    );
    wp_enqueue_script(
        'etelid-admin',
        ETELID_URL . 'admin/js/etelid-admin.js',
        array( 'jquery' ),
        ETELID_VERSION,
        true
    );
    wp_localize_script( 'etelid-admin', 'EtelIDAdmin', array(
        'ajax'    => admin_url( 'admin-ajax.php' ),
        'nonce'   => wp_create_nonce( 'etelid_admin' ),
        'url'     => ETELID_URL,
        'confirm_delete' => __( 'Permanently delete this Etel-ID? This cannot be undone.', 'etel-id' ),
    ));
}
