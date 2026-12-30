<?php
/**
 * Etel-ID Premium - In-Portal Admin Panels
 *
 * @package    Etel-ID Premium
 * @version    3.11.0
 * @author     Etel Group
 * @since      3.11.0
 *
 * Backs the "Members", "Pages", "Media", "Menus", "Branding" and
 * "Reset PW" tiles on the member portal Admin Tools grid so admins
 * never have to leave ethelmarket.com/EtelId/ for wp-admin.
 *
 * Cross-system member data (EtelPay / Delivery & Ride):
 *   These are separate codebases this plugin cannot query directly.
 *   Rather than guess at table names, this class calls OUT to each
 *   system's own REST API using the same etelid_service_key bearer
 *   pattern already used by class-etelid-service-api.php for SSO.
 *   Until etelid_pay_api_base / etelid_delivery_api_base are filled
 *   in under Settings (and the two systems expose a matching
 *   /service/members-list endpoint), those two tabs simply report
 *   "not configured" instead of failing or fabricating data.
 *
 * PHP 5.6+ compatible - no arrow functions.
 */
if ( ! defined( 'ABSPATH' ) ) exit;

class EtelID_Admin_Panels {

    public static function init() {
        $map = array(
            /* Members controller */
            'etelid_panel_members_list'    => 'members_list',
            'etelid_panel_members_get'     => 'members_get',
            'etelid_panel_members_external_detail' => 'members_external_detail',
            'etelid_panel_ext_user_status'         => 'ext_user_status',
            'etelid_panel_members_update'  => 'members_update',
            'etelid_panel_members_status'  => 'members_status',
            'etelid_panel_members_verify_phone' => 'members_verify_phone',
            'etelid_panel_members_delete'  => 'members_delete',
            'etelid_panel_reset_password'  => 'reset_password',
            'etelid_panel_fayda_id_upload' => 'fayda_id_upload',
            'etelid_panel_fayda_id_review' => 'fayda_id_review',

            /* Pages */
            'etelid_panel_pages_list'      => 'pages_list',
            'etelid_panel_pages_get'       => 'pages_get',
            'etelid_panel_pages_save'      => 'pages_save',
            'etelid_panel_pages_delete'    => 'pages_delete',

            /* Media */
            'etelid_panel_media_list'      => 'media_list',
            'etelid_panel_media_upload'    => 'media_upload',
            'etelid_panel_media_delete'    => 'media_delete',

            /* Menus */
            'etelid_panel_menus_list'      => 'menus_list',
            'etelid_panel_menu_items'      => 'menu_items',
            'etelid_panel_menu_save'       => 'menu_save',

            /* Branding (scoped-down "Theme" panel - see class doc) */
            'etelid_panel_branding_get'    => 'branding_get',
            'etelid_panel_branding_save'   => 'branding_save',

            /* Which ETEL apps look "coming soon" on the member Home page (Super Admin only: not in the staff capability map) */
            'etelid_panel_apps_soon_get'   => 'apps_soon_get',
            'etelid_panel_apps_soon_save'  => 'apps_soon_save',

            /* Company Roles -- who's admin/owner for each sibling project
               (that's who receives payments/payouts via /service/company_admin) */
            'etelid_panel_company_roles_list'   => 'company_roles_list',
            'etelid_panel_company_roles_set'    => 'company_roles_set',
            'etelid_panel_company_roles_remove' => 'company_roles_remove',

            /* Biometric Center -- real device-biometric (WebAuthn) status +
               revoke, plus physical NFC card linking. Doesn't reproduce the
               old wp-admin panel's "paste a hash" fields for fingerprint/
               face/iris/voice since those were never real capture. */
            'etelid_panel_biometric_search'  => 'biometric_search',
            'etelid_panel_biometric_get'     => 'biometric_get',
            'etelid_panel_biometric_nfc_save'   => 'biometric_nfc_save',
            'etelid_panel_biometric_nfc_unfreeze' => 'biometric_nfc_unfreeze',
            'etelid_panel_biometric_webauthn_revoke' => 'biometric_webauthn_revoke',
            'etelid_panel_reset_2fa'                 => 'admin_reset_2fa',
            'etelid_panel_audit_list'                => 'audit_list',   /* standalone admin console */
        );
        foreach ( $map as $action => $method ) {
            add_action( 'wp_ajax_'        . $action, array( __CLASS__, $method ) );
            add_action( 'wp_ajax_nopriv_' . $action, array( __CLASS__, $method ) );
        }
    }

    /* -- Shared guard: every endpoint here is admin-only -------- */
    private static function guard() {
        if ( ! check_ajax_referer( 'etelid_auth', 'nonce', false ) ) {
            wp_send_json_error( array( 'message' => 'Your session has expired. Please refresh the page and try again.' ) );
        }
        $member = EtelID_Auth::get_current_member();
        /* Super Admin passes; a staff member passes only for the one capability this action needs (EtelID_Staff). */
        $action = isset( $_REQUEST['action'] ) ? sanitize_key( wp_unslash( $_REQUEST['action'] ) ) : '';
        if ( ! $member || ! EtelID_Staff::can( $member, $action ) ) {
            wp_send_json_error( array( 'message' => 'Not authorized.' ) );
        }
        return $member;
    }

    /** Site-wide audit log for the standalone admin console. */
    public static function audit_list() {
        self::guard();
        $page  = max( 1, (int) ( isset( $_POST['page'] ) ? $_POST['page'] : 1 ) );
        $limit = max( 1, min( 100, (int) ( isset( $_POST['limit'] ) ? $_POST['limit'] : 25 ) ) );
        $q     = isset( $_POST['q'] ) ? sanitize_text_field( wp_unslash( $_POST['q'] ) ) : '';
        $res   = EtelID_DB::get_log_page( $limit, ( $page - 1 ) * $limit, $q );
        $out   = array();
        foreach ( $res['rows'] as $e ) {
            $out[] = array(
                'etel_id' => $e->etel_id,
                'event'   => $e->event,
                'ip'      => isset( $e->actor_ip ) ? $e->actor_ip : '',
                'detail'  => isset( $e->detail ) ? $e->detail : '',
                'time'    => $e->created_at,
            );
        }
        wp_send_json_success( array( 'entries' => $out, 'total' => $res['total'], 'page' => $page, 'pages' => max( 1, (int) ceil( $res['total'] / $limit ) ) ) );
    }

