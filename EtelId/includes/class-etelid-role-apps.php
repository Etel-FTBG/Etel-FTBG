<?php
/**
 * Etel-ID Home: the apps a member sees BY THEIR ROLE (Courier, Service Giver, Agent, Equb, Investor).
 *
 * Ride, Delivery and Driver are for everybody and stay as they were. The role apps appear only for a member who holds that role in Etel-ID
 * (the primary role on the member, or a role at any company, set in Admin tools > Company Roles). An admin sees all of them.
 * Only the NAME and ADDRESS of an app are decided here: nothing about the member leaves Etel-ID, and no other system is read.
 * The address of each app is an option (etelid_<slug>_app_url); the default is the app's page on the main site.
 * PHP 5.6, ASCII only.
 */
if ( ! defined( 'ABSPATH' ) ) exit;

class EtelID_Role_Apps {

    /* slug => array( label, picture, option name, default address, role words ). Role words are matched inside the role text, ignoring case, "_" and "-". */
    public static function catalog() {
        return array(
            'courier'      => array( 'Courier',       'logo-courier.webp',      'etelid_courier_app_url',      'https://ethelmarket.com/delivery/courier/',        array( 'courier' ) ),
            'servicegiver' => array( 'Service Giver', 'logo-servicegiver.webp', 'etelid_servicegiver_app_url', 'https://ethelmarket.com/delivery/servicegiver.html', array( 'service giver', 'servicegiver', 'service provider' ) ),
            'agent'        => array( 'Agent',         'logo-agent.webp',        'etelid_agent_app_url',        'https://ethelmarket.com/delivery/agent/',          array( 'agent' ) ),
            'equb'         => array( 'Equb',          'logo-equb.webp',         'etelid_equb_app_url',         'https://ethelmarket.com/delivery/equb/',           array( 'equb' ) ),
            'investor'     => array( 'Investor',      'logo-investor.webp',     'etelid_investor_app_url',     'https://ethelmarket.com/delivery/investor/',       array( 'investor', 'shareholder' ) ),
        );
    }

    /* The roles another Etel system (Delivery) may set for a member, and ONLY these. app => array( company slug, company name, role text ).
     * Each has its OWN company slug, so one never overwrites another and never touches a staff role (etel-delivery: admin, Dispatcher ...).
     * The role text contains the word that slugs_for() looks for, so the Home tile follows. Used by the service route sync_app_role. */
    public static function synced() {
        return array(
            'courier'      => array( 'delivery-courier',      'Etel Delivery - Courier',       'Courier' ),
            'servicegiver' => array( 'delivery-servicegiver', 'Etel Delivery - Service Giver', 'Service Giver' ),
            'agent'        => array( 'delivery-agent',        'Etel Delivery - Agent',         'Agent' ),
            'equb'         => array( 'delivery-equb',         'Etel Delivery - Equb',          'Equb' ),
        );
    }

    /* "Service_Giver" and "service-giver" read as "service giver". */
    public static function norm( $s ) {
        return trim( preg_replace( '/\s+/', ' ', strtolower( str_replace( array( '_', '-' ), ' ', (string) $s ) ) ) );
    }

    /* Pure: which role apps these role texts allow. $is_admin sees all of them. Returns slugs in catalogue order. */
    public static function slugs_for( $roles, $is_admin ) {
        $out = array();
        $norm = array();
        foreach ( (array) $roles as $r ) { $n = self::norm( $r ); if ( $n !== '' ) $norm[] = $n; }
        foreach ( self::catalog() as $slug => $a ) {
            if ( $is_admin ) { $out[] = $slug; continue; }
            $hit = false;
            foreach ( $norm as $n ) {
                foreach ( $a[4] as $w ) { if ( false !== strpos( $n, $w ) ) { $hit = true; break 2; } }
            }
            if ( $hit ) $out[] = $slug;
        }
        return $out;
    }

    /* All role texts of a member: the primary role and the role at each company. */
    public static function roles_of( $member ) {
        $roles = array();
        if ( ! empty( $member->role ) ) $roles[] = $member->role;
        if ( ! empty( $member->id ) && class_exists( 'EtelID_DB' ) ) {
            $rows = EtelID_DB::get_companies( (int) $member->id );
            if ( is_array( $rows ) ) { foreach ( $rows as $c ) { if ( ! empty( $c->role_at ) ) $roles[] = $c->role_at; } }
        }
        return $roles;
    }

    /* For the Home screen: array of array( slug, label, picture address, app address ), in catalogue order. */
    public static function for_member( $member, $is_admin ) {
        $cat = self::catalog(); $out = array();
        $img = ETELID_URL . 'public/images/';
        foreach ( self::slugs_for( self::roles_of( $member ), $is_admin ) as $slug ) {
            $a = $cat[ $slug ];
            $url = get_option( $a[2], '' ); if ( ! $url ) $url = $a[3];
            $out[] = array( $slug, $a[0], $img . $a[1], etelid_short_app_url( etelid_sibling_url( $url ) ) );
        }
        return $out;
    }
}
