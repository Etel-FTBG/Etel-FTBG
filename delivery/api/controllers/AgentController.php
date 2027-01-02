<?php
// ETEL AI's door into Delivery and Ride. One action, "agent_call":
//   { company, tool, pass, args }   args is a JSON text; the pass (lib/ai_pass.php) signs it.
// The member is found from the pass only. Every tool then follows the app's own rules. ASCII only.

require_once __DIR__ . '/../lib/ai_pass.php';
require_once __DIR__ . '/../lib/ai_member.php';

$company = isset($body['company']) && is_string($body['company']) ? $body['company'] : '';
$tool    = isset($body['tool']) && is_string($body['tool']) ? $body['tool'] : '';
$args    = isset($body['args']) && is_string($body['args']) ? $body['args'] : '';

// company => tool => function
$tools = array(
    'ride' => array('ride_options' => 'etel_ai_ride_options', 'ride_price' => 'etel_ai_ride_price', 'ride_book' => 'etel_ai_ride_book',
        'ride_status' => 'etel_ai_ride_status', 'ride_share' => 'etel_ai_ride_share', 'ride_cancel' => 'etel_ai_ride_cancel'),
    'delivery' => array('find_items' => 'etel_ai_find_items', 'order_quote' => 'etel_ai_order_quote',
        'order_place' => 'etel_ai_order_place', 'order_status' => 'etel_ai_order_status'),
    'help' => array('help_send' => 'etel_ai_help_send'),
);

$pdo = db();
$claims = etel_ai_pass_check($pdo, $company, $tool, isset($body['pass']) ? (string) $body['pass'] : '', $args);
if (!isset($tools[$company][$tool])) fail('Unknown tool.', 404);
$u = etel_ai_member($pdo, (string) $claims['m'], $company);
$a = json_decode($args, true);
if (!is_array($a)) $a = array();
require_once __DIR__ . '/../lib/ai_' . $company . '.php';   // ride, delivery or help: checked above
$fn = $tools[$company][$tool];
ok($fn($pdo, $u, $a));
