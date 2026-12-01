<?php
// Coming Soon settings panel: EtelID_Soon::save_from_post() and the pass-cookie rules (WordPress functions stubbed).   php EtelId/tests/soon_admin_unit.php
define( 'ABSPATH', '/tmp/x/' );
$tmp = sys_get_temp_dir() . '/soon_admin_' . getmypid(); @mkdir( $tmp );
define( 'ETEL_SOON_FILE', $tmp . '/coming_soon.data.php' );
define( 'ETELID_SOON_ENGINE', dirname( __DIR__, 2 ) . '/EtelGroup/php/coming_soon.php' );
function add_action() {} function wp_unslash( $v ) { return $v; } function sanitize_text_field( $v ) { return trim( strip_tags( (string) $v ) ); }
function etelid_sites_root() { return 'https://ethelmarket.com'; } function untrailingslashit( $s ) { return rtrim( $s, '/' ); }
require dirname( __DIR__ ) . '/includes/class-etelid-soon.php';
$fail = 0;
$t = function ( $name, $got, $want ) use ( &$fail ) { if ( $got === $want ) { echo "  PASS  $name\n"; } else { echo "  FAIL  $name: got " . var_export( $got, true ) . ", wanted " . var_export( $want, true ) . "\n"; $fail++; } };

$t( 'engine loads', EtelID_Soon::engine(), true );
$r = EtelID_Soon::save_from_post( array( 'soon_on' => '1', 'soon_msg_en' => '  Soon  ', 'soon_ips' => "41.0.0.5\n196.188.0.0/16\nnot an ip\n41.0.0.5", 'soon_users' => "eg-2026-00002, EG-2026-00003\nbad id!", 'soon_new_device' => 'Dagi phone' ) );
$t( 'saved', $r['saved'], true );
$c = etel_soon_load();
$t( 'switch is ON', $c['on'], true );
$t( 'message trimmed', $c['message_en'], 'Soon' );
$t( 'ips cleaned and de-duplicated', $c['ips'], array( '41.0.0.5', '196.188.0.0/16' ) );
$t( 'users cleaned', $c['users'], array( 'eg-2026-00002', 'EG-2026-00003' ) );
$t( 'one device made', count( $c['devices'] ), 1 );
$t( 'device link points to the main site', (bool) preg_match( '#^https://ethelmarket\.com/EtelId/\?etelid_soon=[A-HJ-NP-Z2-9]{12}$#', $r['new_link'] ), true );
$code = substr( $r['new_link'], -12 );
$t( 'the link code opens that device', etel_soon_find_device( $c, $code ) !== '', true );
$t( 'a secret was made', strlen( $c['secret'] ), 64 );
$t( 'no code is stored in clear text', strpos( file_get_contents( ETEL_SOON_FILE ), $code ), false );

$secret = $c['secret'];
$r = EtelID_Soon::save_from_post( array( 'soon_msg_en' => '', 'soon_ips' => '', 'soon_users' => '' ) );
$c = etel_soon_load();
$t( 'switch OFF when the box is not ticked', $c['on'], false );
$t( 'empty message gets the default', $c['message_en'], 'Etel Group is getting ready. Coming soon.' );
$t( 'lists can be emptied', array( $c['ips'], $c['users'] ), array( array(), array() ) );
$t( 'device stays when nothing is removed', count( $c['devices'] ), 1 );
$t( 'secret stays the same', $c['secret'], $secret );

$id = array_keys( $c['devices'] )[0];
EtelID_Soon::save_from_post( array( 'soon_remove' => array( $id ) ) );
$t( 'device can be removed', count( etel_soon_load()['devices'] ), 0 );
EtelID_Soon::save_from_post( array( 'soon_signout' => '1' ) );
$t( 'sign-everyone-out makes a new secret', etel_soon_load()['secret'] !== $secret, true );

foreach ( array( 'etel.et' => '.etel.et', 'www.etel.et' => '.etel.et', 'id.etel.et' => '.etel.et', 'RIDE.ETEL.ET' => '.etel.et', 'gas.etel.et:443' => '.etel.et', 'ethelmarket.com' => '', 'www.ethelmarket.com' => '', 'notetel.et' => '', 'etel.et.example.com' => '', '' => '' ) as $h => $want ) { $t( "pass cookie domain for '$h'", EtelID_Soon::cookie_domain( $h ), $want ); }
@unlink( ETEL_SOON_FILE ); @rmdir( $tmp );
echo $fail ? "FAILED: $fail\n" : "ALL PASS\n"; exit( $fail ? 1 : 0 );
