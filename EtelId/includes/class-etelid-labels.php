<?php
/**
 * EtelID_Labels - plain, readable names for what the member sees.
 *
 * Display only. It never reads or changes the database and never adds a
 * field: it only rewrites text that is already shown, for example
 * "etel-delivery" -> "Etel Delivery" and "member" -> "Member".
 * PHP 5.6 compatible, ASCII only.
 *
 * @package EtelID
 */
if ( ! defined( 'ABSPATH' ) ) exit;

class EtelID_Labels {

    /** Names of the Etel companies, by slug. */
    public static function company_names() {
        return array(
            'etel-group'     => 'Etel Group',
            'etel-delivery'  => 'Etel Delivery',
            'etel-ride'      => 'Etel Ride',
            'etel-pay'       => 'Etel Pay',
            'etel-id'        => 'Etel-ID',
            'etel-market'    => 'Etel Market',
            'etel-ai'        => 'Etel AI',
            'etel-madeya'    => 'Etel Madeya',
            'etel-transport' => 'Etel Transport',
            'etel-taxi'      => 'Etel Taxi',
            'etel-erp'       => 'Etel ERP',
            'gebeya'         => 'Etel Gebeya',
            'etelgebeya'     => 'Etel Gebeya',
            'etel-gebeya'    => 'Etel Gebeya',
        );
    }

    /** A readable company name from the slug and/or the stored name. */
    public static function company( $slug, $name = '' ) {
        $slug = strtolower( trim( (string) $slug ) );
        $name = trim( (string) $name );
        $map  = self::company_names();
        if ( $slug !== '' && isset( $map[ $slug ] ) ) return $map[ $slug ];
        $key = strtolower( str_replace( ' ', '-', $name ) );
        if ( $key !== '' && isset( $map[ $key ] ) ) return $map[ $key ];
        if ( $name !== '' && ! preg_match( '/^[a-z0-9]+(-[a-z0-9]+)+$/', $name ) ) return $name;
        $raw = $name !== '' ? $name : $slug;
        if ( $raw === '' ) return '';
        return ucwords( str_replace( array( '-', '_' ), ' ', $raw ) );
    }

    /** A readable role: "member" -> "Member", "traffic officer" -> "Traffic Officer". */
    public static function role( $role ) {
        $role = trim( (string) $role );
        if ( $role === '' ) return '';
        $role = str_replace( array( '-', '_' ), ' ', $role );
        return ucwords( strtolower( $role ) );
    }

    /** "Etel Delivery - Driver" (role left out when it is only "Member"). */
    public static function company_role( $slug, $name, $role ) {
        $c = self::company( $slug, $name );
        $r = self::role( $role );
        if ( $r === '' || $r === 'Member' ) return $c;
        return $c . ' - ' . $r;
    }

    /** The website shown in footers. The old etelgroup.com is shown as etel.et. */
    public static function site( $raw ) {
        $raw = trim( (string) $raw );
        $raw = preg_replace( '#^https?://#i', '', $raw );
        $raw = rtrim( $raw, '/' );
        if ( $raw === '' || preg_match( '/(^|\.)etelgroup\.com$/i', $raw ) ) return 'etel.et';
        return $raw;
    }

    /** The shared style base link tag (small file, version = file time). */
    public static function base_css_tag() {
        return '<link rel="stylesheet" href="' . esc_url( ETELID_URL . 'public/css/etelid-base.css?v=' . (int) @filemtime( ETELID_PATH . 'public/css/etelid-base.css' ) ) . '">';
    }

    /** A normal Help link at the end of the page (never a floating button). */
    public static function help_html() {
        $u = function_exists( 'etelid_sites_root' ) ? etelid_sites_root() : '';
        return '<div class="eid-help-wrap"><a class="eid-help-link" href="' . esc_url( $u . '/delivery/help/?app=id' ) . '">Help and support &middot; &#x12A5;&#x1308;&#x12DB;</a></div>';
    }

    /** A phone number with the middle hidden: "+251 ** *** 3344". Only the last 4 digits are shown. */
    public static function mask_phone( $phone ) {
        $d = preg_replace( '/[^0-9]/', '', (string) $phone );
        if ( strlen( $d ) < 6 ) return '****';
        $tail = substr( $d, -4 );
        return ( substr( $d, 0, 3 ) === '251' && strlen( $d ) >= 12 ) ? '+251 ** *** ' . $tail : '*** ' . $tail;
    }
}
