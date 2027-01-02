<?php
/**
 * Etel-ID - company staff roles and the DEMO TEAM for the admin console.
 *
 * Until now the console was all-or-nothing: only the one site admin could enter. This adds ready-made staff
 * roles (what each person may do inside the console) and a demo team that only the Super Admin controls.
 *
 *  - Super Admin = the existing EtelID_Auth::is_site_admin() member. Nothing changes for them.
 *  - A staff member is a normal EtelID member with a row in etelid_staff (role name + active flag).
 *  - Every console / admin-panel action maps to ONE capability (action_cap). An action that is not in the
 *    map needs "owner.only" = Super Admin only. So a new action is closed by default.
 *  - Demo accounts are real members flagged is_demo. They sign in only while the Test period is ON, never
 *    reach other Etel apps (the Service API refuses them), and never hold the locked capabilities.
 *  - Demo passwords are random, shown once, only the hash is stored (never logged, never in the repo).
 *
 * The decision functions at the top are pure (no WordPress) so tests/staff_unit.php can run them.
 * PHP 5.6 compatible, ASCII only.
 */
if ( ! defined( 'ABSPATH' ) ) exit;

class EtelID_Staff {

    const OPT_TEST   = 'etelid_demo_test_period';
    const OPT_DBV    = 'etelid_staff_db_version';
    const DBV        = '1.0';
    const PHONE_BASE = '09002000';   /* demo phones 0900200001 .. 0900200099 */

    /* ---------------- pure rules ---------------- */

    /** All console capabilities: key => label. */
    public static function all_caps() {
        return array(
            'members.view'     => 'See members and their profile',
            'members.issue'    => 'Issue a new Etel-ID',
            'members.manage'   => 'Edit a member, change status, verify phone',
            'kyc.review'       => 'Review Fayda ID photos (approve or reject)',
            'cards.print'      => 'Print cards and make QR images',
            'biometric.view'   => 'See biometric and NFC status',
            'biometric.manage' => 'Link an NFC card, revoke a device biometric',
            'checkin.view'     => 'See the check-in log',
            'audit.view'       => 'See the audit log',
            'password.reset'   => 'Set a new password for a member',
            'company_roles.view' => 'See company roles',
        );
    }

    /** The one capability each action needs. Anything not listed = Super Admin only. */
    public static function action_map() {
        return array(
            'etelid_panel_members_list'   => 'members.view',
            'etelid_panel_members_get'    => 'members.view',
            'etelid_panel_members_update' => 'members.manage',
            'etelid_panel_members_status' => 'members.manage',
            'etelid_panel_members_verify_phone' => 'members.manage',
            'etelid_panel_reset_password' => 'password.reset',
            'etelid_panel_reset_requests' => 'password.reset',
            'etelid_panel_reset_code'     => 'password.reset',
            'etelid_panel_reset_dismiss'  => 'password.reset',
            'etelid_panel_fayda_id_upload' => 'kyc.review',
            'etelid_panel_fayda_id_review' => 'kyc.review',
            'etelid_panel_company_roles_list' => 'company_roles.view',
            'etelid_panel_biometric_search' => 'biometric.view',
            'etelid_panel_biometric_get'    => 'biometric.view',
            'etelid_panel_biometric_nfc_save' => 'biometric.manage',
            'etelid_panel_biometric_nfc_unfreeze' => 'biometric.manage',
            'etelid_panel_biometric_webauthn_revoke' => 'biometric.manage',
            'etelid_panel_audit_list'     => 'audit.view',
            'etelid_console_issue_options' => 'members.issue',
            'etelid_console_issue'        => 'members.issue',
            'etelid_console_checkin'      => 'checkin.view',
            'etelid_console_qr_batch'     => 'cards.print',
        );
    }

    /** Capability an action needs ('owner.only' when it is not in the map). */
    public static function action_cap( $action ) {
        $m = self::action_map();
        return isset( $m[ $action ] ) ? $m[ $action ] : 'owner.only';
    }

    /** Capabilities a DEMO account never holds, whatever its role says. A leaked demo password must not reset
     *  a real member's password or reach identity photos. */
    public static function demo_denied_caps() {
        return array( 'owner.only', 'password.reset', 'kyc.review', 'members.manage', 'biometric.manage', 'company_roles.view' );
    }

