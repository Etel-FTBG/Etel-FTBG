// Etel Madeya staff page: import many plates (list or file). Loaded after controller-app-r15.js.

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
        const data = await madeyaSendCars(formData);
        if (data.cancelled) return;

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
        fd.append('confirm_ui', '1');   // this page can ask for a confirm
        fd.append('vehicle_type_id', vtype);
        fd.append('plates', built.join('\n'));

        const res = await fetch(API, { method: 'POST', body: fd });
        const data = await res.json();

        if (!data.success) { showNotification(ICONS.error + ' ' + escHtml(data.message), 'error'); return; }
        impCleanPlates = data.to_import || data.clean || [];
        renderCheckResults(data);
    } catch (e) {
        showNotification(ICONS.error + ' Error checking duplicates', 'error');
    } finally {
        btn.textContent = 'Check for Duplicates'; btn.disabled = false;
    }
}

function renderCheckResults(data) {
    document.getElementById('impTotal').textContent   = data.total;
    document.getElementById('impClean').textContent   = impCleanPlates.length;
    document.getElementById('impInFile').textContent  = data.in_file.length;
    document.getElementById('impInQueue').textContent = data.in_queue.length;
    document.getElementById('impServed').textContent  = data.in_report.length;

    const flagged = new Map();
    data.in_file.forEach(p  => { const u = p.toUpperCase(); if (!flagged.has(u)) flagged.set(u, []); flagged.get(u).push('infile'); });
    data.in_queue.forEach(p => { const u = p.toUpperCase(); if (!flagged.has(u)) flagged.set(u, []); flagged.get(u).push('inqueue'); });
    data.in_report.forEach(p => { const u = p.toUpperCase(); if (!flagged.has(u)) flagged.set(u, []); flagged.get(u).push('served'); });
    (data.wrong_type || []).forEach(p => { const u = p.toUpperCase(); if (!flagged.has(u)) flagged.set(u, []); flagged.get(u).push('wrongtype'); });

    const ask = new Set((data.need_confirm || []).map(c => c.plate));
    ask.forEach(u => { flagged.set(u, ['confirm']); });

    const dupSection = document.getElementById('impDupSection');
    if (flagged.size) {
        dupSection.style.display = 'block';
        let i = 1;
        const rows = Array.from(flagged.entries()).map(([plate, reasons]) => {
            const badges = reasons.map(r => {
                if (r === 'infile')  return '<span class="imp-badge imp-badge-infile">Dup in File</span>';
                if (r === 'inqueue') return '<span class="imp-badge imp-badge-inqueue">In Queue</span>';
                if (r === 'confirm') return '<span class="imp-badge imp-badge-ask">Look at the car</span>';
                if (r === 'wrongtype') return '<span class="imp-badge imp-badge-inqueue" style="background:#d93025;color:#fff">Other vehicle type</span>';
                return '<span class="imp-badge imp-badge-served">Fuel limit</span>';
            }).join(' ');
            const detail = reasons.map(r => {
                if (r === 'infile')  return 'Appears more than once in the uploaded file(s)';
                if (r === 'inqueue') return 'Already registered in the active queue';
                if (r === 'confirm') return 'Same region and number as another car, with another plate category. You confirm it when you import.';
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
            impCleanPlates.map(p => `<span class="imp-clean-chip${ask.has(p) ? ' imp-chip-ask' : ''}">${escHtml(p)}</span>`).join('');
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

        const data = await madeyaSendCars(fd);
        if (data.cancelled) return;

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
