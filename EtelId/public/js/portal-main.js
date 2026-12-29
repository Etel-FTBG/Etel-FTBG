/* ── Generic modal helpers ── */
function _eapOpen(id){ document.getElementById(id).style.display='flex'; document.body.style.overflow='hidden'; }
function _eapClose(id){ document.getElementById(id).style.display='none'; document.body.style.overflow=''; }
['eap-members-modal','eap-pages-modal','eap-media-modal','eap-menus-modal','eap-branding-modal','eap-resetpw-modal','eap-nfc-modal','eap-company-roles-modal','eap-biometric-modal','eap-platform-logos-modal'].forEach(function(id){
  document.getElementById(id).addEventListener('click', function(e){ if (e.target === this) _eapClose(id); });
});

/* ════════ NFC CARD WRITER ════════ */
function openNfcModal(e){
  if(e)e.preventDefault();
  _eapOpen('eap-nfc-modal');
  document.getElementById('eap-nfc-selected').style.display = 'none';
  document.getElementById('eap-nfc-search').value = '';
  eapNfcSearch();
}
function closeNfcModal(){ _eapClose('eap-nfc-modal'); }

var _eapNfcDebounce = null;
function eapNfcSearchDebounced(){
  clearTimeout(_eapNfcDebounce);
  _eapNfcDebounce = setTimeout(eapNfcSearch, 350);
}

async function eapNfcSearch(){
  var box = document.getElementById('eap-nfc-results');
  var q = document.getElementById('eap-nfc-search').value.trim();
  box.innerHTML = '<div class="eap-m" style="font-size:13px;padding:10px;">Loading…</div>';
  var res = await _eidPanel('etelid_panel_members_list', { source: 'etelid', page: 1, search: q, status: '' });
  if (!res.success || !res.data.members || !res.data.members.length) {
    box.innerHTML = '<div class="eap-m" style="font-size:13px;padding:10px;">No members found.</div>';
    return;
  }
  var html = '';
  res.data.members.forEach(function(m){
    html += '<div class="eap-row" onclick=\'eapNfcSelect(' + eapEsc(JSON.stringify(m.id)) + ',' + eapEsc(JSON.stringify(m.name)) + ',' + eapEsc(JSON.stringify(m.etel_id)) + ')\'>'
      + '<div style="flex:1;"><div class="eap-t" style="font-weight:700;">' + eapEsc(m.name||'—') + '</div>'
      + '<div class="eap-m" style="font-size:13px;">' + eapEsc(m.etel_id||'') + '</div></div>'
      + (m.status && m.status!=='active' ? '<span class="eap-pill ' + eapEsc(m.status) + '">' + eapEsc(m.status) + '</span>' : '')
      + '</div>';
  });
  if (res.data.total > res.data.members.length) {
    html += '<div class="eap-m" style="font-size:13px;padding:8px;text-align:center;">Showing first ' + res.data.members.length + ' of ' + res.data.total + ' — refine search to narrow down.</div>';
  }
  box.innerHTML = html;
}

async function eapNfcSelect(memberId, name, etelId){
  document.getElementById('eap-nfc-sel-name').textContent = name;
  document.getElementById('eap-nfc-sel-id').textContent = etelId;
  document.getElementById('eap-nfc-url').value = 'Generating link...';
  document.getElementById('eap-nfc-status').textContent = '';
  document.getElementById('eap-nfc-selected').style.display = 'block';
  document.getElementById('eap-nfc-results').innerHTML = '';

  // Issues a real card token and returns the opaque /m/{token} link.
  var res = await _eidPanel('etelid_nfc_issue', { member_id: memberId });
  if (!res.success) {
    document.getElementById('eap-nfc-url').value = '';
    document.getElementById('eap-nfc-status').textContent = 'Error: ' + (res.data && res.data.message ? res.data.message : 'Could not issue card.');
    return;
  }
  var url = res.data.url;
  document.getElementById('eap-nfc-url').value = url;
  document.getElementById('eap-nfc-test-link').href = url;
}

function eapNfcCopy(){
  var f = document.getElementById('eap-nfc-url');
  f.select();
  document.execCommand('copy');
}

var _eapNfcWriteController = null;

async function eapNfcWrite(evt){
  var statusEl = document.getElementById('eap-nfc-status');
  var url = document.getElementById('eap-nfc-url').value;

  if (typeof NDEFReader === 'undefined') {
    statusEl.textContent = 'Web NFC not available here — use Chrome on Android over HTTPS, or write the tag with an app like "NFC Tools" using the URL above.';
    return;
  }

  /* Abort any previous in-flight write before starting a new one - this is
     what causes "Push is cancelled due to a new push request" on Android:
     two overlapping write() calls fighting over the NFC radio. */
  if (_eapNfcWriteController) {
    _eapNfcWriteController.abort();
  }
  _eapNfcWriteController = new AbortController();

  var btn = evt ? evt.currentTarget : null;
  if (btn) { btn.disabled = true; btn.style.opacity = '0.6'; }

  statusEl.textContent = 'Hold a blank NFC tag steady on the back of your phone — do not move it until this message changes.';

  try {
    var writer = new NDEFReader();
    await writer.write(
      { records: [{ recordType: 'url', data: url }] },
      { signal: _eapNfcWriteController.signal }
    );
    statusEl.textContent = 'Tag written successfully.';
  } catch (err) {
    if (err.name === 'AbortError') {
      statusEl.textContent = 'Write cancelled.';
    } else {
      statusEl.textContent = 'Write failed: ' + err.message + '. Make sure no other app (Google Pay, Nearby Share) is using NFC, only tap "Write to NFC Tag" once, and keep the tag still and touching the phone the whole time.';
    }
  } finally {
    if (btn) { btn.disabled = false; btn.style.opacity = '1'; }
  }
}

/* ════════ MEMBERS CONTROLLER ════════ */
var _eapMemSrc = 'etelid', _eapMemPage = 1;
function openMembersModal(e){ if(e)e.preventDefault(); _eapOpen('eap-members-modal'); eapMemLoad(1); }
function closeMembersModal(){ _eapClose('eap-members-modal'); }

/* ════════ BIOMETRIC CENTER ════════ */
function openBiometricCenterModal(e){
  if(e)e.preventDefault();
  _eapOpen('eap-biometric-modal');
  document.getElementById('eap-bio-search').value = '';
  document.getElementById('eap-bio-search-results').innerHTML = '';
  document.getElementById('eap-bio-detail').innerHTML = '<div class="eap-m" style="font-size:13px;padding:14px;text-align:center;">Search for a member to view their biometric enrollment.</div>';
}
function closeBiometricCenterModal(){ _eapClose('eap-biometric-modal'); }

async function eapBioSearch(){
  var q = document.getElementById('eap-bio-search').value.trim();
  var resultsEl = document.getElementById('eap-bio-search-results');
  if (!q) { resultsEl.innerHTML = ''; return; }
  resultsEl.innerHTML = '<div class="eap-m" style="font-size:13px;">Searching…</div>';
  var res = await _eidPanel('etelid_panel_biometric_search', { q: q });
  if (!res.success || !(res.data.members||[]).length) { resultsEl.innerHTML = '<div class="eap-m" style="font-size:13px;">No members found.</div>'; return; }
  resultsEl.innerHTML = res.data.members.map(function(m){
    return '<div class="eap-panel" style="display:flex;justify-content:space-between;align-items:center;padding:8px 10px;border-radius:8px;margin-bottom:6px;cursor:pointer;" onclick="eapBioLoad(' + m.id + ')">' +
      '<span class="eap-t" style="font-size:13px;">' + eapEsc(m.full_name) + ' <span class="eap-m" style="font-family:monospace;font-size:13px;">' + eapEsc(m.etel_id) + '</span></span>' +
      '<span class="eap-m" style="font-size:13px;font-family:monospace;">' + eapEsc(m.phone) + '</span>' +
    '</div>';
  }).join('');
}

