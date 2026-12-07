// ═══════════════════════════════════════════════════════════════════
// ETEL MADEYA - CONTROLLER PANEL JAVASCRIPT
// ═══════════════════════════════════════════════════════════════════

let refreshInterval = null;
let clockInterval = null;
let activeTab = 'register';
let selectedVehicleTypeId = null;

// ─── PAGINATION STATE (Active Queue, Register tab) ─────────────────
let currentQueue = [];      // Full "normal" queue from server
let displayedQueue = [];    // currentQueue after the search filter
let queueSearchTerm = '';
let currentPage = 1;        // Active page
let pageSize = 50;          // Rows per page (50 / 100 / 200 / 'all')
let batchPages = [];        // Array of arrays — each sub-array is one import batch

// ─── INITIALIZATION ─────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
    checkSession();
});

// ─── AUTHENTICATION ─────────────────────────────────────────────────
async function checkSession() {
    try {
        const response = await fetch(`${API}&action=check_session`);
        const data = await response.json();

        if (data.logged_in) {
            currentController = data.controller;
            showMainPanel();
        } else {
            showLoginScreen();
        }
    } catch (error) {
        showLoginScreen();
    }
}

function showLoginScreen() {
    document.getElementById('loginScreen').style.display = 'flex';
    document.getElementById('mainPanel').style.display = 'none';
}

function showMainPanel() {
    document.getElementById('loginScreen').style.display = 'none';
    document.getElementById('mainPanel').style.display = 'block';

    document.getElementById('controllerName').textContent = currentController.full_name;
    document.getElementById('stationName').textContent = currentController.station_name;

    loadVehicleTypes();
    loadStats();
    loadQueue();
    initReport();
    startClock();

    // Auto-refresh every 30 seconds — refresh stats plus whatever tab is active
    if (refreshInterval) clearInterval(refreshInterval);
    refreshInterval = setInterval(() => {
        refreshActiveTabData();
    }, 30000);
}

function startClock() {
    const dateEl = document.getElementById('mcHdrDate');
    const timeEl = document.getElementById('mcHdrTime');
    if (!dateEl || !timeEl) return;
    const tick = () => {
        const now = new Date();
        dateEl.textContent = now.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
        timeEl.textContent = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    };
    tick();
    if (clockInterval) clearInterval(clockInterval);
    clockInterval = setInterval(tick, 1000);
}

async function handleEtelIDLogin(event) {
    event.preventDefault();

    const identifier = document.getElementById('etelidIdentifier').value;
    const password    = document.getElementById('etelidPassword').value;
    const errorDiv    = document.getElementById('loginError');
    const submitBtn   = event.target.querySelector('button[type="submit"]');
    const originalLabel = submitBtn.textContent;

    const formData = new FormData();
    formData.append('action', 'controller_etelid_login');
    formData.append('identifier', identifier);
    formData.append('password', password);
    // Two-step sign-in: once the server asks for the code, the box is shown and its value is sent too.
    const codeRow = document.getElementById('etelidCodeRow');
    const codeInput = document.getElementById('etelidCode');
    if (codeRow && codeRow.style.display !== 'none' && codeInput && codeInput.value.trim()) {
        formData.append('totp_code', codeInput.value.trim());
    }

    submitBtn.disabled = true;
    submitBtn.textContent = 'Signing in…';

    try {
        const response = await fetch(API, {
            method: 'POST',
            body: formData
        });
        const data = await response.json();

        if (data.success) {
            currentController = data.controller;
            showMainPanel();
        } else {
            errorDiv.textContent = data.message || 'EtelID sign-in failed';
            errorDiv.style.display = 'block';
            if (data.requires_2fa && codeRow && codeInput) {
                codeRow.style.display = '';
                codeInput.focus();
            }
        }
    } catch (error) {
        errorDiv.textContent = 'Connection error. Please try again.';
        errorDiv.style.display = 'block';
    } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = originalLabel;
    }
}

async function handleLogout() {
    if (!confirm('Are you sure you want to logout?')) return;

    try {
        await fetch(`${API}&action=controller_logout`, { method: 'POST' });
        if (refreshInterval) clearInterval(refreshInterval);
        if (clockInterval) clearInterval(clockInterval);
        location.reload();
    } catch (error) {
        location.reload();
    }
}

// ─── REFRESH HELPER ─────────────────────────────────────────────────
function refreshActiveTabData() {
    loadStats();
    if (activeTab === 'register') loadQueue();
    else if (activeTab === 'waiting') loadWaitingQueue();
    else if (activeTab === 'vip') loadVipQueue();
}

// ─── TAB SWITCHING ──────────────────────────────────────────────────
function mcSwitchTab(tab, btn) {
    document.querySelectorAll('#mainPanel .mc-tab-panel').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('#mainPanel .mc-tab').forEach(b => b.classList.remove('active'));
    const panel = document.getElementById('tab-' + tab);
    if (panel) panel.classList.add('active');
    if (btn) btn.classList.add('active');
    activeTab = tab;

    if (tab === 'register') loadQueue();
    else if (tab === 'waiting') loadWaitingQueue();
    else if (tab === 'vip') loadVipQueue();
    else if (tab === 'report') loadReport();
    else if (tab === 'duplicates') initImportVehicleTypes();
}

// ─── DATA LOADING ───────────────────────────────────────────────────
async function loadVehicleTypes() {
    try {
        const response = await fetch(`${API}&action=get_vehicle_types`);
        const data = await response.json();

        if (data.success) {
            vehicleTypes = data.types || [];
            renderVtypeGrid();
            populateVehicleTypeSelects();
            const cfgTypes = document.getElementById('cfgTypesLbl');
            if (cfgTypes) cfgTypes.textContent = vehicleTypes.length + ' active';
        }
    } catch (error) {
        console.error('Error loading vehicle types:', error);
    }
}

function initRegisterForm() {
    if (window._regInit) return;
    window._regInit = true;
    plateCatButtons('regCats', 'mad_reg_cat', updateRegSummary);
    plateRegButtons('regRegs', 'mad_reg_reg', updateRegSummary);
    plateCatButtons('vipCats', 'mad_vip_cat');
    plateRegButtons('vipRegs', 'mad_vip_reg');
    plateCatButtons('bulkCats', 'mad_bulk_cat');
    plateRegButtons('bulkRegs', 'mad_bulk_reg');
    plateCatButtons('impCats', 'mad_imp_cat');
    plateRegButtons('impRegs', 'mad_imp_reg');
    plateNumeric(document.getElementById('regPlate'), function () { updateRegParityHint(); updateRegSummary(); });
    plateNumeric(document.getElementById('vipPlate'));
}

function renderVtypeGrid() {
    initRegisterForm();
    const grid = document.getElementById('vtypeGrid');
    if (!grid) return;
    if (!vehicleTypes.length) {
        grid.innerHTML = '<div style="grid-column:1/-1;color:var(--mt);font-size:12px;">No vehicle types configured.</div>';
        return;
    }
    // .allowed comes from get_vehicle_types when a controller is logged
    // in (undefined = not restricted, treat as allowed) - types this
    // station isn't assigned today are shown greyed-out rather than
    // hidden, so the controller can see what's unavailable and why.
    grid.innerHTML = vehicleTypes.map(t => {
        const allowed = t.allowed !== false;
        const cls = 'vt-btn' + (allowed ? '' : ' disabled-type');
        const click = allowed ? `onclick="selectVehicleType(${t.id}, this)"` : '';
        const title = allowed ? '' : 'title="Not served at this station today"';
        return `
        <button type="button" class="${cls}" data-id="${t.id}" data-name="${escHtml(t.name || '')}" ${click} ${title}>
            <span class="vt-ic">${vehPic(t.icon, t.name, 64)}</span>
            <span class="vt-name">${escHtml(t.name || '')}</span>
            ${t.name_am ? `<span class="vt-am">${escHtml(t.name_am)}</span>` : ''}
            <span class="vt-lim">${Number(t.cooldown_days) === 0 ? 'No day limit' : (Number(t.cooldown_days) > 1 ? 'Fuel every ' + Number(t.cooldown_days) + ' days' : 'Fuel once a day')}</span>
            ${allowed ? '' : '<span class="vt-na">Not served today</span>'}
        </button>
    `;
    }).join('');
    const ruleEl = document.getElementById('regRule');
    if (ruleEl) {
        const r = (currentController && currentController.odd_even_rule) || 'all';
        ruleEl.textContent = r === 'odd' ? 'Odd plates today' : (r === 'even' ? 'Even plates today' : 'All plates');
    }
    // Auto-select the first ALLOWED type so registration starts on a
    // usable type rather than one that will just get rejected server-side.
    if (!selectedVehicleTypeId) {
        const firstAllowed = vehicleTypes.find(t => t.allowed !== false);
        if (firstAllowed) {
            selectVehicleType(firstAllowed.id, grid.querySelector(`.vt-btn[data-id="${firstAllowed.id}"]`));
        }
    }
}

