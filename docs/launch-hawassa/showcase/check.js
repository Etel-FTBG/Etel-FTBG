// Layout check: text inside canvas, text blocks do not overlap each other or the phones.
const {chromium}=require('playwright');const path=require('path');
const SZ={p:[1080,1920],f:[1080,1350],l:[1200,630],a:[1212,1704]};
(async()=>{const b=await chromium.launch();let bad=0,n=0;
for(const p of ['ride','delivery','driver','agent','shop','courier','customer','staff'])for(const l of ['en','am'])for(const s of ['p','f','l','a']){
 const [w,h]=SZ[s];const pg=await b.newPage({viewport:{width:w,height:h}});
 await pg.goto('file://'+path.join(__dirname,'poster.html')+`?p=${p}&l=${l}&s=${s}`);
 await pg.waitForFunction(()=>document.title==='ready');
 const r=await pg.evaluate(([w,h])=>{const out=[];const R=e=>e.getBoundingClientRect();
  const T=[...document.querySelectorAll('.h,.sub,.btn,.bd div,.note,.logo,.contact')].map(e=>({n:e.className||e.tagName,r:R(e),t:e.textContent.slice(0,18)}));
  const ph=[...document.querySelectorAll('.ph,.pw')].map(e=>R(e));
  T.forEach(a=>{if(a.r.left<-1||a.r.top<-1||a.r.right>w+1||a.r.bottom>h+1)out.push('outside '+a.n+' '+a.t)});
  // text really inside its box (no wrap overflow)
  document.querySelectorAll('.h,.sub,.bd div,.btn').forEach(e=>{if(e.scrollWidth>e.clientWidth+1)out.push('overflow '+e.textContent.slice(0,15))});
  for(let i=0;i<T.length;i++){for(let j=i+1;j<T.length;j++){const a=T[i].r,c=T[j].r;
    if(a.left<c.right&&c.left<a.right&&a.top<c.bottom&&c.top<a.bottom&&T[i].n!==T[j].n&&!(T[i].n.includes('bd')||T[i].n==='DIV')&&true)out.push('text overlap '+T[i].t+' / '+T[j].t)}}
  // headline / sub / logo vs phones
  T.filter(a=>/^(h|sub|logo)/.test(a.n)).forEach(a=>{ph.forEach(q=>{if(a.r.left<q.right&&q.left<a.r.right&&a.r.top<q.bottom&&q.top<a.r.bottom&&!(w>1100&&h<700&&a.n.startsWith('h')&&false)){
    // for text, measure the real text width, not the full-width box
    out.push('phone over '+a.n+' '+a.t)}})});
  return out},[w,h]);
 n++;if(r.length){bad++;console.log(p,l,s,[...new Set(r)].join(' | '))}
 await pg.close();}
console.log('checked',n,'files with problems',bad);await b.close()})();
