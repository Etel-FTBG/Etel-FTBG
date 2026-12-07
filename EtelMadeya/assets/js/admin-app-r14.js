// ═══════════════════════════════════════════════════════════════════
// ETEL MADEYA - ADMIN PANEL JAVASCRIPT
// ═══════════════════════════════════════════════════════════════════

let refreshInterval = null;
let clockInterval = null;
let controllersCache = [];
let vehicleTypesCache = [];

// ─── INITIALIZATION ─────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
    checkSession();
});

// ─── AUTHENTICATION ─────────────────────────────────────────────────
async function checkSession() {
    try {
        const response = await fetch(`${API}?action=check_session`);
        const data = await response.json();

        if (data.logged_in) {
            currentAdmin = data.admin;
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

    document.getElementById('adminName').textContent = currentAdmin.full_name;

    startClock();
    loadDashboard();

    // Auto-refresh dashboard every 60 seconds
    refreshInterval = setInterval(() => {
        if (document.querySelector('#dashboardTab.active')) {
            loadDashboard();
        }
    }, 60000);
}

function startClock() {
    const dateEl = document.getElementById('amHdrDate');
    const timeEl = document.getElementById('amHdrTime');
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
    formData.append('action', 'admin_etelid_login');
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
            currentAdmin = data.admin;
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
        await fetch(`${API}?action=logout`, { method: 'POST' });
        if (refreshInterval) clearInterval(refreshInterval);
        if (clockInterval) clearInterval(clockInterval);
        location.reload();
    } catch (error) {
        location.reload();
    }
}

// ─── TAB NAVIGATION ─────────────────────────────────────────────────
function showTab(tabName) {
    // Update nav items
    document.querySelectorAll('.am-tab').forEach(item => {
        item.classList.remove('active');
        if (item.dataset.tab === tabName) {
            item.classList.add('active');
        }
    });

    // Update tab content
    document.querySelectorAll('.tab-content').forEach(tab => {
        tab.classList.remove('active');
    });
    document.getElementById(tabName + 'Tab').classList.add('active');

    // Load tab data
    switch(tabName) {
        case 'dashboard':
            loadDashboard();
            break;
        case 'controllers':
            loadControllers();
            break;
        case 'vehicles':
            loadVehicleTypes();
            break;
        case 'queue':
            loadQueueMonitor();
            break;
        case 'reports':
            initLitersReport(); initFuelDeliveries(); loadDayClosings();
            break;
        case 'settings':
            loadSettings(); loadFuelAlertConfig();
            break;
    }
}

// ─── DASHBOARD ──────────────────────────────────────────────────────
async function loadDashboard() {
    try {
        const response = await fetch(`${API}?action=get_dashboard_stats`);
        const data = await response.json();

        if (data.success) {
            // Update stats (thousand separators - a queue can realistically
            // hit 4+ digits and "5624" is harder to scan at a glance than "5,624")
            document.getElementById('statControllers').textContent = Number(data.stats.controllers).toLocaleString();
            document.getElementById('statQueued').textContent = Number(data.stats.total_queued).toLocaleString();
            document.getElementById('statServedToday').textContent = Number(data.stats.served_today).toLocaleString();
            document.getElementById('statVehicleTypes').textContent = Number(data.stats.vehicle_types).toLocaleString();

            renderLiters(data);

            // Display recent activity
            const activityDiv = document.getElementById('recentActivity');
            if (data.activity.length === 0) {
                activityDiv.innerHTML = '<p class="empty-state">No recent activity</p>';
            } else {
                activityDiv.innerHTML = data.activity.map(a => `
                    <div class="activity-item">
                        <strong>${escHtml(a.full_name)}</strong> ${escHtml(a.action)}
                        <br><small>${escHtml(new Date(a.created_at).toLocaleString())}</small>
                    </div>
                `).join('');
            }

            // Display controller status
            const statusDiv = document.getElementById('controllerStatus');
            if (data.controllers.length === 0) {
                statusDiv.innerHTML = '<p class="empty-state">No controllers</p>';
            } else {
                statusDiv.innerHTML = data.controllers.map(c => `
                    <div class="controller-item">
                        <strong>${escHtml(c.station_name)}</strong>
                        <br>${escHtml(c.full_name)}
                        <br><small>Queued: ${Number(c.queued_count).toLocaleString()}</small>
                    </div>
                `).join('');
            }
        }
    } catch (error) {
        console.error('Error loading dashboard:', error);
    }

    loadServedTrend();
    loadFuelSnapshot();
}

function prFillSelects() {
    const cats = (kept, none) => `<option value="">${kept}</option>` + (none ? '<option value="none">Remove category</option>' : '') + PLATE_CATS.map(c => `<option value="${c.c}">${c.c} - ${escHtml(c.name)}</option>`).join('');
    const regs = (kept, none) => `<option value="">${kept}</option>` + (none ? '<option value="NONE">Remove region</option>' : '') + PLATE_REGIONS.map(g => `<option value="${g.c}">${g.c} - ${escHtml(g.name)}</option>`).join('');
    const types = kept => `<option value="">${kept}</option>` + vehicleTypesCache.map(t => `<option value="${t.id}">${escHtml(t.name)}</option>`).join('');
    const put = (id, html) => { const e = document.getElementById(id); if (e && !e.dataset.filled) { e.innerHTML = html; e.dataset.filled = '1'; } };
    put('prFCat', cats('Any category', false)); put('prFReg', regs('Any region', false)); put('prFType', types('Any vehicle type'));
    put('prBCat', cats('Keep category', true)); put('prBReg', regs('Keep region', true)); put('prBType', types('Keep vehicle type'));
}
function prSelected() { return Array.from(document.querySelectorAll('#prResults .pr-pick:checked')).map(c => c.value); }
function prUpdateCount() { const e = document.getElementById('prSelCount'); if (e) e.textContent = '(' + prSelected().length + ')'; }
function prToggleAll(on) { document.querySelectorAll('#prResults .pr-pick').forEach(c => { c.checked = on; }); prUpdateCount(); }
async function searchPlateRegistry() {
    const q = document.getElementById('prSearch').value.trim();
    const box = document.getElementById('prResults');
    if (!vehicleTypesCache.length) await loadVehicleTypes();
    prFillSelects();
    const cat = document.getElementById('prFCat').value, reg = document.getElementById('prFReg').value, type = document.getElementById('prFType').value;
    const bulk = document.getElementById('prBulk');
    if (!q && !cat && !reg && !type) { box.innerHTML = ''; bulk.style.display = 'none'; return; }
    box.innerHTML = '<p class="empty-state">Searching...</p>';
    try {
        const res = await fetch(`${API}?action=get_plate_registry&q=${encodeURIComponent(q)}&cat=${cat}&reg=${reg}&type=${type}`);
        const d = await res.json();
        if (!d.success || !d.rows.length) { box.innerHTML = '<p class="empty-state">No plate found - it has not been registered yet.</p>'; bulk.style.display = 'none'; return; }
        bulk.style.display = '';
        document.getElementById('prAll').checked = false;
        box.innerHTML = (d.rows.length >= 300 ? '<p class="am-note">Showing the newest 300 plates - narrow the search to see others.</p>' : '') + d.rows.map(r => {
            const key = escHtml(r.plate_number);
            const opts = vehicleTypesCache.map(t => `<option value="${t.id}" ${t.id == r.vehicle_type_id ? 'selected' : ''}>${escHtml(t.name)}</option>`).join('');
            const cat = plateCode(r.plate_number), reg = plateRegion(r.plate_number);
            const catOpts = '<option value="">No category</option>' + PLATE_CATS.map(c => `<option value="${c.c}" ${c.c == cat ? 'selected' : ''}>${c.c} - ${escHtml(c.name)}</option>`).join('');
            const regOpts = '<option value="">No region</option>' + PLATE_REGIONS.map(g => `<option value="${g.c}" ${g.c == reg ? 'selected' : ''}>${g.c} - ${escHtml(g.name)}</option>`).join('');
            const when = r.first_registered_at ? new Date(r.first_registered_at.replace(' ', 'T')).toLocaleString() : '';
            return `<div class="pr-row" data-plate="${key}"><div class="pr-top"><label class="pr-pickl"><input type="checkbox" class="pr-pick" value="${key}" onchange="prUpdateCount()"><b>${plateHtml(r.plate_number)}</b></label><small>First registered ${escHtml(when)}${r.station_name ? ' at ' + escHtml(r.station_name) : ''}</small></div>
                <div class="pr-act"><select class="pr-cat" title="Plate category">${catOpts}</select><select class="pr-reg" title="Region">${regOpts}</select></div>
                <div class="pr-act" style="margin-top:8px"><select class="pr-type" title="Vehicle type">${opts}</select>
                <button type="button" class="am-btn" onclick="savePlateRegistry(this)">Save</button>
                <button type="button" class="am-btn ghost" onclick="releasePlateRegistry('${key}')">Release</button>
                ${r.claimed ? `<button type="button" class="am-btn ghost" title="Saved in a driver's My Vehicles" onclick="unlinkDriverVehicle('${key}')">Unlink driver</button>` : ''}</div></div>`;
        }).join('');
        prUpdateCount();
    } catch (e) { box.innerHTML = '<p class="empty-state">Search failed</p>'; }
}
async function savePlateRegistry(btn) {
    const row = btn.closest('.pr-row'), plate = row.getAttribute('data-plate');
    const cat = row.querySelector('.pr-cat').value, reg = row.querySelector('.pr-reg').value;
    const digits = String(plate).replace(/^[1-5]-/, '').replace(/^[A-Z]{2}-/, '');
    const fd = new FormData(); fd.append('action', 'set_plate_registry'); fd.append('plate_number', plate);
    fd.append('new_plate', (cat ? cat + '-' : '') + (reg ? reg + '-' : '') + digits);
    fd.append('vehicle_type_id', row.querySelector('.pr-type').value);
    const d = await (await fetch(API, { method: 'POST', body: fd })).json();
    showNotification((d.success ? ICONS.success : ICONS.error) + ' ' + escHtml(d.message || ''), d.success ? 'success' : 'error');
    if (d.success) { document.getElementById('prSearch').value = d.plate_number || plate; searchPlateRegistry(); loadPlateLog(true); }
}
async function bulkPlateRegistry() {
    const plates = prSelected();
    if (!plates.length) { showNotification(ICONS.error + ' Select at least one plate', 'error'); return; }
    const nc = document.getElementById('prBCat').value, ng = document.getElementById('prBReg').value, nt = document.getElementById('prBType').value;
    if (!nc && !ng && !nt) { showNotification(ICONS.error + ' Choose a new category, region or vehicle type', 'error'); return; }
    if (!confirm('Change ' + plates.length + ' plate(s)?')) return;
    const fd = new FormData(); fd.append('action', 'bulk_plate_registry'); fd.append('plates', JSON.stringify(plates));
    fd.append('new_cat', nc); fd.append('new_reg', ng); fd.append('vehicle_type_id', nt);
    const d = await (await fetch(API, { method: 'POST', body: fd })).json();
    showNotification((d.success ? ICONS.success : ICONS.error) + ' ' + escHtml(d.message || ''), d.success ? 'success' : 'error');
    if (d.success && d.skipped && d.skipped.length) alert('Skipped:\n' + d.skipped.join('\n'));
    if (d.success) { searchPlateRegistry(); loadPlateLog(true); }
}
async function undoPlateChange(id) {
    if (!confirm('Undo this plate registry change?')) return;
    const fd = new FormData(); fd.append('action', 'undo_plate_registry'); fd.append('log_id', id);
    const d = await (await fetch(API, { method: 'POST', body: fd })).json();
    showNotification((d.success ? ICONS.success : ICONS.error) + ' ' + escHtml(d.message || ''), d.success ? 'success' : 'error');
    loadPlateLog(true); if (d.success && document.getElementById('prSearch').value.trim()) searchPlateRegistry();
}
async function loadPlateLog(force) {
    const list = document.getElementById('prLogList'); if (!list) return;
    const q = document.getElementById('prLogQ').value.trim();
    list.innerHTML = '<p class="empty-state">Loading...</p>';
    try {
        const d = await (await fetch(`${API}?action=get_plate_registry_log&q=${encodeURIComponent(q)}`)).json();
        if (!d.success || !d.rows.length) { list.innerHTML = '<p class="empty-state">No changes logged yet.</p>'; return; }
        const label = { edit: 'Edited', bulk: 'Bulk fix', release: 'Released', undo: 'Undone' };
        list.innerHTML = d.rows.map(r => {
            const when = new Date(String(r.created_at).replace(' ', 'T')).toLocaleString();
            const plate = r.action === 'release' ? plateHtml(r.old_plate) : (r.old_plate === r.new_plate ? plateHtml(r.new_plate) : plateHtml(r.old_plate) + ' &rarr; ' + plateHtml(r.new_plate));
            const type = r.action === 'release' ? (r.old_type ? 'was ' + escHtml(r.old_type) : '') : (r.old_type !== r.new_type ? escHtml(r.old_type || '-') + ' &rarr; ' + escHtml(r.new_type || '-') : escHtml(r.new_type || ''));
            const undo = r.action === 'undo' ? '' : (r.restored_at ? '<span class="pr-done">Undone</span>' : `<button type="button" class="am-btn ghost pr-undo" onclick="undoPlateChange(${r.id})">Undo</button>`);
            const plateTxt = r.action === 'undo' ? (r.old_plate && r.new_plate && r.old_plate !== r.new_plate ? plateHtml(r.old_plate) + ' &rarr; ' + plateHtml(r.new_plate) : plateHtml(r.new_plate || r.old_plate)) : plate;
            return `<div class="pr-logrow"><div class="pr-logtop"><div><span class="pr-tag pr-${r.action}">${label[r.action] || r.action}</span> ${plateTxt}</div>${undo}</div><small>${type ? type + ' &middot; ' : ''}by ${escHtml(r.admin_name || 'admin')} &middot; ${escHtml(when)}</small></div>`;
        }).join('');
    } catch (e) { list.innerHTML = '<p class="empty-state">Could not load the log</p>'; }
}
async function unlinkDriverVehicle(plate) {
    if (!confirm('Unlink ' + plate + ' from the driver account that saved it? That driver (or another) can then save it again.')) return;
    const fd = new FormData(); fd.append('action', 'unlink_driver_vehicle'); fd.append('plate_number', plate);
    const d = await (await fetch(API, { method: 'POST', body: fd })).json();
    showNotification((d.success ? ICONS.success : ICONS.error) + ' ' + escHtml(d.message || ''), d.success ? 'success' : 'error');
    if (d.success) searchPlateRegistry();
}
async function releasePlateRegistry(plate) {
    if (!confirm('Release plate ' + plate + '? It can then be registered under any vehicle type again.')) return;
    const fd = new FormData(); fd.append('action', 'delete_plate_registry'); fd.append('plate_number', plate);
    const d = await (await fetch(API, { method: 'POST', body: fd })).json();
    showNotification((d.success ? ICONS.success : ICONS.error) + ' ' + escHtml(d.message || ''), d.success ? 'success' : 'error');
    if (d.success) { searchPlateRegistry(); loadPlateLog(true); }
}

function fuelBadge(f) {
    if (!f || !f.set) return '<span style="opacity:.5">not entered</span>';
    const n = v => Number(v || 0).toLocaleString(undefined, { maximumFractionDigits: 1 });
    const cls = { ok: 'fb-ok', low: 'fb-low', short: 'fb-bad', out: 'fb-bad' }[f.status] || 'fb-ok';
    const txt = { ok: 'OK', low: 'Low', short: 'Short by ' + n(f.short_by) + ' L', out: 'EMPTY' }[f.status] || '';
    return `<span class="fb ${cls}">${n(f.remaining)} L &middot; ${txt}</span>`;
}
function renderLiters(data) {
    const L = (data.stats && data.stats.liters) || {};
    const n = v => Number(v || 0).toLocaleString(undefined, { maximumFractionDigits: 1 });
    const set = (id, v) => { const e = document.getElementById(id); if (e) e.textContent = v; };
    set('litToday', n(L.liters) + ' L'); set('litAvg', n(L.avg) + ' L'); set('litQueue', n(L.queue_liters) + ' L');
    const st = document.getElementById('litStations');
    if (st) st.innerHTML = (data.controllers || []).length ? '<table class="lit-tbl"><thead><tr><th>Station</th><th>Served</th><th>Est. liters</th><th>Avg / vehicle</th><th>Queue needs</th><th>Fuel left</th></tr></thead><tbody>' +
        data.controllers.map(c => `<tr><td>${escHtml(c.station_name)}${c.region ? '<br><small style="opacity:.65">' + escHtml(c.region) + '</small>' : ''}</td><td>${n(c.served_today)}</td><td><b>${n(c.est_liters)} L</b></td><td>${n(c.avg_liters)} L</td><td>${n(c.queue_liters)} L</td><td>${fuelBadge(c.fuel)}</td></tr>`).join('') + '</tbody></table>'
        : '<p class="empty-state">No stations</p>';
    const ty = document.getElementById('litTypes');
    if (ty) ty.innerHTML = (L.by_type || []).length ? '<table class="lit-tbl"><thead><tr><th>Vehicle type</th><th>Tank</th><th>Served</th><th>Est. liters</th></tr></thead><tbody>' +
        L.by_type.map(t => `<tr><td>${escHtml(t.name)}</td><td>${t.tank_liters === null ? '<span style="opacity:.5">not set</span>' : n(t.tank_liters) + ' L'}</td><td>${n(t.served)}</td><td><b>${n(t.liters)} L</b></td></tr>`).join('') + '</tbody></table>'
        + (L.unknown ? `<p class="lit-hint">${n(L.unknown)} served vehicle(s) have no tank size set and are not counted.</p>` : '')
        : '<p class="empty-state">No vehicles served yet today</p>';
}

let servedTrendChart = null;
async function loadServedTrend() {
    const wrap = document.getElementById('chartServedTrend').parentElement;
    try {
        const response = await fetch(`${API}?action=get_served_trend`);
        const data = await response.json();
        if (!data.success || !data.trend || !data.trend.length) {
            if (servedTrendChart) { servedTrendChart.destroy(); servedTrendChart = null; }
            wrap.innerHTML = '<p class="empty-state">No served-vehicle data yet</p>';
            return;
        }
        if (!document.getElementById('chartServedTrend')) {
            wrap.innerHTML = '<canvas id="chartServedTrend"></canvas>';
        }

        const labels = data.trend.map(r => new Date(r.report_date).toLocaleDateString('en-US', {month:'short', day:'numeric'}));
        const served = data.trend.map(r => Number(r.served));

        const ctx = document.getElementById('chartServedTrend').getContext('2d');
        if (servedTrendChart) servedTrendChart.destroy();
        servedTrendChart = new Chart(ctx, {
            type: 'line',
            data: { labels, datasets: [{
                label: 'Vehicles Served', data: served, fill: true,
                borderColor: '#E67E22', backgroundColor: 'rgba(230,126,34,.12)',
                tension: .4, pointRadius: 3, pointBackgroundColor: '#E67E22'
            }]},
            options: { responsive: true, maintainAspectRatio: false,
                plugins: { legend: { labels: { color: '#f5e6c0' } } },
                scales: {
                    x: { ticks: { color: '#c9a96e', maxTicksLimit: 8 }, grid: { color: 'rgba(180,130,30,.15)' } },
                    y: { ticks: { color: '#c9a96e', precision: 0 }, grid: { color: 'rgba(180,130,30,.15)' } }
                }
            }
        });
    } catch (error) {
        console.error('Error loading served trend:', error);
    }
}

async function loadFuelSnapshot() {
    try {
        const response = await fetch(`${API}?action=get_fuel_snapshot`);
        const data = await response.json();
        const wrap = document.getElementById('fuelSnapshot');
        if (!data.success) return;

        if (data.fuel.length === 0) {
            wrap.innerHTML = '<p class="empty-state">No fuel stock recorded</p>';
            return;
        }
        wrap.innerHTML = data.fuel.map(f => {
            const stock = Number(f.stock_liters), quota = Number(f.quota_liters);
            if (quota <= 0) {
                return `
                    <div class="fuel-card">
                        <div class="fuel-card-hdr">
                            <b>${escHtml(f.fuel_type)}</b>
                            <span>${stock.toLocaleString()} L -- no quota set</span>
                        </div>
                        <div class="fuel-bar"></div>
                    </div>`;
            }
            const pct = Math.min(100, Math.round((stock / quota) * 100));
            const low = pct < 20;
            return `
                <div class="fuel-card">
                    <div class="fuel-card-hdr">
                        <b>${escHtml(f.fuel_type)}</b>
                        <span>${stock.toLocaleString()} / ${quota.toLocaleString()} L</span>
                    </div>
                    <div class="fuel-bar"><div class="fuel-bar-fill${low ? ' low' : ''}" style="width:${pct}%"></div></div>
                </div>`;
        }).join('');
    } catch (error) {
        console.error('Error loading fuel snapshot:', error);
    }
}

// ─── CONTROLLERS ────────────────────────────────────────────────────
async function loadControllers() {
    try {
        const response = await fetch(`${API}?action=get_controllers`);
        const data = await response.json();

        if (data.success) {
            displayControllers(data.controllers);
        }
    } catch (error) {
        console.error('Error loading controllers:', error);
    }
}

function displayControllers(controllers) {
    controllersCache = controllers;
    const tbody = document.getElementById('controllersTableBody');

    if (controllers.length === 0) {
        tbody.innerHTML = '<tr><td colspan="8" class="empty-state">No controllers found</td></tr>';
        return;
    }

    tbody.innerHTML = controllers.map(c => `
        <tr>
            <td>${c.id}</td>
            <td><strong>${escHtml(c.username)}</strong></td>
            <td>${escHtml(c.full_name)}</td>
            <td>${escHtml(c.station_name)}</td>
            <td>${escHtml(c.phone || '-')}</td>
            <td><span class="status-badge status-${c.is_active ? 'active' : 'inactive'}">${c.is_active ? 'Active' : 'Inactive'}</span></td>
            <td>${c.last_login ? escHtml(new Date(c.last_login).toLocaleString()) : 'Never'}</td>
            <td>
                <button onclick="editController(${c.id})" class="action-btn action-btn-serve">${ICONS.edit} Edit</button>
                <button onclick="deleteController(${c.id}, this)" class="action-btn action-btn-wait">${ICONS.delete} Delete</button>
            </td>
        </tr>
    `).join('');
}

// Shared by Add/Edit Controller modals - a checkbox per active vehicle
// type, plus a leading note explaining the empty-selection default.
function renderVehicleTypeCheckboxes(idPrefix, selectedIds) {
    if (!vehicleTypesCache.length) {
        return '<p class="am-note">No vehicle types configured yet - add some under Vehicle Types first.</p>';
    }
    const selected = new Set((selectedIds || []).map(Number));
    return `
        <p class="am-hint">Leave all unchecked to allow every vehicle type at this station.</p>
        <div class="am-vtype-checks">
            ${vehicleTypesCache.map(t => `
                <label class="am-check-label" for="${idPrefix}Vt${t.id}">
                    <input type="checkbox" id="${idPrefix}Vt${t.id}" value="${t.id}" class="${idPrefix}-vtype-cb" ${selected.has(Number(t.id)) ? 'checked' : ''}>
                    ${vehPic(t.icon, t.name, 26)} ${escHtml(t.name)}
                </label>
            `).join('')}
        </div>
    `;
}

function parityOptionsHtml(selected) {
    const opts = [['all', 'All plates (no restriction)'], ['odd', 'Odd-numbered only'], ['even', 'Even-numbered only']];
    return opts.map(([value, label]) => `<option value="${value}" ${selected === value ? 'selected' : ''}>${label}</option>`).join('');
}

async function showAddController() {
    if (!vehicleTypesCache.length) await loadVehicleTypes();

    const modal = `
        <div class="modal" style="display:block">
            <div class="modal-content am-modal">
                <div class="modal-header">
                    <h2>Add Controller</h2>
                    <button onclick="closeModal()" class="close-btn">${ICONS.close}</button>
                </div>
                <form onsubmit="handleAddController(event)">
                    <p class="am-note">
                        Sign-in uses EtelID, not a local password. This controller can access the
                        Controller Panel once their EtelID phone number matches the Phone field below.
                    </p>
                    <div class="form-group">
                        <label for="ctrlUsername">Username *</label>
                        <input type="text" id="ctrlUsername" class="form-control" required>
                    </div>
                    <div class="form-group">
                        <label for="ctrlFullName">Full Name *</label>
                        <input type="text" id="ctrlFullName" class="form-control" required>
                    </div>
                    <div class="form-group">
                        <label for="ctrlPhone">Phone (must match their EtelID) *</label>
                        <input type="tel" id="ctrlPhone" class="form-control" required>
                    </div>
                    <div class="form-group">
                        <label for="ctrlStation">Station Name</label>
                        <input type="text" id="ctrlStation" class="form-control" value="Etel Madeya Gas Station">
                    </div>
                    <div class="form-group">
                        <label for="ctrlParity">Plate Parity Rule (odd/even day)</label>
                        <select id="ctrlParity" class="form-control">${parityOptionsHtml('all')}</select>
                    </div>
                    <div class="form-group">
                        <label>Vehicle Types Served at This Station</label>
                        ${renderVehicleTypeCheckboxes('ctrl', [])}
                    </div>
                    ${stationGeoFields('ctrl', {})}
                    <div class="modal-actions">
                        <button type="button" onclick="closeModal()" class="btn-secondary">Cancel</button>
                        <button type="submit" class="btn-primary">Add Controller</button>
                    </div>
                </form>
            </div>
        </div>
    `;

    document.getElementById('modalContainer').innerHTML = modal;
    document.getElementById('modalOverlay').style.display = 'block';
}


function stationGeoFields(prefix, c) {
    c = c || {};
    const open = c.is_open === undefined || c.is_open === null ? 1 : Number(c.is_open);
    return `
        <div class="form-group">
            <label for="${prefix}Region">Region / city (drivers pick it on Live Stations)</label>
            <input type="text" id="${prefix}Region" class="form-control" maxlength="60" list="madRegionList" placeholder="e.g. Hawassa" value="${escHtml(c.region || '')}">
            <datalist id="madRegionList">${['Addis Ababa','Hawassa','Shashemene','Adama','Bishoftu','Bahir Dar','Dire Dawa','Mekelle','Jimma','Gondar','Dessie','Arba Minch','Dilla','Wolaita Sodo','Hosaena','Harar','Jijiga','Nekemte','Assosa','Semera','Gambela'].map(r => `<option value="${r}">`).join('')}</datalist>
        </div>
        <div class="form-group">
            <label class="am-check-label" for="${prefix}IsOpen">
                <input type="checkbox" id="${prefix}IsOpen" ${open ? 'checked' : ''}>
                Open today (shown to drivers on the live map)
            </label>
        </div>
        <div class="form-group">
            <label for="${prefix}Hours">Opening hours (optional, e.g. 06:00-22:00)</label>
            <input type="text" id="${prefix}Hours" class="form-control" maxlength="60" value="${escHtml(c.open_hours || '')}">
        </div>
        <div class="form-group">
            <label>Station location (for the drivers' live map)</label>
            <div style="display:flex;gap:8px">
                <input type="number" step="any" id="${prefix}Lat" class="form-control" placeholder="Latitude" value="${c.latitude != null ? escHtml(String(c.latitude)) : ''}">
                <input type="number" step="any" id="${prefix}Lng" class="form-control" placeholder="Longitude" value="${c.longitude != null ? escHtml(String(c.longitude)) : ''}">
            </div>
            <button type="button" class="btn-secondary" style="margin-top:8px" onclick="useMyLocation('${prefix}')">Use my current location</button>
        </div>`;
}
function useMyLocation(prefix) {
    if (!navigator.geolocation) { alert('Location is not available on this device'); return; }
    navigator.geolocation.getCurrentPosition(function (p) {
        document.getElementById(prefix + 'Lat').value = p.coords.latitude.toFixed(6);
        document.getElementById(prefix + 'Lng').value = p.coords.longitude.toFixed(6);
    }, function () { alert('Could not get your location - allow location access or type the coordinates'); }, { enableHighAccuracy: true, timeout: 15000 });
}
function appendStationGeo(fd, prefix) {
    fd.append('is_open', document.getElementById(prefix + 'IsOpen').checked ? 1 : 0);
    fd.append('open_hours', document.getElementById(prefix + 'Hours').value);
    fd.append('region', document.getElementById(prefix + 'Region').value);
    fd.append('latitude', document.getElementById(prefix + 'Lat').value);
    fd.append('longitude', document.getElementById(prefix + 'Lng').value);
}

async function handleAddController(event) {
    event.preventDefault();

    const submitBtn = event.target.querySelector('button[type="submit"]');
    const originalLabel = submitBtn.textContent;

    const formData = new FormData();
    formData.append('action', 'create_controller');
    formData.append('username', document.getElementById('ctrlUsername').value);
    formData.append('full_name', document.getElementById('ctrlFullName').value);
    formData.append('phone', document.getElementById('ctrlPhone').value);
    formData.append('station_name', document.getElementById('ctrlStation').value);
    formData.append('odd_even_rule', document.getElementById('ctrlParity').value);
    appendStationGeo(formData, 'ctrl');
    document.querySelectorAll('.ctrl-vtype-cb:checked').forEach(cb => formData.append('vehicle_type_ids[]', cb.value));

    submitBtn.disabled = true;
    submitBtn.textContent = 'Adding…';

    try {
        const response = await fetch(API, {
            method: 'POST',
            body: formData
        });
        const data = await response.json();

        if (data.success) {
            showNotification(ICONS.success + ' Controller added successfully', 'success');
            closeModal();
            loadControllers();
        } else {
            showNotification(ICONS.error + ' ' + escHtml(data.message || 'Failed to add controller'), 'error');
        }
    } catch (error) {
        showNotification(ICONS.error + ' Error adding controller', 'error');
    } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = originalLabel;
    }
}

