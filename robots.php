<?php
/* robots.txt served by PHP (fallback for a host that refuses .txt files). The single source of the rules stays robots.txt next to this file.
 * Turn it on with two lines in public_html/.htaccess:   RewriteEngine On   /   RewriteRule ^robots\.txt$ robots.php [L]   (see docs/ETET_PHASE2.md). ASCII only. */
header( 'Content-Type: text/plain; charset=utf-8' );
header( 'Cache-Control: public, max-age=3600' );
header( 'X-Content-Type-Options: nosniff' );
/* Phase 3 (4 Dec 2026): the four short app names get their own rules and their own sitemap (list in short-hosts.php). Any other name is as before. */
$h = isset( $_SERVER['HTTP_HOST'] ) ? strtolower( preg_replace( '/:\d+$/', '', (string) $_SERVER['HTTP_HOST'] ) ) : '';
$sh = is_file( __DIR__ . '/short-hosts.php' ) ? include __DIR__ . '/short-hosts.php' : array();
if ( $h !== '' && is_array( $sh ) && isset( $sh[ $h ] ) ) {
    if ( ! empty( $sh[ $h ]['private'] ) ) { echo "User-agent: *\nDisallow: /\n"; exit; }   /* staff and app sign-in names: keep everything out of search */
    $o = "User-agent: *\nAllow: /\n\n";
    foreach ( $sh[ $h ]['disallow'] as $d ) { $o .= 'Disallow: ' . $d . "\n"; }
    echo $o . "\nSitemap: https://" . $h . "/sitemap.xml\n";
    exit;
}
$f = __DIR__ . '/robots.txt';
$t = is_file( $f ) ? @file_get_contents( $f ) : false;
if ( ! is_string( $t ) || trim( $t ) === '' ) {
    /* the file is missing: a safe default that keeps private places out */
    $t = "User-agent: *\nAllow: /\n\nDisallow: /EtelGroup/admin.html\nDisallow: /EtelGroup/api/\nDisallow: /EtelId/wp-admin/\nDisallow: /EtelId/wp-json/\nDisallow: /Etel.Pay/wallet/api/\nDisallow: /EtelAi/api/\nDisallow: /EtelGebeya/api/\nDisallow: /EtelMadeya/api/\nDisallow: /Etel-Madeya/api/\nDisallow: /delivery/api/\n\nSitemap: https://etel.et/sitemap.xml\nSitemap: https://ethelmarket.com/EtelGebeya/sitemap.xml\n";
}
echo $t;
