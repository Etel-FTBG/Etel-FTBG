<?php
// ETEL AI's door into EtelGebeya. LOOK ONLY: products that are really in stock, and the person's own orders.
// POST { company: "gebeya", tool, pass, args }. Key: ETELAI_PASS_KEY_GEBEYA in .env. ASCII only.
declare(strict_types=1);
require __DIR__ . '/config.php';
require __DIR__ . '/etelid_service_bridge.php';
require __DIR__ . '/ai_pass.php';
header('Cache-Control: no-store');

function aiSend(array $d, int $code = 200): never { ob_end_clean(); http_response_code($code); echo json_encode($d, JSON_UNESCAPED_UNICODE); exit; }
function aiOk(array $data): never { aiSend(['success' => true, 'data' => $data]); }
function aiNo(string $message, int $code): never { aiSend(['success' => false, 'message' => $message], $code); }

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') aiNo('Unknown request.', 405);
$body = json_decode((string) file_get_contents('php://input', false, null, 0, 8000), true);
if (!is_array($body)) $body = [];
$tool = isset($body['tool']) && is_string($body['tool']) ? $body['tool'] : '';
$args = isset($body['args']) && is_string($body['args']) ? $body['args'] : '';

try {
    $pdo = db();
    if (!$pdo) aiNo('EtelGebeya could not answer just now.', 500);
    $key = (string) ($_ENV['ETELAI_PASS_KEY_GEBEYA'] ?? getenv('ETELAI_PASS_KEY_GEBEYA') ?: '');
    $claims = egAiPass($pdo, 'gebeya', $key, $tool, $body['pass'] ?? '', $args);
    if (!$claims) aiNo('The request from ETEL AI was not accepted.', 401);
    if ($tool !== 'shop_search' && $tool !== 'shop_orders') aiNo('Unknown tool.', 404);

    // Who is this, as EtelID says right now.
    $r = eg_etelid_post('resolve', ['identifier' => (string) $claims['m']]);
    $m = is_array($r) && !empty($r['ok']) && !empty($r['member']) ? $r['member'] : null;
    if (!$m || ($m['etel_id'] ?? '') !== $claims['m']) aiNo('Could not check this EtelID right now. Please try again.', 401);
    if (($m['status'] ?? '') !== 'active') aiNo('This EtelID is not active.', 403);
    if (!empty($m['profile_limited'])) aiNo('Your EtelID is limited to Ride. Finish your profile to use EtelGebeya.', 403);
    $a = json_decode($args, true);
    if (!is_array($a)) $a = [];

    if ($tool === 'shop_search') {
        $q = trim(mb_substr(is_string($a['query'] ?? null) ? $a['query'] : '', 0, 60, 'UTF-8'));
        if (mb_strlen($q, 'UTF-8') < 2) aiNo('Say what you are looking for.', 400);
        $max = isset($a['max_price']) && is_numeric($a['max_price']) ? (float) $a['max_price'] : 0;
        // Every word must be in the name or the text. Only what is published AND in stock.
        $where = ["p.status IN ('published','publish','active')", 'p.stock_qty > 0']; $par = [];
        foreach (array_slice(preg_split('/\s+/u', $q, -1, PREG_SPLIT_NO_EMPTY), 0, 5) as $w) {
            $like = '%' . addcslashes($w, '%_\\') . '%';
            $where[] = '(p.name_en LIKE ? OR p.name_am LIKE ? OR p.description_en LIKE ? OR p.description_am LIKE ?)';
            array_push($par, $like, $like, $like, $like);
        }
        if ($max > 0) { $where[] = 'p.price <= ?'; $par[] = $max; }
        $s = $pdo->prepare('SELECT p.name_en, p.name_am, p.slug, p.price, p.stock_qty, s.store_name, s.city FROM ' . t('products') . ' p
            LEFT JOIN ' . t('sellers') . ' s ON s.id = p.seller_id WHERE ' . implode(' AND ', $where) . ' ORDER BY p.sales_count DESC, p.id LIMIT 5');
        $s->execute($par);
        aiOk(['products' => array_map(function ($p) {
            return ['name' => $p['name_en'], 'name_am' => (string) $p['name_am'], 'slug' => $p['slug'], 'price' => (float) $p['price'],
                'stock' => (int) $p['stock_qty'], 'shop' => (string) $p['store_name'], 'city' => (string) $p['city']];
        }, $s->fetchAll())]);
    }

    // shop_orders: the person's own, found by their EtelID phone (the same link the Market sign-in makes). No account is created here.
    $digits = substr((string) preg_replace('/\D+/', '', (string) ($m['phone'] ?? '')), -9);
    $orders = [];
    if (strlen($digits) === 9) {
        $s = $pdo->prepare('SELECT id FROM ' . t('users') . " WHERE REPLACE(REPLACE(phone, ' ', ''), '-', '') LIKE ?");
        $s->execute(['%' . $digits]);
        $ids = array_map('intval', array_column($s->fetchAll(), 'id'));
        if ($ids) {
            $in = implode(',', $ids);
            foreach ($pdo->query('SELECT id, order_ref, status, total_amount, created_at FROM ' . t('orders') . " WHERE user_id IN ($in) ORDER BY created_at DESC, id DESC LIMIT 3")->fetchAll() as $o) {
                $items = $pdo->prepare('SELECT product_name, quantity FROM ' . t('order_items') . ' WHERE order_id = ? ORDER BY id LIMIT 5');
                $items->execute([$o['id']]);
                $orders[] = ['code' => $o['order_ref'], 'status' => $o['status'], 'total' => (float) $o['total_amount'], 'date' => substr((string) $o['created_at'], 0, 10),
                    'items' => array_map(function ($i) { return ['name' => $i['product_name'], 'quantity' => (int) $i['quantity']]; }, $items->fetchAll())];
            }
        }
    }
    aiOk(['orders' => $orders]);
} catch (Throwable $e) {
    error_log('[ETEL AI] gebeya: ' . $e->getMessage());
    aiNo('EtelGebeya could not answer just now.', 500);
}