async function editController(id) {
    const c = controllersCache.find(x => x.id == id);
    if (!c) { showNotification(ICONS.error + ' Controller not found - refresh and try again', 'error'); return; }
    if (!vehicleTypesCache.length) await loadVehicleTypes();

    const modal = `
        <div class="modal" style="display:block">
            <div class="modal-content am-modal">
                <div class="modal-header">
                    <h2>Edit Controller</h2>
                    <button onclick="closeModal()" class="close-btn">${ICONS.close}</button>
                </div>
                <form onsubmit="handleEditController(event, ${c.id})">
                    <p class="am-note">
                        Sign-in uses EtelID, not a local password. Access depends on the Phone field below
                        matching their EtelID phone number.
                    </p>
                    <div class="form-group">
                        <label for="editCtrlUsername">Username</label>
                        <input type="text" id="editCtrlUsername" value="${escHtml(c.username)}" class="form-control" disabled>
                    </div>
                    <div class="form-group">
                        <label for="editCtrlFullName">Full Name *</label>
                        <input type="text" id="editCtrlFullName" class="form-control" value="${escHtml(c.full_name)}" required>
                    </div>
                    <div class="form-group">
                        <label for="editCtrlPhone">Phone (must match their EtelID) *</label>
                        <input type="tel" id="editCtrlPhone" class="form-control" value="${escHtml(c.phone || '')}" required>
                    </div>
                    <div class="form-group">
                        <label for="editCtrlStation">Station Name</label>
                        <input type="text" id="editCtrlStation" class="form-control" value="${escHtml(c.station_name || '')}">
                    </div>
                    <div class="form-group">
                        <label for="editCtrlParity">Plate Parity Rule (odd/even day)</label>
                        <select id="editCtrlParity" class="form-control">${parityOptionsHtml(c.odd_even_rule || 'all')}</select>
                    </div>
                    <div class="form-group">
                        <label>Vehicle Types Served at This Station</label>
                        ${renderVehicleTypeCheckboxes('editCtrl', c.vehicle_type_ids || [])}
                    </div>
                    ${stationGeoFields('editCtrl', c)}
                    <div class="form-group">
                        <label class="am-check-label" for="editCtrlActive">
                            <input type="checkbox" id="editCtrlActive" ${c.is_active ? 'checked' : ''}>
                            Active
                        </label>
                    </div>
                    <div class="modal-actions">
                        <button type="button" onclick="closeModal()" class="btn-secondary">Cancel</button>
                        <button type="submit" class="btn-primary">Save Changes</button>
                    </div>
                </form>
            </div>
        </div>
    `;

    document.getElementById('modalContainer').innerHTML = modal;
    document.getElementById('modalOverlay').style.display = 'block';
}

