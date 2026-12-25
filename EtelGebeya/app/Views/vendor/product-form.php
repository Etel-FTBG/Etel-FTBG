<?php
use App\Core\View;
require __DIR__.'/_layout.php';

$isEdit = !empty($product);
$p      = $product ?? [];
$imgs   = $productImages ?? [];

// Existing image URLs
$imgUrls = array_column($imgs, 'path');

ob_start();
?>
<style>
/* PRODUCT FORM */
.pf-grid{display:grid;grid-template-columns:1fr 340px;gap:1.5rem;align-items:start}
.pf-section{background:var(--dark-card);border:1.5px solid var(--dark-border);border-radius:20px;overflow:hidden;margin-bottom:1.25rem}
.pf-section-head{display:flex;align-items:center;gap:.75rem;padding:1.1rem 1.4rem;border-bottom:1px solid rgba(255,255,255,.07);background:rgba(255,255,255,.02)}
.pf-section-icon{width:34px;height:34px;border-radius:10px;display:flex;align-items:center;justify-content:center;font-size:1rem;flex-shrink:0}
.pf-section-title{font-size:.95rem;font-weight:800;color:#fff}
.pf-section-sub{font-size:.75rem;color:var(--dark-muted);margin-top:.1rem}
.pf-body{padding:1.4rem}

/* Form controls */
.fg{margin-bottom:1.1rem}
.fg label{display:block;font-size:.78rem;font-weight:700;color:var(--dark-muted);margin-bottom:.45rem;text-transform:uppercase;letter-spacing:.05em}
.fg label span{color:#ef4444;margin-left:.2rem}
.fg input,.fg select,.fg textarea{width:100%;padding:.7rem 1rem;background:rgba(255,255,255,.05);border:1.5px solid rgba(255,255,255,.08);border-radius:12px;color:#f0f0f0;font-size:.9rem;font-family:'Outfit',sans-serif;outline:none;transition:border-color .2s,box-shadow .2s;box-sizing:border-box}
.fg input:focus,.fg select:focus,.fg textarea:focus{border-color:var(--gold);box-shadow:0 0 0 3px rgba(212,175,55,.12)}
.fg textarea{resize:vertical;min-height:110px;line-height:1.6}
.fg select option{background:#111128}
.fg .hint{font-size:.74rem;color:var(--dark-muted);margin-top:.35rem}
.fg-row{display:grid;gap:1rem}
.fg-row.col2{grid-template-columns:1fr 1fr}
.fg-row.col3{grid-template-columns:1fr 1fr 1fr}

/* Image uploader */
.img-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:.75rem;margin-bottom:.75rem}
.img-slot{position:relative;aspect-ratio:1;border:2px dashed rgba(255,255,255,.12);border-radius:14px;overflow:hidden;cursor:pointer;transition:border-color .2s,background .2s;background:rgba(255,255,255,.03)}
.img-slot:hover{border-color:var(--gold);background:rgba(212,175,55,.05)}
.img-slot.primary{border-color:var(--gold);border-style:solid;grid-column:1/3;grid-row:1/3;aspect-ratio:unset;min-height:180px}
.img-slot.has-image{border-style:solid;border-color:rgba(212,175,55,.35)}
.img-slot img{width:100%;height:100%;object-fit:cover;display:block}
.img-slot-overlay{position:absolute;inset:0;background:rgba(0,0,0,.55);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.35rem;color:#fff;font-size:.78rem;font-weight:600;opacity:0;transition:opacity .2s}
.img-slot:hover .img-slot-overlay,.img-slot.has-image .img-slot-overlay{opacity:1}
.img-slot-add{display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;min-height:70px;color:var(--dark-muted);gap:.4rem;font-size:.75rem;font-weight:600}
.img-slot-add i{font-size:1.4rem;color:rgba(212,175,55,.5)}
.img-url-input{margin-top:.5rem;font-size:.8rem;padding:.5rem .75rem;border-radius:8px}
.primary-badge{position:absolute;top:.5rem;left:.5rem;background:var(--gold);color:#1a1a2e;font-size:.65rem;font-weight:800;padding:.2rem .5rem;border-radius:6px;text-transform:uppercase;letter-spacing:.05em}

/* Price display */
.price-preview{display:flex;align-items:baseline;gap:.75rem;padding:.75rem 1rem;background:rgba(212,175,55,.06);border:1px solid rgba(212,175,55,.18);border-radius:12px;margin-top:.75rem}
.price-main{font-size:1.4rem;font-weight:900;color:var(--gold)}
.price-compare{font-size:1rem;color:var(--dark-muted);text-decoration:line-through}
.price-discount{background:rgba(46,204,113,.12);color:#2ecc71;font-size:.75rem;font-weight:800;padding:.2rem .5rem;border-radius:6px}

/* Stock indicator */
.stock-bar{height:4px;background:rgba(255,255,255,.08);border-radius:99px;margin-top:.5rem;overflow:hidden}
.stock-fill{height:100%;border-radius:99px;background:linear-gradient(90deg,#2ecc71,#1abc9c);transition:width .5s}
.stock-fill.low{background:linear-gradient(90deg,#e74c3c,#c0392b)}
.stock-fill.medium{background:linear-gradient(90deg,#f39c12,#e67e22)}

/* Tag input */
.tags-wrap{display:flex;flex-wrap:wrap;gap:.4rem;padding:.5rem;border:1.5px solid rgba(255,255,255,.08);border-radius:12px;background:rgba(255,255,255,.05);min-height:44px;cursor:text}
.tags-wrap:focus-within{border-color:var(--gold);box-shadow:0 0 0 3px rgba(212,175,55,.12)}
.tag-chip{display:inline-flex;align-items:center;gap:.25rem;background:rgba(212,175,55,.15);border:1px solid rgba(212,175,55,.3);color:var(--gold);font-size:.78rem;font-weight:700;padding:.18rem .55rem;border-radius:6px}
.tag-chip button{background:none;border:none;color:var(--gold);cursor:pointer;padding:0;line-height:1;font-size:.85rem}
.tag-input-inner{border:none;outline:none;background:transparent;color:#f0f0f0;font-size:.88rem;font-family:'Outfit',sans-serif;min-width:80px;flex:1}

/* Publish sidebar */
.pub-card{background:var(--dark-card);border:1.5px solid var(--dark-border);border-radius:20px;overflow:hidden;margin-bottom:1.1rem}
.pub-head{padding:.9rem 1.2rem;border-bottom:1px solid rgba(255,255,255,.07);font-size:.88rem;font-weight:800;color:#fff;display:flex;align-items:center;gap:.5rem}
.pub-body{padding:1.1rem 1.2rem}
.pub-row{display:flex;align-items:center;justify-content:space-between;padding:.55rem 0;border-bottom:1px solid rgba(255,255,255,.04)}
.pub-row:last-child{border-bottom:none}
.pub-label{font-size:.8rem;color:var(--dark-muted);font-weight:600}
.pub-value{font-size:.85rem;color:#f0f0f0;font-weight:700}

/* Toggle switch */
.toggle-wrap{display:flex;align-items:center;gap:.75rem;padding:.6rem 0}
.toggle{position:relative;width:42px;height:24px;flex-shrink:0}
.toggle input{opacity:0;width:0;height:0;position:absolute}
.toggle-slider{position:absolute;inset:0;background:rgba(255,255,255,.1);border-radius:12px;cursor:pointer;transition:background .2s}
.toggle-slider::before{content:'';position:absolute;left:3px;top:3px;width:18px;height:18px;background:#fff;border-radius:50%;transition:transform .2s}
.toggle input:checked~.toggle-slider{background:linear-gradient(135deg,var(--gold),var(--gold-lt))}
.toggle input:checked~.toggle-slider::before{transform:translateX(18px)}
.toggle-label{font-size:.85rem;color:var(--dark-text);font-weight:600}

/* Submit zone */
.submit-zone{display:flex;gap:.75rem;flex-direction:column}
.btn-publish{width:100%;padding:.85rem;background:linear-gradient(135deg,#FFE066,#D4AF37,#B8902E);color:#080604;font-weight:900;font-size:1rem;border:none;border-radius:14px;cursor:pointer;transition:all .2s;display:flex;align-items:center;justify-content:center;gap:.5rem;box-shadow:0 8px 24px -6px rgba(212,175,55,.5)}
.btn-publish:hover{transform:translateY(-2px);box-shadow:0 14px 30px -8px rgba(212,175,55,.6)}
.btn-draft{width:100%;padding:.7rem;background:rgba(255,255,255,.05);color:var(--dark-muted);font-weight:700;font-size:.88rem;border:1.5px solid rgba(255,255,255,.08);border-radius:12px;cursor:pointer;transition:all .2s}
.btn-draft:hover{background:rgba(255,255,255,.09);color:var(--dark-text)}

/* Flash */
.flash-box{padding:.85rem 1.1rem;border-radius:12px;margin-bottom:1.25rem;border:1.5px solid;font-size:.88rem;display:flex;align-items:center;gap:.5rem}
.flash-error{background:rgba(231,76,60,.1);border-color:rgba(231,76,60,.3);color:#e74c3c}
.flash-success{background:rgba(46,204,113,.1);border-color:rgba(46,204,113,.3);color:#2ecc71}

/* Section nav */
.pf-nav{display:flex;gap:.5rem;margin-bottom:1.25rem;overflow-x:auto;padding-bottom:.25rem}
.pf-nav a{display:inline-flex;align-items:center;gap:.4rem;padding:.45rem .9rem;border-radius:20px;font-size:.8rem;font-weight:700;color:var(--dark-muted);border:1.5px solid transparent;text-decoration:none;white-space:nowrap;transition:all .2s}
.pf-nav a.active,.pf-nav a:hover{color:var(--gold);border-color:rgba(212,175,55,.3);background:rgba(212,175,55,.08)}
</style>

<!-- Page header -->
<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:1.5rem">
  <div>
    <h1 style="font-size:1.5rem;font-weight:900;color:#fff;margin:0"><?= $isEdit ? e(t('vendor.pf.edit_title')) : e(t('vendor.pf.add_title')) ?></h1>
    <p style="color:var(--dark-muted);font-size:.85rem;margin:.25rem 0 0"><?= $isEdit ? e(html_entity_decode($p['name_en']??'',ENT_QUOTES,'UTF-8')) : e(t('vendor.pf.add_subtitle')) ?></p>
  </div>
  <a href="<?= View::url('/vendor-panel/products') ?>" class="btn btn-dark btn-sm"><i class="bi bi-arrow-left"></i> <?= e(t('vendor.pf.back')) ?></a>
</div>

<?php if (!empty($flash)): ?>
  <div class="flash-box flash-<?= $flash['type']==='error'?'error':'success' ?>">
    <i class="bi bi-<?= $flash['type']==='error'?'exclamation-circle':'check-circle' ?>"></i>
    <?= e($flash['msg']) ?>
  </div>
<?php endif; ?>

<form method="POST" action="<?= View::url('/vendor-panel/products/save') ?>" enctype="multipart/form-data" id="pf">
<?= csrf() ?>
<input type="hidden" name="id" value="<?= (int)($p['id'] ?? 0) ?>">

<div class="pf-grid">

  <!-- LEFT COLUMN -->
  <div>

    <!-- MEDIA -->
    <div class="pf-section">
      <div class="pf-section-head">
        <div class="pf-section-icon icon-gold"><i class="bi bi-images"></i></div>
        <div>
          <div class="pf-section-title"><?= e(t('vendor.pf.media_title')) ?></div>
          <div class="pf-section-sub"><?= e(t('vendor.pf.media_sub')) ?></div>
        </div>
      </div>
      <div class="pf-body">
        <div class="img-grid" id="imgGrid">
          <?php for ($slot = 0; $slot < 6; $slot++): ?>
            <?php $existing = $imgUrls[$slot] ?? ''; ?>
            <div class="img-slot<?= $slot===0?' primary':'' ?><?= $existing?' has-image':'' ?>" id="slot<?= $slot ?>" onclick="document.getElementById('urlInput<?= $slot ?>').focus()">
              <?php if ($slot===0): ?><div class="primary-badge"><i class="bi bi-star-fill"></i> <?= e(t('vendor.pf.primary_badge')) ?></div><?php endif; ?>
              <?php if ($existing): ?>
                <img src="<?= e($existing) ?>" id="preview<?= $slot ?>" alt="">
              <?php else: ?>
                <div class="img-slot-add" id="slotAdd<?= $slot ?>">
                  <i class="bi bi-<?= $slot===0?'cloud-upload':'plus-lg' ?>"></i>
                  <span><?= $slot===0 ? e(t('vendor.pf.main_photo')) : e(t('vendor.pf.add_photo')) ?></span>
                </div>
                <img src="" id="preview<?= $slot ?>" alt="" style="display:none;width:100%;height:100%;object-fit:cover">
              <?php endif; ?>
              <div class="img-slot-overlay">
                <?php if ($existing): ?>
                  <i class="bi bi-pencil" style="font-size:1.2rem"></i>
                  <span><?= e(t('vendor.pf.change')) ?></span>
                <?php else: ?>
                  <span><?= e(t('vendor.pf.enter_url_below')) ?></span>
                <?php endif; ?>
              </div>
            </div>
          <?php endfor; ?>
        </div>
        <!-- Per-slot: file + URL -->
        <?php for ($slot = 0; $slot < 6; $slot++): ?>
          <div style="margin-bottom:.6rem;background:rgba(255,255,255,.025);border:1px solid rgba(255,255,255,.06);border-radius:10px;padding:.55rem .75rem">
            <div style="display:flex;align-items:center;gap:.5rem;margin-bottom:.4rem">
              <span style="font-size:.7rem;color:var(--gold);font-weight:800;min-width:18px"><?= $slot===0?'<i class="bi bi-star-fill"></i>':$slot+1 ?></span>
              <span style="font-size:.72rem;color:var(--dark-muted);font-weight:600"><?= $slot===0 ? e(t('vendor.pf.primary_image')) : e(t('vendor.pf.gallery_n', ['n' => $slot+1])) ?></span>
            </div>
            <div style="display:flex;gap:.5rem;align-items:center">
              <!-- File browse -->
              <label style="flex-shrink:0;display:inline-flex;align-items:center;gap:.35rem;padding:.42rem .75rem;background:rgba(212,175,55,.1);border:1.5px solid rgba(212,175,55,.25);border-radius:8px;color:var(--gold);font-size:.75rem;font-weight:700;cursor:pointer;white-space:nowrap">
                <i class="bi bi-folder2-open"></i> <?= e(t('vendor.pf.browse')) ?>
                <input type="file" name="file_<?= $slot ?>" accept="image/jpeg,image/png,image/webp,image/gif"
                       style="display:none" onchange="previewFromFile(<?= $slot ?>, this)">
              </label>
              <span style="font-size:.7rem;color:var(--dark-muted)"><?= e(t('vendor.pf.or')) ?></span>
              <!-- URL paste -->
              <input type="url" name="path_<?= $slot ?>" id="urlInput<?= $slot ?>"
                     placeholder="<?= e(t('vendor.pf.paste_image_url')) ?>"
                     value="<?= e($imgUrls[$slot] ?? '') ?>"
                     style="flex:1;padding:.42rem .75rem;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.07);border-radius:8px;color:#f0f0f0;font-size:.8rem;font-family:'Outfit',sans-serif;outline:none;min-width:0"
                     oninput="previewFromUrl(<?= $slot ?>, this.value)">
            </div>
          </div>
        <?php endfor; ?>
        <p style="font-size:.73rem;color:var(--dark-muted);margin-top:.25rem"><i class="bi bi-info-circle"></i> <?= e(t('vendor.pf.upload_help')) ?></p>
      </div>
    </div>

    <!-- PRODUCT INFORMATION -->
    <div class="pf-section">
      <div class="pf-section-head">
        <div class="pf-section-icon icon-blue"><i class="bi bi-card-text"></i></div>
        <div>
          <div class="pf-section-title"><?= e(t('vendor.pf.info_title')) ?></div>
          <div class="pf-section-sub"><?= e(t('vendor.pf.info_sub')) ?></div>
        </div>
      </div>
      <div class="pf-body">
        <div class="fg-row col2">
          <div class="fg">
            <label><?= e(t('vendor.pf.name_en_label')) ?><span>*</span></label>
            <input type="text" name="name_en" required
                   value="<?= e(html_entity_decode($p['name_en']??'',ENT_QUOTES,'UTF-8')) ?>"
                   placeholder="<?= e(t('vendor.pf.name_en_placeholder')) ?>"
                   id="nameEnInput" oninput="updateSlugPreview(this.value)">
          </div>
          <div class="fg">
            <label><?= e(t('vendor.pf.name_am_label')) ?> <span style="text-transform:none;letter-spacing:0;font-weight:500"><?= e(t('vendor.pf.optional')) ?></span></label>
            <input type="text" name="name_am"
                   value="<?= e(html_entity_decode($p['name_am']??'',ENT_QUOTES,'UTF-8')) ?>"
                   placeholder="<?= e(t('vendor.pf.name_am_placeholder')) ?>">
          </div>
        </div>
        <div class="fg-row col2">
          <div class="fg">
            <label><?= e(t('vendor.pf.sku_label')) ?></label>
            <input type="text" name="sku" value="<?= e($p['sku']??'') ?>" placeholder="EG-001">
            <div class="hint"><?= e(t('vendor.pf.sku_hint')) ?></div>
          </div>
          <div class="fg">
            <label><?= e(t('vendor.pf.slug_label')) ?></label>
            <input type="text" id="slugPreview" readonly
                   value="<?= e($p['slug']??'') ?>"
                   style="opacity:.55;cursor:default">
            <div class="hint"><?= e(t('vendor.pf.slug_hint')) ?></div>
          </div>
        </div>
        <div class="fg">
          <label><?= e(t('vendor.pf.desc_en_label')) ?></label>
          <textarea name="description_en" rows="5" placeholder="<?= e(t('vendor.pf.desc_en_placeholder')) ?>"><?= e(html_entity_decode($p['description_en']??'',ENT_QUOTES,'UTF-8')) ?></textarea>
        </div>
        <div class="fg">
          <label><?= e(t('vendor.pf.desc_am_label')) ?> <span style="text-transform:none;letter-spacing:0;font-weight:500"><?= e(t('vendor.pf.optional')) ?></span></label>
          <textarea name="description_am" rows="4" placeholder="<?= e(t('vendor.pf.desc_am_placeholder')) ?>"><?= e(html_entity_decode($p['description_am']??'',ENT_QUOTES,'UTF-8')) ?></textarea>
        </div>
      </div>
    </div>

    <!-- PRICING -->
    <div class="pf-section">
      <div class="pf-section-head">
        <div class="pf-section-icon icon-green"><i class="bi bi-currency-exchange"></i></div>
        <div>
          <div class="pf-section-title"><?= e(t('vendor.pf.pricing_title')) ?></div>
          <div class="pf-section-sub"><?= e(t('vendor.pf.pricing_sub')) ?></div>
        </div>
      </div>
      <div class="pf-body">
        <div class="fg-row col2">
          <div class="fg">
            <label><?= e(t('vendor.pf.sale_price_label')) ?><span>*</span></label>
            <input type="number" name="price" required min="0" step="0.01"
                   id="priceInput"
                   value="<?= (float)($p['price']??0) ?>" placeholder="0.00"
                   oninput="updatePricePreview()">
          </div>
          <div class="fg">
            <label><?= e(t('vendor.pf.compare_price_label')) ?></label>
            <input type="number" name="compare_price" min="0" step="0.01"
                   id="compareInput"
                   value="<?= (float)($p['compare_price']??0) ?: '' ?>" placeholder="<?= e(t('vendor.pf.compare_price_placeholder')) ?>"
                   oninput="updatePricePreview()">
            <div class="hint"><?= e(t('vendor.pf.compare_price_hint')) ?></div>
          </div>
        </div>
        <div id="pricePreview" style="display:none" class="price-preview">
          <span class="price-main" id="ppMain"></span>
          <span class="price-compare" id="ppCompare"></span>
          <span class="price-discount" id="ppDiscount"></span>
        </div>
      </div>
    </div>

    <!-- INVENTORY -->
    <div class="pf-section">
      <div class="pf-section-head">
        <div class="pf-section-icon icon-teal"><i class="bi bi-box-seam"></i></div>
        <div>
          <div class="pf-section-title"><?= e(t('vendor.pf.inventory_title')) ?></div>
          <div class="pf-section-sub"><?= e(t('vendor.pf.inventory_sub')) ?></div>
        </div>
      </div>
      <div class="pf-body">
        <div class="fg-row col3">
          <div class="fg">
            <label><?= e(t('vendor.pf.stock_qty_label')) ?><span>*</span></label>
            <input type="number" name="stock_qty" min="0" id="stockInput"
                   value="<?= (int)($p['stock_qty']??0) ?>" placeholder="0"
                   oninput="updateStockBar()">
          </div>
          <div class="fg">
            <label><?= e(t('vendor.pf.low_stock_label')) ?></label>
            <input type="number" name="low_stock_alert" min="0"
                   value="<?= (int)($p['low_stock_alert']??5) ?>" placeholder="5">
            <div class="hint"><?= e(t('vendor.pf.low_stock_hint')) ?></div>
          </div>
          <div class="fg">
            <label><?= e(t('vendor.pf.weight_label')) ?></label>
            <input type="number" name="weight_grams" min="0"
                   value="<?= (int)($p['weight_grams']??0) ?: '' ?>" placeholder="e.g. 500">
            <div class="hint"><?= e(t('vendor.pf.weight_hint')) ?></div>
          </div>
        </div>
        <div class="stock-bar"><div class="stock-fill" id="stockFill" style="width:0%"></div></div>
        <div id="stockLabel" style="font-size:.75rem;color:var(--dark-muted);margin-top:.35rem"><?= e(t('vendor.pf.stock_enter_qty')) ?></div>
      </div>
    </div>

    <!-- DROPSHIPPING -->
    <?php $isDropship = !empty($p['is_dropship']); ?>
    <div class="pf-section">
      <div class="pf-section-head">
        <div class="pf-section-icon icon-purple"><i class="bi bi-truck"></i></div>
        <div>
          <div class="pf-section-title"><?= e(t('vendor.pf.dropship_title')) ?></div>
          <div class="pf-section-sub"><?= e(t('vendor.pf.dropship_sub')) ?></div>
        </div>
      </div>
      <div class="pf-body">
        <div class="toggle-wrap" style="padding:0 0 .9rem">
          <label class="toggle">
            <input type="checkbox" name="is_dropship" id="dsToggle" value="1" <?= $isDropship?'checked':'' ?> onchange="document.getElementById('dsFields').style.display=this.checked?'block':'none'">
            <span class="toggle-slider"></span>
          </label>
          <span class="toggle-label"><?= e(t('vendor.pf.dropship_toggle')) ?></span>
        </div>
        <div id="dsFields" style="display:<?= $isDropship?'block':'none' ?>">
          <div class="fg">
            <label><?= e(t('vendor.pf.supplier_label')) ?></label>
            <select name="supplier_id">
              <option value=""><?= e(t('vendor.pf.no_supplier')) ?></option>
              <?php foreach (($suppliers ?? []) as $sup): ?>
                <option value="<?= (int)$sup['id'] ?>" <?= ((int)($p['supplier_id']??0)===(int)$sup['id'])?'selected':'' ?>><?= e($sup['name']) ?></option>
              <?php endforeach; ?>
            </select>
            <div class="hint"><a href="<?= View::url('/vendor-panel/suppliers') ?>" target="_blank" style="color:var(--gold)"><?= e(t('vendor.pf.add_supplier_hint')) ?></a></div>
          </div>
          <div class="fg-row col2">
            <div class="fg">
              <label><?= e(t('vendor.pf.supplier_sku_label')) ?></label>
              <input type="text" name="supplier_sku" value="<?= e($p['supplier_sku']??'') ?>" placeholder="e.g. SUP-4521">
            </div>
            <div class="fg">
              <label><?= e(t('vendor.pf.supplier_link_label')) ?></label>
              <input type="url" name="supplier_product_url" value="<?= e($p['supplier_product_url']??'') ?>" placeholder="https://...">
            </div>
          </div>
          <div class="fg-row col2">
            <div class="fg">
              <label><?= e(t('vendor.pf.ship_min_label')) ?></label>
              <input type="number" name="dropship_lead_days_min" min="1" value="<?= (int)($p['dropship_lead_days_min']??0) ?: '' ?>" placeholder="e.g. 7">
            </div>
            <div class="fg">
              <label><?= e(t('vendor.pf.ship_max_label')) ?></label>
              <input type="number" name="dropship_lead_days_max" min="1" value="<?= (int)($p['dropship_lead_days_max']??0) ?: '' ?>" placeholder="e.g. 14">
              <div class="hint"><?= e(t('vendor.pf.ship_max_hint')) ?></div>
            </div>
          </div>
        </div>
      </div>
    </div>

  </div><!-- /left column -->

  <!-- RIGHT SIDEBAR -->
  <div>

    <!-- PUBLISH -->
    <div class="pub-card">
      <div class="pub-head"><i class="bi bi-rocket-takeoff" style="color:var(--gold)"></i> <?= e(t('vendor.pf.publish_head')) ?></div>
      <div class="pub-body">
        <div class="fg" style="margin-bottom:.9rem">
          <label><?= e(t('vendor.pf.visibility_label')) ?></label>
          <select name="status" id="statusSelect" onchange="updateStatusBadge()">
            <option value="active" <?= ($p['status']??'draft')==='active'?'selected':'' ?>><?= e(t('vendor.pf.status_active_option')) ?></option>
            <option value="draft"  <?= ($p['status']??'draft')==='draft' ?'selected':'' ?>><?= e(t('vendor.pf.status_draft_option')) ?></option>
          </select>
        </div>
        <div class="toggle-wrap">
          <label class="toggle">
            <input type="checkbox" name="is_featured" value="1" <?= !empty($p['is_featured'])?'checked':'' ?>>
            <span class="toggle-slider"></span>
          </label>
          <span class="toggle-label"><?= e(t('vendor.pf.featured_toggle')) ?></span>
        </div>
        <div style="font-size:.75rem;color:var(--dark-muted);margin-top:.4rem;margin-left:54px"><?= e(t('vendor.pf.featured_hint')) ?></div>
        <div class="submit-zone" style="margin-top:1.2rem">
          <button type="submit" class="btn-publish" name="_action" value="publish">
            <i class="bi bi-rocket-takeoff"></i>
            <?= $isEdit ? e(t('vendor.pf.save_changes')) : e(t('vendor.pf.publish_product')) ?>
          </button>
          <?php if (!$isEdit): ?>
          <button type="submit" class="btn-draft" name="_action" value="draft" onclick="document.getElementById('statusSelect').value='draft'">
            <i class="bi bi-file-earmark"></i> <?= e(t('vendor.pf.save_draft')) ?>
          </button>
          <?php endif; ?>
        </div>
      </div>
    </div>

    <!-- ORGANIZATION -->
    <div class="pub-card">
      <div class="pub-head"><i class="bi bi-folder2-open" style="color:var(--blue)"></i> <?= e(t('vendor.pf.org_head')) ?></div>
      <div class="pub-body">
        <div class="fg">
          <label><?= e(t('vendor.pf.category_label')) ?></label>
          <select name="category_id">
            <option value=""><?= e(t('vendor.pf.no_category')) ?></option>
            <?php foreach ($categories as $cat): ?>
              <option value="<?= $cat['id'] ?>" <?= ($p['category_id']??null)==$cat['id']?'selected':'' ?>>
                <?= e(html_entity_decode($cat['name_en'],ENT_QUOTES,'UTF-8')) ?>
              </option>
            <?php endforeach; ?>
          </select>
        </div>
        <div class="fg" style="margin-bottom:0">
          <label><?= e(t('vendor.pf.tags_label')) ?> <span style="text-transform:none;letter-spacing:0;font-weight:500"><?= e(t('vendor.pf.tags_hint_key')) ?></span></label>
          <div class="tags-wrap" id="tagsWrap">
            <input type="text" class="tag-input-inner" id="tagInput" placeholder="<?= e(t('vendor.pf.tag_placeholder')) ?>" onkeydown="handleTagKey(event)">
          </div>
          <input type="hidden" name="tags" id="tagsHidden" value="">
          <div class="hint"><?= e(t('vendor.pf.tags_example')) ?></div>
        </div>
      </div>
    </div>

    <!-- STORE INFO -->
    <div class="pub-card">
      <div class="pub-head"><i class="bi bi-shop" style="color:var(--teal)"></i> <?= e(t('vendor.pf.store_head')) ?></div>
      <div class="pub-body" style="padding:.75rem 1.2rem">
        <div class="pub-row">
          <span class="pub-label"><?= e(t('vendor.pf.store_label')) ?></span>
          <span class="pub-value"><?= e($seller['store_name']??'') ?></span>
        </div>
        <div class="pub-row">
          <span class="pub-label"><?= e(t('common.status')) ?></span>
          <span class="status-pill sp-green" style="font-size:.7rem"><?= e(ucfirst($seller['status']??'active')) ?></span>
        </div>
        <div class="pub-row">
          <span class="pub-label"><?= e(t('vendor.pf.url_label')) ?></span>
          <a href="<?= View::url('/vendor/'.e($seller['store_slug']??'')) ?>" target="_blank" style="color:var(--gold);font-size:.8rem;text-decoration:none"><?= e(t('vendor.settings.view_storefront')) ?> <i class="bi bi-box-arrow-up-right"></i></a>
        </div>
      </div>
    </div>

    <?php if ($isEdit): ?>
    <!-- DANGER ZONE -->
    <div class="pub-card" style="border-color:rgba(231,76,60,.2)">
      <div class="pub-head" style="color:#e74c3c"><i class="bi bi-exclamation-triangle"></i> <?= e(t('vendor.pf.danger_head')) ?></div>
      <div class="pub-body">
        <button type="submit" form="pf-delete" class="btn btn-danger" style="width:100%;justify-content:center">
          <i class="bi bi-trash3"></i> <?= e(t('vendor.pf.delete_product')) ?>
        </button>
      </div>
    </div>
    <?php endif; ?>

  </div><!-- /sidebar -->
</div><!-- /grid -->
</form>
<?php if ($isEdit): ?>
<form id="pf-delete" method="POST" action="<?= View::url('/vendor-panel/products/'.(int)($p['id']).'/delete') ?>"
      onsubmit="return confirm('<?= e(addslashes(t('vendor.pf.delete_confirm'))) ?>')"><?= csrf() ?></form>
<?php endif; ?>

<script>
const saveText=<?= json_encode(t('storefront.product.save_etb', ['amount' => '%n'])) ?>;
const stockMsg={
  out:<?= json_encode(t('vendor.pf.stock_out')) ?>,
  veryLow:<?= json_encode(str_replace(':n', '%n', t('vendor.pf.stock_very_low'))) ?>,
  low:<?= json_encode(str_replace(':n', '%n', t('vendor.pf.stock_low'))) ?>,
  in:<?= json_encode(str_replace(':n', '%n', t('vendor.pf.stock_in'))) ?>
};

// Slug preview
function slugify(s){return s.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')}
function updateSlugPreview(v){document.getElementById('slugPreview').value=slugify(v).substring(0,80)}

// Price preview
function updatePricePreview(){
  const p=parseFloat(document.getElementById('priceInput').value)||0;
  const c=parseFloat(document.getElementById('compareInput').value)||0;
  const wrap=document.getElementById('pricePreview');
  if(!p){wrap.style.display='none';return;}
  wrap.style.display='flex';
  document.getElementById('ppMain').textContent='ETB '+p.toLocaleString('en',{minimumFractionDigits:2,maximumFractionDigits:2});
  if(c>p){
    document.getElementById('ppCompare').textContent='ETB '+c.toLocaleString('en',{minimumFractionDigits:2,maximumFractionDigits:2});
    document.getElementById('ppCompare').style.display='';
    document.getElementById('ppDiscount').textContent=saveText.replace('%n',(c-p).toLocaleString('en',{maximumFractionDigits:2}));
    document.getElementById('ppDiscount').style.display='';
  } else {
    document.getElementById('ppCompare').style.display='none';
    document.getElementById('ppDiscount').style.display='none';
  }
}

// Stock bar
function updateStockBar(){
  const v=parseInt(document.getElementById('stockInput').value)||0;
  const fill=document.getElementById('stockFill');
  const label=document.getElementById('stockLabel');
  const pct=Math.min(100,Math.round(v/100*100));
  fill.style.width=Math.max(2,pct)+'%';
  fill.className='stock-fill'+(v<=5?' low':v<=20?' medium':'');
  label.textContent=v===0?stockMsg.out:v<=5?stockMsg.veryLow.replace('%n',v):v<=20?stockMsg.low.replace('%n',v):stockMsg.in.replace('%n',v);
  label.style.color=v===0?'#e74c3c':v<=5?'#e67e22':v<=20?'#f39c12':'#2ecc71';
}

// Image file preview
function previewFromFile(slot, input){
  if(!input.files||!input.files[0]) return;
  const reader=new FileReader();
  reader.onload=e=>{
    const pre=document.getElementById('preview'+slot);
    const add=document.getElementById('slotAdd'+slot);
    const slotEl=document.getElementById('slot'+slot);
    pre.src=e.target.result;pre.style.display='block';
    if(add)add.style.display='none';
    slotEl.classList.add('has-image');
    // Clear URL input since file takes priority
    document.getElementById('urlInput'+slot).value='';
  };
  reader.readAsDataURL(input.files[0]);
}

// Image URL preview
function previewFromUrl(slot,url){
  const pre=document.getElementById('preview'+slot);
  const add=document.getElementById('slotAdd'+slot);
  const slotEl=document.getElementById('slot'+slot);
  if(url){
    pre.src=url;pre.style.display='block';
    if(add)add.style.display='none';
    slotEl.classList.add('has-image');
  } else {
    pre.src='';pre.style.display='none';
    if(add)add.style.display='flex';
    slotEl.classList.remove('has-image');
  }
}

// Tag chips
let tags=[];
function handleTagKey(e){
  if(e.key==='Enter'||e.key===','){e.preventDefault();addTag(e.target.value);}
  if(e.key==='Backspace'&&e.target.value===''&&tags.length){removeTag(tags.length-1);}
}
function addTag(raw){
  const t=raw.trim().replace(/,/g,'').toLowerCase();
  if(!t||tags.includes(t))return;
  tags.push(t);renderTags();document.getElementById('tagInput').value='';
}
function removeTag(i){tags.splice(i,1);renderTags();}
function renderTags(){
  const wrap=document.getElementById('tagsWrap');
  Array.from(wrap.querySelectorAll('.tag-chip')).forEach(el=>el.remove());
  const input=document.getElementById('tagInput');
  tags.forEach((t,i)=>{
    const chip=document.createElement('span');
    chip.className='tag-chip';
    chip.innerHTML=`${t}<button type="button" onclick="removeTag(${i})">×</button>`;
    wrap.insertBefore(chip,input);
  });
  document.getElementById('tagsHidden').value=tags.join(',');
}

// Init
document.addEventListener('DOMContentLoaded',()=>{
  updatePricePreview();
  updateStockBar();
  const existing='<?= e(implode(',', array_column($imgs, 'image_url'))) ?>';
  if(existing){existing.split(',').filter(Boolean).forEach((u,i)=>previewFromUrl(i,u));}
});
</script>
<?php
$__content = ob_get_clean();
echo View::capture('_layouts/dark', array_merge(get_defined_vars(), [
    '__content' => $__content,
    'navItems'  => $navItems,
    'role'      => 'vendor',
    'pageTitle' => $pageTitle,
]));