function selectVehicleType(id, btn) {
    selectedVehicleTypeId = id;
    document.querySelectorAll('#vtypeGrid .vt-btn').forEach(b => b.classList.remove('sel'));
    if (btn) btn.classList.add('sel');
    updateRegSummary();
}

function updateRegSummary() {
    const el = document.getElementById('regSummary');
    if (!el) return;
    const digits = plateDigits(document.getElementById('regPlate').value);
    const cat = plateCatSelected('regCats');
    const reg = plateRegSelected('regRegs');
    const t = vehicleTypes.find(x => x.id == selectedVehicleTypeId);
    if (!digits || !cat || !reg || !t) { el.innerHTML = '<span class="rg-sum-empty">Choose category and region, enter the plate number and pick a vehicle type</span>'; return; }
    const par = platePartyFromString(digits);
    el.innerHTML = '<span class="rg-sum-pic">' + vehPic(t.icon, t.name, 38) + '</span><span class="rg-sum-t"><b>' + plateHtml(plateBuild(cat, reg, digits)) +
        '</b><small>' + escHtml(plateCatName(cat)) + ' &middot; ' + escHtml(t.name || '') + (par ? ' &middot; ' + (par === 'odd' ? 'Odd' : 'Even') + ' plate' : '') + '</small></span><span class="rg-sum-ok">Ready</span>';
}

function clearRegForm() {
    ['regPlate', 'regDriverName', 'regDriverPhone'].forEach(id => { const e = document.getElementById(id); if (e) e.value = ''; });
    updateRegParityHint();
    updateRegSummary();
    const fb = document.getElementById('mcFb'); if (fb) fb.className = 'mc-fb';
}

// Client-side mirror of the server's isOddPlate() - last digit odd/even.
// Purely a UX hint; the server re-checks this on submit regardless.
function platePartyFromString(plate) {
    const m = String(plate || '').match(/(\d)(?!.*\d)/);
    if (!m) return null;
    return (parseInt(m[1], 10) % 2 !== 0) ? 'odd' : 'even';
}

function updateRegParityHint() {
    const hintEl = document.getElementById('regParHint');
    if (!hintEl) return;

    const rule = (currentController && currentController.odd_even_rule) || 'all';
    const plate = document.getElementById('regPlate').value;
    const parity = platePartyFromString(plate);

    if (rule === 'all' || !plate || parity === null) {
        hintEl.innerHTML = '&nbsp;';
        return;
    }
    const needLabel = rule === 'odd' ? 'Odd' : 'Even';
    const plateLabel = parity === 'odd' ? 'Odd' : 'Even';
    if (parity === rule) {
        hintEl.innerHTML = `<b style="color:var(--gn)">${plateLabel} plate</b> - accepted today (${needLabel} only)`;
    } else {
        hintEl.innerHTML = `<b style="color:var(--rd)">${plateLabel} plate</b> - this station only accepts ${needLabel} plates today`;
    }
}

function populateVehicleTypeSelects() {
    const selects = ['bulkVehicleType', 'impVehicleType', 'vipVehicleType'];

    selects.forEach(selectId => {
        const select = document.getElementById(selectId);
        if (!select) return;

        select.innerHTML = '<option value="">Select type...</option>';

        vehicleTypes.forEach(type => {
            const option = document.createElement('option');
            option.value = type.id;
            option.textContent = `${type.icon} ${type.name} (${type.name_am || ''})`;
            select.appendChild(option);
        });
    });
}

function fmtL(v) { return Number(v || 0).toLocaleString(undefined, { maximumFractionDigits: 1 }); }
function renderLitersStrip(L) {
    const el = document.getElementById('litStrip'); if (!el || !L) return;
    el.style.display = 'flex';
    el.innerHTML = '<span class="lit-i">⛽</span><span><b>' + fmtL(L.liters) + ' L</b> served today (est.)</span><span class="lit-sep"></span>' +
        '<span><b>' + fmtL(L.avg) + ' L</b> average per vehicle</span><span class="lit-sep"></span>' +
        '<span>Queue needs about <b>' + fmtL(L.queue_liters) + ' L</b></span>';
}

function renderFuelCard(f) {
    const el = document.getElementById('fuelCard'); if (!el || !f) return;
    el.style.display = 'block';
    if (!document.getElementById('fcStatus')) {
        el.innerHTML = '<div class="fc-top"><b>⛽ Fuel at this station</b><span id="fcStatus"></span></div>' +
            '<div class="fc-lbl">New delivery arrived</div>' +
            '<div class="fc-set"><input type="number" id="fcDelL" autocomplete="off" value="" min="0" step="any" inputmode="decimal" placeholder="Delivered liters"><input type="text" id="fcSup" autocomplete="off" list="fcSupList" maxlength="120" placeholder="Supplier"><datalist id="fcSupList"></datalist><button type="button" class="btn-primary" onclick="saveFuelDelivery()">Record</button></div>' +
            '<div class="fc-lbl">Measured the tank? Correct what is left</div>' +
            '<div class="fc-set"><input type="number" id="fcInput" autocomplete="off" value="" min="0" step="any" inputmode="decimal" placeholder="Liters in the tank now"><button type="button" class="btn-primary" onclick="saveFuelAvailable()">Set</button></div>' +
            '<div id="fcAlert"></div>' +
            '<details class="fc-log"><summary>Recent deliveries</summary><div id="fcList"></div></details>';
        loadFuelLog();
    }
    const st = document.getElementById('fcStatus'), al = document.getElementById('fcAlert');
    el.classList.remove('bad', 'warn');
    if (!f.set) { st.textContent = 'Nothing entered yet - record a delivery or the tank reading so the system can warn you when the queue needs more.'; al.innerHTML = ''; return; }
    st.innerHTML = '<b>' + fmtL(f.remaining) + ' L</b> left <small style="opacity:.7">(from ' + fmtL(f.available) + ' L' + (f.updated_at ? ' at ' + escHtml(String(f.updated_at).slice(5, 16)) : '') + ')</small>';
    if (f.status === 'out') { el.classList.add('bad'); al.innerHTML = '<div class="fuel-alert">⚠️ No fuel left. ' + f.queued + ' vehicle(s) are still waiting.</div>'; }
    else if (f.status === 'short') { el.classList.add('bad'); al.innerHTML = '<div class="fuel-alert">⚠️ Not enough fuel for the queue: ' + f.queued + ' waiting vehicles need about ' + fmtL(f.queue_liters) + ' L but only ' + fmtL(f.remaining) + ' L is left (short by about ' + fmtL(f.short_by) + ' L).</div>'; }
    else if (f.status === 'low') { el.classList.add('warn'); al.innerHTML = '<div class="fuel-alert amber">Fuel is running low: the queue needs about ' + fmtL(f.queue_liters) + ' L and ' + fmtL(f.remaining) + ' L is left.</div>'; }
    else al.innerHTML = f.queue_liters ? '<small style="opacity:.75">Queue needs about ' + fmtL(f.queue_liters) + ' L - enough fuel.</small>' : '';
    if (f.unknown) al.innerHTML += '<small style="display:block;opacity:.7;margin-top:4px">' + f.unknown + ' waiting vehicle(s) have no tank size set, so they are not counted.</small>';
}
async function loadFuelLog() {
    try {
        const d = await (await fetch(`${API}&action=get_fuel_deliveries`)).json();
        if (!d.success) return;
        const dl = document.getElementById('fcSupList'); if (dl) dl.innerHTML = (d.suppliers || []).map(x => '<option value="' + escHtml(x) + '">').join('');
        const list = document.getElementById('fcList'); if (!list) return;
        list.innerHTML = d.rows.length ? d.rows.map(r => '<div class="fc-row"><span>' + escHtml(String(r.created_at).slice(5, 16)) + '</span><span>' + (r.kind === 'delivery' ? '<b>+' + fmtL(r.liters) + ' L</b>' + (r.supplier ? ' from ' + escHtml(r.supplier) : '') : 'Tank set to <b>' + fmtL(r.liters) + ' L</b>') + '</span></div>').join('') : '<small style="opacity:.7">No deliveries recorded yet.</small>';
    } catch (e) {}
}
async function saveFuelDelivery() {
    const v = document.getElementById('fcDelL').value;
    if (v === '' || Number(v) <= 0) { showNotification(ICONS.error + ' Enter the delivered liters', 'error'); return; }
    const fd = new FormData(); fd.append('liters', v); fd.append('supplier', document.getElementById('fcSup').value);
    try {
        const d = await (await fetch(`${API}&action=add_fuel_delivery`, { method: 'POST', body: fd })).json();
        showNotification((d.success ? ICONS.success : ICONS.error) + ' ' + escHtml(d.message || ''), d.success ? 'success' : 'error');
        if (d.success) { document.getElementById('fcDelL').value = ''; document.getElementById('fcSup').value = ''; renderFuelCard(d.fuel); loadFuelLog(); }
    } catch (e) { showNotification(ICONS.error + ' Could not save', 'error'); }
}
async function saveFuelAvailable() {
    const v = document.getElementById('fcInput').value;
    if (v === '' || Number(v) < 0) { showNotification(ICONS.error + ' Enter the liters in the tank', 'error'); return; }
    const fd = new FormData(); fd.append('liters', v);
    try {
        const d = await (await fetch(`${API}&action=set_fuel_available`, { method: 'POST', body: fd })).json();
        showNotification((d.success ? ICONS.success : ICONS.error) + ' ' + escHtml(d.message || ''), d.success ? 'success' : 'error');
        if (d.success) { document.getElementById('fcInput').value = ''; renderFuelCard(d.fuel); loadFuelLog(); }
    } catch (e) { showNotification(ICONS.error + ' Could not save', 'error'); }
}