    /* ================================================================
     *  MEMBERS CONTROLLER (cross-system)
     * ================================================================ */

    public static function members_list() {
        $admin = self::guard();
        $source = isset( $_POST['source'] ) ? sanitize_key( wp_unslash( $_POST['source'] ) ) : 'etelid';

        if ( $source === 'pay' || $source === 'delivery' ) {
            wp_send_json_success( self::external_members_list( $source ) );
        }

        $page    = max( 1, (int) ( isset( $_POST['page'] ) ? $_POST['page'] : 1 ) );
        $limit   = 20;
        $args    = array(
            'limit'   => $limit,
            'offset'  => ( $page - 1 ) * $limit,
            'search'  => isset( $_POST['search'] )  ? sanitize_text_field( wp_unslash( $_POST['search'] ) )  : '',
            'status'  => isset( $_POST['status'] )  ? sanitize_key( wp_unslash( $_POST['status'] ) )         : '',
            'company' => isset( $_POST['company'] ) ? sanitize_text_field( wp_unslash( $_POST['company'] ) ) : '',
            'orderby' => 'id',
            'order'   => 'DESC',
        );

        $rows  = EtelID_DB::get_all( $args );
        $total = EtelID_DB::count_all( $args );
        $stats = EtelID_DB::count_by_status();

        $out = array();
        foreach ( $rows as $m ) {
            $out[] = array(
                'id'       => (int) $m->id,
                'etel_id'  => $m->etel_id,
                'name'     => $m->full_name,
                'name_am'  => $m->full_name_am,
                'phone'    => $m->phone,
                'email'    => $m->email,
                'company'  => $m->primary_company,
                'role'     => $m->role,
                'status'   => $m->status,
                'tier'     => $m->tier,
                'fayda_fin'   => isset( $m->fayda_fin ) ? $m->fayda_fin : '',
                'kyc_level'   => isset( $m->kyc_level ) ? (int) $m->kyc_level : 0,
                'pass2_status' => isset( $m->pass2_status ) ? $m->pass2_status : '',
                'has_fayda_photos' => EtelID_DB::row_has_fayda( $m, 'front' ) && EtelID_DB::row_has_fayda( $m, 'back' ),
                'created'  => $m->created_at,
            );
        }

        wp_send_json_success( array(
            'source'   => 'etelid',
            'members'  => $out,
            'total'    => $total,
            'page'     => $page,
            'pages'    => max( 1, (int) ceil( $total / $limit ) ),
            'stats'    => $stats,
            'configured' => true,
        ) );
    }

    public static function members_get() {
        $admin = self::guard();
        $id = absint( isset( $_POST['id'] ) ? $_POST['id'] : 0 );
        $m  = $id ? EtelID_DB::get_member_full( $id ) : null;
        if ( ! $m ) wp_send_json_error( array( 'message' => 'Member not found.' ) );
        unset( $m->pin_hash );
        EtelID_DB::log_kyc_access( $m->id, 'admin-console:' . $admin->etel_id );
        wp_send_json_success( array( 'member' => $m ) );
    }

    /** Cross-system detail fetch for EtelPay / Delivery rows in the Members
     *  Controller - transactions+KYC for Pay, orders+rides+stats for Delivery. */
    public static function members_external_detail() {
        self::guard();
        $source = isset( $_POST['source'] ) ? sanitize_key( wp_unslash( $_POST['source'] ) ) : '';
        $id     = absint( isset( $_POST['id'] ) ? $_POST['id'] : 0 );
        if ( ! $id || ! in_array( $source, array( 'pay', 'delivery' ), true ) ) {
            wp_send_json_error( array( 'message' => 'Invalid request.' ) );
        }

        $key = defined( 'ETELID_SERVICE_KEY' ) ? ETELID_SERVICE_KEY : get_option( 'etelid_service_key', '' );
        if ( ! $key ) wp_send_json_error( array( 'message' => 'etelid_service_key is not set in Settings.' ) );

        $site_root  = etelid_sites_root();

        if ( $source === 'pay' ) {
            $base = get_option( 'etelid_pay_api_base', $site_root . '/Etel.Pay/wallet' );
            $url  = trailingslashit( $base ) . 'api/etelid_member_detail.php?id=' . $id;
            $resp = wp_remote_get( $url, array( 'timeout' => 12, 'headers' => array( 'X-Etel-Service-Key' => $key ) ) );
        } else {
            $base = get_option( 'etelid_delivery_api_base', $site_root . '/delivery' );
            $url  = trailingslashit( $base ) . 'api/api.php';
            $resp = wp_remote_post( $url, array(
                'timeout' => 12,
                'headers' => array( 'X-Etel-Service-Key' => $key, 'Content-Type' => 'application/json' ),
                'body'    => wp_json_encode( array( 'action' => 'etelid_member_detail', 'id' => $id ) ),
            ) );
        }

        if ( is_wp_error( $resp ) ) {
            wp_send_json_error( array( 'message' => 'Connection failed: ' . $resp->get_error_message() ) );
        }
        $code = wp_remote_retrieve_response_code( $resp );
        $body = json_decode( wp_remote_retrieve_body( $resp ), true );
        if ( $code < 200 || $code >= 300 ) {
            $msg = is_array( $body ) && ! empty( $body['message'] ) ? $body['message'] : ( 'HTTP ' . $code );
            wp_send_json_error( array( 'message' => $msg ) );
        }

        $payload = ( $source === 'delivery' && isset( $body['data'] ) ) ? $body['data'] : $body;
        wp_send_json_success( array( 'source' => $source, 'detail' => $payload ) );
    }

