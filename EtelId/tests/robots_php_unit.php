<?php
// robots.php prints exactly the rules of robots.txt (and a safe default if the file is missing).   php EtelId/tests/robots_php_unit.php
$root = dirname( __DIR__, 2 );
$fail = 0;
$t = function ( $name, $got, $want ) use ( &$fail ) { if ( $got === $want ) { echo "  PASS  $name\n"; } else { echo "  FAIL  $name\n"; $fail++; } };
$run = function ( $dir ) { return (string) shell_exec( escapeshellarg( PHP_BINARY ) . ' ' . escapeshellarg( $dir . '/robots.php' ) . ' 2>&1' ); };
$t( 'prints exactly robots.txt', $run( $root ), file_get_contents( $root . '/robots.txt' ) );
$t( 'names the etel.et sitemap', strpos( $run( $root ), 'Sitemap: https://etel.et/sitemap.xml' ) !== false, true );
$t( 'keeps the admin and API places out', strpos( $run( $root ), 'Disallow: /EtelGroup/api/' ) !== false && strpos( $run( $root ), 'Disallow: /delivery/api/' ) !== false, true );
$tmp = sys_get_temp_dir() . '/robots_php_' . getmypid(); @mkdir( $tmp ); copy( $root . '/robots.php', $tmp . '/robots.php' );
$o = $run( $tmp );
$t( 'robots.txt missing: a safe default is printed', strpos( $o, 'Disallow: /EtelGroup/api/' ) !== false && strpos( $o, 'Sitemap: https://etel.et/sitemap.xml' ) !== false, true );
file_put_contents( $tmp . '/robots.txt', "   \n" );
$t( 'robots.txt empty: the safe default is printed', strpos( $run( $tmp ), 'Disallow: /EtelId/wp-admin/' ) !== false, true );
@unlink( $tmp . '/robots.php' ); @unlink( $tmp . '/robots.txt' ); @rmdir( $tmp );
$t( 'ASCII only', preg_match( '/[^\x00-\x7F]/', file_get_contents( $root . '/robots.php' ) ), 0 );
echo $fail ? "FAILED: $fail\n" : "ALL PASS\n"; exit( $fail ? 1 : 0 );
