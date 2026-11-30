<?php
// Coming Soon gate engine (EtelGroup/php/coming_soon.php).   php EtelId/tests/soon_unit.php
$tmp = sys_get_temp_dir() . '/soon_test_' . getmypid();
@mkdir( $tmp );
define( 'ETEL_SOON_FILE', $tmp . '/coming_soon.data.php' );
require dirname( __DIR__, 2 ) . '/EtelGroup/php/coming_soon.php';
$fail = 0;
$t = function ( $name, $got, $want ) use ( &$fail ) { if ( $got === $want ) { echo "  PASS  $name\n"; } else { echo "  FAIL  $name: got " . var_export( $got, true ) . ", wanted " . var_export( $want, true ) . "\n"; $fail++; } };

$cfg = etel_soon_load();
$t( 'no file: switch is OFF and the site is open', etel_soon_decide( $cfg, '1.2.3.4', '' )['allow'], true );

$cfg['on'] = true; $cfg['secret'] = str_repeat( 'a', 64 );
$t( 'switch ON, stranger is closed out', etel_soon_decide( $cfg, '1.2.3.4', '' )['allow'], false );

$cfg['ips'] = array( '41.0.0.5', '196.188.0.0/16', '2001:db8::/32', '2001:db9::7' );
$t( 'exact IPv4 allowed', etel_soon_decide( $cfg, '41.0.0.5', '' )['why'], 'ip' );
$t( 'other IPv4 closed', etel_soon_decide( $cfg, '41.0.0.6', '' )['allow'], false );
$t( 'CIDR IPv4 inside allowed', etel_soon_decide( $cfg, '196.188.77.9', '' )['allow'], true );
$t( 'CIDR IPv4 outside closed', etel_soon_decide( $cfg, '196.189.0.1', '' )['allow'], false );
$t( 'CIDR IPv6 inside allowed', etel_soon_decide( $cfg, '2001:db8:1::1', '' )['allow'], true );
$t( 'CIDR IPv6 outside closed', etel_soon_decide( $cfg, '2001:dba::1', '' )['allow'], false );
$t( 'exact IPv6 allowed', etel_soon_decide( $cfg, '2001:db9::7', '' )['allow'], true );
$t( 'garbage IP is closed', etel_soon_decide( $cfg, 'not-an-ip', '' )['allow'], false );
$t( 'odd CIDR bits (/21) inside', etel_soon_ip_match( '10.0.7.1', '10.0.0.0/21' ), true );
$t( 'odd CIDR bits (/21) outside', etel_soon_ip_match( '10.0.8.1', '10.0.0.0/21' ), false );
$t( 'bad CIDR bits are ignored', etel_soon_ip_match( '10.0.0.1', '10.0.0.0/99' ), false );

$now = 1000000;
$ck = etel_soon_sign( $cfg, 'a', '7', $now + 100 );
$t( 'admin cookie allowed', etel_soon_decide( $cfg, '9.9.9.9', $ck, $now )['why'], 'pass-a' );
$t( 'expired cookie closed', etel_soon_decide( $cfg, '9.9.9.9', $ck, $now + 200 )['allow'], false );
$bad = substr( $ck, 0, -1 ) . ( substr( $ck, -1 ) === '0' ? '1' : '0' );
$t( 'tampered cookie closed', etel_soon_decide( $cfg, '9.9.9.9', $bad, $now )['allow'], false );
$other = $cfg; $other['secret'] = str_repeat( 'b', 64 );
$t( 'cookie from another secret closed (sign everyone out)', etel_soon_decide( $other, '9.9.9.9', $ck, $now )['allow'], false );
$t( 'stretched expiry closed', etel_soon_decide( $cfg, '9.9.9.9', str_replace( '.' . ( $now + 100 ) . '.', '.' . ( $now + 99999 ) . '.', $ck ), $now )['allow'], false );
$t( 'empty cookie closed', etel_soon_decide( $cfg, '9.9.9.9', '', $now )['allow'], false );
$t( 'junk cookie closed', etel_soon_decide( $cfg, '9.9.9.9', 'v1.a.1', $now )['allow'], false );

$cfg['users'] = array( 'EG-2026-00002' );
$cu = etel_soon_sign( $cfg, 'u', 'EG-2026-00002', $now + 100 );
$t( 'chosen user cookie allowed', etel_soon_decide( $cfg, '9.9.9.9', $cu, $now )['why'], 'pass-u' );
$cfg2 = $cfg; $cfg2['users'] = array();
$t( 'removed user cookie closed', etel_soon_decide( $cfg2, '9.9.9.9', $cu, $now )['allow'], false );

$code = etel_soon_make_device_code();
$t( 'device code has 12 safe characters', (bool) preg_match( '/^[A-HJ-NP-Z2-9]{12}$/', $code ), true );
$cfg['devices'] = array( 'd1' => array( 'label' => 'Dagi phone', 'hash' => etel_soon_device_hash( $code ), 'created' => 1 ) );
$t( 'device code found (lower case, with dashes)', etel_soon_find_device( $cfg, strtolower( substr( $code, 0, 4 ) . '-' . substr( $code, 4 ) ) ), 'd1' );
$t( 'wrong device code not found', etel_soon_find_device( $cfg, 'AAAAAAAAAAAA' ), '' );
$cd = etel_soon_sign( $cfg, 'd', 'd1', $now + 100 );
$t( 'device cookie allowed', etel_soon_decide( $cfg, '9.9.9.9', $cd, $now )['why'], 'pass-d' );
$cfg3 = $cfg; $cfg3['devices'] = array();
$t( 'removed device cookie closed', etel_soon_decide( $cfg3, '9.9.9.9', $cd, $now )['allow'], false );

$t( 'save works', etel_soon_save( $cfg ), true );
$raw = file_get_contents( ETEL_SOON_FILE );
$t( 'file starts with the 404 guard (never shown by a browser)', strpos( $raw, "<?php http_response_code(404); exit; ?>\n" ) === 0, true );
$back = etel_soon_load();
$t( 'load gives back the same ips', $back['ips'], $cfg['ips'] );
$t( 'load gives back the same secret', $back['secret'], $cfg['secret'] );
$t( 'switch stays ON after reload', $back['on'], true );

file_put_contents( etel_soon_off_file(), '' );
$t( 'emergency file switches the gate OFF', etel_soon_decide( $back, '9.9.9.9', '' )['allow'], true );
unlink( etel_soon_off_file() );
$t( 'without the file the gate is ON again', etel_soon_decide( $back, '9.9.9.9', '' )['allow'], false );

file_put_contents( ETEL_SOON_FILE, "<?php exit; ?>\n{broken json" );
$t( 'broken file fails OPEN', etel_soon_decide( etel_soon_load(), '9.9.9.9', '' )['allow'], true );

$_SERVER['REMOTE_ADDR'] = '41.0.0.5'; unset( $_COOKIE['etel_pass'] );
etel_soon_save( $cfg );
$t( 'request check: allowed IP', etel_soon_request_allowed(), true );
$_SERVER['REMOTE_ADDR'] = '41.0.0.6';
$t( 'request check: stranger', etel_soon_request_allowed(), false );

$t( 'message falls back to English', etel_soon_message( $cfg, 'am' ), $cfg['message_en'] );
$cfg['message_am'] = 'x'; $t( 'message in Amharic when set', etel_soon_message( $cfg, 'am' ), 'x' );

@unlink( ETEL_SOON_FILE ); @rmdir( $tmp );
echo $fail ? "FAILED: $fail\n" : "ALL PASS\n"; exit( $fail ? 1 : 0 );
