// Etel Madeya staff page: add one car, and the warnings for a plate that cannot be added. Loaded after controller-app-r15.js.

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

        const data = await madeyaSendCar(fd, plate);
        if (data.cancelled) { showVipFb('Not added', 'err'); return; }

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

        const data = await madeyaSendCar(fd, plate);
        if (data.cancelled) { showMcFb('Not added', 'err'); return; }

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
            rows: [['Vehicle type', escHtml(d.vehicle_type || '--')], ['Queue', escHtml(qt || '--')], ['Position', d.position ? '#' + escHtml(d.position) : '--'], ['Token', escHtml(d.token)], ['Registered on', escHtml(d.first_day)], ['Time', escHtml(d.first_time)], ['Station', escHtml(d.first_station)]],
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