    /** Suspend / activate a user in an external system (Delivery). */
    public static function ext_user_status() {
        self::guard();
        $source = isset( $_POST['source'] ) ? sanitize_key( wp_unslash( $_POST['source'] ) ) : '';
        $id     = absint( isset( $_POST['id'] ) ? $_POST['id'] : 0 );
        $status = isset( $_POST['status'] ) ? sanitize_key( wp_unslash( $_POST['status'] ) ) : '';
        if ( ! $id || ! in_array( $source, array( 'delivery' ), true ) || ! in_array( $status, array( 'active', 'suspended' ), true ) ) {
            wp_send_json_error( array( 'message' => 'Invalid request.' ) );
        }
        $key = defined( 'ETELID_SERVICE_KEY' ) ? ETELID_SERVICE_KEY : get_option( 'etelid_service_key', '' );
        if ( ! $key ) wp_send_json_error( array( 'message' => 'etelid_service_key not set.' ) );
        $site_root  = etelid_sites_root();
        $base = get_option( 'etelid_delivery_api_base', $site_root . '/delivery' );
        $resp = wp_remote_post( trailingslashit( $base ) . 'api/api.php', array(
            'timeout' => 10,
            'headers' => array( 'X-Etel-Service-Key' => $key, 'Content-Type' => 'application/json' ),
            'body'    => wp_json_encode( array( 'action' => 'admin_set_user_status', 'id' => $id, 'status' => $status ) ),
        ) );
        if ( is_wp_error( $resp ) ) wp_send_json_error( array( 'message' => $resp->get_error_message() ) );
        $body = json_decode( wp_remote_retrieve_body( $resp ), true );
        if ( isset( $body['success'] ) && $body['success'] ) {
            wp_send_json_success( array( 'message' => 'Status updated to ' . $status ) );
        }
        wp_send_json_error( array( 'message' => isset( $body['message'] ) ? $body['message'] : 'Failed.' ) );
    }

    public static function members_update() {
        $admin = self::guard();
        $id = absint( isset( $_POST['id'] ) ? $_POST['id'] : 0 );
        if ( ! $id || ! EtelID_DB::get_member( $id ) ) {
            wp_send_json_error( array( 'message' => 'Member not found.' ) );
        }
        $fields = array( 'full_name','full_name_am','phone','email','primary_company','role','department','tier','notes' );
        $data = array();
        foreach ( $fields as $f ) {
            if ( isset( $_POST[ $f ] ) ) {
                $data[ $f ] = $f === 'notes'
                    ? sanitize_textarea_field( wp_unslash( $_POST[ $f ] ) )
                    : sanitize_text_field( wp_unslash( $_POST[ $f ] ) );
            }
        }
        if ( empty( $data ) ) wp_send_json_error( array( 'message' => 'Nothing to update.' ) );

        EtelID_DB::update_member( $id, $data );
        EtelID_DB::log( $id, '', 'updated', 'Profile edited via Members Controller by ' . $admin->full_name );
        wp_send_json_success( array( 'message' => 'Member updated.' ) );
    }

    public static function members_status() {
        $admin = self::guard();
        $id     = absint( isset( $_POST['id'] ) ? $_POST['id'] : 0 );
        $status = isset( $_POST['status'] ) ? sanitize_key( wp_unslash( $_POST['status'] ) ) : '';
        $allowed = array( 'active', 'suspended', 'expired', 'revoked' );
        if ( ! $id || ! in_array( $status, $allowed, true ) ) {
            wp_send_json_error( array( 'message' => 'Invalid request.' ) );
        }
        $member = EtelID_DB::get_member( $id );
        if ( ! $member ) wp_send_json_error( array( 'message' => 'Member not found.' ) );

        EtelID_DB::set_status( $id, $status );
        EtelID_DB::log( $id, $member->etel_id, 'status_changed', 'Status set to ' . $status . ' by ' . $admin->full_name );
        wp_send_json_success( array( 'message' => 'Status updated to ' . $status . '.' ) );
    }

    /** Staff confirm a member's phone number themselves (they checked in person or by calling the number). */
    public static function members_verify_phone() {
        $admin = self::guard();
        $id = absint( isset( $_POST['id'] ) ? $_POST['id'] : 0 );
        $member = $id ? EtelID_DB::get_member( $id ) : null;
        if ( ! $member ) wp_send_json_error( array( 'message' => 'Member not found.' ) );
        if ( EtelID_Phone_Verify::is_verified( $member ) ) wp_send_json_success( array( 'message' => 'This phone number is already verified.' ) );
        EtelID_Phone_Verify::mark_verified( $member, 'confirmed by ' . $admin->full_name );
        wp_send_json_success( array( 'message' => 'Phone number marked as verified.' ) );
    }

    public static function members_delete() {
        $admin = self::guard();
        $id = absint( isset( $_POST['id'] ) ? $_POST['id'] : 0 );
        $member = $id ? EtelID_DB::get_member( $id ) : null;
        if ( ! $member ) wp_send_json_error( array( 'message' => 'Member not found.' ) );

        EtelID_DB::delete_member( $id );
        wp_send_json_success( array( 'message' => $member->full_name . ' was permanently deleted.' ) );
    }

    /** Reuses the same logic as admin/views/password-reset.php, exposed as AJAX. */
    public static function reset_password() {
        $admin = self::guard();
        $id       = absint( isset( $_POST['id'] ) ? $_POST['id'] : 0 );
        $new_pass = isset( $_POST['new_password'] ) ? wp_unslash( $_POST['new_password'] ) : '';
        $confirm  = isset( $_POST['confirm_password'] ) ? wp_unslash( $_POST['confirm_password'] ) : '';
        $member   = $id ? EtelID_DB::get_member( $id ) : null;

        if ( ! $member ) wp_send_json_error( array( 'message' => 'Member not found.' ) );
        if ( strlen( $new_pass ) < 8 ) wp_send_json_error( array( 'message' => 'Password must be at least 8 characters.' ) );
        if ( $new_pass !== $confirm ) wp_send_json_error( array( 'message' => 'Passwords do not match.' ) );

        EtelID_DB::update_member( $id, array( 'pin_hash' => EtelID_Auth::hash_password( $new_pass ) ) );
        EtelID_DB::log( $id, $member->etel_id, 'updated', 'Password reset by admin: ' . $admin->full_name );
        EtelID_Auth::revoke_all_sessions( $id );
        wp_send_json_success( array( 'message' => 'Password reset for ' . $member->full_name . ' (' . $member->etel_id . ').' ) );
    }

