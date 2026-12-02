<?php
// Owner's NFC tools: freeze / unfreeze rules, activity trim, state summary.   php EtelId/tests/nfc_owner_unit.php
define( 'ABSPATH', '/tmp/x/' );
class Etelid_Nfc { const TABLE = 'etelid_nfc_cards'; }
$GLOBALS['__o'] = array(); $GLOBALS['__day'] = '2026-12-02';
function add_action() {} function get_option( $k, $d = false ) { return array_key_exists( $k, $GLOBALS['__o'] ) ? $GLOBALS['__o'][ $k ] : $d; } function update_option( $k, $v ) { $GLOBALS['__o'][ $k ] = $v; }
function current_time( $f ) { return 'mysql' === $f ? $GLOBALS['__day'] . ' 10:00:00' : $GLOBALS['__day']; }
function sanitize_key( $s ) { return strtolower( preg_replace( '/[^a-z0-9_\-]/i', '', $s ) ); }
function sanitize_text_field( $s ) { return trim( strip_tags( $s ) ); }
class FakeDB {
    public $prefix = 'wp_'; public $log = array(); public $query_ret = 1; public $var_ret = null; public $rows = array();
    function prepare( $sql ) { $a = array_slice( func_get_args(), 1 ); $i = 0; return preg_replace_callback( '/%[sd]/', function ( $m ) use ( &$i, $a ) { $v = $a[ $i++ ]; return '%d' === $m[0] ? (int) $v : "'" . $v . "'"; }, $sql ); }
    function query( $sql ) { $this->log[] = $sql; return $this->query_ret; }
    function insert( $t, $d ) { $this->log[] = 'INSERT ' . $t . ' ' . json_encode( $d ); return 1; }
    function get_var( $sql ) { $this->log[] = $sql; return $this->var_ret; }
    function get_results( $sql ) { $this->log[] = $sql; return $this->rows; }
}
$GLOBALS['wpdb'] = new FakeDB();
require dirname( __DIR__ ) . '/includes/class-etelid-nfc-owner.php';
$fail = 0;
$t = function ( $name, $got, $want ) use ( &$fail ) { if ( $got === $want ) { echo "  PASS  $name\n"; } else { echo "  FAIL  $name: got " . var_export( $got, true ) . ", wanted " . var_export( $want, true ) . "\n"; $fail++; } };
$last = function () { return end( $GLOBALS['wpdb']->log ); };

$n = EtelID_NFC_Owner::set_frozen( 5, true );
$t( 'freeze returns how many cards changed', $n, 1 );
$t( 'freeze only moves active cards to frozen', ( false !== strpos( $last(), "SET status = 'frozen' WHERE member_id = 5 AND status = 'active'" ) ), true );
EtelID_NFC_Owner::set_frozen( 5, false );
$t( 'unfreeze only moves frozen cards to active', ( false !== strpos( $last(), "SET status = 'active' WHERE member_id = 5 AND status = 'frozen'" ) ), true );
$all = implode( ' ', $GLOBALS['wpdb']->log );
$t( 'a revoked card is never touched', ( false === strpos( $all, 'revoked' ) ), true );
$GLOBALS['wpdb']->query_ret = 0;
$t( 'nothing to freeze returns 0', EtelID_NFC_Owner::set_frozen( 5, true ), 0 );

$GLOBALS['wpdb']->log = array(); $GLOBALS['wpdb']->var_ret = 99;
EtelID_NFC_Owner::record( 7, 'Tap', 'Your card was tapped' );
$t( 'event is stored with a clean kind', ( false !== strpos( $GLOBALS['wpdb']->log[0], '"kind":"tap"' ) ), true );
$t( 'old events past the limit are deleted', ( false !== strpos( $last(), 'DELETE FROM wp_etelid_nfc_events WHERE member_id = 7 AND id <= 99' ) ), true );
$GLOBALS['wpdb']->log = array(); $GLOBALS['wpdb']->var_ret = null;
EtelID_NFC_Owner::record( 7, 'tap', 'x' );
$t( 'under the limit: no delete', count( array_filter( $GLOBALS['wpdb']->log, function ( $q ) { return 0 === strpos( $q, 'DELETE' ); } ) ), 0 );
$GLOBALS['wpdb']->log = array();
EtelID_NFC_Owner::record( 0, 'tap', 'x' );
$t( 'no member: nothing stored', $GLOBALS['wpdb']->log, array() );
EtelID_NFC_Owner::record( 7, 'tap', str_repeat( 'a', 500 ) );
$t( 'summary is cut to 200 characters', ( false !== strpos( $GLOBALS['wpdb']->log[0], str_repeat( 'a', 200 ) ) && false === strpos( $GLOBALS['wpdb']->log[0], str_repeat( 'a', 201 ) ) ), true );

