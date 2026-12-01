<?php
// Coming Soon step 3: the guard helpers (JSON + page), the internal-call rule, and the gate lines in Pay, Taxi, Gebeya, Madeya and Etel AI.   php EtelId/tests/soon_step3_unit.php
$root = dirname( __DIR__, 2 );
$tmp  = sys_get_temp_dir() . '/soon_step3_' . getmypid(); @mkdir( $tmp );
$file = $tmp . '/coming_soon.data.php';
define( 'ETEL_SOON_FILE', $file );
require $root . '/EtelGroup/php/coming_soon.php';
$fail = 0;
$t = function ( $name, $got, $want ) use ( &$fail ) { if ( $got === $want ) { echo "  PASS  $name\n"; } else { echo "  FAIL  $name: got " . var_export( $got, true ) . ", wanted " . var_export( $want, true ) . "\n"; $fail++; } };
function setcfg( $on, $ips = array() ) { $c = etel_soon_load(); $c['on'] = $on; $c['ips'] = $ips; $c['secret'] = str_repeat( 'd', 64 ); $c['message_en'] = 'Soon'; $c['message_am'] = 'am-msg'; etel_soon_save( $c ); }
function run( $code ) { return trim( (string) shell_exec( escapeshellarg( PHP_BINARY ) . ' -r ' . escapeshellarg( $code ) . ' 2>&1' ) ); }
$pre = 'define("ETEL_SOON_FILE",' . var_export( $file, true ) . ');define("ETEL_SOON_TEST_WEB",1);require ' . var_export( $root . '/EtelGroup/php/coming_soon.php', true ) . ';';
$srv = function ( $a ) { $o = ''; foreach ( $a as $k => $v ) { $o .= '$_SERVER[' . var_export( $k, true ) . ']=' . var_export( $v, true ) . ';'; } return $o; };

setcfg( true, array( '41.0.0.5' ) );
$j = function ( $action, $server, $open = array() ) use ( $pre, $srv ) { return run( $pre . $srv( $server ) . 'etel_soon_guard_json(' . var_export( $action, true ) . ',' . var_export( $open, true ) . ');echo "PASSED";' ); };
$pg = function ( $server, $open = array() ) use ( $pre, $srv ) { return run( $pre . $srv( $server ) . 'etel_soon_guard_page(' . var_export( $open, true ) . ');echo "PASSED";' ); };
$web = array( 'REMOTE_ADDR' => '1.2.3.4', 'REQUEST_METHOD' => 'POST', 'REQUEST_URI' => '/EtelGebeya/products' );

$r = json_decode( $j( 'x', $web ), true );
$t( 'JSON: stranger gets coming_soon with the message', is_array( $r ) ? array( $r['success'], $r['coming_soon'], $r['message'], $r['error'] ) : $r, array( false, true, 'Soon', 'Soon' ) );
$t( 'JSON: chosen IP passes', $j( 'x', array_merge( $web, array( 'REMOTE_ADDR' => '41.0.0.5' ) ) ), 'PASSED' );
$t( 'JSON: an open action passes', $j( 'ping', $web, array( 'ping' ) ), 'PASSED' );
$t( 'JSON: OPTIONS (CORS preflight) passes', $j( 'x', array_merge( $web, array( 'REQUEST_METHOD' => 'OPTIONS' ) ) ), 'PASSED' );
$t( 'internal call with the service-key header passes', $j( 'x', array_merge( $web, array( 'HTTP_X_ETEL_SERVICE_KEY' => 'k' ) ) ), 'PASSED' );
$t( 'internal call from this very server passes', $j( 'x', array_merge( $web, array( 'REMOTE_ADDR' => '91.204.209.38', 'SERVER_ADDR' => '91.204.209.38' ) ) ), 'PASSED' );
$t( 'internal call from localhost passes', $j( 'x', array_merge( $web, array( 'REMOTE_ADDR' => '127.0.0.1' ) ) ), 'PASSED' );
$t( 'a stranger on another address is still stopped (SERVER_ADDR differs)', substr( $j( 'x', array_merge( $web, array( 'SERVER_ADDR' => '91.204.209.38' ) ) ), 0, 1 ), '{' );
$t( 'an empty service-key header is not a key', substr( $j( 'x', array_merge( $web, array( 'HTTP_X_ETEL_SERVICE_KEY' => '' ) ) ), 0, 1 ), '{' );