    /** Admin captures/uploads a member's Fayda ID front+back photos directly from the
     *  Members Controller. Admin is trusted, so this is an INSTANT Pass 2 approval -
     *  no review queue, unlike the member self-service submit endpoint below. */
    public static function fayda_id_upload() {
        $admin = self::guard();
        $id     = absint( isset( $_POST['id'] ) ? $_POST['id'] : 0 );
        $front  = isset( $_POST['front_image'] ) ? wp_unslash( $_POST['front_image'] ) : '';
        $back   = isset( $_POST['back_image'] )  ? wp_unslash( $_POST['back_image'] )  : '';
        $member = $id ? EtelID_DB::get_member( $id ) : null;

        if ( ! $member ) wp_send_json_error( array( 'message' => 'Member not found.' ) );
        if ( ! $front || strpos( $front, 'data:image' ) !== 0 ) wp_send_json_error( array( 'message' => 'Front photo of the Fayda ID is required.' ) );
        if ( ! $back  || strpos( $back,  'data:image' ) !== 0 ) wp_send_json_error( array( 'message' => 'Back photo of the Fayda ID is required.' ) );

        EtelID_DB::update_member( $id, array(
            'fayda_front_image'  => $front,
            'fayda_back_image'   => $back,
            'fayda_captured_at'  => current_time( 'mysql' ),
            'kyc_level'          => 2,
            'pass2_completed_at' => current_time( 'mysql' ),
            'pass2_status'       => 'approved',
            'pass2_reviewed_by'  => $admin->id,
            'pass2_review_note'  => 'Captured directly by admin via Members Controller.',
        ) );
        EtelID_DB::log( $id, $member->etel_id, 'pass2_completed', 'Fayda ID photo captured by admin (' . $admin->full_name . ') - Pass 2 approved instantly.' );
        wp_send_json_success( array( 'message' => 'Fayda ID saved - ' . $member->full_name . ' is now Pass 2 verified.' ) );
    }

    /** Admin approves or rejects a member's own self-submitted Fayda ID photos (pass2_status='pending'). */
    public static function fayda_id_review() {
        $admin  = self::guard();
        $id     = absint( isset( $_POST['id'] ) ? $_POST['id'] : 0 );
        $action = isset( $_POST['decision'] ) ? sanitize_key( wp_unslash( $_POST['decision'] ) ) : '';
        $note   = isset( $_POST['note'] ) ? sanitize_text_field( wp_unslash( $_POST['note'] ) ) : '';
        $member = $id ? EtelID_DB::get_member( $id ) : null;

        if ( ! $member ) wp_send_json_error( array( 'message' => 'Member not found.' ) );
        if ( ! in_array( $action, array( 'approve', 'reject' ), true ) ) wp_send_json_error( array( 'message' => 'Invalid decision.' ) );

        if ( $action === 'approve' ) {
            $full = EtelID_DB::get_member_full( $id );
            if ( ! $full || ! EtelID_DB::row_has_fayda( $full, 'front' ) || ! EtelID_DB::row_has_fayda( $full, 'back' ) ) {
                wp_send_json_error( array( 'message' => 'Cannot approve: this member has not uploaded both sides of the Fayda ID. Ask them to upload it first.' ) );
            }
            EtelID_DB::update_member( $id, array(
                'kyc_level'          => 2,
                'pass2_completed_at' => current_time( 'mysql' ),
                'pass2_status'       => 'approved',
                'pass2_reviewed_by'  => $admin->id,
                'pass2_review_note'  => $note,
            ) );
            EtelID_DB::log( $id, $member->etel_id, 'pass2_completed', 'Self-submitted Fayda ID approved by admin (' . $admin->full_name . ').' );
            wp_send_json_success( array( 'message' => $member->full_name . ' approved - Pass 2 complete.' ) );
        } else {
            EtelID_DB::update_member( $id, array(
                'pass2_status'      => 'rejected',
                'pass2_reviewed_by' => $admin->id,
                'pass2_review_note' => $note ? $note : 'Photos unclear or did not match - please resubmit.',
            ) );
            EtelID_DB::log( $id, $member->etel_id, 'updated', 'Self-submitted Fayda ID rejected by admin (' . $admin->full_name . '): ' . $note );
            wp_send_json_success( array( 'message' => $member->full_name . '\'s submission was rejected.' ) );
        }
    }

