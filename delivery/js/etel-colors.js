/* ETEL - brand colours for every app (Phase 2, colours C3).
   The admin picks the colours in Admin > Branding > Colours. This script puts them on the page as CSS variables:
     light screens: --brand-primary, --brand-on-primary, --brand-primary-soft, --brand-accent, --brand-accent-text, --brand-good-text, --brand-nav, ...
     dark screens: the same names, set only while the page is in dark mode.
   Only colours the admin changed are sent, so an untouched system adds nothing and every style that reads var(--brand-x, old colour) keeps the old colour.
   How it works: the last answer is kept in localStorage and drawn at once (no flash of the old colour); the fresh answer is fetched in the background
   (get_brand_colors) and replaces it. If the server cannot be reached nothing changes: the saved colours, or the ETEL colours, stay.
   html gets data-brand-primary / data-brand-accent while that colour is changed (ride-colors.css uses it to recolour the old main buttons).
   No tracking, no personal data, nothing is sent except the plain read. ASCII only. */
(function () {
'use strict';
if (window.__etelColors) return;
var KEY = 'etel_brand_colors_v1', ID = 'etel-colors';
var LIGHT = 'html[data-brand-mode="light"]', DARK = 'html[data-brand-mode="dark"]';
/* The page is dark when html or body says so (data-etel-theme, data-theme, or the dark-theme class). html[data-brand-mode] follows it,
   so a colour saved for light screens can never leak into a dark page, whichever element the app puts its theme on. */
function isDark() {
  var h = document.documentElement, b = document.body, bad = function (e) { return !!e && (e.getAttribute('data-etel-theme') === 'dark' || e.getAttribute('data-theme') === 'dark' || (e.classList && e.classList.contains('dark-theme'))); };
  return bad(h) || bad(b);
}
function mode() {
  var m = isDark() ? 'dark' : 'light', h = document.documentElement;
  if (h.getAttribute('data-brand-mode') !== m) h.setAttribute('data-brand-mode', m);
}
function watch() {
  mode();
  if (!window.MutationObserver) return;
  var o = new MutationObserver(mode), f = { attributes: true, attributeFilter: ['class', 'data-theme', 'data-etel-theme'] };
  o.observe(document.documentElement, f);
  var attach = function () { if (document.body) o.observe(document.body, f); };
  if (document.body) attach(); else document.addEventListener('DOMContentLoaded', function () { attach(); mode(); });
}

function ok(n, v) { return /^--[a-z0-9-]+$/.test(n) && /^#[0-9A-Fa-f]{6}$/.test(String(v)); }
function block(sel, vars) {
  var out = [];
  Object.keys(vars || {}).forEach(function (k) { if (ok(k, vars[k])) out.push(k + ':' + vars[k]); });
  return out.length ? sel + '{' + out.join(';') + '}' : '';
}
function has(v, n) { return !!(v && (v.light && v.light[n] || v.dark && v.dark[n])); }
function apply(d) {
  var el = document.getElementById(ID), vars = d && d.vars;
  var css = vars ? block(LIGHT, vars.light) + block(DARK, vars.dark) : '';
  var root = document.documentElement;
  if (!css) { if (el && el.parentNode) el.parentNode.removeChild(el); root.removeAttribute('data-brand-primary'); root.removeAttribute('data-brand-accent'); return; }
  if (!el) { el = document.createElement('style'); el.id = ID; (document.head || root).appendChild(el); }
  if (el.textContent !== css) el.textContent = css;
  if (has(vars, '--brand-primary')) root.setAttribute('data-brand-primary', '1'); else root.removeAttribute('data-brand-primary');
  if (has(vars, '--brand-accent')) root.setAttribute('data-brand-accent', '1'); else root.removeAttribute('data-brand-accent');
}
function read() { try { var s = localStorage.getItem(KEY); return s ? JSON.parse(s) : null; } catch (e) { return null; } }
function keep(d) { try { if (d && d.custom) localStorage.setItem(KEY, JSON.stringify({ custom: true, version: d.version, vars: d.vars })); else localStorage.removeItem(KEY); } catch (e) { /* no storage: fine */ } }

function apiUrl() {
  var s = document.currentScript && document.currentScript.src;
  if (!s) { var all = document.getElementsByTagName('script'); for (var i = all.length - 1; i >= 0; i--) { if (/etel-colors\.js/.test(all[i].src || '')) { s = all[i].src; break; } } }
  try { return s ? new URL('../api/boot.php', s).href : '/delivery/api/boot.php'; } catch (e) { return '/delivery/api/boot.php'; }
}
var URL_API = apiUrl();
function fresh() {
  if (!window.fetch) return;
  fetch(URL_API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'get_brand_colors' }), cache: 'no-store' })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (res) { var d = res && res.success !== false && res.data; if (!d || !d.vars) return; apply(d); keep(d); })
    .catch(function () { /* offline or server down: keep what is on screen */ });
}
window.__etelColors = { apply: apply, refresh: fresh };
watch();
apply(read());
fresh();
document.addEventListener('visibilitychange', function () { if (!document.hidden) fresh(); });
})();
