<?php
/* One list for the four short app addresses (Phase 3 of the 4 Dec 2026 audit): what each name lists in its sitemap
 * and what it keeps out of search. Read by robots.php and sitemap.php. ASCII only. See docs/ETET_SITEMAPS.md. */
return array(
    'ride.etel.et' => array(
        'pages'    => array( '/' ),
        'disallow' => array( '/api/', '/delivery/api/', '/admin', '/driver/', '/courier/', '/uploads/', '/share' ),
    ),
    'delivery.etel.et' => array(
        /* the front address is a 302 to /customer, so the final page is listed, not / */
        'pages'    => array( '/customer', '/index', '/install', '/terms', '/privacy' ),
        'disallow' => array( '/api/', '/delivery/api/', '/admin', '/driver/', '/courier/', '/agent/', '/uploads/', '/tools/', '/tests/', '/docs/', '/investor/', '/claim', '/status', '/track', '/login' ),
    ),
    'pay.etel.et' => array(
        'pages'    => array( '/' ),
        'disallow' => array( '/api/', '/wallet/api/', '/Etel.Pay/wallet/api/', '/admin', '/diag', '/updater', '/backups/', '/Etel.Pay/wallet/backups/' ),
    ),
    'gas.etel.et' => array(
        'pages'    => array( '/' ),
        'disallow' => array( '/api/', '/Etel-Madeya/api/', '/admin', '/controller.php' ),
    ),
    /* sell.etel.et: "Sell on ETEL", the public page for restaurants and shops (delivery/sell.html). docs/ETET_SELL.md. */
    'sell.etel.et' => array(
        'pages'    => array( '/' ),
        'disallow' => array( '/api/', '/delivery/api/', '/admin', '/driver/', '/courier/', '/agent/', '/uploads/', '/login', '/apply', '/servicegiver' ),
    ),
    /* 20 Dec 2026: sign-in names for staff and apps. Nobody should find them in a search: robots.txt says Disallow: / and there is no sitemap.
     * docs/ETET_NAMES5.md. */
    'driver.etel.et' => array( 'private' => true, 'pages' => array(), 'disallow' => array( '/' ) ),
    'staff.etel.et'  => array( 'private' => true, 'pages' => array(), 'disallow' => array( '/' ) ),
    'agent.etel.et'  => array( 'private' => true, 'pages' => array(), 'disallow' => array( '/' ) ),
    'equb.etel.et'   => array( 'private' => true, 'pages' => array(), 'disallow' => array( '/' ) ),
    'admin.etel.et'  => array( 'private' => true, 'pages' => array(), 'disallow' => array( '/' ) ),
    /* shop.etel.et (the Market): robots.txt only. Its sitemap is the Market's own /sitemap.xml (EtelGebeya SeoController), so the .htaccess
     * sitemap rule does NOT include this name. docs/ETET_SHOP.md. */
    'shop.etel.et' => array(
        'pages'    => array( '/' ),
        'disallow' => array( '/api/', '/EtelGebeya/api/', '/admin', '/vendor-panel', '/account', '/cart', '/checkout', '/courier', '/payments/', '/login', '/register', '/install', '/geocode/', '/display-prefs' ),
    ),
);
