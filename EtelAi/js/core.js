/* ============================================================
   ETEL AI — shared core JS
   Used by: js/customer-chat.js, js/admin-dashboard.js
   Mirrors the Delivery project's core.js convention: one shared
   file with auth/session reading and a fetch helper, so each
   page's own script stays focused on its own page.
   ============================================================ */

const ETELAI = { apiBase: 'api/' };

// Who is signed in. The sign-in is a cookie that pages cannot read; nothing is kept in web storage.
let _etelaiCsrf = '';
let _etelaiMember = null;
const etelaiReady = fetch(ETELAI.apiBase + 'auth.php?action=me', { credentials: 'same-origin' })
  .then(r => r.json())
  .then(d => {
    if (d.ok && d.data.signed_in) { _etelaiMember = d.data.member; _etelaiCsrf = d.data.csrf; }
  })
  .catch(() => { /* no signal: shown as not signed in */ });
function etelaiGetMember() {
  return _etelaiMember;
}

// POST helper - every EtelAI endpoint returns {ok, data} or {ok:false, error}.
async function etelaiApi(endpoint, body = {}) {
  await etelaiReady;
  try {
    const headers = { 'Content-Type': 'application/json' };
    if (_etelaiCsrf) headers['X-CSRF'] = _etelaiCsrf;
    const res = await fetch(ETELAI.apiBase + endpoint, { method: 'POST', headers, body: JSON.stringify(body) });
    const data = await res.json();
    if (!data.ok) return { ok: false, error: data.error || ('Request failed (' + res.status + ')') };
    return data;
  } catch (e) {
    return { ok: false, error: 'Connection error - could not reach the server.' };
  }
}

let _toastTimer = null;
function etelaiToast(msg, type = '') {
  let el = document.getElementById('etelai-toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'etelai-toast';
    el.className = 'toast';
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.className = 'toast show' + (type ? ' ' + type : '');
  clearTimeout(_toastTimer);
  _toastTimer = setTimeout(() => el.classList.remove('show'), 3200);
}

// ── Theme system (Etel Color System) ────────────────────────────
// Pure black or pure white background + bold text, gold stays
// constant in both. Remembered per-browser so returning members see
// their own choice, not a reset to dark every visit.
const ETELAI_THEME_STORAGE = 'etelai_theme';
function etelaiGetTheme() {
  try { return localStorage.getItem(ETELAI_THEME_STORAGE) === 'dark' ? 'dark' : 'light'; } catch { return 'light'; }   // light until a member picks dark
}
function etelaiApplyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  const btn = document.getElementById('theme-toggle-btn');
  if (btn) btn.textContent = theme === 'dark' ? '☀️ Light' : '🌙 Dark';
}
function etelaiToggleTheme() {
  const next = etelaiGetTheme() === 'dark' ? 'light' : 'dark';
  try { localStorage.setItem(ETELAI_THEME_STORAGE, next); } catch {}
  etelaiApplyTheme(next);
}
// Applied immediately (not waiting for DOMContentLoaded) so a
// returning member never sees a flash of the wrong theme.
etelaiApplyTheme(etelaiGetTheme());
// keep other open tabs in step when the theme is switched in one of them
window.addEventListener('storage', (ev) => { if (ev.key === ETELAI_THEME_STORAGE) etelaiApplyTheme(etelaiGetTheme()); });