async function handleEditController(event, id) {
    event.preventDefault();

    const submitBtn = event.target.querySelector('button[type="submit"]');
    const originalLabel = submitBtn.textContent;

    const formData = new FormData();
    formData.append('action', 'update_controller');
    formData.append('id', id);
    formData.append('full_name', document.getElementById('editCtrlFullName').value);
    formData.append('phone', document.getElementById('editCtrlPhone').value);
    formData.append('station_name', document.getElementById('editCtrlStation').value);
    formData.append('is_active', document.getElementById('editCtrlActive').checked ? 1 : 0);
    formData.append('odd_even_rule', document.getElementById('editCtrlParity').value);
    appendStationGeo(formData, 'editCtrl');
    document.querySelectorAll('.editCtrl-vtype-cb:checked').forEach(cb => formData.append('vehicle_type_ids[]', cb.value));

    submitBtn.disabled = true;
    submitBtn.textContent = 'Saving…';

    try {
        const response = await fetch(API, {
            method: 'POST',
            body: formData
        });
        const data = await response.json();

        if (data.success) {
            showNotification(ICONS.success + ' Controller updated', 'success');
            closeModal();
            loadControllers();
        } else {
            showNotification(ICONS.error + ' ' + escHtml(data.message || 'Failed to update controller'), 'error');
        }
    } catch (error) {
        showNotification(ICONS.error + ' Error updating controller', 'error');
    } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = originalLabel;
    }
}

