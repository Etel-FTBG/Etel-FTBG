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
    plateCatButtons('vipCats', 'mad_vip_cat');
    plateRegButtons('vipRegs', 'mad_vip_reg');
    plateCatButtons('bulkCats', 'mad_bulk_cat');
    plateRegButtons('bulkRegs', 'mad_bulk_reg');
    plateCatButtons('impCats', 'mad_imp_cat');
    plateRegButtons('impRegs', 'mad_imp_reg');
    plateNumeric(document.getElementById('vipPlate'));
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

async function loadStats() {
    try {
        const data = await (await fetch(`${API}&action=get_stats`)).json();
        if (!data.success) return;
        const s = data.stats || {};
        MadStaff.stats(s);
        MadFuel.stats(s);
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
