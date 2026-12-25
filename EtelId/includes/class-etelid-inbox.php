<?php
/**
 * Etel-ID - notification centre for the admin console (bell + page).
 *
 * Items are READ LIVE from the real tables (audit log, Fayda review queue, check-in log, members, staff) and
 * are never stored. Only the read marks are stored, per staff member (etelid_inbox_reads), so each person
 * sees their own unread count. Which items a person sees follows their role: a source is shown only when the
 * role holds the capability for it. The Super Admin sees everything. Critical items always sort first.
 *
 * Pure rules (item builders, role filter, sorting, tabs) have no WordPress calls so tests/inbox_unit.php can run them.
 * PHP 5.6 compatible, ASCII only.
 */
if ( ! defined( 'ABSPATH' ) ) exit;

class EtelID_Inbox {

    const DBV     = '1.0';
    const OPT_DBV = 'etelid_inbox_db_version';

    /* ---------------- pure rules ---------------- */

    /** source id => capability that lets a person see it ('owner.only' = Super Admin only). */
    public static function source_caps() {
        return array(
            'test'     => 'owner.only',
            'staff2fa' => 'owner.only',
            'security' => 'audit.view',
            'kyc'      => 'kyc.review',
            'checkin'  => 'checkin.view',
            'members'  => 'members.view',
        );
    }

    /** Which sources this person may see. $caps is the list from EtelID_Staff::caps_for ('*' = Super Admin). */
    public static function sources_for( $caps ) {
        $caps = (array) $caps; $all = in_array( '*', $caps, true ); $out = array();
        foreach ( self::source_caps() as $src => $cap ) {
            if ( $all || ( $cap !== 'owner.only' && in_array( $cap, $caps, true ) ) ) $out[] = $src;
        }
        return $out;
    }

    public static function tabs() {
        return array( 'all' => 'All', 'unread' => 'Unread', 'security' => 'Security', 'identity' => 'Identity', 'checkin' => 'Check-ins' );
    }

    public static function item( $key, $tab, $sev, $title, $detail, $time, $view ) {
        return array( 'key' => (string) $key, 'tab' => $tab, 'severity' => $sev, 'title' => $title, 'detail' => $detail, 'time' => (string) $time, 'view' => $view );
    }

    public static function from_test( $on ) {
        if ( ! $on ) return array();
        return array( self::item( 'test:on', 'security', 'critical', 'Test period is ON',
            'Demo accounts can sign in. Switch it OFF before launch day.', gmdate( 'Y-m-d H:i:s' ), 'staff' ) );
    }

    /** $rows: array of array( member_id, etel_id, name ) for staff without two-step sign-in. */
    public static function from_staff2fa( $rows ) {
        $out = array();
        foreach ( (array) $rows as $r ) {
            $out[] = self::item( 's2fa:' . (int) $r['member_id'], 'security', 'important', 'Staff without two-step sign-in',
                $r['name'] . ' (' . $r['etel_id'] . ') cannot enter the console until two-step is on.', gmdate( 'Y-m-d H:i:s' ), 'staff' );
        }
        return $out;
    }

    /** $rows: log rows array( id, event, etel_id, detail, created_at ). Wrong-password floods come in as event 'login_failed_many'. */
    public static function from_log( $rows ) {
        $out = array();
        foreach ( (array) $rows as $r ) {
            $e = $r['event'];
            if ( $e === 'login_rate_limited' ) {
                $out[] = self::item( 'log:' . (int) $r['id'], 'security', 'critical', 'Sign-in attempts blocked',
                    $r['detail'] !== '' ? $r['detail'] : 'Too many sign-in attempts were blocked.', $r['created_at'], 'audit' );
            } elseif ( $e === 'login_failed_many' ) {
                $out[] = self::item( 'lf:' . $r['etel_id'] . ':' . substr( $r['created_at'], 0, 10 ), 'security', 'important', 'Many wrong passwords',
                    (int) $r['detail'] . ' wrong passwords on ' . ( $r['etel_id'] !== '' ? $r['etel_id'] : 'an account' ) . ' in the last day.', $r['created_at'], 'audit' );
            } elseif ( $e === 'session_ip_changed' ) {
                $out[] = self::item( 'log:' . (int) $r['id'], 'security', 'info', 'Session used from a new place',
                    $r['detail'], $r['created_at'], 'audit' );
            } elseif ( $e === 'nfc_card_blocked' ) {
                $out[] = self::item( 'log:' . (int) $r['id'], 'security', 'important', 'NFC card blocked',
                    ( $r['etel_id'] !== '' ? $r['etel_id'] . ': ' : '' ) . $r['detail'], $r['created_at'], 'audit' );
            } elseif ( $e === 'nfc_card_order' ) {
                $out[] = self::item( 'log:' . (int) $r['id'], 'security', 'important', 'New NFC card requested',
                    ( $r['etel_id'] !== '' ? $r['etel_id'] . ': ' : '' ) . $r['detail'], $r['created_at'], 'audit' );
            } elseif ( $e === 'twofa_staff_not_enrolled' ) {
                $out[] = self::item( 'log:' . (int) $r['id'], 'security', 'info', 'Staff signed in without two-step',
                    $r['detail'], $r['created_at'], 'audit' );
            }
        }
        return $out;
    }

