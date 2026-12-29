// Renders every poster to PNG and the A3 PDF. Run: NODE_PATH=$(npm root -g) node render.js [poster] [lang] [size]
const {chromium}=require('playwright');const path=require('path');const fs=require('fs');
const here=__dirname,out=path.join(here,'out');
const SZ={p:[1080,1920,'1080x1920'],f:[1080,1350,'1080x1350'],l:[1200,630,'1200x630'],a:[1212,1704,'A3-print']};
const argv=process.argv.slice(2);
const PO=argv[0]?[argv[0]]:['ride','delivery','driver','agent','shop','courier','customer','staff'],LA=argv[1]?[argv[1]]:['en','am'],SS=argv[2]?[argv[2]]:['p','f','l','a'];
(async()=>{const b=await chromium.launch();
for(const p of PO)for(const l of LA)for(const s of SS){
 const [w,h,nm]=SZ[s];const dir=path.join(out,p);fs.mkdirSync(dir,{recursive:true});
 const pg=await b.newPage({viewport:{width:w,height:h},deviceScaleFactor:1});
 await pg.goto('file://'+path.join(here,'poster.html')+`?p=${p}&l=${l}&s=${s}`);
 await pg.waitForFunction(()=>document.title==='ready',null,{timeout:20000});await pg.waitForTimeout(300);
 const base=path.join(dir,`etel-${p}-${l}-${nm}`);
 if(s==='a'){await pg.pdf({path:base+'.pdf',width:'303mm',height:'426mm',scale:303/(w*25.4/96),printBackground:true,pageRanges:'1'});}
 else await pg.screenshot({path:base+'.png'});
 await pg.close();console.log(base);}
await b.close()})();
