<?php
/** E6: cart items grouped by shop, with the supplier note. ASCII only. */

if (!function_exists('eg_cart_shops')) {
    /** [seller_id => ['name' => shop, 'items' => [cart id => item + 'note']]] */
    function eg_cart_shops(array $cart): array
    {
        $drop = [];
        $ids = implode(',', array_map('intval', array_column($cart, 'id')));
        if ($ids !== '') {
            try {
                foreach ($GLOBALS['__db']->fetchAll("SELECT id, is_dropship, dropship_lead_days_min AS a, dropship_lead_days_max AS b FROM products WHERE id IN ($ids)") as $r) {
                    $r = (array)$r;
                    if (!empty($r['is_dropship'])) $drop[(int)$r['id']] = [(int)$r['a'], max((int)$r['a'], (int)$r['b'])];
                }
            } catch (\Throwable $_) {}
        }
        $out = [];
        foreach ($cart as $key => $item) {
            $sid = (int)($item['seller_id'] ?? 0);
            $note = '';
            if (isset($drop[(int)$item['id']])) {
                [$min, $max] = $drop[(int)$item['id']];
                $note = t('home.supplier') . ($min > 0 ? " \u{00B7} " . t('home.arrives', ['days' => $max > $min ? $min . '-' . $max : (string)$min]) : '');
            }
            $item['note'] = $note;
            $out[$sid]['name'] = html_entity_decode((string)($item['vendor'] ?? ''), ENT_QUOTES | ENT_HTML5, 'UTF-8');
            $out[$sid]['items'][$key] = $item;
        }
        return $out;
    }
}
