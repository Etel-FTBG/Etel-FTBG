<?php
/**
 * EtelID_Privacy - the plain-words table "who can see this detail TODAY" shown on the Profile screen.
 * READ ONLY and display only: it changes nothing about what the public verify page, the NFC pages or the
 * services show. Every line of the table is checked against the real code by tests/premium_i5_unit.php,
 * so it cannot drift away from the truth.
 *   public    = the public verify page (anyone with the Etel-ID or QR): 'full' or '' (hidden). Since I7: name, photo, Etel-ID only
 *   apps      = the ETEL apps through the service / KYC answer: 'full' or ''
 *   nfc       = the card a signed-in member (not you) sees after tapping your NFC card: the public card, so name, photo, Etel-ID only
 *   emergency = only if the member switches on emergency info
 * PHP 5.6 compatible, ASCII only.
 *
 * @package EtelID
 */
if ( ! defined( 'ABSPATH' ) ) exit;

class EtelID_Privacy {

    private static function r( $key, $label, $public, $apps, $nfc, $emergency = false ) {
        return array( 'key' => $key, 'label' => $label, 'public' => $public, 'apps' => $apps, 'nfc' => $nfc, 'emergency' => $emergency );
    }

    public static function rows() {
        return array(
            self::r( 'name',        'Full name',        'full', 'full', 'full' ),
            self::r( 'photo',       'Photo',            'full', 'full', 'full' ),
            self::r( 'etel_id',     'Etel-ID',          'full', 'full', 'full' ),
            self::r( 'phone',       'Phone',            '',     'full', '' ),
            self::r( 'email',       'Email',            '',     'full', '' ),
            self::r( 'dob',         'Date of birth',    '',     'full', '' ),
            self::r( 'sex',         'Sex',              '',     'full', '' ),
            self::r( 'nationality', 'Nationality',      '',     'full', '' ),
            self::r( 'region',      'Region and city',  '',     '',     '' ),
            self::r( 'fin',         'National ID (FIN)', '',    'full', '' ),
            self::r( 'blood',       'Blood type',       '',     '',     '' ),
            self::r( 'company',     'Company and role', '',     'full', '' ),
            self::r( 'emergency',   'Emergency info',   '',     '',     '', true ),
        );
    }

    /** The chips of one row: array( array( type, text ), ... ). */
    public static function chips( $row ) {
        $out = array();
        if ( $row['public'] === 'full' ) $out[] = array( 'pub', 'Public page' );
        elseif ( $row['public'] !== '' ) $out[] = array( 'pub', 'Public page: ' . $row['public'] );
        if ( $row['apps'] === 'full' ) $out[] = array( 'app', 'ETEL apps' );
        if ( $row['nfc'] === 'full' )  $out[] = array( 'nfc', 'NFC tap' );
        if ( ! empty( $row['emergency'] ) ) $out[] = array( 'emg', 'Emergency only' );
        if ( ! $out ) $out[] = array( 'none', 'Only you' );
        return $out;
    }

    /** "h***@example.et" - the member sees enough to recognise it. */
    public static function mask_email( $e ) {
        $e = (string) $e;
        $at = strrpos( $e, '@' );
        if ( $e === '' || $at === false || $at < 1 ) return '';
        return substr( $e, 0, 1 ) . '***' . substr( $e, $at );
    }

    /** "**** 3456". */
    public static function mask_tail( $v, $keep = 4 ) {
        $v = (string) $v;
        if ( $v === '' ) return '';
        return strlen( $v ) <= $keep ? str_repeat( '*', strlen( $v ) ) : '**** ' . substr( $v, -$keep );
    }
}