    /** The ready-made roles: name => array( note, capabilities ). Super Admin is the site admin, not a row. */
    public static function standard_roles() {
        return array(
            'Registrar' => array( 'Issues new Etel-IDs and keeps member details right.',
                array( 'members.view', 'members.issue', 'members.manage', 'cards.print' ) ),
            'KYC / Fayda Reviewer' => array( 'Checks Fayda ID photos and approves or rejects them.',
                array( 'members.view', 'kyc.review' ) ),
            'Card Printing Officer' => array( 'Prints cards and makes QR images.',
                array( 'members.view', 'cards.print' ) ),
            'Support Agent' => array( 'Helps members who forgot their password. Cannot edit or issue.',
                array( 'members.view', 'password.reset', 'audit.view' ) ),
            'NFC / Biometric Officer' => array( 'Links NFC cards and handles device biometrics and check-ins.',
                array( 'members.view', 'biometric.view', 'biometric.manage', 'checkin.view' ) ),
            'Security Auditor' => array( 'Looks at the audit log, check-ins and company roles. Cannot change anything.',
                array( 'members.view', 'audit.view', 'checkin.view', 'biometric.view', 'company_roles.view' ) ),
            'Reporting User' => array( 'Sees members and the audit log. Cannot change anything.',
                array( 'members.view', 'audit.view' ) ),
        );
    }

    /** Capabilities after the demo locks. */
    public static function demo_caps( $caps ) {
        $out = array();
        $deny = self::demo_denied_caps();
        foreach ( (array) $caps as $c ) {
            if ( ! in_array( $c, $deny, true ) ) $out[] = $c;
        }
        return $out;
    }

    /** Pure decision: may this staff member do an action that needs $cap? Super Admin is decided elsewhere. */
    public static function decide( $has_row, $active, $is_demo, $test_on, $caps, $cap ) {
        if ( ! $has_row || ! $active ) return false;
        if ( $cap === 'owner.only' ) return false;
        if ( $is_demo ) {
            if ( ! $test_on ) return false;
            $caps = self::demo_caps( $caps );
        }
        return in_array( $cap, (array) $caps, true );
    }

    /** Why a demo account may not sign in now ('' = allowed). */
    public static function refusal_text( $is_demo, $test_on ) {
        if ( $is_demo && ! $test_on ) return 'Demo accounts are switched off. The Test period is not running.';
        return '';
    }

    /** Phone of demo account number $n (1..99). */
    public static function demo_phone( $n ) {
        return self::PHONE_BASE . str_pad( (string) (int) $n, 2, '0', STR_PAD_LEFT );
    }

    /** A random password: 16 letters and digits without look-alikes. Shown once, only the hash is kept. */
    public static function make_password() {
        $alpha = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
        $n = strlen( $alpha );
        $bytes = function_exists( 'random_bytes' ) ? random_bytes( 16 ) : openssl_random_pseudo_bytes( 16 );
        $out = '';
        for ( $i = 0; $i < 16; $i++ ) $out .= $alpha[ ord( $bytes[ $i ] ) % $n ];
        return $out;
    }

    /* ---------------- storage ---------------- */

    private static function t_staff() { global $wpdb; return $wpdb->prefix . 'etelid_staff'; }
    private static function t_roles() { global $wpdb; return $wpdb->prefix . 'etelid_staff_roles'; }
    public static function t_audit() { global $wpdb; return $wpdb->prefix . 'etelid_staff_audit'; }

    public static function ensure_tables() {
        if ( get_option( self::OPT_DBV ) === self::DBV ) return;
        global $wpdb;
        require_once ABSPATH . 'wp-admin/includes/upgrade.php';
        $cs = $wpdb->get_charset_collate();
        dbDelta( "CREATE TABLE " . self::t_staff() . " (
            member_id BIGINT(20) UNSIGNED NOT NULL,
            staff_role VARCHAR(80) NOT NULL DEFAULT '',
            is_demo TINYINT(1) NOT NULL DEFAULT 0,
            active TINYINT(1) NOT NULL DEFAULT 1,
            created_by VARCHAR(40) NOT NULL DEFAULT '',
            created_at DATETIME NOT NULL,
            PRIMARY KEY  (member_id),
            KEY is_demo (is_demo)
        ) $cs;" );
        dbDelta( "CREATE TABLE " . self::t_roles() . " (
            role_name VARCHAR(80) NOT NULL,
            capabilities TEXT NOT NULL,
            note VARCHAR(255) NOT NULL DEFAULT '',
            PRIMARY KEY  (role_name)
        ) $cs;" );
        dbDelta( "CREATE TABLE " . self::t_audit() . " (
            id BIGINT(20) UNSIGNED NOT NULL AUTO_INCREMENT,
            actor VARCHAR(40) NOT NULL DEFAULT '',
            action VARCHAR(60) NOT NULL DEFAULT '',
            target VARCHAR(60) NOT NULL DEFAULT '',
            detail VARCHAR(255) NOT NULL DEFAULT '',
            created_at DATETIME NOT NULL,
            PRIMARY KEY  (id)
        ) $cs;" );
        update_option( self::OPT_DBV, self::DBV );
    }