async function deleteController(id, btn) {
    if (!confirm('Are you sure you want to delete this controller? Their queue will not be reassigned automatically.')) return;

    const originalLabel = btn ? btn.textContent : null;
    if (btn) { btn.disabled = true; btn.textContent = ' Deleting…'; }

    const formData = new FormData();
    formData.append('action', 'delete_controller');
    formData.append('id', id);

    try {
        const response = await fetch(API, {
            method: 'POST',
            body: formData
        });
        const data = await response.json();

        if (data.success) {
            showNotification(ICONS.success + ' Controller deleted', 'success');
            loadControllers();
        } else {
            showNotification(ICONS.error + ' ' + escHtml(data.message || 'Failed to delete'), 'error');
        }
    } catch (error) {
        showNotification(ICONS.error + ' Error deleting controller', 'error');
    } finally {
        if (btn) { btn.disabled = false; btn.textContent = originalLabel; }
    }
}

// ─── VEHICLE TYPES ──────────────────────────────────────────────────
async function loadVehicleTypes() {
    try {
        const response = await fetch(`${API}?action=get_vehicle_types`);
        const data = await response.json();

        if (data.success) {
            displayVehicleTypes(data.types);
        }
    } catch (error) {
        console.error('Error loading vehicle types:', error);
    }
}