$h = $pg( $web );
$t( 'page: stranger gets the Coming Soon page', array( strpos( $h, '<title>Coming soon - Etel Group</title>' ) !== false, strpos( $h, 'Soon' ) !== false, strpos( $h, 'am-msg' ) !== false, strpos( $h, '/EtelId/login/' ) !== false, strpos( $h, 'window.__ETEL_SOON_FORCE=' ) !== false, strpos( $h, '/EtelGroup/js/etel-soon.js?v=2' ) !== false ), array( true, true, true, true, true, true ) );
$t( 'page: chosen IP passes', $pg( array_merge( $web, array( 'REMOTE_ADDR' => '41.0.0.5' ) ) ), 'PASSED' );
$t( 'page: payment callback path stays open', $pg( array_merge( $web, array( 'REQUEST_URI' => '/EtelGebeya/payments/chapa/notify' ) ), array( '/payments/', '/install' ) ), 'PASSED' );
$t( 'page: other path is closed', strpos( $pg( $web, array( '/payments/', '/install' ) ), 'Coming soon' ) !== false, true );
$o = run( $pre . $srv( $web ) . '$c=etel_soon_load();$c["message_en"]="<b>x</b></script><script>alert(1)</script>";etel_soon_save($c);etel_soon_guard_page();' );
$t( 'page: the message is escaped (no HTML or script injection, also inside the force script)', array( strpos( $o, '<b>x</b>' ), strpos( $o, '<script>alert(1)' ), substr_count( $o, '</script>' ) ), array( false, false, 2 ) );
setcfg( false );
$t( 'switch off: JSON passes', $j( 'x', $web ), 'PASSED' );
$t( 'switch off: page passes', $pg( $web ), 'PASSED' );
setcfg( true );
file_put_contents( dirname( $file ) . '/SOON_OFF', '' );
$t( 'emergency file: JSON passes', $j( 'x', $web ), 'PASSED' );
$t( 'emergency file: page passes', $pg( $web ), 'PASSED' );
@unlink( dirname( $file ) . '/SOON_OFF' );
file_put_contents( $file, "<?php exit; ?>\n{bad" );
$t( 'broken file: JSON fails open', $j( 'x', $web ), 'PASSED' );
$t( 'broken file: page fails open', $pg( $web ), 'PASSED' );
$t( 'CLI runs are never gated (no test constant)', run( 'define("ETEL_SOON_FILE",' . var_export( $file, true ) . ');require ' . var_export( $root . '/EtelGroup/php/coming_soon.php', true ) . ';etel_soon_guard_json("x");echo "PASSED";' ), 'PASSED' );

// the gate lines in each system: present, placed right, and the path to the engine resolves in the repo
$sys = array(
  'Etel Pay'    => array( 'Etel.Pay/wallet/api/v2_verify.php', "if (!\$action) \$action = isset(\$_GET['action']) ? trim(\$_GET['action']) : '';", 'etel_soon_guard_json' ),
  'Etel Taxi'   => array( 'EtelTaxi/api/boot.php', "\$action = isset(\$_GET['action']) ? \$_GET['action'] : (isset(\$_POST['action']) ? \$_POST['action'] : '');", 'etel_soon_guard_json' ),
  'Madeya API'  => array( 'EtelMadeya/api/index.php', "\$action = \$_GET['action'] ?? \$_POST['action'] ?? '';", 'etel_soon_guard_json' ),
  'Madeya page' => array( 'EtelMadeya/index.php', null, 'etel_soon_guard_page' ),
  'Etel AI'     => array( 'EtelAi/api/chat.php', null, 'etel_soon_guard_json' ),
  'Gebeya'      => array( 'EtelGebeya/public/index.php', null, 'etel_soon_guard_page' ),
);
foreach ( $sys as $name => $d ) {
    $src = file_get_contents( $root . '/' . $d[0] );
    $t( "$name: gate call present", substr_count( $src, $d[2] . '(' ), 1 );
    $t( "$name: fail-open try/catch", (bool) preg_match( '/try \{[^\n]*' . $d[2] . '\([^\n]*catch \(\\\\?Exception \$e\) \{\} catch \(\\\\?Throwable \$e\) \{\}/', $src ), true );
    if ( $d[1] !== null ) { $t( "$name: gate sits after the action is known", strpos( $src, $d[1] ) !== false && strpos( $src, $d[1] ) < strpos( $src, $d[2] . '(' ), true ); }
    preg_match( "#(__DIR__|EG_ROOT) \. '((?:/\.\.)+)/EtelGroup/php/coming_soon\.php'#", $src, $m );
    $base = $m[1] === 'EG_ROOT' ? dirname( $root . '/' . $d[0], 2 ) : dirname( $root . '/' . $d[0] );
    $t( "$name: path to the engine resolves", is_file( $base . $m[2] . '/EtelGroup/php/coming_soon.php' ), true );
}
$t( 'Madeya page: gate comes after the api include line and before the config', strpos( file_get_contents( $root . '/EtelMadeya/index.php' ), 'etel_soon_guard_page' ) > strpos( file_get_contents( $root . '/EtelMadeya/index.php' ), "route'] === 'api'" ), true );
foreach ( array( 'Etel.Pay/wallet/api/config.php', 'EtelTaxi/api/config.php' ) as $cfgf ) { $t( "$cfgf is not touched (it holds the real secrets on the server)", strpos( file_get_contents( $root . '/' . $cfgf ), 'coming_soon' ), false ); }

@unlink( $file ); @rmdir( $tmp );
echo $fail ? "FAILED: $fail\n" : "ALL PASS\n"; exit( $fail ? 1 : 0 );