    /** Cross-system fetch via the actual plain-PHP endpoints in EtelPay / Delivery (neither is WordPress).
     *  EtelPay:   GET  {base}/api/etelid_members_list.php          + header X-Etel-Service-Key
     *  Delivery:  POST {base}/api/api.php  body {"action":"etelid_members_list"} + same header
     *  Base URLs default to the live paths but can be overridden in Settings if ever moved. */
    private static function external_members_list( $source ) {
        $key = defined( 'ETELID_SERVICE_KEY' ) ? ETELID_SERVICE_KEY : get_option( 'etelid_service_key', '' );
        if ( ! $key ) {
            return array(
                'source' => $source, 'configured' => false, 'members' => array(), 'total' => 0,
                'message' => 'etelid_service_key is not set in Settings.',
            );
        }

        /* home_url() is wrong for this: EtelID itself is installed at
         * ethelmarket.com/EtelId/, so home_url('/Etel.Pay/wallet') would
         * resolve to ethelmarket.com/EtelId/Etel.Pay/wallet (404). Pay and
         * Delivery live as siblings at the actual domain root, so build
         * the default from scheme+host only, not the WP install path. */
        $site_root  = etelid_sites_root();

        if ( $source === 'pay' ) {
            $base = get_option( 'etelid_pay_api_base', $site_root . '/Etel.Pay/wallet' );
            $url  = trailingslashit( $base ) . 'api/etelid_members_list.php';
            $resp = wp_remote_get( $url, array(
                'timeout' => 12,
                'headers' => array( 'X-Etel-Service-Key' => $key ),
            ) );
        } else {
            $base = get_option( 'etelid_delivery_api_base', $site_root . '/delivery' );
            $url  = trailingslashit( $base ) . 'api/api.php';
            $resp = wp_remote_post( $url, array(
                'timeout' => 12,
                'headers' => array(
                    'X-Etel-Service-Key' => $key,
                    'Content-Type'       => 'application/json',
                ),
                'body' => wp_json_encode( array( 'action' => 'etelid_members_list' ) ),
            ) );
        }

        if ( is_wp_error( $resp ) ) {
            return array( 'source' => $source, 'configured' => true, 'members' => array(), 'total' => 0, 'message' => 'Connection failed: ' . $resp->get_error_message() );
        }
        $code = wp_remote_retrieve_response_code( $resp );
        $body = json_decode( wp_remote_retrieve_body( $resp ), true );

        if ( $code < 200 || $code >= 300 ) {
            $msg = is_array( $body ) && ! empty( $body['message'] ) ? $body['message'] : ( 'HTTP ' . $code );
            if ( is_array( $body ) && ! empty( $body['fatal'] ) ) {
                $msg .= ': ' . $body['fatal'] . ( ! empty( $body['file'] ) ? ' (' . $body['file'] . ')' : '' );
            }
            return array( 'source' => $source, 'configured' => true, 'members' => array(), 'total' => 0, 'message' => $msg );
        }

        /* Delivery wraps payload as {success,data:{members,total}}; EtelPay returns {success,members,total} flat. */
        $list = array();
        if ( is_array( $body ) ) {
            if ( isset( $body['members'] ) ) {
                $list = $body['members'];
            } elseif ( isset( $body['data']['members'] ) ) {
                $list = $body['data']['members'];
            }
        }
        return array( 'source' => $source, 'configured' => true, 'members' => $list, 'total' => count( $list ) );
    }

    /* ================================================================
     *  PAGES  (native - wp_insert_post / WP_Query, no wp-admin)
     * ================================================================ */

    public static function pages_list() {
        self::guard();
        $q = new WP_Query( array(
            'post_type'      => 'page',
            'post_status'    => array( 'publish', 'draft', 'pending' ),
            'posts_per_page' => 200,
            'orderby'        => 'modified',
            'order'          => 'DESC',
        ) );
        $out = array();
        foreach ( $q->posts as $p ) {
            $out[] = array(
                'id'       => $p->ID,
                'title'    => get_the_title( $p ),
                'status'   => $p->post_status,
                'modified' => $p->post_modified,
                'url'      => get_permalink( $p ),
            );
        }
        wp_send_json_success( array( 'pages' => $out ) );
    }

    public static function pages_get() {
        self::guard();
        $id = absint( isset( $_POST['id'] ) ? $_POST['id'] : 0 );
        $p  = $id ? get_post( $id ) : null;
        if ( ! $p || $p->post_type !== 'page' ) wp_send_json_error( array( 'message' => 'Page not found.' ) );
        wp_send_json_success( array(
            'id'      => $p->ID,
            'title'   => $p->post_title,
            'content' => $p->post_content,
            'status'  => $p->post_status,
        ) );
    }

    public static function pages_save() {
        $admin = self::guard();
        $id      = absint( isset( $_POST['id'] ) ? $_POST['id'] : 0 );
        $title   = isset( $_POST['title'] )   ? sanitize_text_field( wp_unslash( $_POST['title'] ) ) : '';
        $content = isset( $_POST['content'] ) ? wp_kses_post( wp_unslash( $_POST['content'] ) )       : '';
        $status  = isset( $_POST['status'] )  ? sanitize_key( wp_unslash( $_POST['status'] ) )        : 'publish';
        if ( ! in_array( $status, array( 'publish', 'draft', 'pending' ), true ) ) $status = 'draft';
        if ( ! $title ) wp_send_json_error( array( 'message' => 'Title is required.' ) );

        $postarr = array(
            'post_type'    => 'page',
            'post_title'   => $title,
            'post_content' => $content,
            'post_status'  => $status,
        );
        if ( $id ) $postarr['ID'] = $id;

        $new_id = wp_insert_post( $postarr, true );
        if ( is_wp_error( $new_id ) ) wp_send_json_error( array( 'message' => $new_id->get_error_message() ) );

        wp_send_json_success( array( 'id' => $new_id, 'message' => $id ? 'Page updated.' : 'Page created.', 'url' => get_permalink( $new_id ) ) );
    }

    public static function pages_delete() {
        self::guard();
        $id = absint( isset( $_POST['id'] ) ? $_POST['id'] : 0 );
        $p  = $id ? get_post( $id ) : null;
        if ( ! $p || $p->post_type !== 'page' ) wp_send_json_error( array( 'message' => 'Page not found.' ) );
        wp_trash_post( $id );
        wp_send_json_success( array( 'message' => 'Page moved to trash.' ) );
    }

    /* ================================================================
     *  MEDIA  (native - WP attachments)
     * ================================================================ */

    public static function media_list() {
        self::guard();
        $q = new WP_Query( array(
            'post_type'      => 'attachment',
            'post_status'    => 'inherit',
            'posts_per_page' => 60,
            'orderby'        => 'date',
            'order'          => 'DESC',
        ) );
        $out = array();
        foreach ( $q->posts as $a ) {
            $out[] = array(
                'id'    => $a->ID,
                'title' => get_the_title( $a ),
                'url'   => wp_get_attachment_url( $a->ID ),
                'thumb' => wp_get_attachment_image_url( $a->ID, 'thumbnail' ) ?: wp_get_attachment_url( $a->ID ),
                'date'  => $a->post_date,
                'mime'  => $a->post_mime_type,
            );
        }
        wp_send_json_success( array( 'media' => $out ) );
    }

    public static function media_upload() {
        self::guard();
        if ( empty( $_FILES['file'] ) ) wp_send_json_error( array( 'message' => 'No file received.' ) );

        require_once ABSPATH . 'wp-admin/includes/file.php';
        require_once ABSPATH . 'wp-admin/includes/media.php';
        require_once ABSPATH . 'wp-admin/includes/image.php';

        $id = media_handle_upload( 'file', 0 );
        if ( is_wp_error( $id ) ) wp_send_json_error( array( 'message' => $id->get_error_message() ) );

        wp_send_json_success( array(
            'id'  => $id,
            'url' => wp_get_attachment_url( $id ),
            'message' => 'Uploaded.',
        ) );
    }

