<?php
/**
 * Etel-ID - Staff & demo team: the Super Admin's endpoints (console page "Staff & demo team").
 *
 * EVERY action here needs the Super Admin (EtelID_Auth::is_site_admin) and is refused for a demo account.
 * No other role can ever reach it: it is not in EtelID_Staff::action_map(), and guard() checks the site admin
 * directly. Demo passwords are made here, returned ONCE to the Super Admin, and only the hash is stored.
 *
 * PHP 5.6 compatible, ASCII only.
 */
if ( ! defined( 'ABSPATH' ) ) exit;

class EtelID_Staff_API {

    public static function init() {
        $map = array(
            'etelid_staff_overview'   => 'overview',
            'etelid_staff_add'        => 'add',
            'etelid_staff_set_role'   => 'set_role',
            'etelid_staff_remove'     => 'remove',
            'etelid_staff_role_save'  => 'role_save',
            'etelid_staff_demo_create' => 'demo_create',
            'etelid_staff_demo_password' => 'demo_password',
            'etelid_staff_test'       => 'test_period',
            'etelid_staff_demo_end'   => 'demo_end',
        );
        foreach ( $map as $action => $method ) {
            add_action( 'wp_ajax_'        . $action, array( __CLASS__, $method ) );
            add_action( 'wp_ajax_nopriv_' . $action, array( __CLASS__, $method ) );
        }
    }

    private static function guard() {
        if ( ! check_ajax_referer( 'etelid_auth', 'nonce', false ) ) {
            wp_send_json_error( array( 'message' => 'Your session has expired. Please refresh the page and try again.' ) );
        }
        $member = EtelID_Auth::get_current_member();
        if ( ! $member || ! EtelID_Auth::is_site_admin( $member ) || EtelID_Staff::is_demo_member( $member ) ) {
            wp_send_json_error( array( 'message' => 'Only the Super Admin can use this page.' ) );
        }
        EtelID_Staff::seed_roles();
        return $member;
    }

    private static function post( $k ) {
        return isset( $_POST[ $k ] ) ? trim( sanitize_text_field( wp_unslash( $_POST[ $k ] ) ) ) : '';
    }

    private static function find( $identifier ) {
        $m = EtelID_DB::get_by_etel_id( strtoupper( $identifier ) );
        if ( ! $m ) $m = EtelID_DB::find_by_phone( $identifier );
        if ( ! $m && class_exists( 'Etelid_Code' ) && preg_match( '/^[Ee][A-Za-z0-9 _-]{3,14}$/', $identifier ) ) $m = Etelid_Code::member_by_code( $identifier );
        return $m;
    }

    private static function role_exists( $name ) {
        $r = EtelID_Staff::standard_roles();
        if ( isset( $r[ $name ] ) ) return true;
        global $wpdb;
        return (bool) $wpdb->get_var( $wpdb->prepare( 'SELECT role_name FROM ' . $wpdb->prefix . 'etelid_staff_roles WHERE role_name = %s', $name ) );
    }

    public static function overview() {
        $admin = self::guard();
        global $wpdb;
        $roles = array();
        foreach ( (array) $wpdb->get_results( 'SELECT role_name, capabilities, note FROM ' . $wpdb->prefix . 'etelid_staff_roles ORDER BY role_name' ) as $r ) {
            $caps = json_decode( $r->capabilities, true );
            $roles[] = array( 'name' => $r->role_name, 'note' => $r->note, 'caps' => is_array( $caps ) ? $caps : array() );
        }
        $staff = array();
        $rows = $wpdb->get_results( 'SELECT s.member_id, s.staff_role, s.is_demo, s.active, m.etel_id, m.full_name, m.phone FROM '
            . $wpdb->prefix . 'etelid_staff s LEFT JOIN ' . EtelID_DB::t_members() . ' m ON m.id = s.member_id ORDER BY s.is_demo, m.full_name' );
        foreach ( (array) $rows as $s ) {
            $staff[] = array( 'member_id' => (int) $s->member_id, 'role' => $s->staff_role, 'demo' => (int) $s->is_demo === 1,
                'active' => (int) $s->active === 1, 'etel_id' => $s->etel_id, 'name' => $s->full_name, 'phone' => $s->phone,
                'two_step' => ( (int) $s->is_demo === 1 ) ? null : EtelID_2FA::is_enabled( (int) $s->member_id ) );
        }
        $log = array();
        foreach ( (array) $wpdb->get_results( 'SELECT actor, action, target, detail, created_at FROM ' . EtelID_Staff::t_audit() . ' ORDER BY id DESC LIMIT 40' ) as $a ) {
            $log[] = array( 'actor' => $a->actor, 'action' => $a->action, 'target' => $a->target, 'detail' => $a->detail, 'time' => $a->created_at );
        }
        wp_send_json_success( array( 'roles' => $roles, 'staff' => $staff, 'caps' => EtelID_Staff::all_caps(),
            'test_on' => EtelID_Staff::test_on(), 'demo_locked' => EtelID_Staff::demo_denied_caps(), 'audit' => $log ) );
    }

