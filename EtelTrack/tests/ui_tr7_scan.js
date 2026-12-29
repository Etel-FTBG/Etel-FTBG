// Every English word still on screen in Amharic mode (used by ui_tr7_test.js).
module.exports = (page) => page.evaluate(() => {
  const out = new Set();
  const seen = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 1 && r.height > 1 && s.visibility !== 'hidden'; };
  const roots = [document.getElementById('modal'), document.getElementById('login'), document.getElementById('app')].filter(x => x && seen(x));
  const root = document.getElementById('modal') || roots[0];
  if (!root) return [];
  const english = (s) => /[A-Za-z]{2,}/.test(s);
  const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n; (n = tw.nextNode());) {
    const e = n.parentElement, s = n.textContent.replace(/\s+/g, ' ').trim();
    if (!s || !english(s) || e.closest('svg,script,style,.leaflet-container,[data-user],.mono,.keybox,.code,code,pre')) continue;
    if (e.tagName === 'OPTION' ? seen(e.parentElement) : seen(e)) out.add(s);
  }
  root.querySelectorAll('[placeholder],[title],[aria-label]').forEach((e) => {
    if (e.closest('.leaflet-container') || !seen(e)) return;
    ['placeholder', 'title', 'aria-label'].forEach((a) => { const s = e.getAttribute(a); if (s && english(s)) out.add('@' + s); });
  });
  return Array.from(out);
});