// ─── CLOSE THE DAY ──────────────────────────────────────────────────
let lastQueuedForClose = 0;
function renderDayCard(day, litStats) {
    const el = document.getElementById('dayCard'); if (!el || !day) return;
    el.style.display = 'block';
    lastQueuedForClose = litStats ? litStats.queued : 0;
    if (day.closed) {
        el.classList.add('bad');
        el.innerHTML = '<div class="fc-top"><b>🔒 Day closed at ' + escHtml(String(day.closed_at).slice(11, 16)) + '</b><span>' + (day.closed_by ? 'by ' + escHtml(day.closed_by) : '') + '</span></div>' +
            '<small style="display:block;margin-top:6px;opacity:.85">Registering and serving are locked for today. Ask an admin to reopen the day if this was a mistake.</small>' +
            '<div class="fc-set"><a class="btn-primary" style="text-align:center;text-decoration:none;display:block;flex:1;padding:11px" href="station-summary.php?date=' + encodeURIComponent(day.date) + '" target="_blank">View / print the day summary</a></div>';
        return;
    }
    el.classList.remove('bad');
    if (!document.getElementById('dayBtn')) {
        el.innerHTML = '<div class="fc-top"><b>🔒 End of day</b><span style="opacity:.75">Locks registering and serving for today and shows the day summary.</span></div>' +
            '<div class="fc-set"><button type="button" id="dayBtn" class="btn-primary" style="flex:1" onclick="closeTheDay()">Close the day</button><a class="btn-secondary" style="text-decoration:none;display:flex;align-items:center;padding:0 14px;border-radius:10px" href="station-summary.php" target="_blank">Preview summary</a></div>';
    }
}
async function closeTheDay() {
    const q = lastQueuedForClose;
    if (!confirm('Close the day for this station?\n\nNo more vehicles can be registered or served today until an admin reopens it.' + (q ? '\n\n' + q + ' vehicle(s) still waiting stay in the queue.' : ''))) return;
    try {
        const d = await (await fetch(`${API}&action=close_day`, { method: 'POST', body: new FormData() })).json();
        showNotification((d.success ? ICONS.success : ICONS.error) + ' ' + escHtml(d.success ? 'Day closed: ' + d.served + ' vehicles, ' + fmtL(d.liters) + ' L' : (d.message || 'Failed')), d.success ? 'success' : 'error');
        if (d.success) { loadStats(); window.open('station-summary.php?date=' + encodeURIComponent(d.date), '_blank'); }
    } catch (e) { showNotification(ICONS.error + ' Could not close the day', 'error'); }
}

async function loadStats() {
    try {
        const response = await fetch(`${API}&action=get_stats`);
        const data = await response.json();

        if (!data.success) return;
        const s = data.stats || {};

        document.getElementById('statQueued').textContent = s.total_queued || 0;
        document.getElementById('statServed').textContent = s.total_served_today || 0;
        document.getElementById('statTotalToday').textContent = (parseInt(s.total_queued || 0, 10) + parseInt(s.total_served_today || 0, 10));

        const oddEvenEl = document.getElementById('statOddEven');
        const cfgParityEl = document.getElementById('cfgParityLbl');
        const rule = s.odd_even_rule || '';
        let parityLabel = '—', parityClass = 'both';
        if (rule === 'even') { parityLabel = 'Even Only'; parityClass = 'even'; }
        else if (rule === 'odd') { parityLabel = 'Odd Only'; parityClass = 'odd'; }
        else if (rule === 'both' || rule === 'all' || rule === '') { parityLabel = 'Both'; parityClass = 'both'; }
        if (oddEvenEl) oddEvenEl.textContent = parityClass === 'even' ? 'EVEN' : (parityClass === 'odd' ? 'ODD' : 'BOTH');
        if (cfgParityEl) {
            cfgParityEl.innerHTML = `<span class="cfg-par-badge ${parityClass}">${escHtml(parityLabel)}</span>`;
        }

        const tabWaiting = document.getElementById('tabCountWaiting');
        const tabVip = document.getElementById('tabCountVip');
        if (tabWaiting) tabWaiting.textContent = s.waiting_count ? `(${s.waiting_count})` : '';
        if (tabVip) tabVip.textContent = s.vip_count ? `(${s.vip_count})` : '';

        renderFuelGauge(s);
        renderLitersStrip(s.liters);
        renderFuelCard(s.fuel);
        renderDayCard(s.day, s.liters);
    } catch (error) {
        console.error('Error loading stats:', error);
    }
}

function renderFuelGauge(s) {
    const remEl = document.getElementById('statFuelRem');
    const barEl = document.getElementById('statFuelBar');
    const pctEl = document.getElementById('statFuelPct');
    if (!remEl || !barEl || !pctEl) return;

    const allocL = parseFloat(s.liters_allocated || 0);
    const usedL = parseFloat(s.liters_used || 0);
    const allocG = parseFloat(s.fuel_allocated || 0);
    const usedG = parseFloat(s.fuel_used || 0);

    let remainLabel = '—', pct = 0, pctLabel = '—%';

    if (allocL > 0) {
        const remain = Math.max(0, allocL - usedL);
        pct = Math.min(100, (usedL / allocL) * 100);
        remainLabel = remain.toFixed(0) + ' L';
        pctLabel = Math.round(pct) + '%';
    } else if (allocG > 0) {
        const remain = Math.max(0, allocG - usedG);
        pct = Math.min(100, (usedG / allocG) * 100);
        remainLabel = remain.toFixed(1) + ' gal';
        pctLabel = Math.round(pct) + '%';
    }

    remEl.textContent = remainLabel;
    barEl.style.width = pct + '%';
    pctEl.textContent = pctLabel;
}

// ─── ACTIVE QUEUE (Register tab, normal queue_type) ─────────────────
async function loadQueue(resetPage) {
    const vehicleTypeId = document.getElementById('vehicleTypeFilter').value;

    if (resetPage === true) {
        currentPage = 1;
    }

    try {
        const response = await fetch(`${API}&action=get_queue&vehicle_type_id=${vehicleTypeId}&queue_type=normal`);
        const data = await response.json();

        if (data.success) {
            currentQueue = data.queue || [];
            const countEl = document.getElementById('queueCount');
            if (countEl) countEl.textContent = currentQueue.length + ' vehicles';
            applyQueueSearch();
            renderCurrentPage();
        }
    } catch (error) {
        console.error('Error loading queue:', error);
    }
}

