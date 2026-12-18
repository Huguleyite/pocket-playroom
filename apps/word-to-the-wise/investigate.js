'use strict';
window.Investigation=(()=>{
 let generation=0,origin=null,mounted=false,navigate=null;
 const $=id=>document.getElementById(id);
 const el=(tag,text,attrs={})=>{const n=document.createElement(tag);if(text!==null&&text!==undefined)n.textContent=text;for(const [k,v]of Object.entries(attrs))n.setAttribute(k,v);return n;};
 function close(focus=true){generation++;const dialog=$('investigation-dialog');if(dialog?.open)dialog.close();if(focus&&origin?.isConnected)origin.focus({preventScroll:true});origin=null;}
 function mount(){if(mounted)return;mounted=true;$('investigation-close').addEventListener('click',()=>close());$('investigation-dialog').addEventListener('cancel',event=>{event.preventDefault();close();});}
 function citations(root,keys,data){const line=el('div',null,{class:'citations'});for(const key of keys||[]){const c=data.citations[key];if(c)line.append(el('a',c.title,{href:c.url,target:'_blank',rel:'noopener noreferrer',title:c.locator}),el('p',c.locator,{class:'small'}));}root.append(line);}
 function canonChronology(root,data){
  const d=data.canon_chronology;if(!d)return;
  const panel=el('details',null,{id:'canon-chronology'});panel.append(el('summary','Canon and chronology · Jude–Enoch pilot'));
  const cite=(target,keys)=>citations(target,keys,{citations:d.sources});
  panel.append(el('h3','Browse a cited collection'),el('p',d.collection_notice,{class:'source-status'}),el('p',d.scope,{class:'small'}));
  const select=el('select',null,{id:'canon-collection','aria-label':'Cited collection for reading choices'});select.append(el('option','All acquired pilot works',{value:'all'}));for(const c of d.collections)select.append(el('option',c.title,{value:c.id}));
  const browse=el('div',null,{id:'canon-reading-choices',role:'status'}),tableRoot=el('div',null,{class:'canon-table-wrap'});panel.append(select,browse,tableRoot);
  function fill(){
   const collection=select.value||'all',profiles=collection==='all'?d.collections:d.collections.filter(c=>c.id===collection);
   const allowed=collection==='all'?new Set(d.works.map(w=>w.id)):new Set(profiles.flatMap(c=>c.assertions.filter(a=>a.status==='included').map(a=>a.work_id)));
   browse.replaceChildren();const choices=d.works.filter(w=>allowed.has(w.id));
   if(!choices.length)browse.append(el('p','No source-assessed reading choices for this profile. Unknown membership is not exclusion. All comparison evidence remains available below.'));
   for(const work of choices){const action=el('button',work.reading_label,{type:'button',class:'quiet'});action.addEventListener('click',async()=>{if(!navigate){browse.append(el('p','Reading navigation is not available in this view.'));return;}action.disabled=true;try{const ok=await navigate(work.id);if(ok===false)browse.append(el('p','Reading did not change. Resolve any unsaved-note warning before navigating.',{class:'error'}));}catch(_){browse.append(el('p','The reading could not be opened. Your current reading is retained.',{class:'error'}));}finally{action.disabled=false;}});browse.append(action);}
   tableRoot.replaceChildren();const table=el('table',null,{class:'canon-table'}),head=el('thead'),tr=el('tr');for(const name of ['Cited collection','Jude','1 Enoch'])tr.append(el('th',name,{scope:'col'}));head.append(tr);table.append(head);const body=el('tbody');
   const labels={included:'Included',not_listed:'Not in cited complete list',not_assessed:'Not assessed here'};
   for(const c of profiles){const row=el('tr'),title=el('th',c.title,{scope:'row'});title.append(el('p',c.scope,{class:'small'}));cite(title,[...new Set(c.assertions.flatMap(a=>a.citation_ids))]);row.append(title);for(const w of d.works){const a=c.assertions.find(a=>a.work_id===w.id),cell=el('td',labels[a.status]);cell.append(el('p',a.placement,{class:'small'}));row.append(cell);}body.append(row);}table.append(body);tableRoot.append(table,el('p',d.placement_notice,{class:'small'}));
  }
  select.addEventListener('change',fill);fill();
  panel.append(el('h3','Chronology · distinct event types'),el('p',d.chronology_notice,{class:'source-status'}));
  const types=el('select',null,{'aria-label':'Chronology event type'});types.append(el('option','All event types',{value:'all'}));for(const [id,title]of Object.entries(d.event_types))types.append(el('option',title,{value:id}));const timeline=el('div',null,{id:'canon-timeline'});panel.append(types,timeline);
  function dates(){timeline.replaceChildren();for(const [kind,label]of Object.entries(d.event_types)){if(types.value&&types.value!=='all'&&types.value!==kind)continue;timeline.append(el('h4',label));for(const event of d.events.filter(e=>e.event_type===kind)){const card=el('section',null,{class:'claim'});card.append(el('h5',event.subject),el('p',event.date.label),el('p','Date status: '+event.date.status.replaceAll('_',' '),{class:'small'}),el('p',event.text),el('p',event.limit,{class:'small'}));cite(card,event.citation_ids);timeline.append(card);}}}
  types.addEventListener('change',dates);dates();panel.append(el('p','Canon/chronology review: '+d.review.status.replaceAll('_',' ')+(d.review.date?' · '+d.review.date:''),{class:'small'}));root.append(panel);
 }

 function render(data,context){const root=$('investigation-content');root.replaceChildren();root.append(el('h3','Read in context'),el('p',context||'Opened from the source-native reader.',{class:'small'}),el('p',data.notice,{class:'source-status'}));
  if(data.coverage==='investigation_library'){
   const search=el('input',null,{type:'search','aria-label':'Search pilot investigations',placeholder:'Watchers, prayer, Thomas, Hermas…'}),list=el('div',null,{role:'list'});root.append(search,list);
   function fill(){list.replaceChildren();const tokens=search.value.toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);const matches=data.items.filter(item=>tokens.every(t=>item.search_text.toLocaleLowerCase().includes(t)));for(const item of matches){const section=el('section',null,{role:'listitem'}),button=el('button',item.title,{type:'button',class:'quiet'});button.addEventListener('click',()=>open(item.passage_id,origin,context));section.append(button,el('p',item.question));list.append(section);}if(!matches.length)list.append(el('p','No match in these selected investigations. This does not establish absence in the wider literature.'));}search.addEventListener('input',fill);fill();return;
  }
  if(data.coverage!=='reviewed_pilot')return;
  if(data.question)root.append(el('h3',data.question));
  root.append(el('h3','In plain language'),el('p',data.plain_language.text));citations(root,data.plain_language.citation_ids,data);
  root.append(el('h3','Compare the cited passages'));const grid=el('div',null,{class:'investigation-comparison'});
  const labels={'reader-web':'World English Bible · acquired snapshot','nestle1904-xhtml':'Nestle 1904 · acquired Greek edition','translation:enoch-charles-spck-pg77935':'R. H. Charles · SPCK 1917 / 1962 impression · English'};
  for(const p of data.passages){const card=el('section',null,{class:'panel'});card.append(el('h4',p.native_reference));for(const r of p.readings){card.append(el('h5',r.source_label||labels[r.source_id]||r.source_id),el('p',r.reference,{class:'small'}),el('p',r.text,{lang:r.source_id==='nestle1904-xhtml'?'grc':'en'}));for(const note of r.provider_notes_raw||[]){const details=el('details');details.append(el('summary','Provider note · source markup'),el('p',note));card.append(details);}}citations(card,p.citation_ids,data);if(data.question){const back=el('button','Investigate this passage',{type:'button',class:'quiet'});back.addEventListener('click',()=>open(p.id,origin,p.native_reference));card.append(back);}grid.append(card);}root.append(grid);
  for(const claim of data.claims){const details=el('details');details.append(el('summary',claim.kind.replaceAll('_',' ')+' · '+claim.basis.replaceAll('_',' ')),el('p',claim.text));citations(details,claim.citation_ids,data);root.append(details);}
  for(const link of data.relationships){root.append(el('h3','Connection and alternatives'),el('p',link.type+' · '+link.direction_status.replaceAll('_',' ')),el('p',link.rationale));const alternatives=el('ul');link.alternatives.forEach(t=>alternatives.append(el('li',t)));root.append(alternatives,el('h3','Evidence limits'));const limits=el('ul');link.limits.forEach(t=>limits.append(el('li',t)));root.append(limits);}
  for(const w of data.witness_coverage)root.append(el('p',w.id+' · '+w.state.replaceAll('_',' ')+': '+w.scope,{class:'small'}));
  if(data.limits){root.append(el('h3','What this investigation cannot establish'));for(const limit of data.limits)root.append(el('p',limit));}
  const library=el('button','All pilot investigations',{type:'button',class:'quiet'});library.addEventListener('click',()=>open('library',origin,context));root.append(library);
  canonChronology(root,data);
  root.append(el('h3','Source notices'),el('p',data.source_notice.rights));for(const l of data.source_notice.links)root.append(el('p',null),el('a',l.title,{href:'/api/source?'+new URLSearchParams({path:l.path}),target:'_blank',rel:'noopener noreferrer'}));
  root.append(el('p','Review: '+data.review.date+' · '+data.review.scope+'. Agent review is not scholarly certification.',{class:'small'}));
 }
 async function open(passageId,trigger,context=''){
  if(window.ReaderAnnotations&&!window.ReaderAnnotations.beforeNavigate())return false;
  if(window.PersonalStudy&&!window.PersonalStudy.beforeRestore())return false;
  mount();const token=++generation;origin=trigger;const dialog=$('investigation-dialog');$('investigation-title').textContent='Investigate';$('investigation-content').replaceChildren(el('p','Loading reviewed investigation…',{role:'status'}));
  if(!dialog.open)dialog.showModal();$('investigation-close').focus({preventScroll:true});
  try{const response=await fetch('/api/investigation?'+new URLSearchParams({passage:passageId}));const data=await response.json();if(token!==generation)return false;if(!response.ok)throw Error(data.error||'Investigation could not be loaded.');$('investigation-title').textContent=data.title||'Pilot investigations';render(data,context);return true;}
  catch(error){if(token===generation)$('investigation-content').replaceChildren(el('p',error.message,{class:'error'}));return false;}
 }
 return {open,close,configure:fn=>{navigate=fn;}};
})();