    public static function media_delete() {
        self::guard();
        $id = absint( isset( $_POST['id'] ) ? $_POST['id'] : 0 );
        if ( ! $id || get_post_type( $id ) !== 'attachment' ) wp_send_json_error( array( 'message' => 'File not found.' ) );
        wp_delete_attachment( $id, true );
        wp_send_json_success( array( 'message' => 'File deleted.' ) );
    }

    /* ================================================================
     *  MENUS  (native - simplified nav-menu management)
     * ================================================================ */

    public static function menus_list() {
        self::guard();
        $menus = wp_get_nav_menus();
        $out = array();
        foreach ( $menus as $m ) {
            $out[] = array( 'id' => $m->term_id, 'name' => $m->name, 'count' => $m->count );
        }
        wp_send_json_success( array( 'menus' => $out ) );
    }

    public static function menu_items() {
        self::guard();
        $menu_id = absint( isset( $_POST['menu_id'] ) ? $_POST['menu_id'] : 0 );
        if ( ! $menu_id ) wp_send_json_error( array( 'message' => 'Menu not found.' ) );
        $items = wp_get_nav_menu_items( $menu_id );
        $out = array();
        if ( $items ) {
            foreach ( $items as $i ) {
                $out[] = array(
                    'id'     => $i->ID,
                    'title'  => $i->title,
                    'url'    => $i->url,
                    'order'  => (int) $i->menu_order,
                    'parent' => (int) $i->menu_item_parent,
                );
            }
        }
        usort( $out, function( $a, $b ) { return $a['order'] - $b['order']; } );
        wp_send_json_success( array( 'items' => $out ) );
    }

    /** Accepts a JSON array of {id?,title,url,order} and rebuilds the menu (id omitted = new item). */
    public static function menu_save() {
        $admin = self::guard();
        $menu_id = absint( isset( $_POST['menu_id'] ) ? $_POST['menu_id'] : 0 );
        $raw     = isset( $_POST['items'] ) ? wp_unslash( $_POST['items'] ) : '[]';
        $items   = json_decode( $raw, true );
        if ( ! $menu_id || ! is_array( $items ) ) wp_send_json_error( array( 'message' => 'Invalid request.' ) );

        $existing = wp_get_nav_menu_items( $menu_id );
        $keep_ids = array();
        $order    = 1;
        foreach ( $items as $it ) {
            $title = isset( $it['title'] ) ? sanitize_text_field( $it['title'] ) : '';
            $url   = isset( $it['url'] )   ? esc_url_raw( $it['url'] )           : '';
            $id    = isset( $it['id'] )    ? absint( $it['id'] )                 : 0;
            if ( ! $title || ! $url ) continue;

            $item_id = wp_update_nav_menu_item( $menu_id, $id, array(
                'menu-item-title'     => $title,
                'menu-item-url'       => $url,
                'menu-item-status'    => 'publish',
                'menu-item-position'  => $order,
            ) );
            if ( ! is_wp_error( $item_id ) ) {
                $keep_ids[] = (int) $item_id;
                $order++;
            }
        }
        /* Remove any existing items not present in the saved set. */
        if ( $existing ) {
            foreach ( $existing as $ex ) {
                if ( ! in_array( (int) $ex->ID, $keep_ids, true ) ) {
                    wp_delete_post( $ex->ID, true );
                }
            }
        }
        wp_send_json_success( array( 'message' => 'Menu saved.' ) );
    }

    /* ================================================================
     *  BRANDING  (scoped-down "Theme" panel)
     *
     *  This is intentionally NOT a rebuild of the full WP Customizer
     *  (widgets, live preview, per-theme panels, etc.) - that surface
     *  is too broad to reproduce natively. It covers the settings
     *  Etel actually edits day to day: site identity + the gold/dark
     *  design-system accents already used across every product.
     * ================================================================ */

    public static function branding_get() {
        self::guard();
        wp_send_json_success( array(
            'site_title'   => get_bloginfo( 'name' ),
            'tagline'      => get_bloginfo( 'description' ),
            'org_name'     => get_option( 'etelid_org_name', 'Etel Group' ),
            'org_website'  => get_option( 'etelid_org_website', 'ethelmarket.com' ),
            'org_email'    => get_option( 'etelid_org_email', 'security@etelgroup.com' ),
            'gold_accent'  => get_option( 'etelid_brand_gold', '#D4AF37' ),
            'custom_css'   => get_option( 'etelid_brand_custom_css', '' ),
            'logo_id'      => (int) get_option( 'etelid_brand_logo_id', 0 ),
            'logo_url'     => wp_get_attachment_url( (int) get_option( 'etelid_brand_logo_id', 0 ) ),
        ) );
    }

    public static function branding_save() {
        self::guard();
        if ( isset( $_POST['site_title'] ) ) update_option( 'blogname', sanitize_text_field( wp_unslash( $_POST['site_title'] ) ) );
        if ( isset( $_POST['tagline'] ) )    update_option( 'blogdescription', sanitize_text_field( wp_unslash( $_POST['tagline'] ) ) );
        if ( isset( $_POST['org_name'] ) )    update_option( 'etelid_org_name', sanitize_text_field( wp_unslash( $_POST['org_name'] ) ) );
        if ( isset( $_POST['org_website'] ) ) update_option( 'etelid_org_website', sanitize_text_field( wp_unslash( $_POST['org_website'] ) ) );
        if ( isset( $_POST['org_email'] ) )   update_option( 'etelid_org_email', sanitize_email( wp_unslash( $_POST['org_email'] ) ) );
        if ( isset( $_POST['gold_accent'] ) ) update_option( 'etelid_brand_gold', sanitize_hex_color( wp_unslash( $_POST['gold_accent'] ) ) );
        if ( isset( $_POST['custom_css'] ) )  update_option( 'etelid_brand_custom_css', wp_strip_all_tags( wp_unslash( $_POST['custom_css'] ) ) );
        if ( isset( $_POST['logo_id'] ) )     update_option( 'etelid_brand_logo_id', absint( $_POST['logo_id'] ) );
        wp_send_json_success( array( 'message' => 'Branding saved.' ) );
    }