async function eapBioLoad(memberId){
  var detailEl = document.getElementById('eap-bio-detail');
  detailEl.innerHTML = '<div class="eap-m" style="font-size:13px;padding:14px;">Loading…</div>';
  var res = await _eidPanel('etelid_panel_biometric_get', { member_id: memberId });
  if (!res.success) { detailEl.innerHTML = '<div class="eap-bad" style="font-size:13px;padding:14px;">' + eapEsc((res.data && res.data.message) || 'Failed to load.') + '</div>'; return; }

  var d = res.data;
  var wa = d.webauthn;
  var waHtml = wa.enrolled
    ? '<span class="eap-ok" style="font-weight:700;">✓ Registered</span> — enrolled by ' + (wa.enrolled_by || 'self') +
      ' <button class="eap-btn-ghost" style="margin-left:10px;padding:4px 10px;font-size:13px;" onclick="eapBioRevoke(' + memberId + ')">Revoke</button>'
    : '<span class="eap-m">Not registered</span> — member can register from their own portal (“Face / Fingerprint” tile)';

  var logHtml = (d.log||[]).length
    ? '<table style="width:100%;border-collapse:collapse;font-size:13px;margin-top:8px;">' +
        '<thead><tr class="eap-m" style="text-align:left;font-size:13px;text-transform:uppercase;"><th style="padding:4px 8px;">Method</th><th style="padding:4px 8px;">Result</th><th style="padding:4px 8px;">When</th></tr></thead>' +
        '<tbody>' + d.log.map(function(l){
          return '<tr class="eap-bt"><td class="eap-t" style="padding:4px 8px;">' + eapEsc(l.method) + '</td>' +
            '<td class="' + (l.result==='success'?'eap-ok':'eap-bad') + '" style="padding:4px 8px;">' + eapEsc(l.result) + '</td>' +
            '<td class="eap-m" style="padding:4px 8px;">' + eapEsc(l.created_at) + '</td></tr>';
        }).join('') + '</tbody></table>'
    : '<div class="eap-m" style="font-size:13px;margin-top:8px;">No check-ins yet.</div>';

  detailEl.innerHTML =
    '<div class="eap-panel" style="border-radius:10px;padding:14px;margin-bottom:12px;">' +
      '<div class="eap-t" style="font-weight:700;margin-bottom:2px;">' + d.member.full_name + '</div>' +
      '<div class="eap-m" style="font-size:13px;font-family:monospace;margin-bottom:12px;">' + d.member.etel_id + ' · ' + d.member.phone + '</div>' +

      '<div class="eap-g" style="font-size:13px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;margin-bottom:4px;">Device Biometric (Face / Fingerprint)</div>' +
      '<div style="font-size:13px;margin-bottom:14px;">' + waHtml + '</div>' +

      '<div class="eap-g" style="font-size:13px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;margin-bottom:4px;">NFC / RFID Card</div>' +
      '<div style="display:flex;gap:8px;margin-bottom:6px;">' +
        '<input type="text" id="eap-bio-nfc-input" class="eap-input" style="flex:1;font-family:monospace" placeholder="e.g. A3:F1:04:BC:9E" value="' + (d.nfc_uid||'') + '">' +
        '<button class="eap-btn-gold" onclick="eapBioSaveNfc(' + memberId + ')">Save</button>' +
      '</div>' +
      '<div id="eap-bio-nfc-msg" style="font-size:13px;min-height:16px;"></div>' +
      (d.nfc_frozen ? '<div class="eap-msg warn"><strong>This member\'s NFC card is frozen.</strong> If you have checked it is really the member, you can switch it back on. ' +
        '<button type="button" class="eap-btn-ghost" id="eap-bio-unfreeze" onclick="eapBioUnfreeze(' + memberId + ')">Unfreeze the card</button></div>' : '') +
    '</div>' +
    '<div class="eap-g" style="font-size:13px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;margin-bottom:4px;">Recent Check-ins</div>' +
    logHtml;
}

async function eapBioSaveNfc(memberId){
  var msgEl = document.getElementById('eap-bio-nfc-msg');
  var uid = document.getElementById('eap-bio-nfc-input').value.trim();
  msgEl.className = 'eap-m'; msgEl.textContent = 'Saving…';
  var res = await _eidPanel('etelid_panel_biometric_nfc_save', { member_id: memberId, nfc_uid: uid });
  msgEl.className = res.success ? 'eap-ok' : 'eap-bad';
  msgEl.textContent = res.success ? (res.data.message || 'Saved.') : ((res.data && res.data.message) || 'Failed.');
}

async function eapBioUnfreeze(memberId){
  if (!confirm('Unfreeze this member\'s NFC card? Do this only after you have checked it is really the member.')) return;
  var btn = document.getElementById('eap-bio-unfreeze'); if (btn) btn.disabled = true;
  var res = await _eidPanel('etelid_panel_biometric_nfc_unfreeze', { member_id: memberId });
  if (res.success) { eapBioLoad(memberId); return; }
  if (btn) btn.disabled = false;
  var m = document.getElementById('eap-bio-nfc-msg'); m.className = 'eap-bad'; m.textContent = (res.data && res.data.message) || 'Could not unfreeze the card.';
}
async function eapBioRevoke(memberId){
  if (!confirm('Revoke this member\'s registered device biometric? They will need to register again.')) return;
  var res = await _eidPanel('etelid_panel_biometric_webauthn_revoke', { member_id: memberId });
  if (res.success) eapBioLoad(memberId);
}

/* ════════ COMPANY ROLES ════════ */
function openCompanyRolesModal(e){ if(e)e.preventDefault(); _eapOpen('eap-company-roles-modal'); eapCrLoad(); }
function closeCompanyRolesModal(){ _eapClose('eap-company-roles-modal'); }

function eapCrRoleBadge(role){
  var priv = ['admin','owner','creator'].indexOf(String(role).toLowerCase()) !== -1;
  return '<span class="eap-pill ' + (priv ? 'eap-g' : 'eap-m') + '">' + role.replace(/[<>&]/g, function(c){ return {'<':'&lt;','>':'&gt;','&':'&amp;'}[c]; }) + '</span>';
}

async function eapCrLoad(filterSlug){
  var listEl = document.getElementById('eap-cr-list');
  listEl.innerHTML = '<div class="eap-m" style="font-size:13px;padding:14px;">Loading…</div>';
  var res = await _eidPanel('etelid_panel_company_roles_list', { company_slug: filterSlug || '' });
  if (!res.success) { listEl.innerHTML = '<div class="eap-bad" style="font-size:13px;padding:14px;">' + eapEsc((res.data && res.data.message) || 'Failed to load.') + '</div>'; return; }

  var dl = document.getElementById('eap-cr-known-slugs');
  dl.innerHTML = (res.data.known_slugs || []).map(function(s){ return '<option value="' + s + '">'; }).join('');

  var links = res.data.links || [];
  if (!links.length) { listEl.innerHTML = '<div class="eap-m" style="font-size:13px;padding:14px;">No company links yet.</div>'; return; }

  var rows = links.map(function(l){
    return '<tr class="eap-bb">' +
      '<td class="eap-t" style="padding:8px 10px;">' + eapEsc(l.full_name) + '</td>' +
      '<td class="eap-t" style="padding:8px 10px;font-family:monospace;font-size:13px;">' + eapEsc(l.etel_id) + '</td>' +
      '<td class="eap-t" style="padding:8px 10px;font-family:monospace;font-size:13px;">' + eapEsc(l.phone) + '</td>' +
      '<td class="eap-g" style="padding:8px 10px;font-family:monospace;font-size:13px;">' + eapEsc(l.company_slug) + '</td>' +
      '<td style="padding:8px 10px;">' + eapCrRoleBadge(l.role_at) + '</td>' +
      '<td class="eap-m" style="padding:8px 10px;font-size:13px;">' + eapEsc(l.linked_at) + '</td>' +
      '<td style="padding:8px 10px;"><button class="eap-btn-ghost" style="padding:4px 10px;font-size:13px;" onclick="eapCrRemove(' + l.id + ')">Remove</button></td>' +
    '</tr>';
  }).join('');

  listEl.innerHTML = '<table style="width:100%;border-collapse:collapse;font-size:13px;">' +
    '<thead><tr class="eap-m eap-bb" style="text-align:left;font-size:13px;text-transform:uppercase;">' +
      '<th style="padding:8px 10px;">Member</th><th style="padding:8px 10px;">Etel-ID</th><th style="padding:8px 10px;">Phone</th>' +
      '<th style="padding:8px 10px;">Company Slug</th><th style="padding:8px 10px;">Role</th><th style="padding:8px 10px;">Linked</th><th></th>' +
    '</tr></thead><tbody>' + rows + '</tbody></table>';
}