$mk = function ( $st, $taps, $last ) { return (object) array( 'status' => $st, 'tap_count' => $taps, 'last_tapped_at' => $last, 'issued_at' => '' ); };
$GLOBALS['wpdb']->rows = array( $mk( 'frozen', 4, '2026-12-01 09:00:00' ) );
$s = EtelID_NFC_Owner::state_for( 5 );
$t( 'only a frozen card: frozen', array( $s['has_card'], $s['frozen'], $s['tap_count'] ), array( true, true, 4 ) );
$GLOBALS['wpdb']->rows = array( $mk( 'active', 2, '2026-12-02 08:00:00' ), $mk( 'frozen', 4, '2026-12-01 09:00:00' ) );
$s = EtelID_NFC_Owner::state_for( 5 );
$t( 'a newer active card means not frozen', array( $s['frozen'], $s['tap_count'], $s['last_tapped'] ), array( false, 6, '2026-12-02 08:00:00' ) );
$GLOBALS['wpdb']->rows = array();
$s = EtelID_NFC_Owner::state_for( 5 );
$t( 'no card at all', array( $s['has_card'], $s['frozen'] ), array( false, false ) );

// ---- daily pay limit ----
$t( 'no limit set means any amount is allowed', EtelID_NFC_Owner::limit_error( 5, 999999 ), '' );
$t( 'limit is saved and read back', array( EtelID_NFC_Owner::limit_set( 5, '500' ), EtelID_NFC_Owner::limit_get( 5 ) ), array( 500.0, 500.0 ) );
$t( 'inside the limit is allowed', EtelID_NFC_Owner::limit_error( 5, 500 ), '' );
$t( 'over the limit is refused with a message', ( false !== strpos( EtelID_NFC_Owner::limit_error( 5, 500.01 ), 'Daily tap-to-pay limit reached' ) ), true );
EtelID_NFC_Owner::spent_add( 5, 300 );
$t( 'spent today adds up', EtelID_NFC_Owner::spent_today( 5 ), 300.0 );
$t( 'limit counts what was already spent today', array( EtelID_NFC_Owner::limit_error( 5, 200 ), ( '' !== EtelID_NFC_Owner::limit_error( 5, 200.5 ) ) ), array( '', true ) );
$t( 'another member is not affected', array( EtelID_NFC_Owner::spent_today( 6 ), EtelID_NFC_Owner::limit_error( 6, 99999 ) ), array( 0.0, '' ) );
$GLOBALS['__day'] = '2026-12-03';
$t( 'a new day starts again at zero', array( EtelID_NFC_Owner::spent_today( 5 ), EtelID_NFC_Owner::limit_error( 5, 500 ) ), array( 0.0, '' ) );
$GLOBALS['__day'] = '2026-12-02';
$t( 'limit 0 removes the limit', array( EtelID_NFC_Owner::limit_set( 5, '0' ), EtelID_NFC_Owner::limit_error( 5, 99999 ) ), array( 0.0, '' ) );
$t( 'a text value becomes no limit', EtelID_NFC_Owner::limit_set( 5, 'abc' ), 0.0 );
$t( 'a negative value becomes no limit', EtelID_NFC_Owner::limit_set( 5, '-20' ), 0.0 );
$t( 'a tiny value is raised to 0.01', EtelID_NFC_Owner::limit_set( 5, '0.001' ), 0.01 );
$t( 'a huge value is capped', EtelID_NFC_Owner::limit_set( 5, '99999999999' ), 1000000.0 );

// ---- amount in events and today summary ----
$GLOBALS['wpdb']->log = array(); $GLOBALS['wpdb']->var_ret = null;
EtelID_NFC_Owner::record( 7, 'received', 'Received 25 ETB', 25.5 );
$t( 'money events keep the amount', ( false !== strpos( $GLOBALS['wpdb']->log[0], '"amount":25.5' ) ), true );
$GLOBALS['wpdb']->log = array();
EtelID_NFC_Owner::record( 7, 'tap', 'x', 'abc' );
$t( 'a non-number amount is ignored', ( false === strpos( $GLOBALS['wpdb']->log[0], 'amount' ) ), true );
$mk2 = function ( $k, $c, $sum ) { return (object) array( 'kind' => $k, 'c' => $c, 's' => $sum ); };
$GLOBALS['wpdb']->rows = array( $mk2( 'tap', '5', '0' ), $mk2( 'service', '3', '0' ), $mk2( 'received', '2', '75.50' ), $mk2( 'paid', '1', '20' ), $mk2( 'freeze', '1', '0' ) );
$s = EtelID_NFC_Owner::today_summary( 7 );
$t( 'today summary groups the events', array( $s['taps'], $s['services'], $s['received'], $s['received_etb'], $s['paid'], $s['paid_etb'] ), array( 5, 3, 2, 75.5, 1, 20.0 ) );
$t( 'today summary asks only for today', ( false !== strpos( end( $GLOBALS['wpdb']->log ), "created_at >= '2026-12-02 00:00:00'" ) ), true );

echo $fail ? "\n$fail FAILED\n" : "\nall passed\n";
exit( $fail ? 1 : 0 );
