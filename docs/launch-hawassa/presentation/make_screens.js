// Renders 3 extra app screens for the deck into ../showcase/screens (needs: python3 -m http.server 8765 in the repo root).
// Star ratings are removed, same as for the posters.
const {chromium}=require('playwright');const OUT=__dirname+'/../showcase/screens/';
const J=[['driver',1,[[3,'drv-pickup'],[4,'drv-pin']]],['courier',1,[[0,'cou-home'],[1,'cou-jobs'],[2,'cou-offer'],[3,'cou-shop'],[4,'cou-pickup']]],['courier',2,[[1,'cou-pin']]]];
(async()=>{const b=await chromium.launch();
for(const [f,s,list] of J){const p=await b.newPage({viewport:{width:2200,height:1100},deviceScaleFactor:3});
 await p.goto('http://localhost:8765/docs/phase2-mockups/'+f+'/index.html?set='+s);await p.waitForTimeout(900);
 await p.evaluate(()=>{document.querySelectorAll('.rate').forEach(e=>e.remove());
  const re=/\s*[45]\.\d(?!\d| km)(\s*\(\d+\))?(\s*·\s*\d+ trips)?(\s*·\s*)?/;
  const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);const nodes=[];while(w.nextNode())nodes.push(w.currentNode);
  nodes.forEach(n=>{if(!re.test(n.nodeValue))return;n.nodeValue=n.nodeValue.replace(re,'');let ps=n.previousSibling;
   if(ps&&ps.nodeType===1&&ps.tagName.toLowerCase()==='svg'){ps.remove();ps=n.previousSibling;}
   if(ps&&ps.nodeType===3)ps.nodeValue=ps.nodeValue.replace(/\s*·\s*$/,'');});});
 for(const [i,n] of list){await p.locator('.phone').nth(i).screenshot({path:OUT+n+'.png',omitBackground:true});}
 await p.close();}
await b.close()})();