    /** $rows: array( id, etel_id, name, updated_at ) of members whose Fayda photos wait for review. */
    public static function from_kyc( $rows ) {
        $out = array();
        foreach ( (array) $rows as $r ) {
            $out[] = self::item( 'kyc:' . (int) $r['id'] . ':' . substr( $r['updated_at'], 0, 10 ), 'identity', 'important', 'Fayda ID photos waiting',
                $r['name'] . ' (' . $r['etel_id'] . ') is waiting for a review.', $r['updated_at'], 'members' );
        }
        return $out;
    }

    /** Failed check-ins today: one item once there are 5 or more. */
    public static function from_checkins( $failed_today, $day ) {
        if ( (int) $failed_today < 5 ) return array();
        return array( self::item( 'bio:' . $day, 'checkin', 'important', (int) $failed_today . ' failed check-ins today',
            'Fingerprint, face, NFC or device scans failed today. Look for a broken reader or misuse.', $day . ' 23:59:00', 'checkin' ) );
    }

    public static function from_members( $new_today, $expiring, $day ) {
        $out = array();
        if ( (int) $new_today > 0 ) $out[] = self::item( 'new:' . $day, 'identity', 'info', (int) $new_today . ' new Etel-ID' . ( (int) $new_today === 1 ? '' : 's' ) . ' today', 'Newly issued or registered members.', $day . ' 23:00:00', 'members' );
        if ( (int) $expiring > 0 ) $out[] = self::item( 'exp:' . substr( $day, 0, 7 ), 'identity', 'info', (int) $expiring . ' ID' . ( (int) $expiring === 1 ? '' : 's' ) . ' expire in 30 days', 'Members who need a renewed card soon.', $day . ' 22:00:00', 'members' );
        return $out;
    }

    /** Critical first, then newest, then key (so the order is stable). */
    public static function sort_items( $items ) {
        usort( $items, array( __CLASS__, 'cmp' ) );
        return $items;
    }
    public static function cmp( $a, $b ) {
        $ca = $a['severity'] === 'critical' ? 0 : 1; $cb = $b['severity'] === 'critical' ? 0 : 1;
        if ( $ca !== $cb ) return $ca < $cb ? -1 : 1;
        if ( $a['time'] !== $b['time'] ) return $a['time'] > $b['time'] ? -1 : 1;
        return strcmp( $a['key'], $b['key'] );
    }

    /** $read: array( key => true ). Adds 'read' to every item, then filters by tab, severity and search text. */
    public static function filter_items( $items, $read, $tab, $sev, $q ) {
        $out = array(); $q = strtolower( trim( (string) $q ) );
        foreach ( $items as $it ) {
            $it['read'] = isset( $read[ $it['key'] ] );
            if ( $tab === 'unread' && $it['read'] ) continue;
            if ( $tab !== 'all' && $tab !== 'unread' && $it['tab'] !== $tab ) continue;
            if ( $sev !== '' && $it['severity'] !== $sev ) continue;
            if ( $q !== '' && strpos( strtolower( $it['title'] . ' ' . $it['detail'] ), $q ) === false ) continue;
            $out[] = $it;
        }
        return $out;
    }

    public static function counts( $items, $read ) {
        $c = array( 'unread' => 0, 'critical' => 0, 'tabs' => array( 'all' => 0, 'unread' => 0, 'security' => 0, 'identity' => 0, 'checkin' => 0 ) );
        foreach ( $items as $it ) {
            $r = isset( $read[ $it['key'] ] );
            $c['tabs']['all']++;
            if ( isset( $c['tabs'][ $it['tab'] ] ) ) $c['tabs'][ $it['tab'] ]++;
            if ( ! $r ) { $c['unread']++; $c['tabs']['unread']++; if ( $it['severity'] === 'critical' ) $c['critical']++; }
        }
        return $c;
    }

    /* ---------------- storage ---------------- */

    private static function t_reads() { global $wpdb; return $wpdb->prefix . 'etelid_inbox_reads'; }

    public static function ensure_table() {
        if ( get_option( self::OPT_DBV ) === self::DBV ) return;
        global $wpdb;
        require_once ABSPATH . 'wp-admin/includes/upgrade.php';
        dbDelta( "CREATE TABLE " . self::t_reads() . " (
            member_id BIGINT(20) UNSIGNED NOT NULL,
            item_key VARCHAR(80) NOT NULL,
            read_at DATETIME NOT NULL,
            PRIMARY KEY  (member_id, item_key)
        ) " . $wpdb->get_charset_collate() . ";" );
        update_option( self::OPT_DBV, self::DBV );
    }

