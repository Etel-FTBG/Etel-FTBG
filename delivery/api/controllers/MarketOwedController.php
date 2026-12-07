<?php
// What the Market owes Delivery (staff only). See api/lib/market_owed.php.
//   admin_market_owed_report  {}                        -> delivered Market jobs not yet repaid, with the total
//   admin_market_owed_settle  { up_to_id, reference? }  -> marks them repaid (viewing needs finance.view, changing needs finance.manage)
require_once __DIR__ . '/../lib/market_owed.php';

switch ($action) {

case 'admin_market_owed_report': {
    $pdo = db();
    require_admin($pdo, 'finance.view');
    ok(etel_market_owed_report($pdo));
    break;
}

case 'admin_market_owed_settle': {
    $pdo = db();
    require_admin($pdo, 'finance.manage');
    $r = etel_market_owed_settle($pdo, isset($body['up_to_id']) ? $body['up_to_id'] : 0, isset($body['reference']) ? $body['reference'] : '');
    if (empty($r['ok'])) fail($r['message'], 400);
    ok(array('settled' => $r['settled']));
    break;
}

}