function applyQueueSearch() {
    const q = queueSearchTerm.trim().toUpperCase();
    displayedQueue = q ? currentQueue.filter(v => (v.plate_number || '').toUpperCase().includes(q)) : currentQueue;
}

function searchQueueRealtime() {
    queueSearchTerm = document.getElementById('queueSearchInput').value || '';
    currentPage = 1;
    applyQueueSearch();
    renderCurrentPage();
}

function clearQueueSearch() {
    document.getElementById('queueSearchInput').value = '';
    queueSearchTerm = '';
    currentPage = 1;
    applyQueueSearch();
    renderCurrentPage();
}

// ─── PAGINATION ─────────────────────────────────────────────────────

// Build batch pages: group queue items by batch_id, each batch = one page
function buildBatchPages() {
    batchPages = [];
    if (displayedQueue.length === 0) return;

    let currentBatch = displayedQueue[0].batch_id;
    let page = [];
    for (const item of displayedQueue) {
        if (item.batch_id !== currentBatch) {
            batchPages.push(page);
            page = [];
            currentBatch = item.batch_id;
        }
        page.push(item);
    }
    if (page.length > 0) batchPages.push(page);
}

function getTotalPages() {
    if (pageSize === 'all') return 1;
    if (batchPages.length > 0) return batchPages.length;
    return Math.max(1, Math.ceil(displayedQueue.length / pageSize));
}

function getPageSlice() {
    if (pageSize === 'all') return displayedQueue;
    if (batchPages.length > 0) {
        const idx = Math.max(0, currentPage - 1);
        return batchPages[idx] || [];
    }
    const start = (currentPage - 1) * pageSize;
    return displayedQueue.slice(start, start + pageSize);
}

function renderCurrentPage() {
    buildBatchPages();

    const totalPages = getTotalPages();
    if (currentPage > totalPages) currentPage = totalPages;
    if (currentPage < 1) currentPage = 1;

    displayQueue(getPageSlice());
    renderPaginationBar();
}

function changePageSize() {
    const val = document.getElementById('pageSizeSelect').value;
    pageSize = (val === 'all') ? 'all' : parseInt(val, 10);
    currentPage = 1;
    renderCurrentPage();
}

