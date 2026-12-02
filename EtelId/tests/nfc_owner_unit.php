<?php
// Owner's NFC tools: freeze / unfreeze rules, activity trim, state summary.   php EtelId/tests/nfc_owner_unit.php
define( 'ABSPATH', '/tmp/x/' );
class Etelid_Nfc { const TABLE = 'etelid_nfc_cards'; }
function add_action() {} function get_option() { return ''; } function update_option() {} function current_time() { return '2026-12-02 10:00:00'; }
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

echo $fail ? "\n$fail FAILED\n" : "\nall passed\n";
exit( $fail ? 1 : 0 );