function displayVehicleTypes(types) {
    vehicleTypesCache = types;
    const tbody = document.getElementById('vehiclesTableBody');

    if (types.length === 0) {
        tbody.innerHTML = '<tr><td colspan="9" class="empty-state">No vehicle types found</td></tr>';
        return;
    }

    tbody.innerHTML = types.map(t => `
        <tr>
            <td>${t.id}</td>
            <td style="font-size:22px">${vehPic(t.icon, t.name, 40)}</td>
            <td><strong>${escHtml(t.name)}</strong></td>
            <td>${escHtml(t.name_am)}</td>
            <td>${t.sort_order}</td>
            <td>${(t.cooldown_days === undefined || t.cooldown_days === null) ? 1 : Number(t.cooldown_days)} ${Number(t.cooldown_days) === 1 || t.cooldown_days === undefined || t.cooldown_days === null ? 'day' : (Number(t.cooldown_days) === 0 ? '(no limit)' : 'days')}</td>
            <td>${t.tank_liters !== null && t.tank_liters !== undefined && t.tank_liters !== '' ? Number(t.tank_liters) + ' L' : '<span style="opacity:.5">not set</span>'}</td>
            <td><span class="status-badge status-${t.is_active ? 'active' : 'inactive'}">${t.is_active ? 'Active' : 'Inactive'}</span></td>
            <td>
                <button onclick="editVehicleType(${t.id})" class="action-btn action-btn-serve">${ICONS.edit} Edit</button>
                <button onclick="deleteVehicleType(${t.id}, this)" class="action-btn action-btn-wait">${ICONS.delete} Delete</button>
            </td>
        </tr>
    `).join('');
}

// Picture (upload) + optional emoji fallback for a vehicle type.
function vtPictureField(prefix, icon) {
    icon = icon || '';
    const isImg = window.vehIsPath && vehIsPath(icon);
    return `
        <div class="form-group">
            <label>Vehicle picture</label>
            <div class="vt-up">
                <div class="vt-up-prev" id="${prefix}Prev">${isImg ? vehPic(icon, '', 84) : '<span class="vt-up-empty">No picture<br><small>Upload a PNG / JPG / WEBP</small></span>'}</div>
                <div class="vt-up-side">
                    <input type="file" id="${prefix}Image" accept="image/png,image/jpeg,image/webp" onchange="vtPreview('${prefix}')">
                    ${isImg ? `<label class="am-check-label"><input type="checkbox" id="${prefix}RemoveImg"> Remove current picture</label>` : ''}
                    <small class="vt-up-hint">Tip: a transparent PNG, side view, about 600 px wide looks best.</small>
                </div>
            </div>
        </div>
        <div class="form-group">
            <label for="${prefix}Icon">Emoji (optional - used only when there is no picture)</label>
            <input type="text" id="${prefix}Icon" class="form-control" placeholder="e.g. 🏍️" value="${isImg ? '' : escHtml(icon)}">
            <input type="hidden" id="${prefix}IconCur" value="${escHtml(isImg ? icon : '')}">
        </div>`;
}
function vtPreview(prefix) {
    const f = document.getElementById(prefix + 'Image').files[0];
    const box = document.getElementById(prefix + 'Prev');
    if (!f || !box) return;
    if (f.size > 4 * 1024 * 1024) { alert('Picture too large (max 4 MB)'); document.getElementById(prefix + 'Image').value = ''; return; }
    const url = URL.createObjectURL(f);
    box.innerHTML = '<img class="veh-pic" style="height:84px" src="' + url + '" alt="">';
}
function appendVtPicture(fd, prefix) {
    const file = document.getElementById(prefix + 'Image').files[0];
    const rm = document.getElementById(prefix + 'RemoveImg');
    const emoji = document.getElementById(prefix + 'Icon').value.trim();
    const cur = document.getElementById(prefix + 'IconCur').value;
    if (file) fd.append('image', file);
    if (rm && rm.checked) fd.append('remove_image', 1);
    fd.append('icon', (cur && !(rm && rm.checked)) ? cur : emoji);
}

function showAddVehicleType() {
    const modal = `
        <div class="modal" style="display:block">
            <div class="modal-content am-modal">
                <div class="modal-header">
                    <h2>Add Vehicle Type</h2>
                    <button onclick="closeModal()" class="close-btn">${ICONS.close}</button>
                </div>
                <form onsubmit="handleAddVehicleType(event)">
                    ${vtPictureField('addVt', '')}
                    <div class="form-group">
                        <label for="addVtName">Name *</label>
                        <input type="text" id="addVtName" class="form-control" placeholder="e.g. Motorcycle" required>
                    </div>
                    <div class="form-group">
                        <label for="addVtNameAm">Name (Amharic)</label>
                        <input type="text" id="addVtNameAm" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="addVtCooldown">Fuel limit - days between two fills</label>
                        <input type="number" id="addVtCooldown" class="form-control" min="0" max="365" value="1">
                        <small class="vt-up-hint">1 = once a day, 3 = a vehicle of this type can fuel again only after 3 days, 0 = no limit. If it comes earlier, the controller sees when, where and on which day it already fuelled and when it can fuel next.</small>
                    </div>
                    <div class="form-group">
                        <label for="addVtTank">Tank holds (liters)</label>
                        <input type="number" id="addVtTank" class="form-control" min="0" max="2000" step="0.5" placeholder="e.g. 40">
                        <small class="vt-up-hint">Used to estimate the liters served per day and per station (vehicles served &times; tank size). Leave empty if unknown.</small>
                    </div>
                    <div class="form-group">
                        <label for="addVtSortOrder">Sort Order</label>
                        <input type="number" id="addVtSortOrder" class="form-control" value="0">
                    </div>
                    <div class="modal-actions">
                        <button type="button" onclick="closeModal()" class="btn-secondary">Cancel</button>
                        <button type="submit" class="btn-primary">Add Vehicle Type</button>
                    </div>
                </form>
            </div>
        </div>
    `;

    document.getElementById('modalContainer').innerHTML = modal;
    document.getElementById('modalOverlay').style.display = 'block';
}

async function handleAddVehicleType(event) {
    event.preventDefault();

    const submitBtn = event.target.querySelector('button[type="submit"]');
    const originalLabel = submitBtn.textContent;

    const formData = new FormData();
    formData.append('action', 'create_vehicle_type');
    appendVtPicture(formData, 'addVt');
    formData.append('name', document.getElementById('addVtName').value);
    formData.append('name_am', document.getElementById('addVtNameAm').value);
    formData.append('sort_order', document.getElementById('addVtSortOrder').value);
    formData.append('cooldown_days', document.getElementById('addVtCooldown').value);
    formData.append('tank_liters', document.getElementById('addVtTank').value);

    submitBtn.disabled = true;
    submitBtn.textContent = 'Adding…';

    try {
        const response = await fetch(API, {
            method: 'POST',
            body: formData
        });
        const data = await response.json();

        if (data.success) {
            showNotification(ICONS.success + ' Vehicle type added', 'success');
            closeModal();
            loadVehicleTypes();
        } else {
            showNotification(ICONS.error + ' ' + escHtml(data.message || 'Failed to add vehicle type'), 'error');
        }
    } catch (error) {
        showNotification(ICONS.error + ' Error adding vehicle type', 'error');
    } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = originalLabel;
    }
}