    /* ================================================================
     *  COMPANY ROLES -- who's admin/owner for each sibling project
     *  (that's who /service/company_admin resolves for payments/payouts)
     * ================================================================ */

    public static function company_roles_list() {
        self::guard();
        $filter_slug = isset( $_POST['company_slug'] ) ? sanitize_key( wp_unslash( $_POST['company_slug'] ) ) : '';
        $links = EtelID_DB::get_all_company_links( $filter_slug );
        $out = array();
        foreach ( $links as $l ) {
            $out[] = array(
                'id'           => (int) $l->id,
                'full_name'    => $l->full_name,
                'etel_id'      => $l->etel_id,
                'phone'        => $l->phone,
                'company_slug' => $l->company_slug,
                'role_at'      => $l->role_at,
                'linked_at'    => $l->linked_at,
            );
        }
        wp_send_json_success( array(
            'links'        => $out,
            'known_slugs'  => EtelID_DB::get_known_company_slugs(),
        ) );
    }

    public static function company_roles_set() {
        self::guard();
        $identifier = isset( $_POST['member_identifier'] ) ? sanitize_text_field( wp_unslash( $_POST['member_identifier'] ) ) : '';
        $slug       = isset( $_POST['company_slug'] )      ? sanitize_key( wp_unslash( $_POST['company_slug'] ) )            : '';
        $role       = isset( $_POST['role_at'] )            ? sanitize_text_field( wp_unslash( $_POST['role_at'] ) )          : '';

        if ( ! $identifier ) wp_send_json_error( array( 'message' => 'Enter a member Etel-ID or phone.' ) );
        if ( ! $slug )       wp_send_json_error( array( 'message' => 'Enter a company slug (e.g. delivery, gebeya, pay).' ) );
        if ( ! $role )       wp_send_json_error( array( 'message' => 'Choose a role.' ) );

        $member = EtelID_DB::get_by_etel_id( strtoupper( $identifier ) );
        if ( ! $member ) $member = EtelID_DB::find_by_phone( $identifier );
        if ( ! $member ) wp_send_json_error( array( 'message' => 'No member found for "' . $identifier . '".' ) );

        $canonical    = EtelID_Generator::companies();
        $company_name = isset( $canonical[ $slug ] ) ? $canonical[ $slug ]['name'] : ucfirst( $slug );

        EtelID_DB::set_company_role( $member->id, $slug, $company_name, $role );
        EtelID_DB::log( $member->id, $member->etel_id, 'company_role_set', "Set role '{$role}' for company '{$slug}' by admin" );

        wp_send_json_success( array( 'message' => $member->full_name . ' is now ' . $role . ' for ' . $company_name . ' (' . $slug . ').' ) );
    }

    public static function company_roles_remove() {
        self::guard();
        $id = isset( $_POST['id'] ) ? (int) $_POST['id'] : 0;
        if ( ! $id ) wp_send_json_error( array( 'message' => 'Missing link id.' ) );
        EtelID_DB::remove_company_link( $id );
        wp_send_json_success();
    }

    /* ================================================================
     *  BIOMETRIC CENTER -- real device biometric (WebAuthn) status,
     *  physical NFC card linking. No fake "paste a hash" fields.
     * ================================================================ */

    public static function biometric_search() {
        self::guard();
        $q = isset( $_POST['q'] ) ? sanitize_text_field( wp_unslash( $_POST['q'] ) ) : '';
        $members = EtelID_DB::get_all( array( 'search' => $q, 'limit' => 20, 'orderby' => 'full_name', 'order' => 'ASC' ) );
        $out = array();
        foreach ( $members as $m ) {
            $out[] = array( 'id' => (int) $m->id, 'full_name' => $m->full_name, 'etel_id' => $m->etel_id, 'phone' => $m->phone );
        }
        wp_send_json_success( array( 'members' => $out ) );
    }

    public static function biometric_get() {
        self::guard();
        $mid = isset( $_POST['member_id'] ) ? (int) $_POST['member_id'] : 0;
        $m = $mid ? EtelID_DB::get_member( $mid ) : null;
        if ( ! $m ) wp_send_json_error( array( 'message' => 'Member not found.' ) );

        $bio = EtelID_DB::get_biometric( $m->id );
        $has_webauthn = $bio && ! empty( $bio->webauthn_credential_id );

        $log = EtelID_DB::get_bio_log( $m->id, 10 );
        $log_out = array();
        foreach ( $log as $l ) {
            $log_out[] = array(
                'method' => $l->method, 'result' => $l->result, 'confidence' => (int) $l->confidence,
                'location' => $l->location, 'created_at' => $l->created_at,
            );
        }

        wp_send_json_success( array(
            'member' => array( 'id' => $m->id, 'full_name' => $m->full_name, 'etel_id' => $m->etel_id, 'phone' => $m->phone, 'photo_url' => $m->photo_url ),
            'webauthn' => array(
                'enrolled'    => $has_webauthn,
                'sign_count'  => $has_webauthn ? (int) $bio->webauthn_sign_count : 0,
                'enrolled_by' => $has_webauthn ? $bio->enrolled_by : '',
            ),
            'nfc_uid' => $bio ? $bio->nfc_uid : '',
            'nfc_frozen' => self::nfc_is_frozen( $m->id ),
            'log'     => $log_out,
        ) );
    }

    /* The apps the admin can mark "coming soon". The slug is what the Home page checks (templates/portal/home.php). */
    public static function apps_soon_choices() {
        return array(
            'ride' => 'Ride', 'delivery' => 'Delivery', 'driver' => 'Driver',
            'pay' => 'Etel Pay', 'gebeya' => 'Etel Gebeya', 'madeya' => 'Etel Madeya',
            'courier' => 'Courier', 'servicegiver' => 'Service Giver', 'agent' => 'Agent', 'equb' => 'Equb', 'investor' => 'Investor',
        );
    }

