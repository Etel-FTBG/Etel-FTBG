// Copies the Amharic dictionary and the speaker notes of the existing investor deck (EtelGroup/investors/docs/presentation)
// so the PDF uses the SAME approved words. Run: node make_investor_data.js
const fs=require('fs');const base=__dirname+'/../../../EtelGroup/investors/docs/presentation/';
const am=require(base+'am.js');fs.writeFileSync(__dirname+'/investor-am.js','window.AM='+JSON.stringify(am)+';');
const notes=[];fs.readFileSync(base+'build.js','utf8').split('\n').forEach(l=>{const i=l.indexOf("s.addNotes('");if(i<0)return;
 const lit=l.slice(i+11).replace(/\);\s*$/,'');try{notes.push(eval(lit))}catch(e){console.log('ERR',l.slice(0,80))}});
fs.writeFileSync(__dirname+'/investor-notes.js','window.NOTES='+JSON.stringify(notes)+';');
console.log(Object.keys(am).length,'am strings;',notes.length,'notes');