function editVehicleType(id) {
    const t = vehicleTypesCache.find(x => x.id == id);
    if (!t) { showNotification(ICONS.error + ' Vehicle type not found - refresh and try again', 'error'); return; }

    const modal = `
        <div class="modal" style="display:block">
            <div class="modal-content am-modal">
                <div class="modal-header">
                    <h2>Edit Vehicle Type</h2>
                    <button onclick="closeModal()" class="close-btn">${ICONS.close}</button>
                </div>
                <form onsubmit="handleEditVehicleType(event, ${t.id})">
                    ${vtPictureField('editVt', t.icon)}
                    <div class="form-group">
                        <label for="editVtName">Name *</label>
                        <input type="text" id="editVtName" class="form-control" value="${escHtml(t.name)}" required>
                    </div>
                    <div class="form-group">
                        <label for="editVtNameAm">Name (Amharic)</label>
                        <input type="text" id="editVtNameAm" class="form-control" value="${escHtml(t.name_am || '')}">
                    </div>
                    <div class="form-group">
                        <label for="editVtCooldown">Fuel limit - days between two fills</label>
                        <input type="number" id="editVtCooldown" class="form-control" min="0" max="365" value="${t.cooldown_days === undefined || t.cooldown_days === null ? 1 : Number(t.cooldown_days)}">
                        <small class="vt-up-hint">1 = once a day, 3 = a vehicle of this type can fuel again only after 3 days, 0 = no limit. If it comes earlier, the controller sees when, where and on which day it already fuelled and when it can fuel next.</small>
                    </div>
                    <div class="form-group">
                        <label for="editVtTank">Tank holds (liters)</label>
                        <input type="number" id="editVtTank" class="form-control" min="0" max="2000" step="0.5" placeholder="e.g. 40" value="${t.tank_liters !== null && t.tank_liters !== undefined ? Number(t.tank_liters) : ''}">
                        <small class="vt-up-hint">Used to estimate the liters served per day and per station (vehicles served &times; tank size). Leave empty if unknown.</small>
                    </div>
                    <div class="form-group">
                        <label for="editVtSortOrder">Sort Order</label>
                        <input type="number" id="editVtSortOrder" class="form-control" value="${t.sort_order}">
                    </div>
                    <div class="form-group">
                        <label class="am-check-label" for="editVtActive">
                            <input type="checkbox" id="editVtActive" ${t.is_active ? 'checked' : ''}>
                            Active
                        </label>
                    </div>
                    <div class="modal-actions">
                        <button type="button" onclick="closeModal()" class="btn-secondary">Cancel</button>
                        <button type="submit" class="btn-primary">Save Changes</button>
                    </div>
                </form>
            </div>
        </div>
    `;

    document.getElementById('modalContainer').innerHTML = modal;
    document.getElementById('modalOverlay').style.display = 'block';
}

async function handleEditVehicleType(event, id) {
    event.preventDefault();

    const submitBtn = event.target.querySelector('button[type="submit"]');
    const originalLabel = submitBtn.textContent;

    const formData = new FormData();
    formData.append('action', 'update_vehicle_type');
    formData.append('id', id);
    appendVtPicture(formData, 'editVt');
    formData.append('name', document.getElementById('editVtName').value);
    formData.append('name_am', document.getElementById('editVtNameAm').value);
    formData.append('sort_order', document.getElementById('editVtSortOrder').value);
    formData.append('cooldown_days', document.getElementById('editVtCooldown').value);
    formData.append('tank_liters', document.getElementById('editVtTank').value);
    formData.append('is_active', document.getElementById('editVtActive').checked ? 1 : 0);

    submitBtn.disabled = true;
    submitBtn.textContent = 'Saving…';

    try {
        const response = await fetch(API, {
            method: 'POST',
            body: formData
        });
        const data = await response.json();

        if (data.success) {
            showNotification(ICONS.success + ' Vehicle type updated', 'success');
            closeModal();
            loadVehicleTypes();
        } else {
            showNotification(ICONS.error + ' ' + escHtml(data.message || 'Failed to update vehicle type'), 'error');
        }
    } catch (error) {
        showNotification(ICONS.error + ' Error updating vehicle type', 'error');
    } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = originalLabel;
    }
}

async function deleteVehicleType(id, btn) {
    if (!confirm('Are you sure you want to delete this vehicle type? Vehicles already queued under it are not affected.')) return;

    const originalLabel = btn ? btn.textContent : null;
    if (btn) { btn.disabled = true; btn.textContent = ' Deleting…'; }

    const formData = new FormData();
    formData.append('action', 'delete_vehicle_type');
    formData.append('id', id);

    try {
        const response = await fetch(API, {
            method: 'POST',
            body: formData
        });
        const data = await response.json();

        if (data.success) {
            showNotification(ICONS.success + ' Vehicle type deleted', 'success');
            loadVehicleTypes();
        } else {
            showNotification(ICONS.error + ' ' + escHtml(data.message || 'Failed to delete vehicle type'), 'error');
        }
    } catch (error) {
        showNotification(ICONS.error + ' Error deleting vehicle type', 'error');
    } finally {
        if (btn) { btn.disabled = false; btn.textContent = originalLabel; }
    }
}

// ─── QUEUE MONITOR ──────────────────────────────────────────────────
async function loadQueueMonitor() {
    try {
        const response = await fetch(`${API}?action=get_queue_monitor`);
        const data = await response.json();

        if (data.success) {
            displayQueueMonitor(data.queue);
        }
    } catch (error) {
        console.error('Error loading queue monitor:', error);
    }
}

function displayQueueMonitor(queue) {
    const container = document.getElementById('queueMonitor');

    if (queue.length === 0) {
        container.innerHTML = '<p class="empty-state">No vehicles in queue</p>';
        return;
    }

    container.innerHTML = queue.map(q => `
        <div class="queue-monitor-item">
            <div class="queue-monitor-header">
                <h3>${escHtml(q.station_name)}</h3>
                <span class="queue-count">${q.vehicles.length} vehicles</span>
            </div>
            <div class="queue-vehicles">
                ${q.vehicles.map(v => `
                    <div class="vehicle-card">
                        <strong>${plateHtml(v.plate_number)}</strong><br>
                        ${vehPic(v.icon, v.vehicle_type_name, 28)} ${escHtml(v.vehicle_type_name)}<br>
                        Position: #${v.position}
                    </div>
                `).join('')}
            </div>
        </div>
    `).join('');
}

// ─── REPORTS ────────────────────────────────────────────────────────
async function loadReports() {
    const date = document.getElementById('reportDate').value;

    try {
        const response = await fetch(`${API}?action=get_reports&date=${date}`);
        const data = await response.json();

        if (data.success) {
            displayReports(data.reports, data.stats);
        }
    } catch (error) {
        console.error('Error loading reports:', error);
    }
}

function displayReports(reports, stats) {
    const container = document.getElementById('reportsContent');

    container.innerHTML = `
        <div class="report-summary">
            <div class="report-stat">
                <div class="report-stat-value">${stats.total_served}</div>
                <div class="report-stat-label">Total Served</div>
            </div>
            <div class="report-stat">
                <div class="report-stat-value">${stats.total_fuel_gallons.toFixed(2)}</div>
                <div class="report-stat-label">Gallons</div>
            </div>
            <div class="report-stat">
                <div class="report-stat-value">${stats.total_fuel_liters.toFixed(2)}</div>
                <div class="report-stat-label">Liters</div>
            </div>
        </div>

        <div class="table-container" style="margin-top:16px">
            <table class="data-table">
                <thead>
                    <tr>
                        <th>Plate</th>
                        <th>Vehicle Type</th>
                        <th>Station</th>
                        <th>Fuel (Gallons)</th>
                        <th>Fuel (Liters)</th>
                        <th>Served At</th>
                    </tr>
                </thead>
                <tbody>
                    ${reports.length === 0 ? '<tr><td colspan="6" class="empty-state">No reports for this date</td></tr>' :
                        reports.map(r => `
                            <tr>
                                <td><strong>${plateHtml(r.plate_number)}</strong></td>
                                <td>${escHtml(r.vehicle_type_name)}</td>
                                <td>${escHtml(r.station_name)}</td>
                                <td>${r.fuel_amount_gallons}</td>
                                <td>${r.fuel_amount_liters}</td>
                                <td>${escHtml(new Date(r.served_at).toLocaleString())}</td>
                            </tr>
                        `).join('')
                    }
                </tbody>
            </table>
        </div>
    `;
}