function goToPage(page) {
    const totalPages = getTotalPages();
    if (page < 1 || page > totalPages) return;
    currentPage = page;
    renderCurrentPage();
    const wrap = document.querySelector('#tab-register .mc-tbl-wrap');
    if (wrap) wrap.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function renderPaginationBar() {
    const bar = document.getElementById('paginationBar');
    const info = document.getElementById('paginationInfo');
    const controls = document.getElementById('paginationControls');
    const total = displayedQueue.length;

    if (total === 0) {
        bar.style.display = 'none';
        return;
    }

    bar.style.display = 'flex';

    if (pageSize === 'all') {
        info.textContent = `Showing all ${total} vehicle${total === 1 ? '' : 's'}`;
    } else if (batchPages.length > 0) {
        const pageItems = batchPages[currentPage - 1] || [];
        const batchCount = pageItems.length;
        info.textContent = `Import ${currentPage} of ${batchPages.length} — ${batchCount} vehicle${batchCount === 1 ? '' : 's'} (${total} total)`;
    } else {
        const start = (currentPage - 1) * pageSize + 1;
        const end = Math.min(currentPage * pageSize, total);
        info.textContent = `Showing ${start}–${end} of ${total} vehicles`;
    }

    const totalPages = getTotalPages();
    if (totalPages <= 1) {
        controls.innerHTML = '';
        return;
    }

    controls.innerHTML = buildPageButtons(currentPage, totalPages);
}

function buildPageButtons(current, total) {
    const parts = [];

    parts.push(pageBtn('«', 1, current === 1, 'First page'));
    parts.push(pageBtn('‹', current - 1, current === 1, 'Previous page'));

    const windowSize = 2;
    const pages = new Set([1, total, current]);
    for (let i = 1; i <= windowSize; i++) {
        if (current - i >= 1) pages.add(current - i);
        if (current + i <= total) pages.add(current + i);
    }
    const sorted = Array.from(pages).sort((a, b) => a - b);

    let prev = 0;
    sorted.forEach(p => {
        if (p - prev > 1) {
            parts.push('<span class="page-ellipsis">…</span>');
        }
        parts.push(numberBtn(p, p === current));
        prev = p;
    });

    parts.push(pageBtn('›', current + 1, current === total, 'Next page'));
    parts.push(pageBtn('»', total, current === total, 'Last page'));

    return parts.join('');
}

function pageBtn(label, page, disabled, title) {
    const cls = 'page-btn page-nav' + (disabled ? ' disabled' : '');
    const onclick = disabled ? '' : `onclick="goToPage(${page})"`;
    return `<button class="${cls}" ${onclick} title="${title}" ${disabled ? 'disabled' : ''}>${label}</button>`;
}

function numberBtn(page, active) {
    const cls = 'page-btn page-number' + (active ? ' active' : '');
    return `<button class="${cls}" onclick="goToPage(${page})">${page}</button>`;
}

function parityBadge(parity) {
    if (parity === 'even') return '<span class="par-badge even">Even</span>';
    if (parity === 'odd') return '<span class="par-badge odd">Odd</span>';
    return '<span style="color:var(--mt)">—</span>';
}

function displayQueue(queue) {
    const tbody = document.getElementById('queueTableBody');

    if (!queue || queue.length === 0) {
        const msg = displayedQueue.length === 0
            ? (currentQueue.length === 0 ? 'No vehicles in queue' : 'No vehicles match your search')
            : 'No vehicles on this page';
        tbody.innerHTML = `<tr><td colspan="7" class="eq"><p>${escHtml(msg)}</p></td></tr>`;
        return;
    }

    tbody.innerHTML = queue.map(v => `
        <tr class="qr">
            <td class="q-pos">#${escHtml(v.display_position || v.position)}</td>
            <td class="q-pl">${plateHtml(v.plate_number)}</td>
            <td class="q-tp">${vehPic(v.icon, v.vehicle_type_name, 26)} ${escHtml(v.vehicle_type_name)}</td>
            <td>${parityBadge(v.plate_parity)}</td>
            <td class="q-tk">${escHtml(v.token)}</td>
            <td class="q-tm">${new Date(v.registered_at).toLocaleTimeString()}</td>
            <td>
                <button type="button" onclick="showServeModal(${v.id}, ${jsStr(v.plate_number)}, ${jsStr(v.vehicle_type_name)})" class="srv-btn">${ICONS.serve} Serve</button>
                <button type="button" onclick="moveToVip(${v.id}, this)" class="action-btn action-btn-vip">${ICONS.vip} VIP</button>
                <button type="button" onclick="moveToWaiting(${v.id}, this)" class="action-btn action-btn-wait">${ICONS.wait} Wait</button>
                <button type="button" onclick="removeFromQueue(${v.id}, ${jsStr(v.plate_number)}, this)" class="action-btn action-btn-del"><svg class="icon" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M6 6l1 14h10l1-14"/></svg> Remove</button>
            </td>
        </tr>
    `).join('');
}

// Safely embed a server string as a single-quoted JS string literal inside
// an inline onclick="" attribute (attribute value is itself HTML-escaped).
function jsStr(s) {
    return "'" + String(s == null ? '' : s).replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'";
}

// ─── WAITING QUEUE TAB ───────────────────────────────────────────────
async function loadWaitingQueue() {
    const tbody = document.getElementById('waitingTableBody');
    try {
        const response = await fetch(`${API}&action=get_queue&vehicle_type_id=0&queue_type=waiting`);
        const data = await response.json();
        if (!data.success) { tbody.innerHTML = '<tr><td colspan="7" class="eq"><p>Failed to load waiting queue</p></td></tr>'; return; }

        const list = data.queue || [];
        const countEl = document.getElementById('waitingCount');
        if (countEl) countEl.textContent = list.length + ' waiting';

        if (!list.length) {
            tbody.innerHTML = '<tr><td colspan="7" class="eq"><p>No vehicles waiting</p></td></tr>';
            return;
        }

        tbody.innerHTML = list.map((v, i) => `
            <tr class="qr waiting-row">
                <td class="q-pos">#${i + 1}</td>
                <td class="q-pl">${plateHtml(v.plate_number)}</td>
                <td class="q-tp">${vehPic(v.icon, v.vehicle_type_name, 26)} ${escHtml(v.vehicle_type_name)}</td>
                <td>${parityBadge(v.plate_parity)}</td>
                <td class="q-tk">${escHtml(v.token)}</td>
                <td class="q-tm">${new Date(v.registered_at).toLocaleTimeString()}</td>
                <td><button type="button" onclick="showServeModal(${v.id}, ${jsStr(v.plate_number)}, ${jsStr(v.vehicle_type_name)})" class="srv-btn">${ICONS.serve} Serve</button> <button type="button" onclick="removeFromQueue(${v.id}, ${jsStr(v.plate_number)}, this)" class="action-btn action-btn-del"><svg class="icon" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M6 6l1 14h10l1-14"/></svg> Remove</button></td>
            </tr>
        `).join('');
    } catch (error) {
        tbody.innerHTML = '<tr><td colspan="7" class="eq"><p>Error loading waiting queue</p></td></tr>';
    }
}

// ─── VIP QUEUE TAB ───────────────────────────────────────────────────
async function loadVipQueue() {
    const tbody = document.getElementById('vipTableBody');
    try {
        const response = await fetch(`${API}&action=get_queue&vehicle_type_id=0&queue_type=vip`);
        const data = await response.json();
        if (!data.success) { tbody.innerHTML = '<tr><td colspan="7" class="eq"><p>Failed to load VIP queue</p></td></tr>'; return; }

        const list = data.queue || [];
        const countEl = document.getElementById('vipCount');
        if (countEl) countEl.textContent = list.length + ' VIP';

        if (!list.length) {
            tbody.innerHTML = '<tr><td colspan="7" class="eq"><p>No VIP vehicles</p></td></tr>';
            return;
        }

        tbody.innerHTML = list.map((v, i) => `
            <tr class="qr vip-row">
                <td class="q-pos">#${i + 1}</td>
                <td class="q-pl">${plateHtml(v.plate_number)}</td>
                <td class="q-tp">${vehPic(v.icon, v.vehicle_type_name, 26)} ${escHtml(v.vehicle_type_name)}</td>
                <td>${parityBadge(v.plate_parity)}</td>
                <td class="q-tk">${escHtml(v.token)}</td>
                <td class="q-tm">${new Date(v.registered_at).toLocaleTimeString()}</td>
                <td><button type="button" onclick="showServeModal(${v.id}, ${jsStr(v.plate_number)}, ${jsStr(v.vehicle_type_name)})" class="srv-btn">${ICONS.serve} Serve</button> <button type="button" onclick="removeFromQueue(${v.id}, ${jsStr(v.plate_number)}, this)" class="action-btn action-btn-del"><svg class="icon" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M6 6l1 14h10l1-14"/></svg> Remove</button></td>
            </tr>
        `).join('');
    } catch (error) {
        tbody.innerHTML = '<tr><td colspan="7" class="eq"><p>Error loading VIP queue</p></td></tr>';
    }
}

async function handleVipRegister() {
    const plateInput = document.getElementById('vipPlate');
    const digits = plateDigits(plateInput.value);
    const vcat = plateCatSelected('vipCats');
    const vtypeId = document.getElementById('vipVehicleType').value;
    const btn = document.getElementById('vipRegBtn');

    if (!vcat) { showVipFb('Select the plate category (1-5)', 'err'); return; }
    if (!digits) { showVipFb('Enter a plate number', 'err'); return; }
    const vreg = plateRegSelected('vipRegs');
    if (!vreg) { showVipFb('Select the region (ET, AA, OR ...)', 'err'); return; }
    const plate = plateBuild(vcat, vreg, digits);
    if (!vtypeId) { showVipFb('Select a vehicle type', 'err'); return; }

    btn.disabled = true;
    const originalLabel = btn.textContent;
    btn.textContent = 'Adding…';

    try {
        const fd = new FormData();
        fd.append('action', 'register');
        fd.append('plate_number', plate);
        fd.append('vehicle_type_id', vtypeId);
        fd.append('driver_name', '');
        fd.append('driver_phone', '');
        fd.append('controller_id', currentController.id);

        const res = await fetch(API, { method: 'POST', body: fd });
        const data = await res.json();

        if (!data.success) {
            if (showBlockedPlate(data)) { showVipFb('Plate not accepted - see the warning', 'err'); return; }
            showVipFb(data.message || 'Failed to register vehicle', 'err'); return;
        }

        const queueId = data.data && data.data.id;
        if (queueId) {
            const fd2 = new FormData();
            fd2.append('action', 'move_to_vip');
            fd2.append('queue_id', queueId);
            const res2 = await fetch(API, { method: 'POST', body: fd2 });
            const data2 = await res2.json();
            if (!data2.success) {
                showVipFb('Registered, but could not move to VIP: ' + (data2.message || ''), 'err');
                loadStats(); loadQueue();
                return;
            }
        }

        showVipFb('Added to VIP queue — Token ' + (data.data ? data.data.token : ''), 'ok');
        plateInput.value = '';
        loadStats();
        loadVipQueue();
    } catch (error) {
        showVipFb('Connection error', 'err');
    } finally {
        btn.disabled = false;
        btn.textContent = originalLabel;
    }
}

function showVipFb(msg, type) {
    const fb = document.getElementById('vipFb');
    const fbMsg = document.getElementById('vipFbMsg');
    fb.className = 'vip-fb show ' + type;
    fbMsg.textContent = msg;
}

// ─── REGISTER VEHICLE (Register tab) ────────────────────────────────
async function handleRegisterVehicle() {
    const plateInput = document.getElementById('regPlate');
    const digits = plateDigits(plateInput.value);
    const cat = plateCatSelected('regCats');
    const btn = document.getElementById('mcRegBtn');

    if (!cat) { showMcFb('Select the plate category (1-5)', 'err'); return; }
    const reg = plateRegSelected('regRegs');
    if (!reg) { showMcFb('Select the region (ET, AA, OR ...)', 'err'); return; }
    if (!digits) { showMcFb('Enter the plate number', 'err'); return; }
    const plate = plateBuild(cat, reg, digits);
    if (!selectedVehicleTypeId) { showMcFb('Select a vehicle type', 'err'); return; }

    btn.disabled = true;
    const originalLabel = btn.textContent;
    btn.textContent = 'Registering…';

    try {
        const fd = new FormData();
        fd.append('action', 'register');
        fd.append('plate_number', plate);
        fd.append('vehicle_type_id', selectedVehicleTypeId);
        fd.append('driver_name', document.getElementById('regDriverName').value.trim());
        fd.append('driver_phone', document.getElementById('regDriverPhone').value.trim());
        fd.append('controller_id', currentController.id);

        const res = await fetch(API, { method: 'POST', body: fd });
        const data = await res.json();

        if (data.success) {
            showMcFb('Registered successfully', 'ok', data.data ? data.data.token : '');
            plateInput.value = '';
            document.getElementById('regDriverName').value = '';
            document.getElementById('regDriverPhone').value = '';
            updateRegParityHint();
            updateRegSummary();
            loadStats();
            loadQueue();
        } else {
            if (showBlockedPlate(data)) showMcFb('Plate not accepted - see the warning', 'err');
            else showMcFb(data.message || 'Failed to register vehicle', 'err');
        }
    } catch (error) {
        showMcFb('Connection error while registering vehicle', 'err');
    } finally {
        btn.disabled = false;
        btn.textContent = originalLabel;
    }
}

// Red full-screen warning used for blocked plates: {main, plate, rows:[[label, html]], hint}
function showPlateAlert(o) {
    const old = document.getElementById('wrongTypeAlert'); if (old) old.remove();
    const el = document.createElement('div'); el.id = 'wrongTypeAlert'; el.className = 'wt-overlay';
    el.innerHTML = '<div class="wt-box"><div class="wt-head"><span class="wt-ic">⚠️</span><b>' + escHtml(o.title || 'Plate blocked') + '</b></div>' +
        '<p class="wt-main">' + o.main + '</p>' +
        '<div class="wt-plate">' + plateHtml(o.plate) + '</div>' +
        '<table class="wt-tbl">' + (o.rows || []).map(r => '<tr><td>' + escHtml(r[0]) + '</td><td><b>' + r[1] + '</b></td></tr>').join('') + '</table>' +
        (o.hint ? '<p class="wt-hint">' + o.hint + '</p>' : '') +
        '<button type="button" class="wt-btn" onclick="document.getElementById(\'wrongTypeAlert\').remove()">OK</button></div>';
    document.body.appendChild(el);
}

// Returns true when the response was one of the blocked-plate cases and the red alert was shown.
function showBlockedPlate(d) {
    if (!d) return false;
    if (d.code === 'WRONG_VEHICLE_TYPE') {
        showPlateAlert({ title: 'Plate blocked', plate: d.plate,
            main: 'This plate number does <u>not</u> belong to <b>' + escHtml(d.requested_type) + '</b>.',
            rows: [['First registered as', escHtml(d.owner_type)], ['First plate', d.first_plate ? plateHtml(d.first_plate) : '--'], ['Day', escHtml(d.first_day)], ['Time', escHtml(d.first_time)], ['Station', escHtml(d.first_station)]],
            hint: 'Only an admin can correct the first registration. If it was a mistake, ask an admin to fix it in <b>Admin &rarr; Settings &rarr; Plate registry</b>.' });
        return true;
    }
    if (d.code === 'DUPLICATE_IN_QUEUE') {
        const qt = ({ normal: 'Normal queue', vip: 'VIP queue', waiting: 'Waiting list' })[d.queue_type] || d.queue_type;
        showPlateAlert({ title: 'Duplicate plate', plate: d.plate,
            main: 'This plate is <b>already registered</b> and is waiting in the queue.',
            rows: [['Vehicle type', escHtml(d.vehicle_type || '--')], ['Queue', escHtml(qt || '--')], ['Position', '#' + escHtml(d.position)], ['Token', escHtml(d.token)], ['Registered on', escHtml(d.first_day)], ['Time', escHtml(d.first_time)], ['Station', escHtml(d.first_station)]],
            hint: 'The same vehicle cannot be registered twice. Use the existing token.' });
        return true;
    }
    if (d.code === 'SERVED_TODAY' || d.code === 'FUEL_LIMIT') {
        const nxt = d.next_date ? new Date(d.next_date + 'T00:00:00').toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' }) : '--';
        const last = d.last_date ? new Date(d.last_date + 'T00:00:00').toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' }) : '--';
        showPlateAlert({ title: 'Already fuelled', plate: d.plate || '',
            main: 'This vehicle already received fuel and its <b>day limit has not ended</b>.',
            rows: [['Vehicle type', escHtml(d.vehicle_type || '--')], ['Last fill', escHtml(last)], ['Time', escHtml(d.served_at || '--')], ['Station', escHtml(d.station_name || '--')], ['Fuel limit', d.cooldown_days > 1 ? 'Every ' + escHtml(d.cooldown_days) + ' days' : 'Once a day'], ['Can fuel again on', escHtml(nxt)]],
            hint: d.days_left ? 'Allowed again in ' + escHtml(d.days_left) + ' day' + (d.days_left == 1 ? '' : 's') + '.' : '' });
        return true;
    }
    return false;
}

function showMcFb(msg, type, token) {
    const fb = document.getElementById('mcFb');
    const msgEl = document.getElementById('mcFbMsg');
    const tkEl = document.getElementById('mcFbTk');
    fb.className = 'mc-fb show ' + type;
    msgEl.textContent = msg;
    tkEl.textContent = token ? ('Token: ' + token) : '';
}

// ─── QUEUE ACTIONS (shared by Register / Waiting / VIP tabs) ────────
function showBulkImport() {
    document.getElementById('modalOverlay').style.display = 'block';
    document.getElementById('bulkImportModal').style.display = 'block';
}

function showServeModal(queueId, plate, type) {
    document.getElementById('serveQueueId').value = queueId;
    document.getElementById('servePlate').textContent = plate;
    document.getElementById('serveType').textContent = type;
    document.getElementById('modalOverlay').style.display = 'block';
    document.getElementById('serveModal').style.display = 'block';
}

function closeModal() {
    document.getElementById('modalOverlay').style.display = 'none';
    document.querySelectorAll('.modal').forEach(modal => {
        modal.style.display = 'none';
    });
}

async function handleBulkImport(event) {
    event.preventDefault();

    const submitBtn = event.target.querySelector('button[type="submit"]');
    const originalLabel = submitBtn.textContent;

    const bcat = plateCatSelected('bulkCats'), breg = plateRegSelected('bulkRegs');
    const lines = document.getElementById('bulkPlates').value.split(/[\r\n,;]+/).map(l => plateFromLine(l, bcat, breg));
    const needCat = document.getElementById('bulkPlates').value.split(/[\r\n,;]+/).some(l => l.trim() && !/[A-Za-z]/.test(l) && !/^[1-5]-/.test(l.trim()));
    if (needCat && (!bcat || !breg)) { showNotification(ICONS.error + ' Select the plate category and region first', 'error'); return; }

    const formData = new FormData();
    formData.append('action', 'bulk_import');
    formData.append('plates', lines.filter(Boolean).join('\n'));
    formData.append('vehicle_type_id', document.getElementById('bulkVehicleType').value);

    submitBtn.disabled = true;
    submitBtn.textContent = 'Importing…';

    try {
        const response = await fetch(API, {
            method: 'POST',
            body: formData
        });
        const data = await response.json();

        if (data.success) {
            showNotification(ICONS.success + ` Imported: ${data.imported}, Skipped: ${data.skipped}`, 'success');
            closeModal();
            document.getElementById('bulkImportForm').reset();
            refreshActiveTabData();
        } else {
            showNotification(ICONS.error + ' ' + escHtml(data.message || 'Import failed'), 'error');
        }
    } catch (error) {
        showNotification(ICONS.error + ' Error importing vehicles', 'error');
    } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = originalLabel;
    }
}

