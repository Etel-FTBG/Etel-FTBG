<?php
// Console notification centre: the item builders, the role filter, the sorting, tabs and counts (pure), plus the wiring (source checks).   php EtelId/tests/inbox_unit.php
define( 'ABSPATH', '/tmp/x/' );
require dirname( __DIR__ ) . '/includes/class-etelid-inbox.php';
$fail = 0;
$t = function ( $name, $got, $want ) use ( &$fail ) { if ( $got === $want ) { echo "  PASS  $name\n"; } else { echo "  FAIL  $name: got " . var_export( $got, true ) . ", wanted " . var_export( $want, true ) . "\n"; $fail++; } };
$I = 'EtelID_Inbox';

// ---- role filter ----
$t( 'Super Admin sees every source', $I::sources_for( array( '*' ) ), array( 'test', 'staff2fa', 'security', 'kyc', 'checkin', 'members' ) );
$t( 'Registrar sees only members', $I::sources_for( array( 'members.view', 'members.issue', 'cards.print' ) ), array( 'members' ) );
$t( 'KYC reviewer sees only the review queue and members', $I::sources_for( array( 'members.view', 'kyc.review' ) ), array( 'kyc', 'members' ) );
$t( 'Security Auditor sees security, check-ins and members, never Super Admin items', $I::sources_for( array( 'members.view', 'audit.view', 'checkin.view' ) ), array( 'security', 'checkin', 'members' ) );
$t( 'a person with no console capability sees nothing', $I::sources_for( array() ), array() );
$t( 'Test period and staff two-step are Super Admin only', array( $I::source_caps()['test'], $I::source_caps()['staff2fa'] ), array( 'owner.only', 'owner.only' ) );

// ---- item builders ----
$t( 'Test period OFF = no item', $I::from_test( false ), array() );
$x = $I::from_test( true );
$t( 'Test period ON = one critical security item', array( count( $x ), $x[0]['severity'], $x[0]['tab'], $x[0]['key'] ), array( 1, 'critical', 'security', 'test:on' ) );
$x = $I::from_log( array(
    array( 'id' => 5, 'event' => 'login_rate_limited', 'etel_id' => '', 'detail' => 'Login blocked', 'created_at' => '2026-12-06 10:00:00' ),
    array( 'id' => 6, 'event' => 'session_ip_changed', 'etel_id' => '', 'detail' => 'was 1.1.1.1', 'created_at' => '2026-12-06 09:00:00' ),
    array( 'id' => 7, 'event' => 'login_failed_many', 'etel_id' => 'EG-2026-00007', 'detail' => '9', 'created_at' => '2026-12-06 08:00:00' ),
    array( 'id' => 8, 'event' => 'something_else', 'etel_id' => '', 'detail' => '', 'created_at' => '2026-12-06 08:00:00' ),
) );
$t( 'log: unknown events make no item', count( $x ), 3 );
$t( 'log: blocked sign-ins are critical', $x[0]['severity'], 'critical' );
$t( 'log: wrong-password flood is important and names the count', array( $x[2]['severity'], strpos( $x[2]['detail'], '9 wrong passwords' ) === 0 ), array( 'important', true ) );
$t( 'log: keys are stable', array( $x[0]['key'], $x[2]['key'] ), array( 'log:5', 'lf:EG-2026-00007:2026-12-06' ) );
$k = $I::from_kyc( array( array( 'id' => 3, 'etel_id' => 'EG-1', 'name' => 'Abebe', 'updated_at' => '2026-12-05 11:00:00' ) ) );
$t( 'kyc: one important identity item that opens Members', array( $k[0]['tab'], $k[0]['severity'], $k[0]['view'], $k[0]['key'] ), array( 'identity', 'important', 'members', 'kyc:3:2026-12-05' ) );
$t( 'check-ins: fewer than 5 failures = no item', $I::from_checkins( 4, '2026-12-06' ), array() );
$c = $I::from_checkins( 5, '2026-12-06' );
$t( 'check-ins: 5 failures = one item', array( count( $c ), $c[0]['tab'], $c[0]['key'] ), array( 1, 'checkin', 'bio:2026-12-06' ) );
$m = $I::from_members( 1, 3, '2026-12-06' );
$t( 'members: new today and expiring items', array( count( $m ), $m[0]['title'], $m[1]['title'], $m[1]['key'] ), array( 2, '1 new Etel-ID today', '3 IDs expire in 30 days', 'exp:2026-12' ) );
$t( 'members: nothing to say = no items', $I::from_members( 0, 0, '2026-12-06' ), array() );
$s = $I::from_staff2fa( array( array( 'member_id' => 4, 'etel_id' => 'EG-4', 'name' => 'Hana' ) ) );
$t( 'staff without two-step: important, Staff page', array( $s[0]['severity'], $s[0]['view'], $s[0]['key'] ), array( 'important', 'staff', 's2fa:4' ) );

