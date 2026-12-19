<?php
// ETEL TRACK - copy this file to config.php on the server and fill it in.
// NEVER commit config.php (it holds the database password).

define('TRK_DRIVER', 'mysql');            // 'mysql' on cPanel ('sqlite' only for tests and demos)
define('TRK_DB_HOST', 'localhost');
define('TRK_DB_NAME', 'cpanelprefix_track');
define('TRK_DB_USER', 'cpanelprefix_track');
define('TRK_DB_PASS', 'CHANGE_ME');

// Used once, on setup.html, to create the tables and the first admin.
// Make it long and random (12+ characters). After setup, delete setup.html.
define('TRK_SETUP_KEY', 'CHANGE_ME_TO_A_LONG_RANDOM_TEXT');

// Seconds without a GPS point before a vehicle shows OFFLINE
define('TRK_OFFLINE_SEC', 300);

// Days of route history to keep. Older GPS points are deleted automatically (minimum 7).
define('TRK_KEEP_DAYS', 90);

// Sign in with EtelID (optional). A long random key (24+ characters) made for Etel Track ONLY.
// The same key goes into EtelID's wp-config.php (ETELID_SERVICE_KEYS), see SETUP.md. Leave empty to switch EtelID sign-in off.
define('TRK_ETELID_KEY', '');