async function handleServe(event) {
    event.preventDefault();

    const submitBtn = event.target.querySelector('button[type="submit"]');
    const originalLabel = submitBtn.textContent;
    const gallons = parseFloat(document.getElementById('serveFuelGallons').value) || 0;
    const liters = parseFloat(document.getElementById('serveFuelLiters').value) || 0;

    if (gallons <= 0 && liters <= 0) {
        showNotification(ICONS.error + ' Enter the fuel amount served (gallons or liters)', 'error');
        return;
    }

    const formData = new FormData();
    formData.append('action', 'serve_vehicle');
    formData.append('queue_id', document.getElementById('serveQueueId').value);
    formData.append('fuel_gallons', gallons);
    formData.append('fuel_liters', liters);

    submitBtn.disabled = true;
    submitBtn.textContent = 'Serving…';

    try {
        const response = await fetch(API, {
            method: 'POST',
            body: formData
        });
        const data = await response.json();

        if (data.success) {
            showNotification(ICONS.success + ' Vehicle served successfully', 'success');
            closeModal();
            document.getElementById('serveForm').reset();
            refreshActiveTabData();
        } else {
            showNotification(ICONS.error + ' ' + escHtml(data.message || 'Failed to serve vehicle'), 'error');
        }
    } catch (error) {
        showNotification(ICONS.error + ' Error serving vehicle', 'error');
    } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = originalLabel;
    }
}

async function removeFromQueue(queueId, plate, btn) {
    const shown = String(plate || '').replace(/^[1-5]-/, '');
    if (!confirm('Remove plate ' + shown + ' from the queue?\n\nThe vehicle loses its place and must be registered again.')) return;
    const original = btn ? btn.innerHTML : null;
    if (btn) { btn.disabled = true; btn.innerHTML = 'Removing…'; }
    const fd = new FormData();
    fd.append('action', 'remove_from_queue');
    fd.append('queue_id', queueId);
    try {
        const res = await fetch(API, { method: 'POST', body: fd });
        const data = await res.json();
        if (data.success) {
            showNotification(ICONS.success + ' Plate removed from the queue', 'success');
            refreshActiveTabData();
            if (typeof loadStats === 'function') loadStats();
        } else {
            showNotification(ICONS.error + ' ' + escHtml(data.message || 'Failed to remove plate'), 'error');
        }
    } catch (e) {
        showNotification(ICONS.error + ' Error removing plate', 'error');
    } finally {
        if (btn) { btn.disabled = false; btn.innerHTML = original; }
    }
}

