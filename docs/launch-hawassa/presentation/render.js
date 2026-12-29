// Makes the deck PDF and one PNG per slide (for a quick look). Run: NODE_PATH=$(npm root -g) node render.js
const {chromium}=require('playwright');const path=require('path');const fs=require('fs');
const out=path.join(__dirname,'out');fs.mkdirSync(out,{recursive:true});
(async()=>{const b=await chromium.launch();
for(const dk of (process.argv[2]?[process.argv[2]==='main'?'':'-'+process.argv[2]]:['','-shop','-investor','-courier','-customer','-staff']))for(const l of ['en','am']){
 const pg=await b.newPage({viewport:{width:1920,height:1080}});
 await pg.goto('file://'+path.join(__dirname,'deck'+dk+'.html')+'?l='+l);
 await pg.waitForFunction(()=>document.title==='ready',null,{timeout:20000});await pg.waitForTimeout(400);
 // layout check: nothing outside the slide, text does not run into phones
 const bad=await pg.evaluate(()=>{const o=[];document.querySelectorAll('.slide').forEach((s,i)=>{const sr=s.getBoundingClientRect();
  s.querySelectorAll('.h,.k,.bul div,.row,.card,.cap,.btn,.sub,.foot').forEach(e=>{const r=e.getBoundingClientRect();
   if(r.left<sr.left-1||r.right>sr.right+1||r.bottom>sr.bottom+1)o.push('slide '+(i+1)+' outside: '+e.textContent.slice(0,25));
   if(e.scrollWidth>e.clientWidth+2&&e.clientWidth>0&&!e.classList.contains('bul'))o.push('slide '+(i+1)+' overflow: '+e.textContent.slice(0,25));});
  const ph=[...s.querySelectorAll('.ph')].map(e=>e.getBoundingClientRect());
  s.querySelectorAll('.h,.bul div span,.row').forEach(e=>{const rg=document.createRange();rg.selectNodeContents(e);[...rg.getClientRects()].forEach(r=>{ph.forEach(p=>{if(r.width>2&&r.left<p.right-6&&p.left+6<r.right&&r.top<p.bottom&&p.top<r.bottom)o.push('slide '+(i+1)+' text under phone: '+e.textContent.slice(0,25))})})});
 });return [...new Set(o)]});
 const miss=await pg.evaluate(()=>[...new Set(window.__missing||[])]);
 if(miss.length)console.log('MISSING AMHARIC:',miss.join(' | '));
 console.log(dk||'main',l,bad.length?bad.join('\n'):'layout ok');
 await pg.pdf({path:path.join(out,`etel-${dk==='-shop'?'sell-with-etel-delivery':dk==='-investor'?'investor-presentation':dk==='-courier'?'deliver-with-etel':dk==='-customer'?'ride-or-order-with-etel':dk==='-staff'?'admin-staff-training':'drive-and-earn'}-${l}.pdf`),width:'1920px',height:'1080px',printBackground:true,preferCSSPageSize:true});
 const n=await pg.locator('.slide').count();
 for(let i=0;i<n;i++)await pg.locator('.slide').nth(i).screenshot({path:path.join(out,`s${dk}-${l}-${String(i+1).padStart(2,'0')}.png`)});
 await pg.close();}
await b.close()})();
// notes page
(async()=>{const b=await chromium.launch();const pg=await b.newPage();await pg.goto('file://'+path.join(__dirname,'notes.html'));await pg.waitForTimeout(500);
await pg.pdf({path:path.join(out,'etel-talk-notes-en.pdf'),format:'A4',printBackground:true,preferCSSPageSize:true});await b.close()})();

(async()=>{const b=await chromium.launch();for(const n of ['courier','customer','staff']){const q=await b.newPage();await q.goto('file://'+path.join(__dirname,'notes-'+n+'.html'));await q.waitForTimeout(400);await q.pdf({path:path.join(out,'etel-talk-notes-'+n+'-en.pdf'),format:'A4',printBackground:true,preferCSSPageSize:true});await q.close();}await b.close()})();
(async()=>{const b=await chromium.launch();const pg=await b.newPage();await pg.goto('file://'+path.join(__dirname,'notes-shop.html'));await pg.waitForTimeout(500);
await pg.pdf({path:path.join(out,'etel-talk-notes-shop-en.pdf'),format:'A4',printBackground:true,preferCSSPageSize:true});await b.close()})();

(async()=>{const b=await chromium.launch();const pg=await b.newPage();await pg.goto('file://'+path.join(__dirname,'notes-investor.html'));await pg.waitForTimeout(500);
await pg.pdf({path:path.join(out,'etel-talk-notes-investor-en.pdf'),format:'A4',printBackground:true,preferCSSPageSize:true});await b.close()})();
