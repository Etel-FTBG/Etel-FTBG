<?php
// Console person card: the wiring (source checks). The look is checked by tests/ui_console_card.js.   php EtelId/tests/card_unit.php
$root = dirname( __DIR__ ); $src = function ( $f ) use ( $root ) { return file_get_contents( $root . '/' . $f ); };
$fail = 0;
$t = function ( $name, $got, $want ) use ( &$fail ) { if ( $got === $want ) { echo "  PASS  $name\n"; } else { echo "  FAIL  $name: got " . var_export( $got, true ) . ", wanted " . var_export( $want, true ) . "\n"; $fail++; } };
$tp = $src( 'templates/admin-console.php' ); $js = $src( 'public/js/etelid-console-card.js' );
$p = function ( $f ) use ( $tp ) { return strpos( $tp, 'etelid-console' . $f . '.js' ); };
$t( 'the card script loads after the inbox script and before the console script', $p( '-inbox' ) < $p( '-card' ) && $p( '-card' ) < $p( '' ), true );
$t( 'the console is given the sign-out address', strpos( $tp, "'logout' => home_url( '/logout/' )" ) !== false, true );
$t( 'the console is given the role, the demo flag and the Etel-ID', strpos( $tp, "'staff_role'" ) !== false && strpos( $tp, "'demo'" ) !== false && strpos( $tp, "'id'" ) !== false, true );
$t( 'the card replaces the plain name line in the side menu', strpos( $js, "document.querySelector('.ec-side-foot')" ) !== false, true );
$t( 'the card stays pinned at the bottom of a long menu', strpos( $js, 'position:sticky;bottom:0' ) !== false, true );
$t( 'the menu has My profile, Theme, Language and Sign out', preg_match_all( '/data-pc="(profile|theme|lang|out)"/', $js ) === 4, true );
$t( 'Theme uses the console theme button', strpos( $js, "getElementById('ec-theme')" ) !== false, true );
$t( 'Language uses the shared picker', strpos( $js, 'window.EtelLangs.open()' ) !== false, true );
$t( 'Escape is handled first so it closes only the card menu', strpos( $js, "}, true);" ) !== false && strpos( $js, 'e.stopPropagation()' ) !== false, true );
$t( 'the script is under 30KB', filesize( $root . '/public/js/etelid-console-card.js' ) < 30720, true );
echo $fail ? "FAILED: $fail\n" : "ALL PASS\n"; exit( $fail ? 1 : 0 );