// ---- sorting ----
$a = $I::item( 'a', 'identity', 'info', 'A', '', '2026-12-06 12:00:00', 'members' );
$b = $I::item( 'b', 'security', 'critical', 'B', '', '2026-12-01 12:00:00', 'audit' );
$c2 = $I::item( 'c', 'identity', 'important', 'C', '', '2026-12-06 13:00:00', 'members' );
$d = $I::item( 'd', 'security', 'critical', 'D', '', '2026-12-05 12:00:00', 'audit' );
$o = array_map( function ( $i ) { return $i['key']; }, $I::sort_items( array( $a, $b, $c2, $d ) ) );
$t( 'critical first (newest critical first), then the rest newest first', $o, array( 'd', 'b', 'c', 'a' ) );

// ---- filters and counts ----
$items = array( $a, $b, $c2, $d ); $read = array( 'a' => true, 'd' => true );
$f = function ( $tab, $sev, $q ) use ( $I, $items, $read ) { return array_map( function ( $i ) { return $i['key']; }, $I::filter_items( $items, $read, $tab, $sev, $q ) ); };
$t( 'tab all keeps everything', $f( 'all', '', '' ), array( 'a', 'b', 'c', 'd' ) );
$t( 'tab unread drops the read ones', $f( 'unread', '', '' ), array( 'b', 'c' ) );
$t( 'tab security', $f( 'security', '', '' ), array( 'b', 'd' ) );
$t( 'severity filter', $f( 'all', 'critical', '' ), array( 'b', 'd' ) );
$t( 'search is not case sensitive', $f( 'all', '', ' c ' ), array( 'c' ) );
$t( 'each item carries its read flag', array_map( function ( $i ) { return $i['read']; }, $I::filter_items( $items, $read, 'all', '', '' ) ), array( true, false, false, true ) );
$cn = $I::counts( $items, $read );
$t( 'counts: unread, critical unread and tab totals', array( $cn['unread'], $cn['critical'], $cn['tabs']['all'], $cn['tabs']['unread'], $cn['tabs']['security'], $cn['tabs']['identity'] ), array( 2, 1, 4, 2, 2, 2 ) );

// ---- wiring ----
$root = dirname( __DIR__ ); $src = function ( $f ) use ( $root ) { return file_get_contents( $root . '/' . $f ); };
$api = $src( 'includes/class-etelid-inbox-api.php' );
$t( 'the API asks for a console person and gives them only their sources', strpos( $api, 'EtelID_Staff::caps_for( $member )' ) !== false && strpos( $api, 'EtelID_Inbox::collect( $caps )' ) !== false, true );
$t( 'only keys that exist right now can be marked', strpos( $api, 'isset( $allowed[ $k ] )' ) !== false, true );
$t( 'read marks are stored per member', strpos( $src( 'includes/class-etelid-inbox.php' ), 'member_id BIGINT(20) UNSIGNED NOT NULL' ) !== false, true );
$t( 'the plugin loads and starts the inbox', strpos( $src( 'etel-id.php' ), 'EtelID_Inbox_API::init();' ) !== false && strpos( $src( 'etel-id.php' ), 'class-etelid-inbox.php' ) !== false, true );
$tp = $src( 'templates/admin-console.php' );
$t( 'the console loads the inbox script before the console script', strpos( $tp, 'etelid-console-inbox.js' ) !== false && strpos( $tp, 'etelid-console-inbox.js' ) < strpos( $tp, 'etelid-console.js' ), true );
$t( 'the menu has a Notifications page for everyone', strpos( $tp, 'data-view="notifications"' ) !== false && strpos( $tp, 'data-view="notifications" data-cap' ) === false, true );
foreach ( array( 'includes/class-etelid-inbox.php', 'includes/class-etelid-inbox-api.php', 'public/js/etelid-console-inbox.js' ) as $f ) $t( "$f is under 30KB", filesize( $root . '/' . $f ) < 30720, true );
foreach ( array( 'includes/class-etelid-inbox.php', 'includes/class-etelid-inbox-api.php' ) as $f ) $t( "$f is ASCII only", preg_match( '/[^\x00-\x7F]/', $src( $f ) ), 0 );
echo $fail ? "FAILED: $fail\n" : "ALL PASS\n"; exit( $fail ? 1 : 0 );
