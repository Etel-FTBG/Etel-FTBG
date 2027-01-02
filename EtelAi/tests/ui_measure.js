// Runs inside the page: sizes, contrast, width and emoji of everything that is visible.
// Every visible text and control: size, contrast, width.
module.exports = () => {
  const out = { wide: document.documentElement.scrollWidth - innerWidth, small: [], low: [], touch: [], emoji: [], over: [] };
  const rgb = s => (s.match(/[\d.]+/g) || []).map(Number);
  const lum = c => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const bg = n => { for (; n; n = n.parentElement) { const c = rgb(getComputedStyle(n).backgroundColor); if (c.length && c[3] !== 0) return c; } return [255, 255, 255]; };
  const scope = document.querySelector('#etelai-panel, #voice, .shade') || document.body;
  for (const n of scope.querySelectorAll('*')) {
    const own = [...n.childNodes].filter(c => c.nodeType === 3).map(c => c.textContent).join('').trim();
    const r = n.getBoundingClientRect();
    if (!r.width || !r.height || getComputedStyle(n).visibility === 'hidden') continue;
    if (n.matches('button, a, input, textarea, summary') && (r.height < 44 || r.width < 44)) out.touch.push(n.id || n.textContent.trim());
    if (!own) continue;
    if (/\p{Extended_Pictographic}/u.test(own)) out.emoji.push(own);
    const s = getComputedStyle(n);
    if (parseFloat(s.fontSize) < 13) out.small.push(own);
    const a = lum(rgb(s.color)), b = lum(bg(n)), ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    if (ratio < 4.5) out.low.push(own + ' ' + ratio.toFixed(2));
  }
  const seen = n => {
    let r = n.getBoundingClientRect(), box = { left: r.left, right: r.right, top: r.top, bottom: r.bottom };
    for (let p = n.parentElement; p; p = p.parentElement) {
      const o = getComputedStyle(p);
      if (o.overflow === 'visible' && o.overflowY === 'visible') continue;
      const q = p.getBoundingClientRect();
      box = { left: Math.max(box.left, q.left), right: Math.min(box.right, q.right), top: Math.max(box.top, q.top), bottom: Math.min(box.bottom, q.bottom) };
    }
    return box;
  };
  // two controls must not lie on top of each other
  const ctl = [...scope.querySelectorAll('button, a.round, .cin textarea')].filter(n => n.getBoundingClientRect().width);
  for (let i = 0; i < ctl.length; i++) for (let j = i + 1; j < ctl.length; j++) {
    if (ctl[i].contains(ctl[j]) || ctl[j].contains(ctl[i])) continue;
    const a = seen(ctl[i]), b = seen(ctl[j]);   // only the part that is not scrolled out of sight
    if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2) out.over.push((ctl[i].id || ctl[i].textContent.trim()) + ' / ' + (ctl[j].id || ctl[j].textContent.trim()));
  }
  const box = scope.querySelector('textarea');
  if (box && !box.value && box.scrollHeight > box.clientHeight + 2) out.over.push('the words in the typing box are cut');
  return out;
};