async function eapCrSet(){
  var msgEl = document.getElementById('eap-cr-msg');
  var identifier = document.getElementById('eap-cr-identifier').value.trim();
  var slug = document.getElementById('eap-cr-slug').value.trim();
  var role = document.getElementById('eap-cr-role').value;
  if (!identifier || !slug || !role) { msgEl.className = 'eap-bad'; msgEl.textContent = 'Fill in member, company slug and role.'; return; }

  msgEl.className = 'eap-m'; msgEl.textContent = 'Saving…';
  var res = await _eidPanel('etelid_panel_company_roles_set', { member_identifier: identifier, company_slug: slug, role_at: role });
  if (res.success) {
    msgEl.className = 'eap-ok'; msgEl.textContent = (res.data && res.data.message) || 'Saved.';
    document.getElementById('eap-cr-identifier').value = '';
    document.getElementById('eap-cr-slug').value = '';
    document.getElementById('eap-cr-role').value = '';
    eapCrLoad();
  } else {
    msgEl.className = 'eap-bad'; msgEl.textContent = (res.data && res.data.message) || 'Failed to save.';
  }
}

async function eapCrRemove(id){
  if (!confirm('Remove this company link?')) return;
  var res = await _eidPanel('etelid_panel_company_roles_remove', { id: id });
  if (res.success) eapCrLoad();
}
async function eapExtUserStatus(id, status) {
  var msgEl = document.getElementById('eap-ext-msg-' + id);
  if (msgEl) msgEl.textContent = 'Saving…';
  var res = await _eidPanel('etelid_panel_ext_user_status', { source: _eapMemSrc, id: id, status: status });
  if (msgEl) msgEl.textContent = res.success ? (status === 'active' ? '✓ Activated' : '⊘ Suspended') : '⚠ ' + ((res.data && res.data.message) || 'Failed');
  if (res.success) { setTimeout(function(){ eapMemLoad(_eapMemPage); }, 800); }
}
function eapMemSwitch(src){
  _eapMemSrc = src;
  document.querySelectorAll('#eap-mem-tabs .eap-tab').forEach(function(t){ t.classList.toggle('active', t.getAttribute('data-src')===src); });
  document.getElementById('eap-mem-search-row').style.display = 'flex';
  var searchEl = document.getElementById('eap-mem-search');
  var roleEl = document.getElementById('eap-mem-role');
  var statusEl = document.getElementById('eap-mem-status');
  if (src === 'etelid') {
    searchEl.placeholder = 'Search name, phone, Etel-ID, email…';
    roleEl.style.display = 'none';
    statusEl.style.display = '';
  } else if (src === 'pay') {
    searchEl.placeholder = 'Search name, phone, email…';
    roleEl.style.display = 'none';
    statusEl.style.display = '';
  } else {
    searchEl.placeholder = 'Search name or phone…';
    roleEl.style.display = '';
    statusEl.style.display = 'none';
  }
  document.getElementById('eap-mem-detail').innerHTML = '<div class="eap-m" style="font-size:13px;text-align:center;padding:40px 20px;">← Select a member from the list to view full details</div>';
  eapMemLoad(1);
}
async function eapMemLoad(page){
  _eapMemPage = page || 1;
  var listEl = document.getElementById('eap-mem-list');
  listEl.innerHTML = '<div class="eap-m" style="font-size:13px;">Loading…</div>';
  document.getElementById('eap-mem-pager').innerHTML = '';
  var res = await _eidPanel('etelid_panel_members_list', {
    source: _eapMemSrc, page: _eapMemPage,
    search: document.getElementById('eap-mem-search').value,
    status: document.getElementById('eap-mem-status').value,
    role:   document.getElementById('eap-mem-role').value
  });
  if (!res.success) { listEl.innerHTML = '<div class="eap-bad" style="font-size:13px;">' + eapEsc(res.data && res.data.message || 'Failed to load.') + '</div>'; return; }
  var d = res.data;
  if (d.configured === false) {
    listEl.innerHTML = '<div class="eap-m" style="font-size:13px;padding:20px;text-align:center;">' + eapEsc(d.message) + '</div>';
    return;
  }
  if (!d.members.length) {
    if (d.message) {
      listEl.innerHTML = '<div class="eap-bad" style="font-size:13px;padding:20px;text-align:center;">' + eapEsc(d.message) + '</div>';
    } else {
      listEl.innerHTML = '<div class="eap-m" style="font-size:13px;padding:20px;text-align:center;">No members found.</div>';
    }
    return;
  }
  var html = '';
  d.members.forEach(function(m, idx){
    var statusPill = m.status ? '<span class="eap-pill ' + eapEsc(m.status) + '">' + eapEsc(m.status) + '</span>' : '';
    var sub = '', verifyBadge = '';
    if (_eapMemSrc === 'etelid') {
      sub = eapEsc(m.etel_id||'') + ' · ' + eapEsc(m.phone||'') + (m.company ? ' · ' + eapEsc(m.company) : '');
      if (m.fayda_fin) {
        verifyBadge = (m.kyc_level >= 2)
          ? '<span class="eap-pill active" style="margin-left:6px;">✓ Pass 2 · FIN ' + eapEsc(m.fayda_fin) + '</span>'
          : '<span class="eap-pill suspended" style="margin-left:6px;">Pass 1 only · FIN ' + eapEsc(m.fayda_fin) + '</span>';
      }
      if (m.pass2_status === 'pending') {
        verifyBadge += '<span class="eap-pill suspended eap-g eap-item" style="margin-left:6px;">Pass 2 review pending</span>';
      } else if (m.pass2_status === 'rejected') {
        verifyBadge += '<span class="eap-pill suspended" style="margin-left:6px;">Pass 2 rejected</span>';
      }
    } else if (_eapMemSrc === 'pay') {
      sub = eapEsc(m.phone||'') + (m.email ? ' · ' + eapEsc(m.email) : '') + (m.balance_etb !== undefined ? ' · ' + parseFloat(m.balance_etb||0).toLocaleString() + ' ETB' : '');
      statusPill = m.kyc_status ? '<span class="eap-pill ' + (m.kyc_status==='verified'?'active':'suspended') + '" style="font-size:13px;">' + eapEsc(m.kyc_status.toUpperCase()) + '</span>' : statusPill;
    } else {
      sub = eapEsc(m.phone||'') + (m.role ? ' · ' + eapEsc(m.role) : '');
      if (m.courier_code) sub += ' · ' + eapEsc(m.courier_code);
      if (m.rating) sub += ' · ★' + m.rating;
      if (m.total_deliveries) sub += ' · ' + m.total_deliveries + ' trips';
      var roleColor = _EAP_ROLE[m.role]||'eap-m';
      verifyBadge = m.role ? '<span class="eap-pill ' + roleColor + '" style="text-transform:uppercase;letter-spacing:.04em;margin-left:6px;">' + eapEsc(m.role) + '</span>' : '';
    }
    var initials = (m.name||m.full_name||'?').split(' ').slice(0,2).map(function(w){return eapEsc(w[0]||'');}).join('').toUpperCase();
        html += '<div class="eap-row" onclick="eapMemOpenDetail(' + (m.id||0) + ')" style="gap:12px;">'
      + '<div class="eap-av" style="width:36px;height:36px;font-size:13px;">' + initials + '</div>'
      + '<div style="flex:1;min-width:0;"><div class="eap-t" style="font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + eapEsc(m.name||m.full_name||'—') + '</div>'
      + '<div class="eap-m" style="font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + sub + '</div></div>'
      + '<div style="display:flex;flex-direction:column;align-items:flex-end;gap:3px;">' + statusPill + verifyBadge + '</div>'
      + '</div>';
  });
  listEl.innerHTML = html;
  if (d.pages > 1) {
    var p = '';
    if (d.page > 1) p += '<button class="eap-btn-ghost" onclick="eapMemLoad(' + (d.page-1) + ')">← Prev</button>';
    p += '<span class="eap-m" style="font-size:13px;align-self:center;">Page ' + d.page + ' of ' + d.pages + '</span>';
    if (d.page < d.pages) p += '<button class="eap-btn-ghost" onclick="eapMemLoad(' + (d.page+1) + ')">Next →</button>';
    document.getElementById('eap-mem-pager').innerHTML = p;
  }
}
async function eapMemOpenExternalDetail(id){
  var det = document.getElementById('eap-mem-detail');
  det.innerHTML = '<div class="eap-m" style="font-size:13px;">Loading…</div>';
  var res = await _eidPanel('etelid_panel_members_external_detail', { source: _eapMemSrc, id: id });
  if (!res.success) { det.innerHTML = '<div class="eap-bad" style="font-size:13px;">' + eapEsc(res.data && res.data.message || 'Failed to load.') + '</div>'; return; }
  var d = res.data.detail || {};
  var html = '';

  /* ── Shared avatar helper ── */
  function _memAvatar(name, bg, size) {
    var ini = (name||'?').split(' ').slice(0,2).map(function(w){return(w[0]||'').toUpperCase();}).join('');
    return '<div class="eap-av" style="width:'+size+'px;height:'+size+'px;font-size:'+(size/3)+'px;">'+ini+'</div>';
  }
  function _memStatBox(label, val, color) {
    return '<div class="eap-item" style="flex:1;min-width:80px;border-radius:8px;padding:10px 12px;">'
      +'<div class="eap-m" style="font-size:13px;text-transform:uppercase;letter-spacing:.04em;margin-bottom:4px;">'+label+'</div>'
      +'<div class="'+(color||'eap-t')+'" style="font-size:14px;font-weight:700;">'+val+'</div></div>';
  }
  function _memSection(title) {
    return '<div class="eap-m eap-bt" style="font-size:13px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;margin:18px 0 8px;padding-top:14px;">'+title+'</div>';
  }
  function _statusPill(s) {
    var c={'active':'active','verified':'active','online':'active','approved':'active','suspended':'suspended','offline':'suspended','rejected':'suspended','pending':''}[s]||'';
    return '<span class="eap-pill '+c+'">'+eapEsc(s)+'</span>';
  }

  if (_eapMemSrc === 'pay') {
    var u = d.user || {};
    var uName = eapEsc(u.full_name || u.name || '—');
    html += '<div style="display:flex;align-items:center;gap:14px;margin-bottom:18px;">'
      + _memAvatar(uName,'#1a0d05',52)
      + '<div><div class="eap-t" style="font-size:16px;font-weight:700;">'+uName+'</div>'
      + '<div class="eap-m" style="font-size:13px;margin-top:2px;">'+eapEsc(u.phone||'—')+(u.email?' · '+eapEsc(u.email):'')+'</div>'
      + '<div style="margin-top:6px;">'+_statusPill(u.kyc_status||'none')+'</div></div>'
      + '<div style="margin-left:auto;text-align:right;">'
      + '<div class="eap-g" style="font-size:22px;font-weight:800;">'+parseFloat(u.balance_etb||0).toLocaleString()+' <span style="font-size:13px;font-weight:400;">ETB</span></div>'
      + (u.balance_usd ? '<div class="eap-m" style="font-size:13px;">'+parseFloat(u.balance_usd).toFixed(2)+' USD</div>' : '')
      + '</div></div>';

    html += '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px;">'
      + _memStatBox('Joined',(u.created_at||'—').substring(0,10),'eap-t')
      + _memStatBox('KYC Level',u.kyc_level||'0','eap-g')
      + (u.fayda_fin ? _memStatBox('FAYDA FIN',u.fayda_fin,'eap-ok') : '')
      + '</div>';

    if (d.kyc) {
      html += _memSection('KYC Documents');
      html += '<div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:8px;">'
        + (d.kyc.doc_front ? '<div style="position:relative;"><img class="eap-panel" src="'+d.kyc.doc_front+'" style="width:130px;height:85px;object-fit:cover;border-radius:8px;cursor:pointer;" onclick="window.open(this.src)"><div class="eap-m" style="font-size:13px;text-align:center;margin-top:2px;">Front</div></div>' : '')
        + (d.kyc.doc_back  ? '<div><img class="eap-panel" src="'+d.kyc.doc_back+'" style="width:130px;height:85px;object-fit:cover;border-radius:8px;cursor:pointer;" onclick="window.open(this.src)"><div class="eap-m" style="font-size:13px;text-align:center;margin-top:2px;">Back</div></div>' : '')
        + (d.kyc.selfie    ? '<div><img class="eap-sel" src="'+d.kyc.selfie+'" style="width:85px;height:85px;object-fit:cover;border-radius:50%;cursor:pointer;" onclick="window.open(this.src)"><div class="eap-m" style="font-size:13px;text-align:center;margin-top:2px;">Selfie</div></div>' : '')
        + '</div>';
      html += '<div class="eap-m" style="font-size:13px;margin-bottom:4px;">Type: <strong class="eap-t">'+(d.kyc.doc_type||'—')+'</strong> · Status: '+_statusPill(d.kyc.status||'pending')
        + (d.kyc.submitted_at ? ' · Submitted '+d.kyc.submitted_at.substring(0,10) : '')+'</div>';
    } else {
      html += _memSection('KYC Documents');
      html += '<div class="eap-m eap-item" style="font-size:13px;padding:12px;border-radius:6px;text-align:center;">No KYC documents submitted.</div>';
    }

    html += _memSection('Recent Transactions');
    var txs = d.transactions || [];
    if (!txs.length) {
      html += '<div class="eap-m eap-item" style="font-size:13px;padding:12px;border-radius:6px;text-align:center;">No transactions yet.</div>';
    } else {
      html += '<div style="display:flex;flex-direction:column;gap:4px;">';
      txs.forEach(function(t){
        var isOut = (t.sender_ep_id == id);
        var dir = isOut ? '↑' : '↓';
        var dirColor = isOut ? 'eap-bad' : 'eap-ok';
        var dirLabel = isOut ? 'Sent' : 'Received';
        html += '<div class="eap-item" style="display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:7px;">'
          + '<div class="eap-av '+dirColor+'" style="width:28px;height:28px;font-size:13px;">'+dir+'</div>'
          + '<div style="flex:1;"><div class="eap-t" style="font-size:13px;">'+dirLabel+' · '+(t.type||'transfer')+'</div><div class="eap-m" style="font-size:13px;">'+(t.tx_ref||'—')+' · '+(t.created_at||'').substring(0,10)+'</div></div>'
          + '<div style="text-align:right;"><div class="'+dirColor+'" style="font-weight:700;">'+(isOut?'-':'+')+parseFloat(t.amount||0).toLocaleString()+' '+(t.currency||'ETB')+'</div><div style="font-size:13px;">'+_statusPill(t.status||'')+'</div></div>'
          + '</div>';
      });
      html += '</div>';
    }

  } else {
    /* ── Delivery & Ride detail ── */
    var du = d.user || {};
    var duName = du.name || '—';
    var roleColor = _EAP_ROLE[du.role]||'eap-m';
    var driverOnline = d.driver && d.driver.online == 1;

    html += '<div style="display:flex;align-items:center;gap:14px;margin-bottom:18px;">'
      + _memAvatar(duName,'#0a1a10',52)
      + '<div style="flex:1;"><div class="eap-t" style="font-size:16px;font-weight:700;">'+duName+'</div>'
      + '<div class="eap-m" style="font-size:13px;margin-top:2px;">'+(du.phone||'—')+'</div>'
      + '<div style="display:flex;gap:6px;margin-top:6px;flex-wrap:wrap;">'
      + (du.role ? '<span class="eap-pill '+roleColor+'" style="text-transform:uppercase;letter-spacing:.05em;">'+du.role.replace('_',' ')+'</span>' : '')
      + (du.status ? _statusPill(du.status) : '')
      + (d.driver ? '<span class="eap-pill '+(driverOnline?'active':'suspended')+'">'+(driverOnline?'Online':'Offline')+'</span>' : '')
      + '</div></div>'
      + '<div class="eap-m" style="text-align:right;font-size:13px;">Joined<br><span class="eap-t">'+(du.created_at||'—').substring(0,10)+'</span></div>'
      + '</div>';

    /* Stats row */
    html += '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px;">';
    if (d.driver) {
      html += _memStatBox('Driver Rating','★ '+(d.driver.rating||'0.0'),'eap-g')
        + _memStatBox('Trips Rated',d.driver.rating_count||0,'eap-t');
    }
    if (d.courier) {
      html += _memStatBox('Courier Code',d.courier.courier_code||'—','eap-t')
        + _memStatBox('Deliveries',d.courier.completed_deliveries||d.courier.total_deliveries||0,'eap-t')
        + _memStatBox('Rating','★ '+(d.courier.average_rating||d.courier.rating||0),'eap-g');
      if (d.courier.total_earnings) html += _memStatBox('Earnings',parseFloat(d.courier.total_earnings).toLocaleString()+' ETB','eap-ok');
    }
    if (!d.driver && !d.courier) {
      var rideCount = (d.rides||[]).length;
      var orderCount = (d.orders||[]).length;
      html += _memStatBox('Rides',rideCount,'eap-t') + _memStatBox('Orders',orderCount,'eap-t');
    }
    html += '</div>';

    /* Action buttons */
    html += '<div class="eap-item" style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:18px;padding:12px;border-radius:8px;">'
      + '<button class="eap-btn-ghost" style="font-size:13px;" onclick="eapExtUserStatus('+id+',\'active\')">✓ Activate</button>'
      + '<button class="eap-btn-ghost" style="font-size:13px;" onclick="eapExtUserStatus('+id+',\'suspended\')">⊘ Suspend</button>'
      + '<div class="eap-g" id="eap-ext-msg-'+id+'" style="font-size:13px;align-self:center;margin-left:8px;"></div>'
      + '</div>';

    /* Recent Orders */
    html += _memSection('Recent Orders');
    var orders = d.orders || [];
    if (!orders.length) {
      html += '<div class="eap-m eap-item" style="font-size:13px;padding:12px;border-radius:6px;text-align:center;margin-bottom:4px;">No orders yet.</div>';
    } else {
      html += '<div style="display:flex;flex-direction:column;gap:4px;margin-bottom:4px;">';
      orders.forEach(function(o){
        var sc = {completed:'eap-ok',cancelled:'eap-bad',pending:'eap-g'}[o.status]||'eap-m';
        html += '<div class="eap-item" style="display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:7px;">'
          + '<div style="flex:1;"><div class="eap-t" style="font-size:13px;">'+(o.order_code||'#'+o.id)+' · '+(o.from_zone||'—')+' → '+(o.to_zone||'—')+'</div>'
          + '<div class="eap-m" style="font-size:13px;">'+(o.placed_at||'').substring(0,10)+'</div></div>'
          + '<div style="text-align:right;"><div class="eap-t" style="font-size:13px;font-weight:700;">'+parseFloat(o.fare_total||0).toLocaleString()+' ETB</div>'
          + '<div class="'+sc+'" style="font-size:13px;">'+eapEsc(o.status)+'</div></div>'
          + '</div>';
      });
      html += '</div>';
    }

    /* Recent Rides */
    html += _memSection('Recent Rides');
    var rides = d.rides || [];
    if (!rides.length) {
      html += '<div class="eap-m eap-item" style="font-size:13px;padding:12px;border-radius:6px;text-align:center;">No rides yet.</div>';
    } else {
      html += '<div style="display:flex;flex-direction:column;gap:4px;">';
      rides.forEach(function(r){
        var sc = {completed:'eap-ok',cancelled:'eap-bad',in_progress:'eap-g'}[r.status]||'eap-m';
        html += '<div class="eap-item" style="display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:7px;">'
          + '<div class="eap-m" style="font-size:13px;">Ride</div>'
          + '<div style="flex:1;"><div class="eap-t" style="font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">'+eapEsc(r.pickup_address||'—')+' → '+eapEsc(r.dropoff_address||'—')+'</div>'
          + '<div class="eap-m" style="font-size:13px;">'+(r.created_at||'').substring(0,10)+(r.distance_km?' · '+parseFloat(r.distance_km).toFixed(1)+'km':'')+'</div></div>'
          + '<div style="text-align:right;"><div class="eap-t" style="font-size:13px;font-weight:700;">'+parseFloat(r.fare_final||0).toLocaleString()+' ETB'+(r.rating?' <span class="eap-g">★'+r.rating+'</span>':'')+'</div>'
          + '<div class="'+sc+'" style="font-size:13px;">'+eapEsc(r.status)+'</div></div>'
          + '</div>';
      });
      html += '</div>';
    }
  }

  det.innerHTML = html;
}
async function eapMemOpenDetail(id){
  if (_eapMemSrc !== 'etelid') { eapMemOpenExternalDetail(id); return; }
  var det = document.getElementById('eap-mem-detail');
  det.style.display = 'block';
  det.innerHTML = '<div class="eap-m" style="font-size:13px;">Loading…</div>';
  var res = await _eidPanel('etelid_panel_members_get', { id: id });
  if (!res.success) { det.innerHTML = '<div class="eap-bad" style="font-size:13px;">' + eapEsc(res.data.message) + '</div>'; return; }
  var m = res.data.member;
  var kycLevel = parseInt(m.kyc_level || 0, 10);
  var verifyHtml = eapFaydaSectionHtml(m, id);
  det.innerHTML =
    '<div class="eap-title" style="font-size:14px;margin-bottom:10px;">Editing ' + eapEsc(m.full_name) + ' · ' + eapEsc(m.etel_id) + '</div>'
    + verifyHtml
    + '<div class="eap-grid2">'
    + '<div class="eap-field"><label>Full Name</label><input class="eap-input" id="eap-em-name" value="' + eapEsc(m.full_name||'') + '"></div>'
    + '<div class="eap-field"><label>Full Name (Amharic)</label><input class="eap-input" id="eap-em-name-am" value="' + eapEsc(m.full_name_am||'') + '"></div>'
    + '<div class="eap-field"><label>Phone</label><input class="eap-input" id="eap-em-phone" value="' + eapEsc(m.phone||'') + '"></div>'
    + '<div class="eap-field"><label>Email</label><input class="eap-input" id="eap-em-email" value="' + eapEsc(m.email||'') + '"></div>'
    + '<div class="eap-field"><label>Company</label><input class="eap-input" id="eap-em-company" value="' + eapEsc(m.primary_company||'') + '"></div>'
    + '<div class="eap-field"><label>Role</label><input class="eap-input" id="eap-em-role" value="' + eapEsc(m.role||'') + '"></div>'
    + '<div class="eap-field"><label>Department</label><input class="eap-input" id="eap-em-dept" value="' + eapEsc(m.department||'') + '"></div>'
    + '<div class="eap-field"><label>Tier</label><select class="eap-input" id="eap-em-tier">'
    + ['standard','staff','manager','executive','vip'].map(function(t){ return '<option value="' + t + '"' + (m.tier===t?' selected':'') + '>' + t + '</option>'; }).join('')
    + '</select></div></div>'
    + '<div class="eap-field"><label>Notes</label><textarea class="eap-input" id="eap-em-notes" rows="2">' + eapEsc(m.notes||'') + '</textarea></div>'
    + '<div style="display:flex;gap:8px;flex-wrap:wrap;">'
    + '<button class="eap-btn-gold" onclick="eapMemSave(' + id + ')">Save Changes</button>'
    + '<button class="eap-btn-ghost" onclick="eapMemStatus(' + id + ',\'active\')">Activate</button>'
    + '<button class="eap-btn-ghost" onclick="eapMemStatus(' + id + ',\'suspended\')">Suspend</button>'
    + (m.phone_verified_at && String(m.phone_verified_at).indexOf('0000') !== 0
        ? '<span class="eap-btn-ghost" style="cursor:default;opacity:.8">Phone verified</span>'
        : '<button class="eap-btn-ghost" onclick="eapMemVerifyPhone(' + id + ')">Verify phone</button>')
    + '<button class="eap-btn-ghost" onclick="openResetPwModal(null,' + id + ',' + eapEsc(JSON.stringify(String(m.full_name))) + ')">Reset Password</button>'
    + '<button class="eap-btn-danger" onclick="eapMemDelete(' + id + ')">Delete</button>'
    + '</div><div id="eap-em-msg"></div>';
}
function eapFaydaSectionHtml(m, id) {
  var kycLevel = parseInt(m.kyc_level || 0, 10);
  var hasPhotos = m.fayda_front_image && m.fayda_back_image;
  var html = '<div class="eap-item" style="border-radius:8px;padding:14px;margin-bottom:14px;">';

  /* Status row */
  if (m.fayda_fin || hasPhotos) {
    var levelLabel = kycLevel >= 2 ? 'Pass 2 complete - verified' : (kycLevel === 1 ? 'Pass 1 only - Fayda quick-register' : 'No verification');
    var levelClass = kycLevel >= 2 ? 'active' : 'suspended';
    html += '<div style="display:flex;gap:16px;flex-wrap:wrap;align-items:center;margin-bottom:12px;">'
      + (m.fayda_fin ? '<div><div class="eap-m" style="font-size:13px;text-transform:uppercase;">Fayda FIN</div><div class="eap-t" style="font-family:monospace;">' + eapEsc(m.fayda_fin) + '</div></div>' : '')
      + '<div><div class="eap-m" style="font-size:13px;text-transform:uppercase;">Verification</div><span class="eap-pill ' + levelClass + '">' + levelLabel + '</span></div>'
      + (m.pass2_completed_at ? '<div><div class="eap-m" style="font-size:13px;text-transform:uppercase;">Pass 2 Completed</div><div class="eap-t" style="font-size:13px;">' + eapEsc(m.pass2_completed_at) + '</div></div>' : '')
      + '</div>';
  } else {
    html += '<div class="eap-m" style="font-size:13px;margin-bottom:12px;">No Fayda ID on file for this member yet.</div>';
  }

  /* Existing photos, if any */
  if (hasPhotos) {
    html += '<div style="display:flex;gap:10px;margin-bottom:12px;flex-wrap:wrap;">'
      + '<div><div class="eap-m" style="font-size:13px;margin-bottom:4px;">FRONT</div><img class="eap-panel" src="' + eapEsc(m.fayda_front_image) + '" style="max-width:160px;max-height:110px;border-radius:6px;object-fit:cover;"></div>'
      + '<div><div class="eap-m" style="font-size:13px;margin-bottom:4px;">BACK</div><img class="eap-panel" src="' + eapEsc(m.fayda_back_image) + '" style="max-width:160px;max-height:110px;border-radius:6px;object-fit:cover;"></div>'
      + '</div>';
  }

  /* Pending member self-submission - approve/reject */
  if (m.pass2_status === 'pending') {
    html += '<div class="eap-item" style="border-radius:8px;padding:10px 12px;margin-bottom:12px;">'
      + '<div class="eap-g" style="font-size:13px;margin-bottom:8px;">' + eapEsc(m.full_name) + ' submitted Pass 2 - check the Fayda ID photos above, then approve or reject.</div>'
      + '<div class="eap-t" style="font-size:13px;margin-bottom:8px;line-height:1.6;">'
      + 'Occupation: ' + eapEsc(m.occupation || '-') + '<br>Income range: ' + eapEsc(m.income_range || '-')
      + '<br>Source of funds: ' + eapEsc(m.source_of_funds || '-')
      + '<br>Next of kin: ' + eapEsc(m.next_of_kin_name || '-') + ' / ' + eapEsc(m.next_of_kin_phone || '-')
      + '<br>Submitted: ' + eapEsc(m.pass2_submitted_at || '-') + '</div>'
      + '<input type="text" class="eap-input" id="eap-fayda-note-' + id + '" placeholder="Optional note (shown to member if rejected)" style="margin-bottom:8px;">'
      + '<div style="display:flex;gap:8px;">'
      + '<button class="eap-btn-gold" onclick="eapMemFaydaReview(' + id + ',\'approve\')">✓ Approve - Pass 2</button>'
      + '<button class="eap-btn-danger" onclick="eapMemFaydaReview(' + id + ',\'reject\')">✕ Reject</button>'
      + '</div></div>';
  } else if (m.pass2_status === 'rejected' && m.pass2_review_note) {
    html += '<div class="eap-bad" style="font-size:13px;margin-bottom:12px;">Last rejection note: ' + eapEsc(m.pass2_review_note) + '</div>';
  }

  /* Admin capture/upload - always available, instant approve */
  html += '<div class="eap-bt" style="padding-top:12px;">'
    + '<div class="eap-m" style="font-size:13px;text-transform:uppercase;margin-bottom:8px;">' + (hasPhotos ? 'Replace' : 'Capture') + ' Fayda ID (instant Pass 2 approval)</div>'
    + '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px;">'
    + '<label class="eap-btn-ghost" style="cursor:pointer;"><input type="file" accept="image/*" capture="environment" id="eap-fayda-front-' + id + '" style="display:none;" onchange="eapFaydaPreview(' + id + ',\'front\')">Front Photo</label>'
    + '<label class="eap-btn-ghost" style="cursor:pointer;"><input type="file" accept="image/*" capture="environment" id="eap-fayda-back-' + id + '" style="display:none;" onchange="eapFaydaPreview(' + id + ',\'back\')">Back Photo</label>'
    + '</div>'
    + '<div id="eap-fayda-preview-' + id + '" style="display:flex;gap:8px;margin-bottom:8px;"></div>'
    + '<button class="eap-btn-gold" id="eap-fayda-submit-' + id + '" onclick="eapMemFaydaUpload(' + id + ')" disabled>Save &amp; Approve Pass 2</button>'
    + '<div id="eap-fayda-msg-' + id + '"></div>'
    + '</div></div>';
  return html;
}

