// ═══════════════════════════════════════════════════════════════════
// ETEL MADEYA - CONTROLLER PANEL JAVASCRIPT
// ═══════════════════════════════════════════════════════════════════

let refreshInterval = null;
let activeTab = 'now';
let selectedVehicleTypeId = null;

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
    const tabs = document.getElementById('stTabs'); if (tabs) tabs.hidden = true;
    document.getElementById('loginScreen').style.display = 'flex';
    document.getElementById('mainPanel').style.display = 'none';
}

function showMainPanel() {
    document.getElementById('loginScreen').style.display = 'none';
    document.getElementById('mainPanel').style.display = 'block';

    document.getElementById('controllerName').textContent = currentController.full_name;
    document.getElementById('stationName').textContent = currentController.station_name;

    loadVehicleTypes();
    initReport();
    MadStaff.start();   // Now and Queue (controller-now-r1.js)

    // Auto-refresh every 20 seconds
    if (refreshInterval) clearInterval(refreshInterval);
    refreshInterval = setInterval(() => {
        if (!document.hidden) refreshActiveTabData();
    }, 20000);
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
        location.reload();
    } catch (error) {
        location.reload();
    }
}

// ─── REFRESH HELPER ─────────────────────────────────────────────────
function refreshActiveTabData() {
    loadStats();
    MadStaff.load();
}

// ─── TAB SWITCHING ──────────────────────────────────────────────────
function mcSwitchTab(tab) {
    document.querySelectorAll('#mainPanel .mc-tab-panel').forEach(p => p.classList.toggle('active', p.id === 'tab-' + tab));
    // Add a car, VIP and file import belong to Now and Queue; the bottom tab stays on where they came from.
    const own = { register: 'now', duplicates: 'now', vip: 'queue' }[tab] || tab;
    document.querySelectorAll('#stTabs .mc-tab').forEach(b => b.classList.toggle('active', b.dataset.tab === own));
    activeTab = tab;
    window.scrollTo(0, 0);
    if (tab === 'report') loadReport();
    else if (tab === 'duplicates') initImportVehicleTypes();
    else refreshActiveTabData();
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
        const data = await (await fetch(`${API}&action=get_stats`)).json();
        if (!data.success) return;
        const s = data.stats || {};
        renderLitersStrip(s.liters);
        renderFuelCard(s.fuel);
        renderDayCard(s.day, s.liters);
        MadStaff.stats(s);
    } catch (error) {
        console.error('Error loading stats:', error);
    }
}

// ─── QUEUE ACTIONS (shared by Register / Waiting / VIP tabs) ────────
function showBulkImport() {
    document.getElementById('modalOverlay').style.display = 'block';
    document.getElementById('bulkImportModal').style.display = 'block';
}

function closeModal() {
    document.getElementById('modalOverlay').style.display = 'none';
    document.querySelectorAll('.modal').forEach(modal => {
        modal.style.display = 'none';
    });
}

function parityBadge(parity) {
    if (parity === 'even') return '<span class="par-badge even">Even</span>';
    if (parity === 'odd') return '<span class="par-badge odd">Odd</span>';
    return '<span style="color:var(--mt)">—</span>';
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
