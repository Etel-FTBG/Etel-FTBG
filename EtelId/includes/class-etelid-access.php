<?php
/**
 * EtelID_Access - "Who looked at your details", in plain words, from the KYC access log.
 * Read only. Shows ONLY the signed-in member's own rows. Never returns an IP, never a staff member's Etel-ID,
 * never a label an app typed itself (anything that is not a plain app name becomes "An ETEL app").
 * The log is written exactly as before (EtelID_DB::log_kyc_access); this class does not write.
 * PHP 5.6 compatible, ASCII only.
 *
 * @package EtelID
 */
if ( ! defined( 'ABSPATH' ) ) exit;

class EtelID_Access {

    const DAYS = 90;

    private static function app_name( $slug ) {
        $map = array(
            'delivery' => 'ETEL Delivery', 'ride' => 'ETEL Ride', 'driver' => 'ETEL Driver', 'courier' => 'ETEL Courier',
            'pay' => 'ETEL Pay', 'etelpay' => 'ETEL Pay', 'etel-pay' => 'ETEL Pay',
            'madeya' => 'ETEL Madeya', 'etelmadeya' => 'ETEL Madeya', 'gebeya' => 'ETEL Gebeya', 'etelgebeya' => 'ETEL Gebeya',
            'taxi' => 'ETEL Taxi', 'eteltaxi' => 'ETEL Taxi',
        );
        $s = strtolower( (string) $slug );
        if ( isset( $map[ $s ] ) ) return $map[ $s ];
        if ( ! preg_match( '/^[a-z0-9-]{1,30}$/', $s ) ) return 'An ETEL app';
        if ( in_array( $s, array( 'master', 'master-key', 'master-key-old', 'unknown' ), true ) ) return 'An ETEL app';
        return 'ETEL ' . ucfirst( $s );
    }

    /** One raw log label -> array( who, what, kind ). kind: app | staff | self. */
    public static function describe( $raw ) {
        $raw  = (string) $raw;
        $pos  = strpos( $raw, ':' );
        $kind = $pos === false ? $raw : substr( $raw, 0, $pos );
        $rest = $pos === false ? '' : substr( $raw, $pos + 1 );
        if ( $kind === 'svc-resolve' ) return array( 'who' => self::app_name( $rest ), 'what' => 'looked up your name and contact details', 'kind' => 'app' );
        if ( $kind === 'svc-kyc' )     return array( 'who' => self::app_name( $rest ), 'what' => 'checked your verification details', 'kind' => 'app' );
        if ( $kind === 'svc-age' )     return array( 'who' => self::app_name( $rest ), 'what' => 'checked that you are 18 or older', 'kind' => 'app' );
        if ( $kind === 'admin-console' ) return array( 'who' => 'Etel staff', 'what' => 'opened your profile', 'kind' => 'staff' );
        if ( $kind === 'admin-print' )   return array( 'who' => 'Etel staff', 'what' => 'printed your card', 'kind' => 'staff' );
        if ( $kind === 'self-print' )    return array( 'who' => 'You', 'what' => 'printed your card', 'kind' => 'self' );
        return array( 'who' => 'Etel system', 'what' => 'checked your details', 'kind' => 'staff' );
    }

    /** "Today 09:12", "Yesterday 21:14", "18 Dec, 09:30". */
    public static function when( $ts, $now = null ) {
        $now = $now ? $now : time();
        $d = date( 'Y-m-d', $ts );
        if ( $d === date( 'Y-m-d', $now ) ) return 'Today ' . date( 'H:i', $ts );
        if ( $d === date( 'Y-m-d', $now - 86400 ) ) return 'Yesterday ' . date( 'H:i', $ts );
        return date( 'd M, H:i', $ts );
    }

    /** The member's own recent log, grouped by who + what + day, newest first. */
    public static function recent( $member_id, $limit = 12, $now = null ) {
        global $wpdb;
        $now = $now ? $now : time();
        $t = $wpdb->prefix . 'etelid_kyc_access_log';
        $rows = $wpdb->get_results( $wpdb->prepare(
            "SELECT accessor_app, accessed_at FROM {$t} WHERE member_id = %d AND accessed_at > %s ORDER BY id DESC LIMIT 300",
            (int) $member_id, date( 'Y-m-d H:i:s', $now - self::DAYS * 86400 )
        ) );
        $groups = array(); $order = array();
        if ( is_array( $rows ) ) {
            foreach ( $rows as $r ) {
                $d = self::describe( $r->accessor_app );
                $ts = strtotime( $r->accessed_at );
                $key = $d['who'] . '|' . $d['what'] . '|' . date( 'Y-m-d', $ts );
                if ( ! isset( $groups[ $key ] ) ) {
                    $groups[ $key ] = array( 'who' => $d['who'], 'what' => $d['what'], 'kind' => $d['kind'], 'count' => 0, 'when' => self::when( $ts, $now ) );
                    $order[] = $key;
                }
                $groups[ $key ]['count']++;
            }
        }
        $out = array();
        foreach ( $order as $k ) { $out[] = $groups[ $k ]; if ( count( $out ) >= (int) $limit ) break; }
        return $out;
    }

    /** Apps only (not staff, not you), one line per app, counted across days. */
    public static function apps( $groups ) {
        $out = array(); $idx = array();
        foreach ( $groups as $g ) {
            if ( $g['kind'] !== 'app' ) continue;
            $k = $g['who'];
            if ( ! isset( $idx[ $k ] ) ) { $idx[ $k ] = count( $out ); $out[] = array( 'who' => $g['who'], 'what' => $g['what'], 'count' => 0, 'when' => $g['when'] ); }
            $out[ $idx[ $k ] ]['count'] += $g['count'];
        }
        return $out;
    }
}