async function moveToVip(queueId, btn) {
    if (!confirm('Move this vehicle to VIP queue?')) return;

    const originalLabel = btn ? btn.innerHTML : null;
    if (btn) { btn.disabled = true; btn.innerHTML = ICONS.wait + ' Moving…'; }

    const formData = new FormData();
    formData.append('action', 'move_to_vip');
    formData.append('queue_id', queueId);

    try {
        const response = await fetch(API, {
            method: 'POST',
            body: formData
        });
        const data = await response.json();

        if (data.success) {
            showNotification(ICONS.success + ' Moved to VIP queue', 'success');
            refreshActiveTabData();
        } else {
            showNotification(ICONS.error + ' ' + escHtml(data.message || 'Failed to move vehicle'), 'error');
        }
    } catch (error) {
        showNotification(ICONS.error + ' Error moving vehicle', 'error');
    } finally {
        if (btn) { btn.disabled = false; btn.innerHTML = originalLabel; }
    }
}

async function moveToWaiting(queueId, btn) {
    if (!confirm('Move this vehicle to waiting queue?')) return;

    const originalLabel = btn ? btn.innerHTML : null;
    if (btn) { btn.disabled = true; btn.innerHTML = ICONS.wait + ' Moving…'; }

    const formData = new FormData();
    formData.append('action', 'move_to_waiting');
    formData.append('queue_id', queueId);

    try {
        const response = await fetch(API, {
            method: 'POST',
            body: formData
        });
        const data = await response.json();

        if (data.success) {
            showNotification(ICONS.success + ' Moved to waiting queue', 'success');
            refreshActiveTabData();
        } else {
            showNotification(ICONS.error + ' ' + escHtml(data.message || 'Failed to move vehicle'), 'error');
        }
    } catch (error) {
        showNotification(ICONS.error + ' Error moving vehicle', 'error');
    } finally {
        if (btn) { btn.disabled = false; btn.innerHTML = originalLabel; }
    }
}

// ─── QUEUE REPORT (served vehicles) ──────────────────────────────────
let reportRows = [];

function initReport() {
    const today = new Date().toISOString().split('T')[0];
    document.getElementById('reportDate').value = today;
}

async function loadReport() {
    const date = document.getElementById('reportDate').value || new Date().toISOString().split('T')[0];
    const tbody = document.getElementById('reportTableBody');
    tbody.innerHTML = '<tr><td colspan="6" class="eq"><p>Loading...</p></td></tr>';
    document.getElementById('reportMatchAlert').style.display = 'none';

    try {
        const res = await fetch(`${API}&action=get_report&date=${date}`);
        const data = await res.json();
        if (!data.success) { tbody.innerHTML = '<tr><td colspan="6" class="eq"><p>Failed to load report.</p></td></tr>'; return; }
        reportRows = data.report || [];
        document.getElementById('reportCount').textContent = reportRows.length + ' served';
        renderReportLiters(data.liters);
        renderReport(reportRows);
    } catch (e) {
        tbody.innerHTML = '<tr><td colspan="6" class="eq"><p>Error loading report.</p></td></tr>';
    }
}

function renderReportLiters(L) {
    const el = document.getElementById('reportLiters'); if (!el) return;
    if (!L || !L.served) { el.style.display = 'none'; return; }
    el.style.display = 'block';
    el.innerHTML = '<div class="lit-rep-top"><span><b>' + fmtL(L.liters) + ' L</b> served (est.)</span><span><b>' + fmtL(L.avg) + ' L</b> average per vehicle</span><span><b>' + fmtL(L.served) + '</b> vehicles</span></div>' +
        '<div class="lit-rep-chips">' + (L.by_type || []).filter(t => t.served).map(t => '<span class="lit-chip">' + (window.vehPic ? vehPic('', t.name, 20) : '') + escHtml(t.name) + ' &times; ' + t.served + (t.tank_liters !== null ? ' &middot; ' + fmtL(t.tank_liters) + ' L each' : ' &middot; tank not set') + ' = <b>' + fmtL(t.liters) + ' L</b></span>').join('') + '</div>' +
        (L.unknown ? '<small>' + L.unknown + ' vehicle(s) have no tank size set (ask the admin to set it on the vehicle type).</small>' : '');
}

function renderReport(rows) {
    const tbody = document.getElementById('reportTableBody');
    if (!rows.length) {
        tbody.innerHTML = '<tr><td colspan="6" class="eq"><p>No served vehicles for this date.</p></td></tr>';
        return;
    }
    tbody.innerHTML = rows.map((r, i) => {
        const time = r.served_at ? new Date(r.served_at.replace(' ', 'T')).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }) : '--';
        const typeName = (r.vehicle_type_icon ? r.vehicle_type_icon + ' ' : '') + (r.vehicle_type_name || r.vehicle_type_id || '--');
        return `<tr class="qr" data-plate="${escHtml((r.plate_number || '').toUpperCase())}">
            <td class="q-pos">${i + 1}</td>
            <td class="q-pl">${r.plate_number ? plateHtml(r.plate_number) : '--'}</td>
            <td class="q-tp">${escHtml(typeName)}</td>
            <td>${parityBadge(r.plate_parity)}</td>
            <td class="q-tk">${escHtml(r.token || '--')}</td>
            <td class="q-tm">${escHtml(time)}</td>
        </tr>`;
    }).join('');
}

function filterReport() {
    const q = (document.getElementById('reportSearch').value || '').toUpperCase().trim();
    if (!q) { renderReport(reportRows); document.getElementById('reportMatchAlert').style.display = 'none'; return; }
    const filtered = reportRows.filter(r => (r.plate_number || '').toUpperCase().includes(q));
    renderReport(filtered);
    const alert = document.getElementById('reportMatchAlert');
    if (filtered.length) {
        alert.style.display = 'block';
        document.getElementById('reportMatchText').textContent = filtered.length + ' match(es) found — this plate was already served today!';
    } else {
        alert.style.display = 'none';
    }
}

function clearReportSearch() {
    document.getElementById('reportSearch').value = '';
    document.getElementById('reportMatchAlert').style.display = 'none';
    renderReport(reportRows);
}

// ─── DUPLICATES TAB (Import & Check) ─────────────────────────────────
let impParsedPlates = [];   // all plates extracted from files
let impCleanPlates  = [];   // clean plates after server check
let impFilesData    = [];   // { name, plates[] } per file

function initImportVehicleTypes() {
    const sel = document.getElementById('impVehicleType');
    if (sel.options.length > 1) return; // already populated
    sel.innerHTML = '<option value="">Select vehicle type...</option>';
    vehicleTypes.forEach(t => {
        const o = document.createElement('option');
        o.value = t.id;
        o.textContent = `${t.icon} ${t.name}`;
        sel.appendChild(o);
    });
}

// ── Drag & drop handlers ──
function impDragOver(e) {
    e.preventDefault();
    document.getElementById('impDropzone').classList.add('drag-over');
}
function impDragLeave(e) {
    document.getElementById('impDropzone').classList.remove('drag-over');
}
function impDrop(e) {
    e.preventDefault();
    document.getElementById('impDropzone').classList.remove('drag-over');
    impFilesChosen(e.dataTransfer.files);
}

// ── File parsing entry point ──
async function impFilesChosen(fileList) {
    if (!fileList || !fileList.length) return;
    impFilesData = [];
    impParsedPlates = [];
    impCleanPlates  = [];
    document.getElementById('impResults').style.display = 'none';
    document.getElementById('impImportFb').style.display = 'none';

    const fileListEl = document.getElementById('impFileList');
    fileListEl.style.display = 'block';
    fileListEl.innerHTML = '<div style="font-size:11px;color:var(--mt);margin-bottom:8px;letter-spacing:1px;text-transform:uppercase;">Reading files…</div>';

    for (const file of fileList) {
        if (file.name.toLowerCase().endsWith('.zip')) {
            await parseZip(file);
        } else if (file.name.toLowerCase().endsWith('.txt')) {
            await parseTxt(file, file.name);
        }
    }

    impFilesData.forEach(f => { impParsedPlates.push(...f.plates); });

    renderFileList();
    if (impParsedPlates.length) {
        document.getElementById('impControls').style.display = 'block';
    }
}

async function parseTxt(file, name) {
    const text = await file.text();
    const plates = extractPlates(text);
    impFilesData.push({ name, plates });
}