    public static function add() {
        $admin = self::guard();
        $role = self::post( 'role' );
        $id   = self::post( 'identifier' );
        if ( $id === '' || ! self::role_exists( $role ) ) wp_send_json_error( array( 'message' => 'Enter an Etel-ID, phone or Etel Code and choose a role.' ) );
        $m = self::find( $id );
        if ( ! $m ) wp_send_json_error( array( 'message' => 'No member found for that Etel-ID, phone or code.' ) );
        if ( EtelID_Auth::is_site_admin_raw( $m ) ) wp_send_json_error( array( 'message' => 'That person is already the Super Admin.' ) );
        if ( EtelID_Staff::is_demo_member( $m ) ) wp_send_json_error( array( 'message' => 'That is a demo account. Use the demo team box.' ) );
        global $wpdb;
        $t = $wpdb->prefix . 'etelid_staff';
        $have = EtelID_Staff::staff_row( $m->id );
        if ( $have ) {
            $wpdb->update( $t, array( 'staff_role' => $role, 'active' => 1 ), array( 'member_id' => (int) $m->id ) );
        } else {
            $wpdb->insert( $t, array( 'member_id' => (int) $m->id, 'staff_role' => $role, 'is_demo' => 0, 'active' => 1, 'created_by' => $admin->etel_id, 'created_at' => current_time( 'mysql' ) ) );
        }
        EtelID_Staff::forget_cache();
        EtelID_Staff::audit( $admin->etel_id, 'staff_add', $m->etel_id, 'Role: ' . $role );
        $note = EtelID_2FA::is_enabled( $m->id ) ? '' : ' They must switch on two-step sign-in before they can enter the console.';
        wp_send_json_success( array( 'message' => $m->full_name . ' is now ' . $role . '.' . $note ) );
    }

    public static function set_role() {
        $admin = self::guard();
        $mid  = absint( isset( $_POST['member_id'] ) ? $_POST['member_id'] : 0 );
        $role = self::post( 'role' );
        $row  = EtelID_Staff::staff_row( $mid );
        if ( ! $row || (int) $row->is_demo === 1 ) wp_send_json_error( array( 'message' => 'Staff member not found.' ) );
        if ( ! self::role_exists( $role ) ) wp_send_json_error( array( 'message' => 'Choose a role from the list.' ) );
        global $wpdb;
        $wpdb->update( $wpdb->prefix . 'etelid_staff', array( 'staff_role' => $role ), array( 'member_id' => $mid ) );
        EtelID_Staff::forget_cache();
        EtelID_Staff::audit( $admin->etel_id, 'staff_role', (string) $mid, 'Role: ' . $role );
        wp_send_json_success( array( 'message' => 'Role changed.' ) );
    }

    public static function remove() {
        $admin = self::guard();
        $mid = absint( isset( $_POST['member_id'] ) ? $_POST['member_id'] : 0 );
        $row = EtelID_Staff::staff_row( $mid );
        if ( ! $row || (int) $row->is_demo === 1 ) wp_send_json_error( array( 'message' => 'Staff member not found.' ) );
        global $wpdb;
        $wpdb->delete( $wpdb->prefix . 'etelid_staff', array( 'member_id' => $mid ) );
        EtelID_Staff::forget_cache();
        EtelID_Staff::audit( $admin->etel_id, 'staff_remove', (string) $mid, 'Removed from staff (the member account stays)' );
        wp_send_json_success( array( 'message' => 'Removed from staff. Their Etel-ID account stays.' ) );
    }

    /** Change what a role may do. Only capabilities from all_caps(); a role can never hold owner.only. */
    public static function role_save() {
        $admin = self::guard();
        $name = self::post( 'role' );
        if ( ! self::role_exists( $name ) ) wp_send_json_error( array( 'message' => 'Role not found.' ) );
        $want = isset( $_POST['caps'] ) ? explode( ',', (string) wp_unslash( $_POST['caps'] ) ) : array();
        $ok = array_keys( EtelID_Staff::all_caps() );
        $caps = array();
        foreach ( $want as $c ) { $c = trim( $c ); if ( in_array( $c, $ok, true ) && ! in_array( $c, $caps, true ) ) $caps[] = $c; }
        global $wpdb;
        $wpdb->update( $wpdb->prefix . 'etelid_staff_roles', array( 'capabilities' => wp_json_encode( $caps ) ), array( 'role_name' => $name ) );
        EtelID_Staff::audit( $admin->etel_id, 'role_save', $name, count( $caps ) . ' capabilities' );
        wp_send_json_success( array( 'message' => 'Saved.' ) );
    }

    /* ---- demo team ---- */

    private static function demo_member_for( $role ) {
        global $wpdb;
        return $wpdb->get_row( $wpdb->prepare( 'SELECT s.member_id FROM ' . $wpdb->prefix . 'etelid_staff s WHERE s.is_demo = 1 AND s.staff_role = %s LIMIT 1', $role ) );
    }

