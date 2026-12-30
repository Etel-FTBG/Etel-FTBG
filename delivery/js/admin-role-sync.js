/* ETEL Admin - Settings > Owner tools: "Etel-ID roles" (api/lib/etelid_role_sync.php, api/controllers/RoleSyncController.php).
   Reads with admin_get_role_sync and sends with admin_run_role_sync (settings.manage). Text only: no HTML from the server is inserted. */
(function(){
'use strict';
function $(id){return document.getElementById(id);}
function api(action,body){
  var token=typeof Auth!=='undefined'?Auth.getToken():'';
  var apiUrl=(window.ETEL&&window.ETEL.api)?window.ETEL.api:'/delivery/api/boot.php';
  return fetch(apiUrl,{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+token},body:JSON.stringify(Object.assign({action:action},body||{}))}).then(function(r){return r.json();});
}
var loaded=false;
function msg(t,bad){var m=$('rsync-msg'); if(!m)return; m.textContent=t||''; m.style.color=bad?'#e63946':'';}
function line(d){ return 'In Etel-ID now: '+(d.granted||0)+' role'+((d.granted||0)===1?'':'s')+' given'+((d.nomember||0)?', '+d.nomember+' with no Etel-ID account yet':'')+'.'; }
function load(){
  if(loaded||!$('role-sync-box'))return; loaded=true; msg('Loading...');
  api('admin_get_role_sync').then(function(r){ if(!r.success){loaded=false; msg(r.message||'Could not load.',true); return;} msg(line(r.data)); }).catch(function(e){loaded=false; msg(e.message,true);});
}
function run(){
  var b=$('rsync-run'); b.disabled=true; msg('Sending...');
  api('admin_run_role_sync').then(function(r){
    b.disabled=false;
    if(!r.success){msg(r.message||'Could not send.',true);return;}
    var d=r.data, t='Checked '+d.people+' people. Sent '+d.sent+' change'+(d.sent===1?'':'s')+'. '+line(d);
    if(d.failed>0){ t+=' '+d.failed+' could not be sent. '+(d.why||'')+(d.stopped?' Stopped early.':''); msg(t,true); } else msg(t);
  }).catch(function(e){b.disabled=false; msg(e.message,true);});
}
function start(){
  var box=$('role-sync-box'); if(!box)return;
  $('rsync-run').addEventListener('click',run);
  if('IntersectionObserver' in window){ var io=new IntersectionObserver(function(en){ if(en.some(function(x){return x.isIntersecting;})){ load(); io.disconnect(); } }); io.observe(box); }
  else load();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start); else start();
})();