var _eapFaydaData = {};
function eapFaydaPreview(id, side) {
  var input = document.getElementById('eap-fayda-' + side + '-' + id);
  var f = input.files[0];
  if (!f) return;
  var reader = new FileReader();
  reader.onload = function(e) {
    _eapFaydaData[id] = _eapFaydaData[id] || {};
    _eapFaydaData[id][side] = e.target.result;
    var prev = document.getElementById('eap-fayda-preview-' + id);
    var existing = document.getElementById('eap-fayda-prev-img-' + id + '-' + side);
    var imgHtml = '<img class="eap-panel" id="eap-fayda-prev-img-' + id + '-' + side + '" src="' + e.target.result + '" style="max-width:120px;max-height:80px;border-radius:6px;">';
    if (existing) { existing.outerHTML = imgHtml; } else { prev.insertAdjacentHTML('beforeend', imgHtml); }
    var btn = document.getElementById('eap-fayda-submit-' + id);
    if (_eapFaydaData[id].front && _eapFaydaData[id].back) btn.disabled = false;
  };
  reader.readAsDataURL(f);
}
async function eapMemFaydaUpload(id) {
  var d = _eapFaydaData[id];
  if (!d || !d.front || !d.back) return;
  var btn = document.getElementById('eap-fayda-submit-' + id);
  btn.disabled = true; btn.textContent = 'Saving...';
  var res = await _eidPanel('etelid_panel_fayda_id_upload', { id: id, front_image: d.front, back_image: d.back });
  _eidPanelMsg('eap-fayda-msg-' + id, res.data.message || '', res.success);
  btn.textContent = 'Save & Approve Pass 2';
  if (res.success) { delete _eapFaydaData[id]; eapMemOpenDetail(id); eapMemLoad(_eapMemPage); }
  else btn.disabled = false;
}
function eapEsc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
var _EAP_ROLE = {customer:'eap-c-blue',driver:'eap-g',service_giver:'eap-ok',courier:'eap-c-orange',admin:'eap-bad'};