    /** One tap: make a demo account for every ready-made role that has none. Passwords are returned once. */
    public static function demo_create() {
        $admin = self::guard();
        global $wpdb;
        $made = array(); $n = 0;
        foreach ( array_keys( EtelID_Staff::standard_roles() ) as $role ) {
            $n++;
            if ( self::demo_member_for( $role ) ) continue;
            $phone = EtelID_Staff::demo_phone( $n );
            if ( EtelID_DB::find_by_phone( $phone ) ) continue;
            $res = EtelID_Generator::create( array( 'full_name' => 'Demo - ' . $role, 'dob' => '1990-01-01', 'phone' => $phone,
                'primary_company_slug' => 'etel-group', 'role' => 'Member', 'notes' => 'Demo account (Test period only)' ) );
            if ( is_wp_error( $res ) ) continue;
            $pw = EtelID_Staff::make_password();
            EtelID_DB::update_member( $res, array( 'pin_hash' => EtelID_Auth::hash_password( $pw ), 'status' => 'active' ) );
            $wpdb->insert( $wpdb->prefix . 'etelid_staff', array( 'member_id' => (int) $res, 'staff_role' => $role, 'is_demo' => 1, 'active' => 1, 'created_by' => $admin->etel_id, 'created_at' => current_time( 'mysql' ) ) );
            $new = EtelID_DB::get_member( $res );
            if ( $new && class_exists( 'EtelID_Phone_Verify' ) ) EtelID_Phone_Verify::mark_verified( $new, 'demo account' );
            $made[] = array( 'role' => $role, 'phone' => $phone, 'name' => 'Demo - ' . $role, 'password' => $pw );
        }
        EtelID_Staff::forget_cache();
        EtelID_Staff::audit( $admin->etel_id, 'demo_create', '', count( $made ) . ' demo accounts made' );
        wp_send_json_success( array( 'made' => $made, 'message' => count( $made ) . ' demo accounts made. Copy the passwords now: they are shown only once.' ) );
    }

    public static function demo_password() {
        $admin = self::guard();
        $mid = absint( isset( $_POST['member_id'] ) ? $_POST['member_id'] : 0 );
        $row = EtelID_Staff::staff_row( $mid );
        if ( ! $row || (int) $row->is_demo !== 1 ) wp_send_json_error( array( 'message' => 'Demo account not found.' ) );
        $pw = EtelID_Staff::make_password();
        EtelID_DB::update_member( $mid, array( 'pin_hash' => EtelID_Auth::hash_password( $pw ) ) );
        EtelID_Auth::revoke_all_sessions( $mid );
        EtelID_Staff::audit( $admin->etel_id, 'demo_password', (string) $mid, 'New password made (shown once)' );
        wp_send_json_success( array( 'password' => $pw, 'message' => 'New password. Copy it now: it is shown only once.' ) );
    }

    private static function sign_demo_out() {
        global $wpdb;
        foreach ( (array) $wpdb->get_col( 'SELECT member_id FROM ' . $wpdb->prefix . 'etelid_staff WHERE is_demo = 1' ) as $mid ) {
            EtelID_Auth::revoke_all_sessions( (int) $mid );
        }
    }

    public static function test_period() {
        $admin = self::guard();
        $on = self::post( 'on' ) === '1';
        update_option( EtelID_Staff::OPT_TEST, $on ? 1 : 0 );
        if ( ! $on ) self::sign_demo_out();
        EtelID_Staff::audit( $admin->etel_id, 'test_period', '', $on ? 'Test period ON' : 'Test period OFF (demo accounts signed out)' );
        wp_send_json_success( array( 'test_on' => $on, 'message' => $on ? 'Test period is ON. Demo accounts can sign in.' : 'Test period is OFF. Demo accounts are signed out.' ) );
    }

    /** Launch day: Test period OFF and every demo account deleted. Needs the words END TEST. */
    public static function demo_end() {
        $admin = self::guard();
        if ( strtoupper( self::post( 'confirm' ) ) !== 'END TEST' ) wp_send_json_error( array( 'message' => 'Type END TEST to confirm.' ) );
        global $wpdb;
        update_option( EtelID_Staff::OPT_TEST, 0 );
        $ids = (array) $wpdb->get_col( 'SELECT member_id FROM ' . $wpdb->prefix . 'etelid_staff WHERE is_demo = 1' );
        foreach ( $ids as $mid ) {
            EtelID_Auth::revoke_all_sessions( (int) $mid );
            EtelID_DB::delete_member( (int) $mid );
        }
        $wpdb->query( 'DELETE FROM ' . $wpdb->prefix . 'etelid_staff WHERE is_demo = 1' );
        EtelID_Staff::forget_cache();
        EtelID_Staff::audit( $admin->etel_id, 'demo_end', '', count( $ids ) . ' demo accounts deleted, Test period OFF' );
        wp_send_json_success( array( 'removed' => count( $ids ), 'message' => 'Test ended. ' . count( $ids ) . ' demo accounts deleted.' ) );
    }
}
