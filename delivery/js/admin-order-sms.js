/* ETEL Admin - Settings > Devices & alerts: "Order messages by SMS" (api/lib/order_sms.php, api/controllers/OrderSmsController.php).
   Off until the admin turns it on. Reads and saves with admin_get_order_sms / admin_save_order_sms (settings.manage). Text only: no HTML from the server is inserted. */
(function(){
'use strict';
function $(id){return document.getElementById(id);}
function api(action,body){
  var token=typeof Auth!=='undefined'?Auth.getToken():'';
  var apiUrl=(window.ETEL&&window.ETEL.api)?window.ETEL.api:'/delivery/api/boot.php';
  return fetch(apiUrl,{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+token},body:JSON.stringify(Object.assign({action:action},body||{}))}).then(function(r){return r.json();});
}
var loaded=false;
function msg(t,bad){var m=$('osms-msg'); if(!m)return; m.textContent=t||''; m.style.color=bad?'#e63946':'';}
function render(d){
  $('osms-on').checked=!!d.on;
  $('osms-cap').value=d.cap;
  var host=$('osms-events'); host.textContent='';
  Object.keys(d.all_events||{}).forEach(function(k){
    var l=document.createElement('label'); l.style.cssText='display:flex;align-items:center;gap:10px;padding:6px 0;font-size:14px';
    var c=document.createElement('input'); c.type='checkbox'; c.value=k; c.checked=(d.events||[]).indexOf(k)>=0;
    var s=document.createElement('span'); s.textContent=d.all_events[k];
    l.appendChild(c); l.appendChild(s); host.appendChild(l);
  });
  var line=(d.on?'On. ':'Off. ')+(d.provider?'SMS service: '+(d.provider==='smsethiopia'?'SMS Ethiopia':'Africa\'s Talking')+'. ':'No SMS service is set up on the server (add the SMS Ethiopia key), so nothing can be sent. ')+'Last 7 days: '+(d.sent_7d||0)+' sent, '+(d.failed_7d||0)+' failed.';
  var bad=!d.provider&&d.on; msg(line,bad); return {line:line,bad:bad};
}
function load(){
  if(loaded||!$('order-sms-box'))return; loaded=true; msg('Loading...');
  api('admin_get_order_sms').then(function(r){ if(!r.success){loaded=false; msg(r.message||'Could not load.',true); return;} render(r.data); }).catch(function(e){loaded=false; msg(e.message,true);});
}
function save(){
  var ev=[]; Array.prototype.forEach.call($('osms-events').querySelectorAll('input:checked'),function(c){ev.push(c.value);});
  msg('Saving...');
  api('admin_save_order_sms',{on:$('osms-on').checked?1:0,events:ev,cap:$('osms-cap').value}).then(function(r){
    if(!r.success){msg(r.message||'Could not save.',true);return;}
    var x=render(r.data); msg('Saved. '+x.line,x.bad);
  }).catch(function(e){msg(e.message,true);});
}
function start(){
  var box=$('order-sms-box'); if(!box)return;
  $('osms-save').addEventListener('click',save);
  if('IntersectionObserver' in window){ var io=new IntersectionObserver(function(en){ if(en.some(function(x){return x.isIntersecting;})){ load(); io.disconnect(); } }); io.observe(box); }
  else load();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start); else start();
})();