async function eapMemFaydaReview(id, decision) {
  var noteEl = document.getElementById('eap-fayda-note-' + id);
  var res = await _eidPanel('etelid_panel_fayda_id_review', { id: id, decision: decision, note: noteEl ? noteEl.value : '' });
  _eidPanelMsg('eap-fayda-msg-' + id, res.data.message || '', res.success);
  if (res.success) { eapMemOpenDetail(id); eapMemLoad(_eapMemPage); }
}
async function eapMemSave(id){
  var res = await _eidPanel('etelid_panel_members_update', {
    id: id,
    full_name: document.getElementById('eap-em-name').value,
    full_name_am: document.getElementById('eap-em-name-am').value,
    phone: document.getElementById('eap-em-phone').value,
    email: document.getElementById('eap-em-email').value,
    primary_company: document.getElementById('eap-em-company').value,
    role: document.getElementById('eap-em-role').value,
    department: document.getElementById('eap-em-dept').value,
    tier: document.getElementById('eap-em-tier').value,
    notes: document.getElementById('eap-em-notes').value
  });
  _eidPanelMsg('eap-em-msg', res.data.message || (res.success ? 'Saved.' : 'Failed.'), res.success);
  if (res.success) eapMemLoad(_eapMemPage);
}
async function eapMemStatus(id, status){
  var res = await _eidPanel('etelid_panel_members_status', { id: id, status: status });
  _eidPanelMsg('eap-em-msg', res.data.message || '', res.success);
  if (res.success) eapMemLoad(_eapMemPage);
}
async function eapMemVerifyPhone(id){
  if (!confirm('Mark this phone number as verified? Only do this after you have confirmed the person owns it.')) return;
  var res = await _eidPanel('etelid_panel_members_verify_phone', { id: id });
  _eidPanelMsg('eap-em-msg', (res.data && res.data.message) || '', res.success);
  if (res.success) eapMemOpenDetail(id);
}
async function eapMemDelete(id){
  if (!confirm('Permanently delete this member? This cannot be undone.')) return;
  var res = await _eidPanel('etelid_panel_members_delete', { id: id });
  if (res.success) { document.getElementById('eap-mem-detail').style.display='none'; eapMemLoad(_eapMemPage); }
  else _eidPanelMsg('eap-em-msg', res.data.message || 'Failed.', false);
}