    /** Make the ready-made roles once. A role Dagi edited is never overwritten. */
    public static function seed_roles() {
        self::ensure_tables();
        global $wpdb;
        foreach ( self::standard_roles() as $name => $r ) {
            $have = $wpdb->get_var( $wpdb->prepare( 'SELECT role_name FROM ' . self::t_roles() . ' WHERE role_name = %s', $name ) );
            if ( $have ) continue;
            $wpdb->insert( self::t_roles(), array( 'role_name' => $name, 'capabilities' => wp_json_encode( $r[1] ), 'note' => $r[0] ) );
        }
    }

    public static function role_caps( $name ) {
        self::ensure_tables();
        global $wpdb;
        $j = $wpdb->get_var( $wpdb->prepare( 'SELECT capabilities FROM ' . self::t_roles() . ' WHERE role_name = %s', $name ) );
        $a = $j ? json_decode( $j, true ) : array();
        return is_array( $a ) ? $a : array();
    }

    private static $rows = array();
    public static function staff_row( $member_id ) {
        $id = (int) $member_id;
        if ( $id <= 0 ) return null;
        if ( array_key_exists( $id, self::$rows ) ) return self::$rows[ $id ];
        self::ensure_tables();
        global $wpdb;
        self::$rows[ $id ] = $wpdb->get_row( $wpdb->prepare( 'SELECT * FROM ' . self::t_staff() . ' WHERE member_id = %d', $id ) );
        return self::$rows[ $id ];
    }
    public static function forget_cache() { self::$rows = array(); }

    public static function test_on() { return (int) get_option( self::OPT_TEST, 0 ) === 1; }

    public static function is_demo_member( $member ) {
        if ( ! $member ) return false;
        $r = self::staff_row( $member->id );
        return $r && (int) $r->is_demo === 1;
    }

    /** A demo member the system must not accept right now (Test period OFF). */
    public static function demo_blocked( $member ) {
        return self::is_demo_member( $member ) && ! self::test_on();
    }

    /** Text for the sign-in screen, or '' when this member may sign in. */
    public static function login_refusal( $member ) {
        return self::refusal_text( self::is_demo_member( $member ), self::test_on() );
    }

    /** May this member run this admin action? Super Admin yes; staff by role; everyone else no. */
    public static function can( $member, $action ) {
        if ( ! $member ) return false;
        if ( EtelID_Auth::is_site_admin( $member ) ) return true;
        return self::can_cap( $member, self::action_cap( $action ) );
    }

    public static function can_cap( $member, $cap ) {
        if ( ! $member || $cap === 'owner.only' ) return false;
        $row = self::staff_row( $member->id );
        if ( ! $row ) return false;
        $demo = (int) $row->is_demo === 1;
        /* Real staff need two-step sign-in (same rule as the admin); demo accounts are exempt. */
        if ( ! $demo && class_exists( 'EtelID_2FA' ) && EtelID_2FA::admin_required() && ! EtelID_2FA::is_enabled( $member->id ) ) return false;
        return self::decide( true, (int) $row->active === 1, $demo, self::test_on(), self::role_caps( $row->staff_role ), $cap );
    }

    /** Capabilities this member holds now (for hiding menu items). Super Admin = '*'. */
    public static function caps_for( $member ) {
        if ( ! $member ) return array();
        if ( EtelID_Auth::is_site_admin( $member ) ) return array( '*' );
        $out = array();
        foreach ( array_keys( self::all_caps() ) as $c ) {
            if ( self::can_cap( $member, $c ) ) $out[] = $c;
        }
        return $out;
    }

    /* ONE rule: may this member open the console at all? Super Admin, or a
     * staff member whose role holds at least one console capability.
     * Used by the /console/ route, the console page and the portal button. */
    public static function console_access( $member ) {
        if ( ! $member ) return false;
        $caps = self::caps_for( $member );
        return count( $caps ) > 0;
    }

    public static function audit( $actor, $action, $target, $detail ) {
        self::ensure_tables();
        global $wpdb;
        $wpdb->insert( self::t_audit(), array(
            'actor' => substr( (string) $actor, 0, 40 ), 'action' => substr( (string) $action, 0, 60 ),
            'target' => substr( (string) $target, 0, 60 ), 'detail' => substr( (string) $detail, 0, 255 ),
            'created_at' => current_time( 'mysql' ),
        ) );
    }
}