// ─── SETTINGS ───────────────────────────────────────────────────────
async function loadSettings() {
    try {
        const response = await fetch(`${API}?action=get_settings`);
        const data = await response.json();

        if (data.success) {
            const s = data.settings;
            document.getElementById('settingStationName').value = s.station_name || '';
            document.getElementById('settingStationNameAm').value = s.station_name_am || '';
            document.getElementById('settingPhone').value = s.phone || '';
            document.getElementById('settingEmail').value = s.email || '';
            document.getElementById('settingAlertThreshold').value = s.alert_threshold || 30;
            document.getElementById('settingMaxQueueSize').value = s.max_queue_size || 500;
            document.getElementById('settingEnableVip').checked = s.enable_vip_queue == '1';
            document.getElementById('settingEnableWaiting').checked = s.enable_waiting_queue == '1';
            const set = (id, v) => { const e = document.getElementById(id); if (e) e.value = v || ''; };
            set('siteSetPhone', s.site_phone); set('siteSetEmail', s.site_email); set('siteSetAddress', s.site_address);
            set('siteSetHours', s.site_hours); set('siteSetTagline', s.site_tagline); set('siteSetLinks', s.footer_links);
            set('siteSetInfo', s.footer_info); set('siteSetCopy', s.site_copyright); set('siteSetPowered', s.site_powered);
            const rl = document.getElementById('siteSetRequireLogin'); if (rl) rl.checked = s.require_etelid_drivers == '1';
        }
    } catch (error) {
        console.error('Error loading settings:', error);
    }
}

async function saveSettings(event, type) {
    event.preventDefault();

    const submitBtn = event.target.querySelector('button[type="submit"]');
    const originalLabel = submitBtn.textContent;

    const formData = new FormData();
    formData.append('action', 'update_settings');

    if (type === 'general') {
        formData.append('settings[station_name]', document.getElementById('settingStationName').value);
        formData.append('settings[station_name_am]', document.getElementById('settingStationNameAm').value);
        formData.append('settings[phone]', document.getElementById('settingPhone').value);
        formData.append('settings[email]', document.getElementById('settingEmail').value);
    } else if (type === 'site') {
        const g = id => document.getElementById(id).value;
        formData.append('settings[site_phone]', g('siteSetPhone'));
        formData.append('settings[site_email]', g('siteSetEmail'));
        formData.append('settings[site_address]', g('siteSetAddress'));
        formData.append('settings[site_hours]', g('siteSetHours'));
        formData.append('settings[site_tagline]', g('siteSetTagline'));
        formData.append('settings[footer_links]', g('siteSetLinks'));
        formData.append('settings[footer_info]', g('siteSetInfo'));
        formData.append('settings[site_copyright]', g('siteSetCopy'));
        formData.append('settings[site_powered]', g('siteSetPowered'));
    } else if (type === 'access') {
        formData.append('settings[require_etelid_drivers]', document.getElementById('siteSetRequireLogin').checked ? '1' : '0');
    } else if (type === 'queue') {
        formData.append('settings[alert_threshold]', document.getElementById('settingAlertThreshold').value);
        formData.append('settings[max_queue_size]', document.getElementById('settingMaxQueueSize').value);
        formData.append('settings[enable_vip_queue]', document.getElementById('settingEnableVip').checked ? '1' : '0');
        formData.append('settings[enable_waiting_queue]', document.getElementById('settingEnableWaiting').checked ? '1' : '0');
    }

    submitBtn.disabled = true;
    submitBtn.textContent = 'Saving…';

    try {
        const response = await fetch(API, {
            method: 'POST',
            body: formData
        });
        const data = await response.json();

        if (data.success) {
            showNotification(ICONS.success + ' Settings saved successfully', 'success');
        } else {
            showNotification(ICONS.error + ' ' + escHtml(data.message || 'Failed to save settings'), 'error');
        }
    } catch (error) {
        showNotification(ICONS.error + ' Error saving settings', 'error');
    } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = originalLabel;
    }
}

// ─── UTILITIES ──────────────────────────────────────────────────────
function closeModal() {
    document.getElementById('modalOverlay').style.display = 'none';
    document.getElementById('modalContainer').innerHTML = '';
}

function escHtml(s) {
    return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

// Kept for parity with controller-app.js's fix for the same class of bug:
// safe-escapes a value for embedding inside a single-quoted inline
// onclick="fn('...')" attribute string. Not currently needed here (every
// inline onclick in this file only ever embeds a numeric id), but kept
// available for any future handler that embeds a server-controlled string.
function jsStr(s) {
    return "'" + String(s == null ? '' : s).replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'";
}

function showNotification(message, type = 'success') {
    const notification = document.getElementById('notification');
    notification.innerHTML = message;
    notification.className = `notification am-toast ${type}`;
    notification.style.display = 'block';

    setTimeout(() => {
        notification.style.display = 'none';
    }, 5000);
}


// ─── LITERS REPORT (per day, per station, per vehicle type) ──────────
let litRowsCache = [];
async function initLitersReport() {
    const f = document.getElementById('litFrom'), t = document.getElementById('litTo'), sel = document.getElementById('litStation');
    if (f && !f.value) { const d = new Date(); t.value = d.toISOString().slice(0, 10); d.setDate(d.getDate() - 6); f.value = d.toISOString().slice(0, 10); }
    if (sel && sel.options.length <= 1) {
        try {
            const d = await (await fetch(`${API}?action=get_controllers`)).json();
            if (d.success) { controllersCache = d.controllers; sel.innerHTML = '<option value="">All stations</option>' + d.controllers.map(c => `<option value="${c.id}">${escHtml(c.station_name || c.username)}</option>`).join(''); }
        } catch (e) {}
    }
}
async function loadLitersReport() {
    const box = document.getElementById('litReport');
    const from = document.getElementById('litFrom').value, to = document.getElementById('litTo').value, st = document.getElementById('litStation').value;
    box.innerHTML = '<p class="empty-state">Loading...</p>';
    try {
        const d = await (await fetch(`${API}?action=get_liters_report&from=${from}&to=${to}&controller_id=${st}`)).json();
        if (!d.success) { box.innerHTML = `<p class="empty-state">${escHtml(d.message || 'Failed')}</p>`; return; }
        litRowsCache = d.rows;
        if (!d.rows.length) { box.innerHTML = '<p class="empty-state">No vehicles served in this period.</p>'; return; }
        const n = v => Number(v || 0).toLocaleString(undefined, { maximumFractionDigits: 1 });
        const groups = {};
        d.rows.forEach(r => { const k = r.day + '|' + r.station; (groups[k] = groups[k] || { day: r.day, station: r.station, rows: [], served: 0, liters: 0 }); const g = groups[k]; g.rows.push(r); g.served += r.served; g.liters += r.liters; });
        box.innerHTML = `<p class="am-note"><b>${n(d.totals.liters)} L</b> across <b>${n(d.totals.served)}</b> vehicles (${escHtml(d.from)} to ${escHtml(d.to)})${d.totals.unknown ? ' &middot; ' + d.totals.unknown + ' with no tank size' : ''}</p>` +
            Object.keys(groups).map(k => { const g = groups[k]; return `<div class="pr-row"><div class="pr-top"><b>${escHtml(g.day)} &middot; ${escHtml(g.station)}</b><small>${n(g.served)} vehicles &middot; ${n(g.liters)} L</small></div>
                <div class="tbl-scroll"><table class="data-table lit-table"><thead><tr><th>Vehicle type</th><th>Tank</th><th>Served</th><th>Liters</th><th>Avg</th></tr></thead><tbody>` +
                g.rows.map(r => `<tr><td>${escHtml(r.vehicle_type)}</td><td>${r.tank_liters === null ? '-' : n(r.tank_liters) + ' L'}</td><td>${n(r.served)}</td><td>${n(r.liters)} L${r.unknown ? ' *' : ''}</td><td>${r.served > r.unknown ? n(r.liters / (r.served - r.unknown)) : '-'} L</td></tr>`).join('') +
                `</tbody></table></div></div>`; }).join('') + (d.totals.unknown ? '<p class="am-note">* some vehicles have no tank size; set it in Vehicle Types so they are counted.</p>' : '');
    } catch (e) { box.innerHTML = '<p class="empty-state">Could not load the report</p>'; }
}
function exportLitersCsv() {
    if (!litRowsCache.length) { showNotification(ICONS.error + ' Generate the report first', 'error'); return; }
    const q = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    const lines = [['Date', 'Station', 'Vehicle type', 'Tank liters', 'Served', 'Liters', 'No tank size'].join(',')]
        .concat(litRowsCache.map(r => [r.day, q(r.station), q(r.vehicle_type), r.tank_liters === null ? '' : r.tank_liters, r.served, r.liters, r.unknown].join(',')));
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + lines.join('\n')], { type: 'text/csv;charset=utf-8' }));
    a.download = 'liters-report.csv'; document.body.appendChild(a); a.click(); a.remove();
}