/* ════════ PAGES ════════ */
function openPagesModal(e, mode){ if(e)e.preventDefault(); _eapOpen('eap-pages-modal'); if (mode==='new') eapPageEdit(0); else eapPagesShowList(); }
function closePagesModal(){ _eapClose('eap-pages-modal'); }
function eapPagesShowList(){
  document.getElementById('eap-pages-list-view').style.display = 'block';
  document.getElementById('eap-pages-edit-view').style.display = 'none';
  eapPagesLoad();
}
async function eapPagesLoad(){
  var el = document.getElementById('eap-pages-list');
  el.innerHTML = '<div class="eap-m" style="font-size:13px;">Loading…</div>';
  var res = await _eidPanel('etelid_panel_pages_list', {});
  if (!res.success || !res.data.pages.length) { el.innerHTML = '<div class="eap-m" style="font-size:13px;padding:14px;">No pages yet.</div>'; return; }
  var html = '';
  res.data.pages.forEach(function(p){
    html += '<div class="eap-row">'
      + '<div style="flex:1;cursor:pointer;" onclick="eapPageEdit(' + p.id + ')"><div class="eap-t" style="font-weight:700;">' + eapEsc(p.title) + '</div>'
      + '<div class="eap-m" style="font-size:13px;">' + eapEsc(p.status) + ' · modified ' + eapEsc(p.modified) + '</div></div>'
      + '<button class="eap-btn-danger" style="padding:4px 10px;" onclick="event.stopPropagation();eapPageDelete(' + p.id + ')">Delete</button></div>';
  });
  el.innerHTML = html;
}
async function eapPageEdit(id){
  document.getElementById('eap-pages-list-view').style.display = 'none';
  document.getElementById('eap-pages-edit-view').style.display = 'block';
  document.getElementById('eap-page-id').value = id;
  document.getElementById('eap-page-msg').innerHTML = '';
  if (!id) {
    document.getElementById('eap-page-title').value = '';
    document.getElementById('eap-page-content').value = '';
    document.getElementById('eap-page-status').value = 'publish';
    return;
  }
  var res = await _eidPanel('etelid_panel_pages_get', { id: id });
  if (res.success) {
    document.getElementById('eap-page-title').value = res.data.title;
    document.getElementById('eap-page-content').value = res.data.content;
    document.getElementById('eap-page-status').value = res.data.status;
  }
}
async function eapPageSave(){
  var res = await _eidPanel('etelid_panel_pages_save', {
    id: document.getElementById('eap-page-id').value,
    title: document.getElementById('eap-page-title').value,
    content: document.getElementById('eap-page-content').value,
    status: document.getElementById('eap-page-status').value
  });
  _eidPanelMsg('eap-page-msg', res.data.message || '', res.success);
  if (res.success) document.getElementById('eap-page-id').value = res.data.id;
}
async function eapPageDelete(id){
  if (!confirm('Move this page to trash?')) return;
  var res = await _eidPanel('etelid_panel_pages_delete', { id: id });
  if (res.success) eapPagesLoad();
}

