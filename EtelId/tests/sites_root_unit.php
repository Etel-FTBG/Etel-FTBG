<?php
// etelid_sites_root(): the main-site address for the sibling systems, whatever name EtelID is opened on.   php EtelId/tests/sites_root_unit.php
$src = file_get_contents( dirname( __DIR__ ) . '/etel-id.php' );
if ( ! preg_match( '/function etelid_sites_root\(\) \{.*?\n\}\n/s', $src, $m ) ) { echo "FAILED: function not found\n"; exit( 1 ); }
$GLOBALS['__home'] = 'https://ethelmarket.com/EtelId';
function home_url() { return $GLOBALS['__home']; }
function wp_parse_url( $u, $c = -1 ) { return $c === -1 ? parse_url( $u ) : parse_url( $u, $c ); }
eval( $m[0] );
if ( ! preg_match( '/function etelid_sibling_url\(.*?\n\}\n/s', $src, $m2 ) ) { echo "FAILED: sibling function not found\n"; exit( 1 ); }
eval( $m2[0] );
if ( ! preg_match( '/function etelid_short_app_url\(.*?\n\}\n/s', $src, $m3 ) ) { echo "FAILED: short app function not found\n"; exit( 1 ); }
eval( $m3[0] );
$fail = 0;
$t = function ( $name, $got, $want ) use ( &$fail ) { if ( $got === $want ) { echo "  PASS  $name\n"; } else { echo "  FAIL  $name: got $got, wanted $want\n"; $fail++; } };
$t( 'on ethelmarket.com/EtelId the main site is ethelmarket.com', etelid_sites_root(), 'https://ethelmarket.com' );
$GLOBALS['__home'] = 'https://www.ethelmarket.com/EtelId';
$t( 'www stays www', etelid_sites_root(), 'https://www.ethelmarket.com' );
$GLOBALS['__home'] = 'https://etel.et/EtelId';
$t( 'on etel.et/EtelId (the same site under a second name) the main site is etel.et', etelid_sites_root(), 'https://etel.et' );
$GLOBALS['__home'] = 'https://www.etel.et/EtelId';
$t( 'www.etel.et stays itself', etelid_sites_root(), 'https://www.etel.et' );
foreach ( array( 'ride', 'delivery', 'pay', 'gas' ) as $h ) { $GLOBALS['__home'] = 'https://' . $h . '.etel.et/EtelId'; $t( "on $h.etel.et the siblings are next to EtelId (same site)", etelid_sites_root(), 'https://' . $h . '.etel.et' ); }
$GLOBALS['__home'] = 'https://id.etel.et';
$t( 'on id.etel.et the main site is still ethelmarket.com', etelid_sites_root(), 'https://ethelmarket.com' );
$GLOBALS['__home'] = 'https://ID.ETEL.ET';
$t( 'upper case host names work', etelid_sites_root(), 'https://ethelmarket.com' );
$GLOBALS['__home'] = 'https://notetel.et.example.com';
$t( 'a look-alike name is not treated as etel.et', etelid_sites_root(), 'https://notetel.et.example.com' );
$GLOBALS['__home'] = 'https://id.etel.et';
$t( 'a path from Settings goes to the main site', etelid_sibling_url( '/delivery/driver/' ), 'https://ethelmarket.com/delivery/driver/' );
$t( 'an address on id.etel.et goes to the main site', etelid_sibling_url( 'https://id.etel.et/delivery/ride/' ), 'https://ethelmarket.com/delivery/ride/' );
$t( 'a full ethelmarket.com address is left alone', etelid_sibling_url( 'https://ethelmarket.com/delivery/customer.html' ), 'https://ethelmarket.com/delivery/customer.html' );
$t( 'an empty value stays empty', etelid_sibling_url( '' ), '' );
$GLOBALS['__home'] = 'https://etel.et/EtelId';
$t( 'etel.et: Rider app -> ride.etel.et', etelid_short_app_url( 'https://ethelmarket.com/delivery/ride/' ), 'https://ride.etel.et/' );
$t( 'etel.et: Rider app without the last slash', etelid_short_app_url( 'https://ethelmarket.com/delivery/ride' ), 'https://ride.etel.et/' );
$t( 'etel.et: Driver app -> delivery.etel.et', etelid_short_app_url( 'https://ethelmarket.com/delivery/driver/' ), 'https://delivery.etel.et/delivery/driver/' );
$t( 'etel.et: Customer app -> delivery.etel.et', etelid_short_app_url( 'https://www.ethelmarket.com/delivery/customer.html' ), 'https://delivery.etel.et/delivery/customer.html' );
$t( 'etel.et: another address is left alone', etelid_short_app_url( 'https://ethelmarket.com/delivery/driver/?x=1' ), 'https://ethelmarket.com/delivery/driver/?x=1' );
$t( 'etel.et: an address on another site is left alone', etelid_short_app_url( 'https://example.com/delivery/ride/' ), 'https://example.com/delivery/ride/' );
$GLOBALS['__home'] = 'https://id.etel.et';
$t( 'id.etel.et: Rider app -> ride.etel.et', etelid_short_app_url( 'https://ethelmarket.com/delivery/ride/' ), 'https://ride.etel.et/' );
$GLOBALS['__home'] = 'https://ethelmarket.com/EtelId';
$t( 'ethelmarket.com keeps the old address (its Coming Soon pass is for that name)', etelid_short_app_url( 'https://ethelmarket.com/delivery/ride/' ), 'https://ethelmarket.com/delivery/ride/' );
$GLOBALS['__home'] = 'https://id.etel.et';
define( 'ETELID_SITES_ROOT', 'https://main.example/' );
$t( 'the wp-config.php constant wins', etelid_sites_root(), 'https://main.example' );
echo $fail ? "FAILED: $fail\n" : "ALL PASS\n"; exit( $fail ? 1 : 0 );