    private static function apps_soon_list() {
        $on = array_filter( array_map( 'trim', explode( ',', (string) get_option( 'etelid_apps_soon', '' ) ) ) );
        $out = array();
        foreach ( self::apps_soon_choices() as $slug => $label ) $out[] = array( 'slug' => $slug, 'label' => $label, 'soon' => in_array( $slug, $on, true ) );
        return $out;
    }

    public static function apps_soon_get() {
        self::guard();
        wp_send_json_success( array( 'apps' => self::apps_soon_list() ) );
    }

    /* Saves the list of apps shown as "coming soon": only known app slugs are kept, nothing else is stored. */
    public static function apps_soon_save() {
        $actor = self::guard();
        $raw = isset( $_POST['soon'] ) ? sanitize_text_field( wp_unslash( $_POST['soon'] ) ) : '';
        $choices = self::apps_soon_choices();
        $keep = array();
        foreach ( explode( ',', $raw ) as $slug ) {
            $slug = sanitize_key( trim( $slug ) );
            if ( $slug !== '' && isset( $choices[ $slug ] ) && ! in_array( $slug, $keep, true ) ) $keep[] = $slug;
        }
        update_option( 'etelid_apps_soon', implode( ',', $keep ) );
        EtelID_DB::log( $actor->id, $actor->etel_id, 'updated', 'Apps shown as coming soon: ' . ( $keep ? implode( ', ', $keep ) : 'none' ) );
        wp_send_json_success( array( 'apps' => self::apps_soon_list(), 'message' => 'Saved.' ) );
    }

    /* true when the member has an NFC card in the frozen state (a lost card they blocked, or one they froze). */
    private static function nfc_is_frozen( $member_id ) {
        if ( ! class_exists( 'EtelID_NFC_Owner' ) ) return false;
        foreach ( (array) EtelID_NFC_Owner::cards_for( (int) $member_id ) as $c ) {
            if ( 'frozen' === $c->status ) return true;
        }
        return false;
    }

    /* A member who cannot unfreeze their own card (forgot the password, lost the phone) asks staff. Staff with the NFC /
       Biometric role (or the site admin) switch it back on AFTER checking it is really the member. The card owner sees it in
       their card activity, and it is written to the audit log with who did it. Never touches a revoked card. */
    public static function biometric_nfc_unfreeze() {
        $actor = self::guard();
        $mid = isset( $_POST['member_id'] ) ? (int) $_POST['member_id'] : 0;
        $m = $mid ? EtelID_DB::get_member( $mid ) : null;
        if ( ! $m ) wp_send_json_error( array( 'message' => 'Member not found.' ) );
        if ( ! class_exists( 'EtelID_NFC_Owner' ) || EtelID_NFC_Owner::set_frozen( (int) $m->id, false ) < 1 ) {
            wp_send_json_error( array( 'message' => 'This member has no frozen card.' ) );
        }
        EtelID_NFC_Owner::record( (int) $m->id, 'freeze', 'Etel staff switched your card back on' );
        EtelID_DB::log( $m->id, $m->etel_id, 'nfc_card_unfrozen', 'NFC card unfrozen by staff (' . $actor->etel_id . ')' );
        wp_send_json_success( array( 'message' => 'The card is active again.', 'nfc_frozen' => false ) );
    }

    public static function biometric_nfc_save() {
        self::guard();
        $mid = isset( $_POST['member_id'] ) ? (int) $_POST['member_id'] : 0;
        $uid = isset( $_POST['nfc_uid'] ) ? sanitize_text_field( wp_unslash( $_POST['nfc_uid'] ) ) : '';
        $m = $mid ? EtelID_DB::get_member( $mid ) : null;
        if ( ! $m ) wp_send_json_error( array( 'message' => 'Member not found.' ) );

        $clean = strtoupper( preg_replace( '/[^0-9A-Fa-f:]/', '', $uid ) );
        EtelID_DB::upsert_biometric( $m->id, $m->etel_id, array( 'nfc_uid' => $clean ) );
        EtelID_DB::log( $m->id, $m->etel_id, 'bio_enrolled', 'NFC card linked by admin: ' . $clean );
        wp_send_json_success( array( 'message' => 'NFC card linked.' ) );
    }

    /* Member lost the phone AND the backup codes: an admin switches their
       two-step sign-in off so they can sign in with the password and set it
       up again. Logged in the audit log. */
    public static function admin_reset_2fa() {
        $actor = self::guard();
        $mid = isset( $_POST['member_id'] ) ? (int) $_POST['member_id'] : 0;
        $m = $mid ? EtelID_DB::get_member( $mid ) : null;
        if ( ! $m ) wp_send_json_error( array( 'message' => 'Member not found.' ) );
        EtelID_2FA::admin_reset( $m->id );
        EtelID_DB::log( $m->id, $m->etel_id, 'updated', 'Two-step sign-in reset by admin (' . $actor->etel_id . ')' );
        wp_send_json_success( array( 'message' => 'Two-step sign-in reset. They can sign in with their password and set it up again.' ) );
    }

    public static function biometric_webauthn_revoke() {
        self::guard();
        $mid = isset( $_POST['member_id'] ) ? (int) $_POST['member_id'] : 0;
        $m = $mid ? EtelID_DB::get_member( $mid ) : null;
        if ( ! $m ) wp_send_json_error( array( 'message' => 'Member not found.' ) );

        EtelID_DB::upsert_biometric( $m->id, $m->etel_id, array(
            'webauthn_credential_id' => '', 'webauthn_public_key' => '', 'webauthn_sign_count' => 0,
            'liveness_level' => 0, 'liveness_confidence' => 0,
        ) );
        if ( class_exists( 'EtelID_WebAuthn' ) ) EtelID_WebAuthn::remove_all_extra_devices( $m->id );
        EtelID_DB::log( $m->id, $m->etel_id, 'bio_enrolled', 'Device biometric revoked by admin' );
        wp_send_json_success( array( 'message' => 'Device biometric revoked. They will need to register again.' ) );
    }
}