/* ════════ MEDIA ════════ */
function openMediaModal(e){ if(e)e.preventDefault(); _eapOpen('eap-media-modal'); eapMediaLoad(); }
function closeMediaModal(){ _eapClose('eap-media-modal'); }
async function eapMediaLoad(){
  var el = document.getElementById('eap-media-grid');
  el.innerHTML = '<div class="eap-m" style="font-size:13px;">Loading…</div>';
  var res = await _eidPanel('etelid_panel_media_list', {});
  if (!res.success || !res.data.media.length) { el.innerHTML = '<div class="eap-m" style="font-size:13px;">No media yet.</div>'; return; }
  var html = '';
  res.data.media.forEach(function(m){
    html += '<div class="eap-media-item"><img src="' + m.thumb + '" loading="lazy"><button class="eap-media-del" onclick="eapMediaDelete(' + m.id + ')">✕</button></div>';
  });
  el.innerHTML = html;
}
async function eapMediaUpload(){
  var f = document.getElementById('eap-media-file').files[0];
  if (!f) return;
  document.getElementById('eap-media-msg').textContent = 'Uploading…';
  var res = await _eidPanel('etelid_panel_media_upload', { file: f }, true);
  document.getElementById('eap-media-msg').textContent = res.success ? 'Uploaded.' : (res.data.message || 'Failed.');
  if (res.success) eapMediaLoad();
  document.getElementById('eap-media-file').value = '';
}
async function eapMediaDelete(id){
  if (!confirm('Delete this file permanently?')) return;
  var res = await _eidPanel('etelid_panel_media_delete', { id: id });
  if (res.success) eapMediaLoad();
}

