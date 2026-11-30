<?php
// Coming Soon step 2: the status endpoint (EtelGroup/api/soon_status.php) and the Delivery API gate block in delivery/api/boot.php.   php EtelId/tests/soon_status_unit.php
// Each case runs in its own PHP process (the gate ends with exit).
$root = dirname( __DIR__, 2 );
$tmp  = sys_get_temp_dir() . '/soon_status_' . getmypid(); @mkdir( $tmp );
$file = $tmp . '/coming_soon.data.php';
$fail = 0;
$t = function ( $name, $got, $want ) use ( &$fail ) { if ( $got === $want ) { echo "  PASS  $name\n"; } else { echo "  FAIL  $name: got " . var_export( $got, true ) . ", wanted " . var_export( $want, true ) . "\n"; $fail++; } };
define( 'ETEL_SOON_FILE', $file );
require $root . '/EtelGroup/php/coming_soon.php';
function setcfg( $on, $ips = array() ) { $c = etel_soon_load(); $c['on'] = $on; $c['ips'] = $ips; $c['secret'] = str_repeat( 'c', 64 ); $c['message_en'] = 'Soon'; $c['message_am'] = 'am-msg'; etel_soon_save( $c ); }
function run( $code ) { return trim( (string) shell_exec( escapeshellarg( PHP_BINARY ) . ' -r ' . escapeshellarg( $code ) . ' 2>&1' ) ); }
$pre = 'define("ETEL_SOON_FILE",' . var_export( $file, true ) . ');';

// status endpoint
$st = function ( $ip, $cookie = '' ) use ( $root, $pre ) {
    return json_decode( run( $pre . '$_SERVER["REMOTE_ADDR"]=' . var_export( $ip, true ) . ';' . ( $cookie !== '' ? '$_COOKIE["etel_pass"]=' . var_export( $cookie, true ) . ';' : '' ) . 'include ' . var_export( $root . '/EtelGroup/api/soon_status.php', true ) . ';' ), true );
};
$t( 'no settings file: gate is off, visitor allowed', $st( '1.2.3.4' ), array( 'on' => false, 'allowed' => true ) );
setcfg( false );
$t( 'switch off: gate is off', $st( '1.2.3.4' ), array( 'on' => false, 'allowed' => true ) );
setcfg( true, array( '41.0.0.5' ) );
$r = $st( '1.2.3.4' );
$t( 'switch on, stranger: not allowed, message given', array( $r['on'], $r['allowed'], $r['message_en'], $r['message_am'] ), array( true, false, 'Soon', 'am-msg' ) );
$t( 'switch on, chosen IP: allowed (no message needed)', array( $st( '41.0.0.5' )['on'], $st( '41.0.0.5' )['allowed'] ), array( true, true ) );
$cfg = etel_soon_load();
$ck  = etel_soon_sign( $cfg, 'a', '1', time() + 600 );
$t( 'switch on, admin pass cookie: allowed', $st( '1.2.3.4', $ck )['allowed'], true );
file_put_contents( $file, "<?php exit; ?>\n{bad" );
$t( 'broken settings file: fails open', $st( '1.2.3.4' ), array( 'on' => false, 'allowed' => true ) );

// the Delivery API gate block
$src = file_get_contents( $root . '/delivery/api/boot.php' );
$t( 'boot.php has the gate block', preg_match( '#(/\* Coming Soon gate.*?catch \(Exception \$e\) \{\} catch \(Throwable \$e\) \{\}\n)#s', $src, $m ), 1 );
$block = $m[1];
$gate = function ( $action, $ip, $cookie = '' ) use ( $block, $pre, $root ) {
    $code = $pre . '$_SERVER["REMOTE_ADDR"]=' . var_export( $ip, true ) . ';' . ( $cookie !== '' ? '$_COOKIE["etel_pass"]=' . var_export( $cookie, true ) . ';' : '' )
          . '$action=' . var_export( $action, true ) . ';'
          . '$__dir=' . var_export( $root . '/delivery/api', true ) . ';' . str_replace( '__DIR__', '$__dir', $block ) . 'echo "PASSED";';
    return run( $code );
};
setcfg( true, array( '41.0.0.5' ) );
$cfg = etel_soon_load(); $ck = etel_soon_sign( $cfg, 'a', '1', time() + 600 );
// (PHP_SAPI is "cli" here, which the real gate skips; the child is run through php-cgi style by faking it is not possible, so the CLI skip is tested first)
$t( 'CLI (cron) runs are never gated', $gate( 'customer_create_order', '1.2.3.4' ), 'PASSED' );
$block_nocli = str_replace( "PHP_SAPI !== 'cli' && ", '', $block );
$gate2 = function ( $action, $ip, $cookie = '' ) use ( $block_nocli, $pre, $root ) {
    $code = $pre . '$_SERVER["REMOTE_ADDR"]=' . var_export( $ip, true ) . ';' . ( $cookie !== '' ? '$_COOKIE["etel_pass"]=' . var_export( $cookie, true ) . ';' : '' )
          . '$action=' . var_export( $action, true ) . ';$__dir=' . var_export( $root . '/delivery/api', true ) . ';' . str_replace( '__DIR__', '$__dir', $block_nocli ) . 'echo "PASSED";';
    return run( $code );
};
$j = json_decode( $gate2( 'customer_create_order', '1.2.3.4' ), true );
$t( 'stranger is stopped with coming_soon', is_array( $j ) ? array( $j['success'], $j['code'], $j['message'] ) : $j, array( false, 'coming_soon', 'Soon' ) );
$t( 'chosen IP passes', $gate2( 'customer_create_order', '41.0.0.5' ), 'PASSED' );
$t( 'admin pass cookie passes', $gate2( 'admin_orders', '1.2.3.4', $ck ), 'PASSED' );
foreach ( array( 'ping', 'db_ping', 'version_check', 'session_ping' ) as $a ) { $t( "health action $a stays open", $gate2( $a, '1.2.3.4' ), 'PASSED' ); }
setcfg( false );
$t( 'switch off: everyone passes', $gate2( 'customer_create_order', '1.2.3.4' ), 'PASSED' );
file_put_contents( $file, "<?php exit; ?>\n{bad" );
$t( 'broken file: API fails open', $gate2( 'customer_create_order', '1.2.3.4' ), 'PASSED' );
setcfg( true );
file_put_contents( dirname( $file ) . '/SOON_OFF', '' );
$t( 'emergency SOON_OFF file opens the API', $gate2( 'customer_create_order', '1.2.3.4' ), 'PASSED' );
@unlink( dirname( $file ) . '/SOON_OFF' );

@unlink( $file ); @rmdir( $tmp );
echo $fail ? "FAILED: $fail\n" : "ALL PASS\n"; exit( $fail ? 1 : 0 );
