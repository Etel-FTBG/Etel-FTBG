<?php
// id.etel.et: the front page opens the sign-in (portal) on id.etel.et itself; other names keep their old behaviour.   php EtelId/tests/id_root_unit.php
define( 'ABSPATH', __DIR__ );
$GLOBALS['__redir'] = null;
function add_action() {} function add_filter() {} function add_rewrite_rule() {}
function home_url( $p = '' ) { return 'https://' . $_SERVER['HTTP_HOST'] . $p; }
class Etel_Stop extends Exception {}
function wp_safe_redirect( $u, $c = 302 ) { $GLOBALS['__redir'] = array( $u, $c ); }
require dirname( __DIR__ ) . '/includes/class-etelid-rewrite.php';
$fail = 0;
$t = function ( $name, $host, $uri, $want ) use ( &$fail ) {
    $_SERVER['HTTP_HOST'] = $host; $_SERVER['REQUEST_URI'] = $uri; $GLOBALS['__redir'] = null;
    // the method ends with exit(): run it in a child process-free way by catching the redirect first
    $r = null;
    register_shutdown_function( function () {} );
    ob_start();
    $cmd = 'php -r ' . escapeshellarg( 'define("ABSPATH","x");function add_action(){}function add_filter(){}function add_rewrite_rule(){}function home_url($p=""){return "https://".$_SERVER["HTTP_HOST"].$p;}function wp_safe_redirect($u,$c=302){echo "REDIR ".$u." ".$c;}$_SERVER["HTTP_HOST"]=' . var_export( $host, true ) . ';$_SERVER["REQUEST_URI"]=' . var_export( $uri, true ) . ';require ' . var_export( dirname( __DIR__ ) . '/includes/class-etelid-rewrite.php', true ) . ';EtelID_Rewrite::redirect_id_root();echo "NONE";' );
    $out = trim( shell_exec( $cmd ) );
    ob_end_clean();
    if ( $out === $want ) { echo "  PASS  $name\n"; } else { echo "  FAIL  $name: got '$out', wanted '$want'\n"; $fail++; }
};
$t( 'id.etel.et front page -> portal on id.etel.et', 'id.etel.et', '/', 'REDIR https://id.etel.et/portal/ 302' );
$t( 'upper case host works', 'ID.ETEL.ET', '/', 'REDIR https://ID.ETEL.ET/portal/ 302' );
$t( 'front page with a query string', 'id.etel.et', '/?utm=1', 'REDIR https://id.etel.et/portal/ 302' );
$t( 'other pages are left alone (apply)', 'id.etel.et', '/apply/', 'NONE' );
$t( 'other pages are left alone (login)', 'id.etel.et', '/login/', 'NONE' );
$t( 'ethelmarket.com/EtelId keeps its old behaviour', 'ethelmarket.com', '/EtelId/', 'NONE' );
$t( 'etel.et keeps its old behaviour', 'etel.et', '/EtelId/', 'NONE' );
$t( 'a look-alike name is not id.etel.et', 'id.etel.et.example.com', '/', 'NONE' );
echo $fail ? "FAILED: $fail\n" : "ALL PASS\n"; exit( $fail ? 1 : 0 );