function openDailySummary() {
    const date = document.getElementById('litTo').value || new Date().toISOString().slice(0, 10);
    const st = document.getElementById('litStation').value;
    window.open('summary.php?date=' + encodeURIComponent(date) + '&controller_id=' + encodeURIComponent(st), '_blank');
}


// ─── FUEL DELIVERIES vs SERVED ───────────────────────────────────────
async function initFuelDeliveries() {
    const f = document.getElementById('fdFrom'), t = document.getElementById('fdTo'), sel = document.getElementById('fdStation');
    if (f && !f.value) { const d = new Date(); t.value = d.toISOString().slice(0, 10); d.setDate(d.getDate() - 6); f.value = d.toISOString().slice(0, 10); }
    if (sel && sel.options.length <= 1) {
        try {
            const d = await (await fetch(`${API}?action=get_controllers`)).json();
            if (d.success) sel.innerHTML = '<option value="">All stations</option>' + d.controllers.map(c => `<option value="${c.id}">${escHtml(c.station_name || c.username)}</option>`).join('');
        } catch (e) {}
    }
}
async function loadFuelDeliveries() {
    const box = document.getElementById('fdReport');
    const from = document.getElementById('fdFrom').value, to = document.getElementById('fdTo').value, st = document.getElementById('fdStation').value;
    box.innerHTML = '<p class="empty-state">Loading...</p>';
    try {
        const d = await (await fetch(`${API}?action=get_fuel_deliveries_report&from=${from}&to=${to}&controller_id=${st}`)).json();
        if (!d.success) { box.innerHTML = `<p class="empty-state">${escHtml(d.message || 'Failed')}</p>`; return; }
        const n = v => Number(v || 0).toLocaleString(undefined, { maximumFractionDigits: 1 });
        if (!d.stations.length) { box.innerHTML = '<p class="empty-state">No stations</p>'; return; }
        box.innerHTML = d.stations.map(s => {
            const rows = s.rows.map(r => `<tr><td>${escHtml(String(r.created_at).slice(5, 16))}</td><td>${r.kind === 'delivery' ? 'Delivery' : 'Tank reading'}</td><td>${n(r.liters)} L</td><td>${escHtml(r.supplier || '-')}</td><td>${escHtml(r.entered_by || '')}</td></tr>`).join('');
            return `<div class="pr-row"><div class="pr-top"><b>${escHtml(s.station)}${s.region ? ' &middot; ' + escHtml(s.region) : ''}</b><small>${fuelBadge(s.fuel)}</small></div>
                <div class="fd-kpis"><div><b>${n(s.delivered)} L</b><span>delivered (${s.deliveries})</span></div><div><b>${n(s.served_liters)} L</b><span>served (${n(s.served)} vehicles)</span></div><div class="${s.balance < 0 ? 'neg' : ''}"><b>${n(s.balance)} L</b><span>balance</span></div></div>
                ${rows ? `<div class="tbl-scroll"><table class="data-table lit-table"><thead><tr><th>When</th><th>Type</th><th>Liters</th><th>Supplier</th><th>By</th></tr></thead><tbody>${rows}</tbody></table></div>` : '<p class="am-note">No deliveries recorded in this period.</p>'}</div>`;
        }).join('');
    } catch (e) { box.innerHTML = '<p class="empty-state">Could not load</p>'; }
}

// ─── DAY CLOSINGS ───────────────────────────────────────────────────
async function loadDayClosings() {
    const box = document.getElementById('dayClosings'); if (!box) return;
    try {
        const d = await (await fetch(`${API}?action=get_day_closings`)).json();
        if (!d.success || !d.rows.length) { box.innerHTML = '<p class="empty-state">No day has been closed yet.</p>'; return; }
        const n = v => Number(v || 0).toLocaleString(undefined, { maximumFractionDigits: 1 });
        box.innerHTML = d.rows.map(r => `<div class="pr-logrow"><div class="pr-logtop"><div><b>${escHtml(r.station_name)}</b> &middot; ${escHtml(r.close_date)}</div>
            ${r.reopened_at ? '<span class="pr-done">Reopened</span>' : `<span><a class="am-btn ghost pr-undo" href="summary.php?date=${encodeURIComponent(r.close_date)}&controller_id=${r.controller_id}" target="_blank">Summary</a> <button type="button" class="am-btn ghost pr-undo" onclick="reopenDay(${r.id})">Reopen</button></span>`}</div>
            <small>Closed ${escHtml(String(r.closed_at).slice(11, 16))} by ${escHtml(r.closed_by || 'controller')} &middot; ${n(r.served)} vehicles &middot; ${n(r.liters)} L${r.queued_left ? ' &middot; ' + r.queued_left + ' still waiting' : ''}</small></div>`).join('');
    } catch (e) { box.innerHTML = '<p class="empty-state">Could not load</p>'; }
}
async function reopenDay(id) {
    if (!confirm('Reopen this day? The station will be able to register and serve vehicles again.')) return;
    const fd = new FormData(); fd.append('action', 'reopen_day'); fd.append('id', id);
    const d = await (await fetch(API, { method: 'POST', body: fd })).json();
    showNotification((d.success ? ICONS.success : ICONS.error) + ' ' + escHtml(d.message || ''), d.success ? 'success' : 'error');
    loadDayClosings();
}

// ─── FUEL ALERTS (Telegram) ─────────────────────────────────────────
async function loadFuelAlertConfig() {
    try {
        const d = await (await fetch(`${API}?action=get_fuel_alert_config`)).json();
        if (!d.success) return;
        document.getElementById('faEnabled').checked = !!d.enabled;
        document.getElementById('faChats').value = d.chat_ids || '';
        document.getElementById('faTokenState').textContent = d.token_set ? '(a token is saved)' : '(not set yet)';
    } catch (e) {}
}
async function saveFuelAlert() {
    const fd = new FormData(); fd.append('action', 'save_fuel_alert_config');
    if (document.getElementById('faEnabled').checked) fd.append('enabled', '1');
    fd.append('chat_ids', document.getElementById('faChats').value);
    fd.append('bot_token', document.getElementById('faToken').value);
    const d = await (await fetch(API, { method: 'POST', body: fd })).json();
    showNotification((d.success ? ICONS.success : ICONS.error) + ' ' + escHtml(d.message || ''), d.success ? 'success' : 'error');
    if (d.success) { document.getElementById('faToken').value = ''; loadFuelAlertConfig(); }
}
async function testFuelAlert() {
    const d = await (await fetch(`${API}?action=test_fuel_alert`)).json();
    showNotification((d.success ? ICONS.success : ICONS.error) + ' ' + escHtml(d.message || ''), d.success ? 'success' : 'error');
}
async function findTelegramChats() {
    const box = document.getElementById('faFound'); box.innerHTML = '<p class="am-note">Looking...</p>';
    try {
        const d = await (await fetch(`${API}?action=telegram_chats`)).json();
        if (!d.success) { box.innerHTML = `<p class="am-note">${escHtml(d.message || 'Failed')}</p>`; return; }
        if (!d.chats.length) { box.innerHTML = '<p class="am-note">No chats yet. Open the bot in Telegram, press Start (or add it to a group and write a message), then try again.</p>'; return; }
        box.innerHTML = '<p class="am-note">Tap a chat to add it:</p><div class="pr-act">' + d.chats.map(c => `<button type="button" class="am-btn ghost" onclick="addAlertChat('${escHtml(c.id)}')">${escHtml(c.name)} (${escHtml(c.id)})</button>`).join('') + '</div>';
    } catch (e) { box.innerHTML = '<p class="am-note">Could not reach Telegram</p>'; }
}
function addAlertChat(id) {
    const el = document.getElementById('faChats'); const cur = el.value.split(/[\s,;]+/).filter(Boolean);
    if (cur.indexOf(id) < 0) cur.push(id); el.value = cur.join(', ');
}