    public static function read_set( $member_id ) {
        self::ensure_table();
        global $wpdb;
        $set = array();
        foreach ( (array) $wpdb->get_col( $wpdb->prepare( 'SELECT item_key FROM ' . self::t_reads() . ' WHERE member_id = %d', (int) $member_id ) ) as $k ) $set[ $k ] = true;
        return $set;
    }

    public static function mark( $member_id, $keys ) {
        self::ensure_table();
        global $wpdb;
        $n = 0;
        foreach ( array_slice( (array) $keys, 0, 200 ) as $k ) {
            $k = substr( (string) $k, 0, 80 );
            if ( $k === '' ) continue;
            $wpdb->query( $wpdb->prepare( 'REPLACE INTO ' . self::t_reads() . ' (member_id, item_key, read_at) VALUES (%d, %s, %s)', (int) $member_id, $k, current_time( 'mysql' ) ) );
            $n++;
        }
        $wpdb->query( $wpdb->prepare( 'DELETE FROM ' . self::t_reads() . ' WHERE read_at < %s', gmdate( 'Y-m-d H:i:s', time() - 60 * 86400 ) ) );
        return $n;
    }

    /** All items this person may see, sorted. Each source is read live and guarded, so one broken table never hides the others. */
    public static function collect( $caps ) {
        $src = self::sources_for( $caps ); $items = array(); global $wpdb;
        $day = gmdate( 'Y-m-d' );
        if ( in_array( 'test', $src, true ) ) $items = array_merge( $items, self::from_test( EtelID_Staff::test_on() ) );
        if ( in_array( 'staff2fa', $src, true ) && EtelID_2FA::admin_required() ) {
            $rows = array();
            foreach ( (array) $wpdb->get_results( 'SELECT s.member_id, m.etel_id, m.full_name FROM ' . $wpdb->prefix . 'etelid_staff s LEFT JOIN ' . EtelID_DB::t_members() . ' m ON m.id = s.member_id WHERE s.is_demo = 0 AND s.active = 1' ) as $s ) {
                if ( ! EtelID_2FA::is_enabled( (int) $s->member_id ) ) $rows[] = array( 'member_id' => $s->member_id, 'etel_id' => $s->etel_id, 'name' => $s->full_name );
            }
            $items = array_merge( $items, self::from_staff2fa( $rows ) );
        }
        if ( in_array( 'security', $src, true ) ) {
            $t = EtelID_DB::t_log(); $rows = array();
            foreach ( (array) $wpdb->get_results( "SELECT id, event, etel_id, detail, created_at FROM {$t} WHERE event IN ('login_rate_limited','session_ip_changed','nfc_card_blocked','nfc_card_order','twofa_staff_not_enrolled') AND created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY) ORDER BY id DESC LIMIT 40" ) as $r ) {
                $rows[] = array( 'id' => $r->id, 'event' => $r->event, 'etel_id' => $r->etel_id, 'detail' => (string) $r->detail, 'created_at' => $r->created_at );
            }
            foreach ( (array) $wpdb->get_results( "SELECT etel_id, COUNT(*) AS n, MAX(created_at) AS t FROM {$t} WHERE event = 'login_failed' AND created_at >= DATE_SUB(NOW(), INTERVAL 1 DAY) GROUP BY etel_id HAVING n >= 5 LIMIT 20" ) as $r ) {
                $rows[] = array( 'id' => 0, 'event' => 'login_failed_many', 'etel_id' => (string) $r->etel_id, 'detail' => (string) $r->n, 'created_at' => $r->t );
            }
            $items = array_merge( $items, self::from_log( $rows ) );
        }
        if ( in_array( 'kyc', $src, true ) ) {
            $rows = array();
            foreach ( (array) $wpdb->get_results( "SELECT id, etel_id, full_name, updated_at FROM " . EtelID_DB::t_members() . " WHERE pass2_status = 'pending' ORDER BY updated_at DESC LIMIT 30" ) as $r ) {
                $rows[] = array( 'id' => $r->id, 'etel_id' => $r->etel_id, 'name' => $r->full_name, 'updated_at' => $r->updated_at );
            }
            $items = array_merge( $items, self::from_kyc( $rows ) );
        }
        if ( in_array( 'checkin', $src, true ) ) {
            $n = (int) $wpdb->get_var( "SELECT COUNT(*) FROM " . EtelID_DB::t_bio_log() . " WHERE result = 'failed' AND DATE(created_at) = CURDATE()" );
            $items = array_merge( $items, self::from_checkins( $n, $day ) );
        }
        if ( in_array( 'members', $src, true ) ) {
            $mt = EtelID_DB::t_members();
            $new = (int) $wpdb->get_var( "SELECT COUNT(*) FROM {$mt} WHERE DATE(created_at) = CURDATE()" );
            $exp = (int) $wpdb->get_var( "SELECT COUNT(*) FROM {$mt} WHERE status = 'active' AND expiry_date BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL 30 DAY)" );
            $items = array_merge( $items, self::from_members( $new, $exp, $day ) );
        }
        return self::sort_items( $items );
    }
}