async function parseZip(file) {
    try {
        const zip = await JSZip.loadAsync(file);
        const txtFiles = Object.values(zip.files).filter(f => !f.dir && f.name.toLowerCase().endsWith('.txt'));
        for (const zf of txtFiles) {
            const text = await zf.async('text');
            const plates = extractPlates(text);
            impFilesData.push({ name: zf.name, plates });
        }
    } catch (e) {
        console.error('ZIP parse error', e);
    }
}

function extractPlates(text) {
    return text.split(/[\r\n,;]+/)
        .map(l => l.replace(/[^A-Z0-9\-]/gi, '').toUpperCase().trim())
        .filter(p => p.length >= 2);
}

function renderFileList() {
    const el = document.getElementById('impFileList');
    if (!impFilesData.length) { el.style.display = 'none'; return; }
    el.innerHTML = impFilesData.map(f => `
        <div class="imp-file-item">
            <span class="imp-file-icon">${f.name.endsWith('.txt') || !f.name.includes('.') ? ICONS.doc : ICONS.folder}</span>
            <span class="imp-file-name">${escHtml(f.name)}</span>
            <span class="imp-file-count">${f.plates.length} plates</span>
        </div>`).join('') +
        `<div style="font-size:12px;color:var(--f);margin-top:8px;font-weight:700;">
            Total: ${impParsedPlates.length} plate numbers found
        </div>`;
}

// ── Run duplicate check via API ──
async function runImportCheck() {
    const vtype = document.getElementById('impVehicleType').value;
    if (!vtype) { showNotification(ICONS.error + ' Please select a vehicle type first', 'error'); return; }
    if (!impParsedPlates.length) { showNotification(ICONS.error + ' No plates loaded yet', 'error'); return; }

    const btn = document.querySelector('.imp-check-btn');
    btn.textContent = 'Checking…'; btn.disabled = true;

    try {
        const fd = new FormData();
        const icat = plateCatSelected('impCats'), ireg = plateRegSelected('impRegs');
        const built = impParsedPlates.map(l => plateFromLine(l, icat, ireg)).filter(Boolean);
        if (impParsedPlates.some(l => !/[A-Za-z]/.test(l) && !/^[1-5]-/.test(l)) && (!icat || !ireg)) {
            showNotification(ICONS.error + ' Select the plate category and region first', 'error'); return;
        }
        fd.append('action', 'check_import');
        fd.append('vehicle_type_id', vtype);
        fd.append('plates', built.join('\n'));

        const res = await fetch(API, { method: 'POST', body: fd });
        const data = await res.json();

        if (!data.success) { showNotification(ICONS.error + ' ' + escHtml(data.message), 'error'); return; }
        impCleanPlates = data.clean || [];
        renderCheckResults(data);
    } catch (e) {
        showNotification(ICONS.error + ' Error checking duplicates', 'error');
    } finally {
        btn.textContent = 'Check for Duplicates'; btn.disabled = false;
    }
}

function renderCheckResults(data) {
    document.getElementById('impTotal').textContent   = data.total;
    document.getElementById('impClean').textContent   = data.clean.length;
    document.getElementById('impInFile').textContent  = data.in_file.length;
    document.getElementById('impInQueue').textContent = data.in_queue.length;
    document.getElementById('impServed').textContent  = data.in_report.length;

    const flagged = new Map();
    data.in_file.forEach(p  => { const u = p.toUpperCase(); if (!flagged.has(u)) flagged.set(u, []); flagged.get(u).push('infile'); });
    data.in_queue.forEach(p => { const u = p.toUpperCase(); if (!flagged.has(u)) flagged.set(u, []); flagged.get(u).push('inqueue'); });
    data.in_report.forEach(p => { const u = p.toUpperCase(); if (!flagged.has(u)) flagged.set(u, []); flagged.get(u).push('served'); });
    (data.wrong_type || []).forEach(p => { const u = p.toUpperCase(); if (!flagged.has(u)) flagged.set(u, []); flagged.get(u).push('wrongtype'); });

    const dupSection = document.getElementById('impDupSection');
    if (flagged.size) {
        dupSection.style.display = 'block';
        let i = 1;
        const rows = Array.from(flagged.entries()).map(([plate, reasons]) => {
            const badges = reasons.map(r => {
                if (r === 'infile')  return '<span class="imp-badge imp-badge-infile">Dup in File</span>';
                if (r === 'inqueue') return '<span class="imp-badge imp-badge-inqueue">In Queue</span>';
                if (r === 'wrongtype') return '<span class="imp-badge imp-badge-inqueue" style="background:#d93025;color:#fff">Other vehicle type</span>';
                return '<span class="imp-badge imp-badge-served">Fuel limit</span>';
            }).join(' ');
            const detail = reasons.map(r => {
                if (r === 'infile')  return 'Appears more than once in the uploaded file(s)';
                if (r === 'inqueue') return 'Already registered in the active queue';
                if (r === 'wrongtype') return 'This plate was first registered under a different vehicle type';
                return 'Fuelled recently - the day limit for this vehicle type has not ended yet';
            }).join('; ');
            return `<tr>
                <td style="color:var(--mt);font-size:12px;">${i++}</td>
                <td><span class="imp-dup-plate">${escHtml(plate)}</span></td>
                <td>${badges}</td>
                <td style="font-size:12px;color:var(--mt);">${escHtml(detail)}</td>
            </tr>`;
        });
        document.getElementById('impDupBody').innerHTML = rows.join('');
    } else {
        dupSection.style.display = 'none';
    }

    const cleanSection = document.getElementById('impCleanSection');
    if (impCleanPlates.length) {
        cleanSection.style.display = 'block';
        document.getElementById('impImportCount').textContent = impCleanPlates.length;
        document.getElementById('impCleanList').innerHTML =
            impCleanPlates.map(p => `<span class="imp-clean-chip">${escHtml(p)}</span>`).join('');
    } else {
        cleanSection.style.display = 'none';
    }

    document.getElementById('impResults').style.display = 'block';
}

// ── Do the actual import of clean plates ──
async function doImportClean() {
    if (!impCleanPlates.length) return;
    const vtype = document.getElementById('impVehicleType').value;
    if (!vtype) { showNotification(ICONS.error + ' Select a vehicle type first', 'error'); return; }

    const btn = document.getElementById('impImportBtn');
    btn.disabled = true; btn.textContent = 'Importing…';
    const fb = document.getElementById('impImportFb');
    fb.style.display = 'none';

    try {
        const fd = new FormData();
        fd.append('action', 'bulk_import');
        fd.append('plates', impCleanPlates.join('\n'));
        fd.append('vehicle_type_id', vtype);

        const res = await fetch(API, { method: 'POST', body: fd });
        const data = await res.json();

        if (data.success) {
            fb.className = 'imp-import-fb ok';
            fb.textContent = `Import complete — ${data.imported} added, ${data.skipped} skipped.`;
            fb.style.display = 'block';
            showNotification(ICONS.success + ` Imported ${data.imported} vehicles`, 'success');
            refreshActiveTabData();
            impCleanPlates = [];
            document.getElementById('impImportCount').textContent = '0';
            document.getElementById('impCleanList').innerHTML = '';
            document.getElementById('impCleanSection').style.display = 'none';
        } else {
            fb.className = 'imp-import-fb err';
            fb.textContent = data.message || 'Import failed';
            fb.style.display = 'block';
        }
    } catch (e) {
        fb.className = 'imp-import-fb err';
        fb.textContent = 'Connection error';
        fb.style.display = 'block';
    } finally {
        btn.disabled = false;
        btn.innerHTML = `Import <span id="impImportCount">${impCleanPlates.length}</span> Plates into Queue`;
    }
}

function clearImport() {
    impParsedPlates = []; impCleanPlates = []; impFilesData = [];
    document.getElementById('impFileList').style.display = 'none';
    document.getElementById('impFileList').innerHTML = '';
    document.getElementById('impControls').style.display = 'none';
    document.getElementById('impResults').style.display = 'none';
    document.getElementById('impImportFb').style.display = 'none';
    document.getElementById('impFileInput').value = '';
}

// ─── NOTIFICATION ───────────────────────────────────────────────────
function escHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function showNotification(message, type = 'success') {
    const notification = document.getElementById('notification');
    notification.innerHTML = message;
    notification.className = `notification mc-toast ${type}`;
    notification.style.display = 'flex';

    setTimeout(() => {
        notification.style.display = 'none';
    }, 5000);
}
