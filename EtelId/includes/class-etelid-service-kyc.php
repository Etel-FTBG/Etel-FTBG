<?php
/**
 * EtelID Service API - KYC endpoint extension
 * Add this file to: EtelId/wp-content/plugins/etel-id-v3/includes/
 * Then add to the plugin bootstrap: require_once 'includes/class-etelid-service-kyc.php';
 *
 * Adds route: POST /etelid/v1/service/kyc
 * Returns full KYC data for cross-system use (EtelPay, Delivery, Madeya, etc.)
 */
if (!defined('ABSPATH')) exit;

class EtelID_Service_KYC {

    public static function init() {
        add_action('rest_api_init', array(__CLASS__, 'register'));
    }

    public static function register() {
        register_rest_route('etelid/v1', '/service/kyc', array(
            'methods'             => 'POST',
            'callback'            => array(__CLASS__, 'handle'),
            'permission_callback' => function ( $request ) {
                return EtelID_Service_API::check_service_key( $request, 'kyc' );
            },
        ));
    }

    public static function handle(WP_REST_Request $req) {
        global $wpdb;
        $identifier = sanitize_text_field($req->get_param('identifier') ?: '');
        $type       = sanitize_text_field($req->get_param('type') ?: 'phone');
        if (!$identifier) return new WP_Error('missing_param', 'identifier required', array('status'=>400));

        $prefix = $wpdb->prefix . 'etelid_';

        /* Resolve member - kyc_level/fayda_fin/pass2_completed_at live
         * directly on the members table (see class-etelid-db.php
         * upgrade_schema "Upgrade 4"). There is no separate kyc table. */
        if ($type === 'fin') {
            $member = $wpdb->get_row($wpdb->prepare(
                "SELECT * FROM {$prefix}members WHERE fin = %s LIMIT 1", $identifier), ARRAY_A);
        } else {
            // phone - reuse the same last-9-digits, format-tolerant matcher
            // the login/resolve path already uses (EtelID_DB::find_by_phone),
            // rather than this endpoint's own narrower exact-match query,
            // which only checked two hardcoded formats and used ltrim()
            // incorrectly (its second argument is a character mask, not a
            // literal "+251" prefix - it silently mismatched plenty of real
            // numbers depending on which digits happened to follow).
            $row = EtelID_DB::find_by_phone($identifier);
            $member = $row ? (array) $row : null;
        }

        if (!$member) {
            return new WP_Error('not_found', 'Member not found', array('status'=>404));
        }

        $kyc_level = (int)(isset($member['kyc_level']) ? $member['kyc_level'] : 0);
        /* Limited (Ride-only) account from the simplified Quick Register -
         * see EtelID_DB::refresh_limited(). */
        $limited   = !empty($member['profile_limited']);

        /* Build response - never expose sensitive raw fields (no Fayda
         * images, no OCR text, no password hash). */
        $response = array(
            'member' => array(
                'etel_id'    => $member['etel_id'],
                'fin'        => $member['fin'],
                'full_name'  => $member['full_name'],
                'phone'      => $member['phone'],
                'email'      => $member['email'],
                'status'     => $member['status'],
                'kyc_level'  => $kyc_level,
                'profile_limited' => $limited,
                'dob'        => $member['dob'],
                'sex'        => isset($member['sex']) ? $member['sex'] : null,
                'photo_url'  => !empty($member['photo_url']) ? esc_url($member['photo_url']) : null,
                'nationality'=> isset($member['nationality']) ? $member['nationality'] : 'Ethiopian',
                'registered_at'=> $member['created_at'],
            ),
            'kyc' => array(
                'level'        => $kyc_level,
                'level_label'  => self::level_label($kyc_level),
                'fayda_fin'    => $kyc_level >= 1 ? (isset($member['fayda_fin']) ? $member['fayda_fin'] : '') : null,
                'verified_at'  => $kyc_level >= 2 ? (isset($member['pass2_completed_at']) ? $member['pass2_completed_at'] : null) : null,
                'is_verified'  => $kyc_level >= 2,
            ),
            /* Business rule (Etel, June 2026): Etel Pay requires the
             * SECOND verification pass (biometric + additional info),
             * not just the Fayda quick-register. Delivery/Ride only need
             * Pass 1. */
            'cross_system' => array(
                'etelpay_allowed'   => !$limited && $kyc_level >= 2 && $member['status'] === 'active',
                'delivery_allowed'  => !$limited && $kyc_level >= 1 && $member['status'] === 'active',
                /* Ride is the ONE service a limited account may use. */
                'ride_allowed'      => ($limited || $kyc_level >= 1) && $member['status'] === 'active',
                'high_value_txn'    => !$limited && $kyc_level >= 2,
                'profile_limited'   => $limited,
            ),
        );

        /* Log this cross-system KYC access (best-effort - table may not
         * exist on older installs; fail silently rather than fatal). */
        $app = EtelID_Service_API::caller_label();            /* the key that authenticated */
        $hdr = sanitize_text_field( (string) $req->get_header( 'x_etel_app' ) );  /* case-insensitive */
        if ( $app === 'master-key' || $app === 'master-key-old' || $app === 'unknown' ) {
            $app = ( $hdr !== '' ) ? 'master:' . $hdr : $app;  /* self-declared, so marked as such */
        }
        EtelID_DB::log_kyc_access( (int) $member['id'], 'svc-kyc:' . $app );

        $out = array('member' => $response['member'], 'kyc' => $response['kyc'], 'cross_system' => $response['cross_system']);
        /* Delivery's Courier and Driver desks (desk=1): what the member already gave Etel-ID, so staff do not ask again.
         * The photo is a data: URI (esc_url would empty it). No Fayda picture is ever sent. */
        if ($req->get_param('desk')) {
            $full    = EtelID_DB::get_member((int) $member['id']);
            $missing = $full ? EtelID_DB::missing_profile_items($full) : array('fayda_front');
            $photo   = isset($member['photo_url']) ? (string) $member['photo_url'] : '';
            $out['desk'] = array(
                'photo'         => preg_match('#^data:image/(jpeg|png|webp);base64,#', $photo) ? $photo : '',
                'fayda_on_file' => !in_array('fayda_front', $missing, true) && !in_array('fayda_back', $missing, true),
                'fin'           => isset($member['fayda_fin']) ? (string) $member['fayda_fin'] : '',
                'kin_name'      => isset($member['next_of_kin_name']) ? (string) $member['next_of_kin_name'] : '',
                'kin_phone'     => isset($member['next_of_kin_phone']) ? (string) $member['next_of_kin_phone'] : '',
            );
        }
        return rest_ensure_response($out);
    }

    private static function level_label($level) {
        $labels = array(0=>'None',1=>'Fayda Quick-Registered',2=>'Biometric + Info Verified (EtelPay unlocked)');
        return isset($labels[$level]) ? $labels[$level] : 'Unknown';
    }
}
EtelID_Service_KYC::init();