/* ════════ MENUS ════════ */
function openMenusModal(e){ if(e)e.preventDefault(); _eapOpen('eap-menus-modal'); eapMenusLoad(); }
function closeMenusModal(){ _eapClose('eap-menus-modal'); }
async function eapMenusLoad(){
  var sel = document.getElementById('eap-menu-select');
  sel.innerHTML = '<option>Loading…</option>';
  var res = await _eidPanel('etelid_panel_menus_list', {});
  if (!res.success || !res.data.menus.length) { sel.innerHTML = '<option>No menus found</option>'; return; }
  sel.innerHTML = res.data.menus.map(function(m){ return '<option value="' + m.id + '">' + eapEsc(m.name) + ' (' + eapEsc(m.count) + ' items)</option>'; }).join('');
  eapMenuLoadItems();
}
async function eapMenuLoadItems(){
  var menuId = document.getElementById('eap-menu-select').value;
  var wrap = document.getElementById('eap-menu-items');
  wrap.innerHTML = '<div class="eap-m" style="font-size:13px;">Loading…</div>';
  if (!menuId) { wrap.innerHTML = ''; return; }
  var res = await _eidPanel('etelid_panel_menu_items', { menu_id: menuId });
  wrap.innerHTML = '';
  if (res.success && res.data.items.length) {
    res.data.items.forEach(function(it){ eapMenuAddRow(it.id, it.title, it.url); });
  }
}
function eapMenuAddRow(id, title, url){
  var wrap = document.getElementById('eap-menu-items');
  var row = document.createElement('div');
  row.style.cssText = 'display:flex;gap:8px;margin-bottom:8px;align-items:center;';
  row.innerHTML = '<input type="hidden" class="eap-mi-id" value="' + (id||0) + '">'
    + '<input type="text" class="eap-input eap-mi-title" placeholder="Label" style="flex:1;" value="' + (title||'').replace(/"/g,'&quot;') + '">'
    + '<input type="text" class="eap-input eap-mi-url" placeholder="URL" style="flex:2;" value="' + (url||'') + '">'
    + '<button class="eap-btn-danger" style="padding:8px 10px;" onclick="this.parentNode.remove()">✕</button>';
  wrap.appendChild(row);
}
async function eapMenuSave(){
  var menuId = document.getElementById('eap-menu-select').value;
  var rows = document.querySelectorAll('#eap-menu-items > div');
  var items = [];
  rows.forEach(function(r, idx){
    items.push({
      id: r.querySelector('.eap-mi-id').value,
      title: r.querySelector('.eap-mi-title').value,
      url: r.querySelector('.eap-mi-url').value,
      order: idx + 1
    });
  });
  var res = await _eidPanel('etelid_panel_menu_save', { menu_id: menuId, items: JSON.stringify(items) });
  _eidPanelMsg('eap-menu-msg', res.data.message || '', res.success);
  if (res.success) eapMenuLoadItems();
}

/* ════════ BRANDING ════════ */
function openBrandingModal(e){ if(e)e.preventDefault(); _eapOpen('eap-branding-modal'); eapBrandingLoad(); }
function closeBrandingModal(){ _eapClose('eap-branding-modal'); }
async function eapBrandingLoad(){
  var res = await _eidPanel('etelid_panel_branding_get', {});
  if (!res.success) return;
  var d = res.data;
  document.getElementById('eap-b-title').value = d.site_title || '';
  document.getElementById('eap-b-tagline').value = d.tagline || '';
  document.getElementById('eap-b-org').value = d.org_name || '';
  document.getElementById('eap-b-website').value = d.org_website || '';
  document.getElementById('eap-b-email').value = d.org_email || '';
  document.getElementById('eap-b-gold').value = d.gold_accent || '#D4AF37';
  document.getElementById('eap-b-css').value = d.custom_css || '';
  var prev = document.getElementById('eap-b-logo-preview');
  if (d.logo_url) { prev.src = d.logo_url; prev.style.display = 'inline-block'; prev.setAttribute('data-id', d.logo_id); }
}
async function eapBrandingUploadLogo(){
  var f = document.getElementById('eap-b-logo-file').files[0];
  if (!f) return;
  var res = await _eidPanel('etelid_panel_media_upload', { file: f }, true);
  if (res.success) {
    var prev = document.getElementById('eap-b-logo-preview');
    prev.src = res.data.url; prev.style.display = 'inline-block'; prev.setAttribute('data-id', res.data.id);
  }
}
async function eapBrandingSave(){
  var logoEl = document.getElementById('eap-b-logo-preview');
  var res = await _eidPanel('etelid_panel_branding_save', {
    site_title: document.getElementById('eap-b-title').value,
    tagline: document.getElementById('eap-b-tagline').value,
    org_name: document.getElementById('eap-b-org').value,
    org_website: document.getElementById('eap-b-website').value,
    org_email: document.getElementById('eap-b-email').value,
    gold_accent: document.getElementById('eap-b-gold').value,
    custom_css: document.getElementById('eap-b-css').value,
    logo_id: logoEl.getAttribute('data-id') || 0
  });
  _eidPanelMsg('eap-branding-msg', res.data.message || '', res.success);
}

/* ════════ RESET PASSWORD ════════ */
function openResetPwModal(e, presetId, presetName){
  if(e)e.preventDefault();
  _eapOpen('eap-resetpw-modal');
  document.getElementById('eap-rp-results').innerHTML = '';
  document.getElementById('eap-rp-form').style.display = 'none';
  document.getElementById('eap-rp-msg').innerHTML = '';
  if (presetId) {
    document.getElementById('eap-rp-id').value = presetId;
    document.getElementById('eap-rp-who').textContent = presetName || ('Member #' + presetId);
    document.getElementById('eap-rp-form').style.display = 'block';
  }
}
function closeResetPwModal(){ _eapClose('eap-resetpw-modal'); }
async function eapRpSearch(){
  var q = document.getElementById('eap-rp-search').value;
  var el = document.getElementById('eap-rp-results');
  el.innerHTML = 'Searching…';
  var res = await _eidPanel('etelid_panel_members_list', { source: 'etelid', page: 1, search: q, status: '' });
  if (!res.success || !res.data.members.length) { el.innerHTML = '<div class="eap-m" style="font-size:13px;">No matches.</div>'; return; }
  el.innerHTML = res.data.members.slice(0,8).map(function(m){
    return '<div class="eap-row" onclick="eapRpPick(' + m.id + ',' + eapEsc(JSON.stringify(String(m.name) + ' · ' + String(m.etel_id))) + ')">' + eapEsc(m.name) + ' <span class="eap-m" style="font-size:13px;">' + eapEsc(m.etel_id) + ' · ' + eapEsc(m.phone) + '</span></div>';
  }).join('');
}
function eapRpPick(id, label){
  document.getElementById('eap-rp-id').value = id;
  document.getElementById('eap-rp-who').textContent = label;
  document.getElementById('eap-rp-form').style.display = 'block';
}
async function eapRpSubmit(){
  var res = await _eidPanel('etelid_panel_reset_password', {
    id: document.getElementById('eap-rp-id').value,
    new_password: document.getElementById('eap-rp-pass').value,
    confirm_password: document.getElementById('eap-rp-confirm').value
  });
  _eidPanelMsg('eap-rp-msg', res.data.message || '', res.success);
  if (res.success) { document.getElementById('eap-rp-pass').value=''; document.getElementById('eap-rp-confirm').value=''; }
}

/* admin, in the Reset Password panel: member lost phone AND backup codes */
async function eapRpReset2fa(){
  var id = _tf('eap-rp-id').value;
  if (!id || !confirm('Reset this member\'s two-step sign-in? They will sign in with the password only until they set it up again.')) return;
  var res = await _eidPanel('etelid_panel_reset_2fa', { member_id: id });
  _eidPanelMsg('eap-rp-msg', (res.data && res.data.message) || '', res.success);
}
