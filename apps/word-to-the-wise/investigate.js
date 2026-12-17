'use strict';
window.Investigation=(()=>{
 let generation=0,origin=null,mounted=false;
 const $=id=>document.getElementById(id);
 const el=(tag,text,attrs={})=>{const n=document.createElement(tag);if(text!==null&&text!==undefined)n.textContent=text;for(const [k,v]of Object.entries(attrs))n.setAttribute(k,v);return n;};
 function close(focus=true){generation++;const dialog=$('investigation-dialog');if(dialog?.open)dialog.close();if(focus&&origin?.isConnected)origin.focus({preventScroll:true});origin=null;}
 function mount(){if(mounted)return;mounted=true;$('investigation-close').addEventListener('click',()=>close());$('investigation-dialog').addEventListener('cancel',event=>{event.preventDefault();close();});}
 function citations(root,keys,data){const line=el('div',null,{class:'citations'});for(const key of keys||[]){const c=data.citations[key];if(c)line.append(el('a',c.title,{href:c.url,target:'_blank',rel:'noopener noreferrer',title:c.locator}),el('p',c.locator,{class:'small'}));}root.append(line);}
 function render(data,context){const root=$('investigation-content');root.replaceChildren();root.append(el('h3','Read in context'),el('p',context||'Opened from the source-native reader.',{class:'small'}),el('p',data.notice,{class:'source-status'}));
  if(data.coverage!=='reviewed_pilot')return;
  root.append(el('h3','In plain language'),el('p',data.plain_language.text));citations(root,data.plain_language.citation_ids,data);
  root.append(el('h3','Compare the cited passages'));const grid=el('div',null,{class:'investigation-comparison'});
  const labels={'reader-web':'World English Bible · acquired snapshot','nestle1904-xhtml':'Nestle 1904 · acquired Greek edition','translation:enoch-charles-spck-pg77935':'R. H. Charles · SPCK 1917 / 1962 impression · English'};
  for(const p of data.passages){const card=el('section',null,{class:'panel'});card.append(el('h4',p.native_reference));for(const r of p.readings){card.append(el('h5',labels[r.source_id]||r.source_id),el('p',r.reference,{class:'small'}),el('p',r.text,{lang:r.source_id==='nestle1904-xhtml'?'grc':'en'}));for(const note of r.provider_notes_raw||[]){const details=el('details');details.append(el('summary','Provider note · source markup'),el('p',note));card.append(details);}}citations(card,p.citation_ids,data);grid.append(card);}root.append(grid);
  for(const claim of data.claims){const details=el('details');details.append(el('summary',claim.kind.replaceAll('_',' ')+' · '+claim.basis.replaceAll('_',' ')),el('p',claim.text));citations(details,claim.citation_ids,data);root.append(details);}
  for(const link of data.relationships){root.append(el('h3','Connection and alternatives'),el('p',link.type+' · '+link.direction_status.replaceAll('_',' ')),el('p',link.rationale));const alternatives=el('ul');link.alternatives.forEach(t=>alternatives.append(el('li',t)));root.append(alternatives,el('h3','Evidence limits'));const limits=el('ul');link.limits.forEach(t=>limits.append(el('li',t)));root.append(limits);}
  for(const w of data.witness_coverage)root.append(el('p',w.id+' · '+w.state.replaceAll('_',' ')+': '+w.scope,{class:'small'}));
  root.append(el('h3','Source notices'),el('p',data.source_notice.rights));for(const l of data.source_notice.links)root.append(el('p',null),el('a',l.title,{href:'/api/source?'+new URLSearchParams({path:l.path}),target:'_blank',rel:'noopener noreferrer'}));
  root.append(el('p','Review: '+data.review.date+' · '+data.review.scope+'. Agent review is not scholarly certification.',{class:'small'}));
 }
 async function open(passageId,trigger,context=''){
  if(window.ReaderAnnotations&&!window.ReaderAnnotations.beforeNavigate())return false;
  if(window.PersonalStudy&&!window.PersonalStudy.beforeRestore())return false;
  mount();const token=++generation;origin=trigger;const dialog=$('investigation-dialog');$('investigation-title').textContent='Investigate · Jude and Enoch';$('investigation-content').replaceChildren(el('p','Loading reviewed investigation…',{role:'status'}));
  if(!dialog.open)dialog.showModal();$('investigation-close').focus({preventScroll:true});
  try{const response=await fetch('/api/investigation?'+new URLSearchParams({passage:passageId}));const data=await response.json();if(token!==generation)return false;if(!response.ok)throw Error(data.error||'Investigation could not be loaded.');render(data,context);return true;}
  catch(error){if(token===generation)$('investigation-content').replaceChildren(el('p',error.message,{class:'error'}));return false;}
 }
 return {open,close};
})();
