const http=require('http'),fs=require('fs'),path=require('path');const {chromium}=require('playwright');
const root=process.env.ETEL_ROOT||path.resolve(__dirname,'..','..');
const srv=http.createServer((q,r)=>{let u=q.url.split('?')[0];
 // simulate ride.etel.et: /driver/login.html -> delivery/driver/login.html ; /login.html -> delivery/login.html
 let f=path.join(root,u);if(!fs.existsSync(f)||fs.statSync(f).isDirectory())f=path.join(root,'delivery',u);
 if(!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);r.end('404');return}
 r.writeHead(200,{'content-type':'text/html'});r.end(fs.readFileSync(f))}).listen(0,async()=>{
 const port=srv.address().port;const b=await chromium.launch();let fail=0;
 const cases=[['/driver/login.html?redirect=driver/&role=driver','/login.html','redirect=driver/&role=driver'],
  ['/driver/login.html','/login.html','redirect=driver/&role=driver'],
  ['/delivery/driver/login.html?redirect=driver/&role=driver','/delivery/login.html','redirect=driver/&role=driver'],
  ['/courier/login.html','/login.html','role=courier'],
  ['/delivery/courier/login.html','/delivery/login.html','role=courier']];
 for(const [u,p,q] of cases){const pg=await b.newPage();let last='';pg.on('request',r=>{if(r.isNavigationRequest())last=new URL(r.url())});
  await pg.goto('http://127.0.0.1:'+port+u).catch(()=>{});await pg.waitForTimeout(500);
  const ok=last&&last.pathname===p&&last.search.indexOf(q)>=0;console.log(ok?'ok  ':'FAIL',u,'->',last&&last.pathname+last.search);if(!ok)fail++;await pg.close()}
 await b.close();srv.close();process.exit(fail?1:0)});
