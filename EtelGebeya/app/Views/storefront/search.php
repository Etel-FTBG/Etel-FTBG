<?php
/**
 * Search results page.
 * Variables: $q (string), $products (Product[]), $locale, $page, $per, $total
 */
declare(strict_types=1);
use App\Core\View;
require_once __DIR__ . '/_product_card.php';

$locale = $locale ?? 'en';
$q      = trim($q ?? '');
$db     = $GLOBALS['__db'] ?? null;

// All categories for filter sidebar
$allCats = \App\Models\Category::topLevel();

// Extended search: count total if not set
if (!isset($total) && $db && $db->isConnected() && $q) {
    $like  = '%' . $q . '%';
    $total = (int)$db->fetchColumn(
        "SELECT COUNT(*) FROM products WHERE status='published' AND (name_en LIKE ? OR name_am LIKE ? OR description_en LIKE ?)",
        [$like, $like, $like]
    );
}
$total = (int)($total ?? count($products ?? []));
$totalPages = $total > 0 ? max(1, (int)ceil($total / ($per ?? 20))) : 1;

ob_start();
?>
<style>
.search-page { padding: 20px 0; }
.search-hero {
  background: linear-gradient(135deg,#0d0900 0%,#1c1208 40%,#2a1c0a 70%,#100c06 100%);
  border: 1px solid var(--border); border-radius: var(--r2);
  padding: 28px 24px; margin-bottom: 20px;
}
.search-hero-form { display: flex; gap: 10px; max-width: 640px; margin: 14px auto 0; }
.search-hero-form input {
  flex: 1; padding: 13px 18px; border: 1.5px solid var(--border); border-radius: var(--r);
  font-size: 14px; background: var(--card); color: var(--text); outline: none;
}
.search-hero-form input:focus { border-color: var(--g2); }
.search-hero-form button {
  padding: 13px 22px; background: var(--grad);
  color: #080604; border: none; border-radius: var(--r); font-weight: 800; cursor: pointer; font-size: 13.5px;
  display: inline-flex; align-items: center; gap: 6px;
}
.search-layout { display: grid; grid-template-columns: 220px 1fr; gap: 20px; }
@media(max-width:768px){ .search-layout { grid-template-columns: 1fr; } }
.search-sidebar { position: sticky; top: calc(var(--header-h) + 8px); }
.filter-card {
  position: relative; overflow: hidden;
  background: var(--card); border: 1px solid var(--border); border-radius: var(--r2);
  padding: 16px; margin-bottom: 12px;
}
.filter-card::before {
  content: ''; position: absolute; top: 0; left: 0; right: 0; height: 2px;
  background: linear-gradient(90deg, transparent, var(--g2), transparent);
}
.filter-title {
  display: flex; align-items: center; gap: 7px;
  font-weight: 700; color: var(--text); margin-bottom: 10px; font-size: 12.5px;
  text-transform: uppercase; letter-spacing: .8px;
}
.filter-title i { color: var(--g2); font-size: 13px; }
.cat-filter-link {
  --cat-a: var(--g2);
  display: flex; align-items: center; gap: 9px; padding: 8px 9px; border-radius: 9px;
  font-size: 12.5px; text-decoration: none; color: var(--text2);
  transition: background .18s, color .18s, transform .18s;
}
.cat-filter-link i { font-size: 13px; width: 16px; text-align: center; color: var(--cat-a); flex-shrink: 0; transition: color .18s; opacity: .8; }
.cat-filter-link:hover { background: rgba(212,175,55,.08); color: var(--g1); transform: translateX(2px); }
.cat-filter-link:hover i { opacity: 1; }
.cat-filter-link:focus-visible { outline: 2px solid var(--g2); outline-offset: -2px; }
.cat-filter-link.active { background: rgba(212,175,55,.1); color: var(--g1); font-weight: 700; }
.cat-filter-link.active i { color: var(--g1); opacity: 1; }
.cat-filter-more {
  display: flex; align-items: center; gap: 6px; width: 100%; margin-top: 4px; padding: 7px 9px;
  background: none; border: none; border-top: 1px dashed var(--border);
  font-size: 11.5px; font-weight: 700; color: var(--g3); cursor: pointer; transition: color .18s;
}
.cat-filter-more:hover { color: var(--g1); }
.cat-filter-more i { font-size: 10px; transition: transform .2s; }
.cat-filter-more[aria-expanded="true"] i { transform: rotate(180deg); }
.cat-filter-extra[hidden] { display: none; }
.chip-row { display: flex; flex-wrap: wrap; gap: 7px; }
.filter-chip {
  position: relative; font-size: 12px; font-weight: 600; color: var(--text2);
  padding: 7px 13px; border-radius: 20px; border: 1.5px solid var(--border);
  cursor: pointer; transition: all .18s; user-select: none;
}
.filter-chip:hover { border-color: var(--g3); color: var(--text); }
.filter-chip input { position: absolute; opacity: 0; pointer-events: none; }
.filter-chip input:checked + span { color: #080604; }
.filter-chip:has(input:checked) { background: var(--grad); border-color: transparent; color: #080604; box-shadow: 0 4px 14px -6px rgba(212,175,55,.5); }
.filter-chip input:focus-visible ~ * { outline: 2px solid var(--g2); }
.sort-bar { display: flex; align-items: center; justify-content: space-between; margin-bottom: 16px; flex-wrap: wrap; gap: 10px; }
.sort-bar select { background: var(--card); border: 1.5px solid var(--border); border-radius: 8px; padding: 8px 12px; font-size: 12.5px; color: var(--text); outline: none; }
.results-count { font-size: 12.5px; color: var(--text2); }
.results-count strong { color: var(--text); }
.highlight { background: rgba(212,175,55,.15); color: var(--g1); padding: 0 3px; border-radius: 3px; }
.no-results { text-align: center; padding: 60px 20px; color: var(--text3); }
.pag-row { display: flex; justify-content: center; gap: 8px; margin-top: 24px; flex-wrap: wrap; }
.pag-a { display: inline-flex; align-items: center; justify-content: center; min-width: 40px; height: 40px; padding: 0 6px; border-radius: 10px; border: 1.5px solid var(--border); background: var(--card); color: var(--text2); text-decoration: none; font-size: 13px; font-weight: 600; transition: all .15s; }
.pag-a:hover, .pag-a.active { background: var(--grad); color: #080604; border-color: transparent; }
</style>

<div class="search-page">
  <!-- Search Hero -->
  <div class="search-hero">
    <h2 style="text-align:center;font-size:1.4rem;font-weight:800;color:var(--text)">
      <?= $q ? t('storefront.search.results_for_em', ['q' => e($q)]) : e(t('storefront.search.hero_title')) ?>
    </h2>
    <div class="search-hero-form">
      <form action="<?= View::url('/search') ?>" method="GET" style="display:flex;gap:.75rem;width:100%">
        <input type="search" name="q" value="<?= htmlspecialchars($q, ENT_QUOTES) ?>" placeholder="<?= t('site.search.placeholder') ?>" autofocus>
        <button type="submit"><i class="bi bi-search"></i> <?= e(t('storefront.search.search_button')) ?></button>
      </form>
    </div>
  </div>

  <div class="search-layout">
    <!-- Filters -->
    <aside class="search-sidebar">
      <div class="filter-card">
        <div class="filter-title"><i class="bi bi-folder2"></i> <?= e(t('storefront.search.categories')) ?></div>
        <a href="<?= View::url('/search?q='.urlencode($q)) ?>" class="cat-filter-link active"><i class="bi bi-grid-3x3-gap"></i> <?= e(t('storefront.search.all_categories')) ?></a>
        <?php $catShowFirst = 8; foreach ($allCats as $i => $cat): [$ca] = eg_cat_color($cat->id); ?>
          <a href="<?= View::url('/category/'.$cat->slug) ?>" class="cat-filter-link<?= $i >= $catShowFirst ? ' cat-filter-extra' : '' ?>"
             style="--cat-a:<?= $ca ?>" <?= $i >= $catShowFirst ? 'hidden' : '' ?>>
            <i class="bi <?= eg_cat_icon($cat->nameEn) ?>"></i>
            <?= e(html_entity_decode($cat->name($locale), ENT_QUOTES | ENT_HTML5, 'UTF-8')) ?>
          </a>
        <?php endforeach; ?>
        <?php if (count($allCats) > $catShowFirst): ?>
          <button type="button" class="cat-filter-more" aria-expanded="false" onclick="egToggleCats(this)">
            <span><?= e(t('storefront.search.show_n_more', ['n' => count($allCats) - $catShowFirst])) ?></span> <i class="bi bi-chevron-down"></i>
          </button>
        <?php endif; ?>
      </div>

      <div class="filter-card">
        <div class="filter-title"><i class="bi bi-cash-stack"></i> <?= e(t('category.price_range')) ?></div>
        <div class="chip-row">
          <?php foreach ([[t('storefront.search.filter_all'),''],[t('category.under_br', ['n'=>500]),'0-500'],['Br 500-2,000','500-2000'],['Br 2,000-10,000','2000-10000'],['Br 10,000+','10000+']] as [$label,$val]): ?>
            <label class="filter-chip">
              <input type="radio" name="price" value="<?= $val ?>" <?= (($_GET['price']??'')===$val||(empty($_GET['price'])&&$val==='')?'checked':'') ?>>
              <span><?= e($label) ?></span>
            </label>
          <?php endforeach; ?>
        </div>
      </div>

      <div class="filter-card">
        <div class="filter-title"><i class="bi bi-star-fill"></i> <?= e(t('category.rating')) ?></div>
        <div class="chip-row">
          <?php foreach ([[t('category.any_rating'),''],['4&#9733; '.t('storefront.search.and_up'),'4'],['3&#9733; '.t('storefront.search.and_up'),'3']] as [$label,$val]): ?>
            <label class="filter-chip">
              <input type="radio" name="rating" value="<?= $val ?>" <?= (($_GET['rating']??'')===$val?'checked':'') ?>>
              <span><?= $label ?></span>
            </label>
          <?php endforeach; ?>
        </div>
      </div>
    </aside>

    <!-- Results -->
    <div>
      <div class="sort-bar">
        <div class="results-count">
          <?php if ($q): ?>
            <strong><?= number_format($total) ?></strong> <?= e(t('storefront.search.results_for_plain')) ?> <span class="highlight"><?= htmlspecialchars($q, ENT_QUOTES) ?></span>
          <?php else: ?>
            <?= e(t('storefront.search.browse_all_prefix')) ?> <strong><?= number_format($total) ?></strong> <?= e(t('storefront.search.products_suffix')) ?>
          <?php endif; ?>
        </div>
        <div style="display:flex;align-items:center;gap:.5rem;">
          <span style="font-size:.8rem;color:var(--text2)"><?= e(t('category.sort_label')) ?></span>
          <select onchange="applySort(this.value)">
            <option value="relevant" <?= ($_GET['sort']??'')==='relevant'?'selected':'' ?>><?= e(t('storefront.search.sort_relevant')) ?></option>
            <option value="newest" <?= ($_GET['sort']??'')==='newest'?'selected':'' ?>><?= e(t('storefront.search.sort_newest')) ?></option>
            <option value="price_asc" <?= ($_GET['sort']??'')==='price_asc'?'selected':'' ?>><?= e(t('category.sort_price_asc')) ?></option>
            <option value="price_desc" <?= ($_GET['sort']??'')==='price_desc'?'selected':'' ?>><?= e(t('category.sort_price_desc')) ?></option>
            <option value="rating" <?= ($_GET['sort']??'')==='rating'?'selected':'' ?>><?= e(t('category.sort_rating')) ?></option>
            <option value="popular" <?= ($_GET['sort']??'')==='popular'?'selected':'' ?>><?= e(t('storefront.search.sort_most_sold')) ?></option>
          </select>
        </div>
      </div>

      <?php if (empty($products)): ?>
        <div class="no-results">
          <div style="font-size:4rem;margin-bottom:1rem;color:var(--g2);opacity:.5"><i class="bi bi-search"></i></div>
          <h3 style="color:var(--text)"><?= htmlspecialchars($q !== '' ? t('search.no_results', ['q' => $q]) : t('common.no_results'), ENT_QUOTES) ?></h3>
          <p style="margin-top:.5rem;margin-bottom:1.5rem"><?= e(t('storefront.search.try_different_keywords')) ?></p>
          <div style="display:flex;gap:1rem;justify-content:center;flex-wrap:wrap">
            <?php foreach (array_slice($allCats,0,4) as $cat): ?>
              <a href="<?= View::url('/category/'.$cat->slug) ?>" style="padding:.5rem 1.1rem;border-radius:20px;border:1.5px solid var(--border);color:var(--g1);text-decoration:none;font-size:.85rem;background:var(--card)">
                <?= e(html_entity_decode($cat->name($locale), ENT_QUOTES | ENT_HTML5, 'UTF-8')) ?>
              </a>
            <?php endforeach; ?>
          </div>
        </div>
      <?php else: ?>
        <div class="eg-product-grid">
          <?php foreach ($products as $p): ?>
            <?= product_card($p, $locale) ?>
          <?php endforeach; ?>
        </div>

        <!-- Pagination -->
        <?php if ($totalPages > 1): ?>
        <div class="pag-row">
          <?php if ($page > 1): ?>
            <a href="?<?= http_build_query(array_merge($_GET,['page'=>$page-1])) ?>" class="pag-a"><i class="bi bi-chevron-left"></i></a>
          <?php endif; ?>
          <?php
            $from = max(1,$page-2); $to = min($totalPages,$page+2);
            for ($p2=$from;$p2<=$to;$p2++):
          ?>
            <a href="?<?= http_build_query(array_merge($_GET,['page'=>$p2])) ?>" class="pag-a <?= $p2===$page?'active':'' ?>"><?= $p2 ?></a>
          <?php endfor; ?>
          <?php if ($page < $totalPages): ?>
            <a href="?<?= http_build_query(array_merge($_GET,['page'=>$page+1])) ?>" class="pag-a"><i class="bi bi-chevron-right"></i></a>
          <?php endif; ?>
        </div>
        <?php endif; ?>
      <?php endif; ?>
    </div>
  </div>
</div>

<script>
const SEARCH_I18N = <?= json_encode([
    'show_n_more' => t('storefront.search.show_n_more', ['n' => '%n']),
    'show_less'   => t('storefront.search.show_less'),
]) ?>;
function egToggleCats(btn) {
  const card = btn.closest('.filter-card');
  const expanded = btn.getAttribute('aria-expanded') === 'true';
  card.querySelectorAll('.cat-filter-extra').forEach(a => { a.hidden = expanded; });
  btn.setAttribute('aria-expanded', String(!expanded));
  btn.querySelector('span').textContent = expanded
    ? SEARCH_I18N.show_n_more.replace('%n', card.querySelectorAll('.cat-filter-extra').length)
    : SEARCH_I18N.show_less;
}
(function(){
  const input   = document.querySelector('.search-hero-form input[name=q]');
  const grid    = document.querySelector('.search-layout > div');   // results column
  const sidebar = document.querySelector('.search-sidebar');
  let timer = null;
  let lastQ = input ? input.value.trim() : '';

  function buildUrl(q) {
    const u = new URL(location.href);
    if (q) u.searchParams.set('q', q); else u.searchParams.delete('q');
    u.searchParams.delete('page');
    return u.toString();
  }

  function setLoading(on) {
    if (grid) grid.style.opacity = on ? '.4' : '1';
  }

  async function liveSearch(q) {
    setLoading(true);
    try {
      const res  = await fetch(buildUrl(q), {headers:{'X-Requested-With':'XMLHttpRequest'}});
      const html = await res.text();
      const doc  = new DOMParser().parseFromString(html, 'text/html');

      // Swap results column
      const newGrid = doc.querySelector('.search-layout > div');
      if (newGrid && grid) grid.innerHTML = newGrid.innerHTML;

      // Swap sidebar category list
      const newSide = doc.querySelector('.search-sidebar');
      if (newSide && sidebar) sidebar.innerHTML = newSide.innerHTML;

      // Update page title & URL without reload
      history.replaceState(null, '', buildUrl(q));
    } catch(e) { /* network error -- leave existing results */ }
    setLoading(false);
  }

  if (input) {
    // Suppress form submit -- let live search handle it
    input.closest('form')?.addEventListener('submit', e => {
      e.preventDefault();
      clearTimeout(timer);
      liveSearch(input.value.trim());
    });

    input.addEventListener('input', () => {
      const q = input.value.trim();
      if (q === lastQ) return;
      lastQ = q;
      clearTimeout(timer);
      // Immediate trigger for clear, debounce 380ms for typing
      timer = setTimeout(() => liveSearch(q), q.length === 0 ? 0 : 380);
    });
  }

  function applySort(val) {
    const url = new URL(location.href);
    url.searchParams.set('sort', val);
    url.searchParams.delete('page');
    location.href = url.toString();
  }
  window.applySort = applySort;

  document.querySelectorAll('input[name=price],input[name=rating]').forEach(inp => {
    inp.addEventListener('change', () => {
      const url = new URL(location.href);
      ['price','rating'].forEach(n => {
        const v = document.querySelector(`input[name=${n}]:checked`)?.value;
        if (v) url.searchParams.set(n, v); else url.searchParams.delete(n);
      });
      url.searchParams.delete('page');
      location.href = url.toString();
    });
  });
})();
</script>
<?php
$__content = ob_get_clean();
echo \App\Core\View::capture('_layouts/public', [
    '__content' => $__content,
    'pageTitle'  => $q ? t('storefront.search.search_title_prefix') . ": $q" : t('storefront.search.browse_products'),
    'locale'     => $locale,
]);
