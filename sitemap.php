<?php
/* sitemap.xml for the four short app names (ride / delivery / pay / gas .etel.et), made from short-hosts.php.
 * Only those four names get it (the rule in public_html/.htaccess is limited to them): etel.et keeps its own sitemap.xml.
 * A sitemap may list only addresses on its own name, so each name lists its own final pages. ASCII only. See docs/ETET_SITEMAPS.md. */
$h = isset( $_SERVER['HTTP_HOST'] ) ? strtolower( preg_replace( '/:\d+$/', '', (string) $_SERVER['HTTP_HOST'] ) ) : '';
$sh = is_file( __DIR__ . '/short-hosts.php' ) ? include __DIR__ . '/short-hosts.php' : array();
if ( ! is_array( $sh ) || ! isset( $sh[ $h ] ) || ! empty( $sh[ $h ]['private'] ) ) {
    header( 'HTTP/1.1 404 Not Found' ); header( 'Content-Type: text/plain; charset=utf-8' ); echo "Not found\n"; exit;
}
header( 'Content-Type: application/xml; charset=utf-8' );
header( 'Cache-Control: public, max-age=3600' );
header( 'X-Content-Type-Options: nosniff' );
echo '<?xml version="1.0" encoding="UTF-8"?>' . "\n" . '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' . "\n";
foreach ( $sh[ $h ]['pages'] as $i => $p ) {
    echo "  <url>\n    <loc>https://" . $h . htmlspecialchars( $p, ENT_QUOTES ) . "</loc>\n    <changefreq>weekly</changefreq>\n    <priority>" . ( $i === 0 ? '1.0' : '0.5' ) . "</priority>\n  </url>\n";
}
echo "</urlset>\n";
