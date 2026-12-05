'use strict';
// Personal state only. No corpus text or temporary comparison paste enters this document.
window.StudySaves=(()=>{
 const S=ScriptureSaveStore,el=id=>document.getElementById(id);
 let store,doc,handle=null,fingerprint=null,fileSnapshot=null,localError='',busy=false,restoreReading=null,applySettings=()=>{},paused=false;
 const direct=()=>typeof window.showSaveFilePicker==='function';
 function message(text){el('file-status').textContent=text;}
 function render(){
  el('save-status').textContent=localError?'Local saving needs attention: '+localError:('Saved in this browser · '+new Date(doc.updatedAt).toLocaleString());
  const changed=S.serialize(doc)!==fileSnapshot;
  el('save-menu').title=localError?'Local saving needs attention':(changed?'Saved locally; study file needs saving':'Study file up to date');
  el('save-summary').textContent='Your study · '+(localError?'Local save needs attention':('Saved locally · '+(changed?'File needs saving':'File up to date')));
  if(!busy)message((handle?'Connected file: '+handle.name+'. ':'No writable file connected. ')+(changed?'Changes not saved to a study file.':'Study file matches current work.'));
  for(const id of ['study-open','study-save','study-copy','study-recover'])el(id).disabled=busy;
 }
 function persist(replace=false){try{store.commit(doc,{replace});localError='';el('study-recover').hidden=!store.storage.getItem(S.PREVIOUS_KEY);}catch(e){localError=e.message;}render();return !localError;}
 function update(reading){if(!doc||paused)return;const next={...doc,reading};if(JSON.stringify(reading)===JSON.stringify(doc.reading))return;doc=next;doc.revision++;doc.updatedAt=new Date().toISOString();persist();}
 async function fileText(file){if(file.size>S.MAX_BYTES)throw Error('Study file exceeds the 8 MB limit.');return file.text();}
 function print(file){return file.size+':'+file.lastModified;}
 async function apply(text,newHandle=null,file=null){
  const candidate=S.parse(text); // Validate before asking or replacing anything.
  if(!confirm('Replace your current study with this file? The previous browser version is kept for recovery when local storage is available. This does not merge studies.'))return false;
  if(window.PassageWriting&&!window.PassageWriting.beforeRestore())throw Error('The current writing has unsaved strokes. Save a portable copy or resolve the browser-save warning before restoring.');
  if(window.ReaderAnnotations&&!window.ReaderAnnotations.beforeRestore())throw Error('The current reader note has unsaved edits. Resolve the Save warning before restoring.');
  if(window.PersonalStudy&&!window.PersonalStudy.beforeRestore())throw Error('The current note has unsaved edits. Resolve the save warning before restoring.');
  store.commit(candidate,{replace:true,backup:doc}); // Preserve current durable work before replacement; failures leave the view unchanged.
  localError='';el('study-recover').hidden=false;
  ++state.request; // Cancel an in-flight passage/search before replacing state.
  doc=candidate;handle=newHandle;fingerprint=file?print(file):null;fileSnapshot=S.serialize(doc);paused=false;window.PassageWriting?.afterRestore();if(window.ReaderAnnotations)window.ReaderAnnotations.afterRestore();if(window.PersonalStudy)window.PersonalStudy.afterRestore();
  applySettings(doc.settings);await restoreReading(doc.reading);render();return true;
 }
 async function run(action){if(busy)return;busy=true;render();try{await action();}catch(e){if(e.name!=='AbortError')message('Action failed: '+e.message+' Your study remains available.');}finally{render();busy=false;for(const id of ['study-open','study-save','study-copy','study-recover'])el(id).disabled=false;}}
 async function open(){
  if(typeof window.showOpenFilePicker==='function')await run(async()=>{const [h]=await window.showOpenFilePicker({multiple:false,types:[{description:'Word to the Wise file',accept:{'application/json':['.json']}}]});const f=await h.getFile();await apply(await fileText(f),h,f);});
  else el('study-file').click();
 }
 function download(text){const url=URL.createObjectURL(new Blob([text],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='Word-to-the-Wise.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);message('Backup download requested. Check your downloads to confirm it completed. Browser work is still saved locally.');}
 async function save(copy=false){await run(async()=>{
  const pendingWriting=window.PassageWriting?.getPendingHandwriting();
  const outgoing={...doc,notes:[...doc.notes],handwriting:[...doc.handwriting]};let pendingExport=false;
  if(pendingWriting){const index=outgoing.handwriting.findIndex(p=>p.id===pendingWriting.id);if(index<0)outgoing.handwriting.push(pendingWriting);else outgoing.handwriting[index]=pendingWriting;pendingExport=true;}
  for(const editor of [window.PersonalStudy,window.ReaderAnnotations]){const note=editor?.getPendingNote?.();if(note){const index=outgoing.notes.findIndex(n=>n.id===note.id);if(index<0)outgoing.notes.push(note);else outgoing.notes[index]=note;pendingExport=true;}}
  if(pendingExport){outgoing.revision++;outgoing.updatedAt=new Date().toISOString();}
  const text=S.serialize(outgoing);
  if(!direct()){download(text);if(pendingExport)message('Backup download requested including your pending note or writing. Check downloads; browser saving still needs attention.');return;}
  const chosen=copy||!handle?await window.showSaveFilePicker({suggestedName:'Word-to-the-Wise.json',types:[{description:'Word to the Wise file',accept:{'application/json':['.json']}}]}):handle;
  const sameEntry=handle&&(chosen===handle||(typeof chosen.isSameEntry==='function'&&await chosen.isSameEntry(handle)));
  if(copy&&sameEntry)throw Error('Save a copy needs a different file. Choose another destination.');
  if(sameEntry&&fingerprint!==null){const current=await chosen.getFile();if(print(current)!==fingerprint)throw Error('The connected file changed outside this app. Open it or use Save a copy to avoid overwriting another device’s work.');}
  const writable=await chosen.createWritable();try{await writable.write(text);await writable.close();}catch(e){try{await writable.abort();}catch(_){}throw e;}
  const file=await chosen.getFile();if(!copy){handle=chosen;fingerprint=print(file);fileSnapshot=text;}
  message((copy?'Copy saved':'File updated')+' · '+new Date().toLocaleString()+(pendingExport?' · Includes pending note or writing; browser saving still needs attention.':S.serialize(doc)!==text?' · Newer browser changes still need saving.':''));
 });}
 function init(onRestore,onSettings=()=>{}){
  restoreReading=onRestore;applySettings=onSettings;
  let loaded;try{store=new S.Store(window.localStorage);loaded=store.load();}catch(e){store=new S.Store({getItem(){throw e;},setItem(){throw e;}});loaded={error:e.message};}
  doc=loaded.document||S.createDocument();localError=loaded.error||'';paused=!!loaded.error;
  el('study-recover').hidden=!loaded.recoveryAvailable;
  el('save-capability').textContent=direct()?'This browser can update a selected file. Choose it again after reopening the app. Save a copy creates a separate file.':'This browser saves portable files by download. Save may create another copy; no files are downloaded automatically. Local saving still updates one browser record.';
  el('study-open').onclick=open;el('study-save').onclick=()=>save();el('study-copy').onclick=()=>save(true);
  el('study-file').onchange=()=>{const f=el('study-file').files[0];el('study-file').value='';if(f)run(async()=>{await apply(await fileText(f));});};
  el('study-recover').onclick=()=>run(async()=>{const previous=store.storage.getItem(S.PREVIOUS_KEY);if(!previous)throw Error('No previous local version is available.');await apply(previous);});
  window.addEventListener('storage',e=>{if(e.key===S.KEY||e.key===null){paused=true;localError='Another tab changed this browser’s study. Reload to use that version, or save a copy of this tab first.';render();}});
  window.addEventListener('beforeunload',e=>{if(localError){e.preventDefault();e.returnValue='';}});
  if(!loaded.error&&!loaded.document)persist();else render();
  applySettings(doc.settings);return loaded.document?.reading||null;
 }
 function updateSettings(settings){if(paused){message('Appearance changes are paused to protect saved work. Resolve the local-save warning first.');return false;}
  const next={...doc,settings};S.validate(next);if(JSON.stringify(settings)===JSON.stringify(doc.settings))return true;doc=next;doc.revision++;doc.updatedAt=new Date().toISOString();persist();applySettings(doc.settings);return true;
 }
 function updateAnnotations(annotations){
  if(!doc||paused){message('Annotation changes are paused to protect saved work. Open Save to resolve the local-save warning.');return false;}
  const next={...doc,notes:annotations.notes,highlights:annotations.highlights};S.validate(next);
  if(JSON.stringify([next.notes,next.highlights])===JSON.stringify([doc.notes,doc.highlights]))return true;
  next.notes=JSON.parse(JSON.stringify(next.notes));next.highlights=JSON.parse(JSON.stringify(next.highlights));doc=next;doc.revision++;doc.updatedAt=new Date().toISOString();persist();return true;
 }
 function updateHandwriting(page){
  if(!doc||paused){message('Writing changes are paused. Save a portable copy or resolve the browser-save warning.');return false;}
  const handwriting=JSON.parse(JSON.stringify(doc.handwriting)),i=handwriting.findIndex(p=>p.id===page.id);
  if(i>=0&&handwriting[i].anchor!==page.anchor)throw Error('Writing page target cannot change.');
  if(i<0)handwriting.push(JSON.parse(JSON.stringify(page)));else handwriting[i]=JSON.parse(JSON.stringify(page));
  const next={...doc,handwriting};S.validate(next);
  if(JSON.stringify(handwriting)===JSON.stringify(doc.handwriting))return localError?persist():true;
  doc=next;doc.revision++;doc.updatedAt=new Date().toISOString();return persist();
 }
 return {init,update,updateSettings,updateAnnotations,updateHandwriting,getHandwriting:()=>JSON.parse(JSON.stringify(doc?.handwriting||[])),getAnnotations:()=>JSON.parse(JSON.stringify({notes:doc?.notes||[],highlights:doc?.highlights||[]})),getSettings:()=>JSON.parse(JSON.stringify(doc.settings))};
})();
