'use strict';
const $=id=>document.getElementById(id);
const state={meta:null,current:null,tab:'understand',request:0,libraryRequest:0,location:null,workspace:'study',returnToReader:null};
function node(tag,text,attrs={}){const n=document.createElement(tag);if(text!==null&&text!==undefined)n.textContent=text;for(const [k,v]of Object.entries(attrs)){if(k==='class')n.className=v;else n.setAttribute(k,v);}return n;}
function button(text,action,cls='quiet'){const b=node('button',text,{type:'button',class:cls});b.addEventListener('click',action);return b;}
function status(text,error=false){$('status').textContent=text;$('status').className=error?'error':'';}
async function api(path,params={}){const response=await fetch(path+'?'+new URLSearchParams(params));const data=await response.json();if(!response.ok)throw Error(data.error||'Request failed');return data;}
function name(book){return state.meta.book_names[book]||book;}
function ref(row){return `${name(row.book)} ${row.chapter}${row.verse?':'+row.verse:''}`;}
function cite(key,citations){
  if(key.startsWith('local:')){const [,sid,book,ch]=key.split(':');return button(`${state.meta.sources[sid][0]} · ${name(book)} ${ch}`,()=>openPassage(`${name(book)} ${ch}`,'native',sid),'quiet citation');}
  const c=citations[key];if(!c)return node('span','Citation not available');
  const a=node('a',c.title,{href:c.url,target:'_blank',rel:'noopener noreferrer',class:'citation',title:c.locator});return a;
}
function citationsLine(keys,citations){const line=node('div',null,{class:'citations'});keys.forEach(key=>line.append(cite(key,citations)));return line;}
function rememberReading(){if(state.workspace!=='reader'&&state.location)StudySaves.update({...state.location,tab:state.tab,...(state.returnToReader?{returnToReader:state.returnToReader}:{})});}
function activateTab(key){state.tab=key;renderPassage();rememberReading();}
function renderManuscriptEvidence(view,evidence){
  const intro=node('section',null,{class:'panel'});intro.append(node('h3','What the manuscripts can tell us'),node('div','Plain-language explanation',{class:'claim-kind'}),node('p',evidence.cases.length?'These cases concern the stated passages, which may be wider than your selected verse. A published report about a manuscript is shown as a report; it is not a new transcription from an image.':evidence.unknown_notice),node('p',evidence.notice,{class:'small'}),button('Explore manuscript library',()=>openWitnessLibrary()));view.append(intro);
  const byId=Object.fromEntries(evidence.witnesses.map(w=>[w.id,w]));
  const labels={reported_presence:'Included · reported',reported_absence:'Absent · reported',reported_textual_ending:'Text ends here · reported',not_extant_in_reported_coverage:'Relevant material does not survive · reported'};
  evidence.cases.forEach(c=>{const panel=node('section',null,{class:'panel'});panel.append(node('h3',c.reference+' · '+c.title),node('div','Plain-language explanation',{class:'claim-kind'}),node('p',c.plain_language_explanation),citationsLine(c.citations,evidence.citations));
    c.assertions.forEach(a=>{const w=byId[a.witness_id],section=node('section',null,{class:'claim'});section.append(node('h3',w.name),node('span',labels[a.status]||a.status,{class:'draft'}),node('p',a.text),node('p',`${w.date.label}. Layer: ${a.layer}.`,{class:'small'}),node('p',`Evidence basis: ${a.basis.replaceAll('_',' ')} · ${a.locator}`,{class:'small'}),citationsLine(a.citations,evidence.citations),button('About this manuscript',()=>openWitnessLibrary(w.name)));panel.append(section);});panel.append(node('p',c.limit,{class:'source-status'}));view.append(panel);});
}
async function openWitnessLibrary(query='',order='name'){
  const request=++state.libraryRequest;status('Opening manuscript library…');
  try{const data=await api('/api/witnesses',{q:query,order});if(request!==state.libraryRequest)return;
    const root=$('witness-content');root.replaceChildren(node('div','Plain-language explanation',{class:'claim-kind'}),node('p',data.notice));
    if(order==='date')root.append(node('p',data.date_order_notice,{class:'source-status'}));
    root.append(node('p',`${data.witnesses.length} of ${data.total_witnesses} starter witnesses. Dates concern copying; listed contents are physical survival or catalogue descriptions, not identical wording.`,{class:'small'}));
    if(!data.witnesses.length)root.append(node('p','No matching starter record. An unlisted manuscript is not evidence of absence.'));
    data.witnesses.forEach(w=>{const card=node('section',null,{class:'panel'});card.append(node('h3',w.name),node('div','Plain-language explanation',{class:'claim-kind'}),node('p',w.plain_language_explanation),citationsLine([...new Set([...w.contents_citations,...w.date.citations])],data.citations),node('p',w.date.label,{class:'draft'}),node('p',w.date.basis,{class:'small'}),node('p',`${w.languages.join(' / ')} · ${w.material} · ${w.holding}`,{class:'small'}),node('p','Identifiers: '+w.aliases.join(' · '),{class:'small'}),node('h3','Surviving contents and limits'),node('p',w.contents));
      if(w.coverage.spans.length)card.append(node('p','Reported Mark spans: '+w.coverage.spans.map(s=>`${s[0]}:${s[1]}–${s[2]}:${s[3]}`).join('; '),{class:'small'}));
      card.append(node('p',w.coverage.scope,{class:'small'}),node('h3','Order in this manuscript'),node('p',w.native_order.items.length?w.native_order.items.join(' → '):'Not catalogued here.'),node('p',w.native_order.note,{class:'small'}));
      if(w.native_order.citations.length)card.append(citationsLine(w.native_order.citations,data.citations));
      card.append(node('h3','External source access'),node('p',w.access.note,{class:'small'}),citationsLine(w.access.citations,data.citations));
      w.cases.forEach(c=>card.append(button(c.reference+' · '+c.title,()=>{closeWitnessLibrary();openPassage(c.reference,'modern','nestle1904-xhtml');},'pilot')));root.append(card);});
    $('witness-query').value=query;$('witness-order').value=order;$('witness-library').hidden=false;$('search-results').hidden=true;status('');$('witness-library').focus();
  }catch(error){if(request===state.libraryRequest)status(error.message,true);}
}
function closeWitnessLibrary(){state.libraryRequest++;$('witness-library').hidden=true;}
function renderWordStudies(view,words){
  const intro=node('section',null,{class:'panel'});intro.append(node('h3','Words & meaning'),node('p',words.notice,{class:'small'}));view.append(intro);
  words.entries.forEach(e=>{const panel=node('section',null,{class:'panel word-study','data-word-study':e.id});
    panel.append(node('h3',e.reference+' · '+e.title),node('span',e.issue_kind==='translation_choice'?'Translation choice':'Greek wording differs between editions',{class:'draft'}),node('div','In plain language',{class:'claim-kind'}),node('p',e.plain_language_explanation.text),citationsLine(e.plain_language_explanation.citations,words.citations));
    e.focus.forEach(f=>{const section=node('section',null,{class:'claim'});section.append(node('div','Greek focus',{class:'claim-kind'}),node('p',f.form,{class:'word-form',lang:'grc'}),node('p',`Dictionary form: ${f.lemma} · ${f.transliteration}`,{class:'small'}),node('p',f.grammar),node('p',`${state.meta.sources[f.source_id][0]} · Mark ${f.chapter}:${f.verse}`,{class:'small'}),citationsLine(f.citations,words.citations));panel.append(section);});
    const alternatives=node('section',null,{class:'claim'});alternatives.append(node('h3','Ways to express the wording'));
    e.alternatives.forEach(a=>{const item=node('div',null,{class:'word-alternative'});item.append(node('strong',a.wording),node('p',a.explanation),citationsLine(a.citations,words.citations));alternatives.append(item);});panel.append(alternatives);
    for(const [key,label] of [['context','Why this sense fits the passage'],['edition_check','What the Greek editions show']]){const section=node('section',null,{class:'claim'});section.append(node('h3',label),node('p',e[key].text),citationsLine(e[key].citations,words.citations));panel.append(section);}
    panel.append(node('p',e.limit,{class:'source-status'}),node('p','Draft word study · '+words.review_status.replaceAll('_',' '),{class:'small'}));view.append(panel);
  });
}
function renderReadingCards(root,data){
  if(data.reading?.rows.length){const reading=node('section',null,{class:'panel reading-card',id:'scripture-reading','aria-label':'Scripture reading'});reading.append(node('h3',data.reading.title+' · '+data.reference,{class:'claim-kind'}));
    data.reading.rows.forEach(row=>{if(row.text_status==='no_verse_body_in_provider'){const notice=node('p',null,{class:'small'});notice.append(node('span',row.chapter+':'+row.verse+' · ',{class:'verse-number'}),node('span','This edition supplies a note here rather than verse text. See Reading details for its note.'));reading.append(notice);return;}const line=node('p',null,{class:'rendering scripture-verse'});const body=node('span',row.text,{class:'annotatable-verse'});line.append(node('span',row.chapter+':'+row.verse+' ',{class:'verse-number'}),body);if(window.PersonalStudy)window.PersonalStudy.decorateVerse(body,row);reading.append(line);});
    reading.append(node('p',data.reading.status,{class:'small'}));root.append(reading);
  }else{const reading=node('section',null,{class:'panel reading-card',id:'scripture-reading'});reading.append(node('h3','English scripture reading',{class:'claim-kind'}),node('p','A public-domain English reading is not yet available for this selection. The original-language editions remain below.',{class:'small'}));root.append(reading);}

  if(data.study){const n=data.study,translation=node('section',null,{class:'panel reading-card',id:'suggested-reading','aria-label':'Suggested reading'});translation.append(node('span','Suggested reading · provisional',{class:'draft'}),node('p',n.translation.text,{class:'rendering'}),node('p',n.translation.status,{class:'small'}),node('p',n.translation.basis,{class:'small'}));root.append(translation);}
}
function referenceChip(text){const chip=node('span',null,{class:'reference-chip'});chip.append(node('span',text,{class:'reference-text'}));return chip;}
function renderPassage(){
  const data=state.current;if(!data)return;const root=$('passage');root.replaceChildren();if(window.PersonalStudy)window.PersonalStudy.setContext(data.annotation_context||null);
  if(state.returnToReader){const r=state.returnToReader,back=node('section',null,{class:'panel reader-return'});back.append(button('Back to reading',()=>openReader(r)),node('p',`Opened from ${r.version.toUpperCase()} · ${name(r.book)} ${r.chapter}. Study material may cover a larger passage and uses its cited source editions.`,{class:'small'}));root.append(back);}
  const header=node('header',null,{class:'passage-header'});
  header.append(node('div',data.mode==='modern'?(data.study?'Passage study':'Mapped source reading'):'Source-native reading',{class:'eyebrow'}),referenceChip(data.reference));root.append(header);
  if(data.mode==='modern')renderReadingCards(root,data);
  const introduction=node('section',null,{class:'study-introduction'});introduction.append(node('h2',data.study?.title||data.reference));
  if(data.mode==='native')introduction.append(node('p',data.mapping_notice,{class:'small'}));
  if(data.study){const plain=data.study.claims[0],panel=node('section',null,{class:'panel plain-language',id:'plain-language'});panel.append(node('div','In plain language',{class:'claim-kind'}),node('p',plain.text),citationsLine(plain.citations,data.citations));introduction.append(panel);}
  else introduction.append(node('p',data.mode==='modern'?'Read the mapped source editions and any available studies below. No suggested rendering covers this entire selection yet.':'Read this edition in its own numbering.',{class:'summary'}));
  if(data.investigation){const action=button('Investigate · Enoch and Jude',()=>window.Investigation?.open(data.investigation.passage_id,action,data.reference));introduction.append(action);}
  root.append(introduction);
  if(!data.study&&data.related_studies?.length){const related=node('section',null,{class:'panel'});related.append(node('h3','Studies within this selection'));data.related_studies.forEach(n=>related.append(button(n.reference+' · '+n.title,()=>openPassage(n.reference,'modern','nestle1904-xhtml'),'pilot')));root.append(related);}
  const evidenceHeading=node('section',null,{class:'evidence-heading'});evidenceHeading.append(node('h2',data.study?'Why we read it this way':'Explore the available evidence'),node('p','Explore the wording, context, and evidence.',{class:'small'}));root.append(evidenceHeading);
  const tabs=node('div',null,{class:'tabs',role:'tablist','aria-label':'Passage views'});
  const readingTabs=data.reading?[['reading','Reading details · WEB']]:[];
  const wordTabs=data.word_studies?.entries.length?[['words','Words & meaning']]:[];
  const manuscriptTabs=data.manuscript_evidence?[['manuscripts','Manuscript evidence']]:[];
  const keys=data.study?[['understand','Context'],...wordTabs,...readingTabs,...(data.study.history?[['history','Passage history']]:[]),...manuscriptTabs,['sources','Compare source texts'],['evidence','Evidence & limits']]:[...wordTabs,...readingTabs,...manuscriptTabs,['sources','Source text']];
  if(!keys.some(([key])=>key===state.tab))state.tab=keys[0][0];
  keys.forEach(([key,label],index)=>{const b=button(label,()=>activateTab(key),'tab');b.setAttribute('role','tab');b.setAttribute('aria-selected',String(key===state.tab));b.id='tab-'+key;b.setAttribute('aria-controls','view');b.tabIndex=key===state.tab?0:-1;b.addEventListener('keydown',event=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(event.key)){event.preventDefault();const next=event.key==='Home'?0:event.key==='End'?keys.length-1:(index+(event.key==='ArrowRight'?1:keys.length-1))%keys.length;activateTab(keys[next][0]);$('tab-'+keys[next][0]).focus();}});tabs.append(b);});root.append(tabs);
  const view=node('section',null,{id:'view',role:'tabpanel','aria-labelledby':'tab-'+state.tab});root.append(view);
  if(state.tab==='understand'){
    const n=data.study,panel=node('section',null,{class:'panel'});panel.append(node('h3','Read in context'));
    if(wordTabs.length)panel.append(button('Explore the key Greek wording',()=>activateTab('words')));
    n.claims.slice(1).forEach(c=>{const claim=node('div',null,{class:'claim'});claim.append(node('div',c.kind.replaceAll('_',' '),{class:'claim-kind'}),node('p',c.text),citationsLine(c.citations,data.citations));panel.append(claim);});view.append(panel);
  }else if(state.tab==='words'){
    renderWordStudies(view,data.word_studies);
  }else if(state.tab==='reading'){
    const r=data.reading,panel=node('section',null,{class:'panel'});panel.append(node('h3',r.title),node('p',r.status,{class:'source-status'}),node('p',r.extraction,{class:'small'}));
    panel.append(node('a','Provider rights statement',{href:r.rights_url,target:'_blank',rel:'noopener noreferrer'}));
    panel.append(node('p','Footnotes below belong to this translation. They have not all been independently verified and are not our manuscript apparatus.',{class:'small'}));
    r.rows.forEach(row=>{const s=node('section',null,{class:'claim'}),body=node('p',row.text_status==='no_verse_body_in_provider'?'This edition supplies a note here rather than verse text.':row.text,{class:row.text_status==='no_verse_body_in_provider'?'small':'english-reading'});s.append(node('strong',`${row.chapter}:${row.verse} `,{class:'verse-label'}),body);if(row.text_status!=='no_verse_body_in_provider'&&window.PersonalStudy)window.PersonalStudy.decorateVerse(body,row);
      row.notes.forEach(n=>s.append(node('p',`${n.kind.replaceAll('_',' ')} · ${n.text}`,{class:'small'})));
      s.append(node('a',`Raw WEB source · lines ${row.locator.start}–${row.locator.end}`,{href:'/api/source?'+new URLSearchParams({path:row.source_file}),target:'_blank',rel:'noopener noreferrer',class:'small'}));panel.append(s);});view.append(panel);
  }else if(state.tab==='manuscripts'){
    renderManuscriptEvidence(view,data.manuscript_evidence);
  }else if(state.tab==='history'){
    const h=data.study.history,panel=node('section',null,{class:'panel'});panel.append(node('h3','How this passage reached us'),node('div','Plain-language explanation',{class:'claim-kind'}),node('p',h.overview));
    h.items.forEach(item=>{const section=node('section',null,{class:'claim'});section.append(node('h3',item.label),node('span',item.status,{class:'draft'}),node('p',item.text),citationsLine(item.citations,data.citations));panel.append(section);});view.append(panel);
  }else if(state.tab==='sources'){
    view.append(node('p','Edition text is preserved with editorial brackets. Superscripts, titles, and other edition material are identified separately. An edition is not an independent manuscript witness.',{class:'source-status'}));
    const grid=node('div',null,{class:'source-grid'});
    data.groups.forEach(group=>{const card=node('section',null,{class:'source-card'});card.append(node('h3',group.title),node('p',group.description,{class:'small'}));
      if(group.source_notice){const info=group.source_notice;card.append(node('p',info.coverage,{class:'source-status'}),node('p',info.rights,{class:'small'}));const key=node('details');key.append(node('summary','Editorial symbols and source notices'));info.symbols.forEach(t=>key.append(node('p',t)));info.links.forEach(l=>key.append(node('p',null),node('a',l.title,{href:'/api/source?'+new URLSearchParams({path:l.path}),target:'_blank',rel:'noopener noreferrer'})));card.append(key);}
      (group.reference_statuses||[]).forEach(s=>card.append(node('p',`${s.reference}: ${s.status.replaceAll('_',' ')}. ${s.note}`,{class:'annotation'})));
      if(!group.rows.length)card.append(node('p','No text is separately numbered here in this edition. This is an edition observation, not a verified manuscript omission.'));
      group.rows.forEach(row=>{if(row.kind==='edition_material'){card.append(node('div',`Edition material: ${row.text}`,{class:'edition-material'}));return;}
        const section=node('div',null,{class:'source-row'});section.append(node('span',`${row.chapter}:${row.verse}`,{class:'verse-label'}));
        const text=node('div',row.text,{class:'source-text',lang:group.language||(group.source_id==='wlc-ebible'?'he':'grc'),dir:group.source_id==='wlc-ebible'?'rtl':'ltr'});section.append(text);
        const loc=node('div',null,{class:'locator'});const raw=node('a','Inspect raw source',{href:'/api/source?'+new URLSearchParams({path:row.source_file}),target:'_blank',rel:'noopener noreferrer'});loc.append(raw,node('span',` · ${row.locator.type}: ${row.locator.value||row.locator.name}${row.locator.offset!==undefined?'; character offset '+row.locator.offset:''}`));section.append(loc);
        if(row.mapping_annotation)section.append(node('div',`Mapped from ${row.modern_reference}. ${row.mapping_annotation}`,{class:'annotation'}));
        row.annotations.forEach(a=>section.append(node('div',`Edition annotation (${a.role.replaceAll('_',' ')}): ${a.text}`,{class:'annotation'})));card.append(section);
      });
      const first=group.rows[0];if(first)card.append(button(`Read ${name(first.book)} ${first.chapter} in context`,()=>openPassage(`${name(first.book)} ${first.chapter}`,'native',group.source_id),'quiet context-button'));grid.append(card);
    });view.append(grid);
  }else{
    const panel=node('section',null,{class:'panel'});panel.append(node('h3','What supports this study?'),node('p',data.mapping_notice,{class:'small'}),node('p',data.study.interpretive_limit),node('p','A reported manuscript reading is labeled as reported scholarship. Local edition observations can be inspected through the source-text view. These studies do not provide a complete apparatus or a verified reconstruction of the autograph.'),node('p',`Review status: ${data.study.review_status.replaceAll('_',' ')}. Draft renderings remain drafts after agent review.`,{class:'small'}));
    const ids=[...new Set(data.study.claims.flatMap(c=>c.citations))];ids.forEach(key=>{const item=node('div',null,{class:'claim'});item.append(cite(key,data.citations));if(data.citations[key])item.append(node('p',`${data.citations[key].locator} · Checked ${data.citations[key].accessed_on}`,{class:'small'}));panel.append(item);});view.append(panel);
  }
  document.querySelectorAll('.pilot').forEach(b=>b.classList.toggle('active',b.dataset.id===data.study?.id));
}
function showWorkspace(mode){
  if(window.ReaderAnnotations&&!window.ReaderAnnotations.beforeNavigate()){status('Your reader note has unsaved edits. Open Save to resolve the warning before switching views.',true);return false;}
  if(window.PersonalStudy&&!window.PersonalStudy.beforeRestore()){status('Your note has unsaved edits. Open Save to resolve the warning before switching views.',true);return false;}
  window.Investigation?.close(false);
  if(mode==='reader')$('corpus-count').textContent='WEB · ASV · KJV · Bible reader';else if(state.meta){const total=Object.values(state.meta.counts).reduce((n,c)=>n+(c.verse||0),0);$('corpus-count').textContent=`4 original-language editions + Enoch English pilot · ${total.toLocaleString()} original-language verse records · ${state.meta.studies.length} studies`;}
  state.workspace=mode;document.body.dataset.workspace=mode;$('bible-reader').hidden=mode!=='reader';$('passage').hidden=mode==='reader';
  document.querySelector('.search-box').hidden=mode==='reader';$('search-results').hidden=true;$('personal-notebook').hidden=true;$('notebook-menu').hidden=false;$('notebook-menu').setAttribute('aria-expanded','false');
  $('open-reader').setAttribute('aria-pressed',String(mode==='reader'));$('open-study').setAttribute('aria-pressed',String(mode==='study'));
  closeWitnessLibrary();if(mode==='reader'){++state.request;if(window.PersonalStudy)window.PersonalStudy.setContext(null);}else{window.BibleReader?.cancel?.();window.ReaderAnnotations?.close?.();}return true;
}
async function openReader(location){if(!window.BibleReader){status('Relaunch Word to the Wise to load the Bible reader.',true);return false;}if(!showWorkspace('reader'))return false;status('');const target=location||state.returnToReader||window.BibleReader.getCurrent()||{version:'web',book:'GEN',chapter:1};const opened=await window.BibleReader.open(target);if(opened&&target.position){await window.BibleReader.restorePosition?.(target.position);saveReaderLocation({...window.BibleReader.getCurrent(),position:target.position});}return opened;}
async function openReaderStudy(link){const current=window.BibleReader?.getCurrent();if(!current)return;const position=window.BibleReader.getReturnPosition?.();const origin={version:current.version,book:current.book,chapter:current.chapter,...(position?{position}:{})};const previous=state.returnToReader;state.returnToReader=origin;const pending=openPassage(link.reference,'modern','nestle1904-xhtml',link.tab),request=state.request;const opened=await pending;if(request!==state.request)return;if(opened===true){$('passage').setAttribute('tabindex','-1');$('passage').focus?.({preventScroll:true});$('passage').scrollIntoView?.({block:'start',behavior:'auto'});}if(opened===false&&state.workspace==='reader')state.returnToReader=previous;else if(opened===false){const root=$('passage'),back=node('section',null,{class:'panel reader-return'});back.append(button('Back to reading',()=>openReader(origin)));root.prepend(back);}}

async function restoreLocation(location){state.returnToReader=location.returnToReader||null;return location.view==='reader'?openReader(location):openPassage(location.reference,location.mode,location.source,location.tab);}
function saveReaderLocation(location){if(state.workspace!=='reader')return;StudySaves.update({...location,reference:location.book+' '+location.chapter,mode:'modern',source:{web:'engwebp',asv:'eng-asv',kjv:'eng-kjv'}[location.version],tab:'reading'});history.replaceState(null,'','#'+new URLSearchParams({view:'reader',version:location.version,book:location.book,chapter:location.chapter}));}
async function openPassage(reference,mode=$('mode').value,source=$('source').value,preferredTab=null){
  if(!showWorkspace('study'))return false;
  closeWitnessLibrary();
  const request=++state.request;status('Opening passage…');
  try{const data=await api('/api/lookup',{q:reference,mode,source});if(request!==state.request)return;state.current=data;state.location={reference,mode,source};state.tab=preferredTab||(data.study?'understand':data.reading?'reading':'sources');$('reference').value=reference;$('mode').value=mode;$('source').value=source;$('search-results').hidden=true;renderPassage();status('');history.replaceState(null,'','#'+new URLSearchParams({q:reference,mode,source}));rememberReading();return true;}
  catch(error){if(request===state.request)status(error.message+(state.current?' Your previous passage remains below.':''),true);return false;}
}
async function runSearch(query){
  closeWitnessLibrary();
  const request=++state.request;status('Searching the local library…');
  try{const data=await api('/api/search',{q:query});if(request!==state.request)return;const root=$('search-results');root.replaceChildren(node('h2','Search results'),node('p',data.notice,{class:'small'}));
    const wordMatches=data.word_studies||[];
    if(!data.studies.length&&!data.rows.length&&!data.reading_rows.length&&!data.witnesses.length&&!wordMatches.length)root.append(node('p','No matching sources, study notes, word studies, or starter manuscripts. Try an original-language word or a shorter English topic.'));
    wordMatches.forEach(e=>{const b=button('',()=>openPassage(e.reference,'modern','nestle1904-xhtml','words'),'search-result');b.append(node('strong',e.reference+' · '+e.title),node('small','Focused word study'),node('span',e.plain_language_explanation.text));root.append(b);});
    data.witnesses.forEach(w=>{const b=button('',()=>openWitnessLibrary(w.name),'search-result');b.append(node('strong',w.name),node('small','Manuscript catalogue · '+w.date.label),node('span',w.plain_language_explanation));root.append(b);});
    data.studies.forEach(n=>{const b=button('',()=>openPassage(n.reference,'modern','nestle1904-xhtml'),'search-result');b.append(node('strong',n.reference+' · '+n.title),node('small','Study note'),node('span',n.summary));root.append(b);});
    data.rows.forEach(r=>{const frontMatter=r.chapter===0;const b=frontMatter?node('a',null,{class:'search-result',href:'/api/source?'+new URLSearchParams({path:r.source_file}),target:'_blank',rel:'noopener noreferrer'}):button('',()=>openPassage(ref(r),'native',r.source_id),'search-result');b.append(node('strong',frontMatter?`${name(r.book)} · edition front matter`:ref(r)),node('small',state.meta.sources[r.source_id][0]+(r.kind==='edition_material'?' · edition material':'')+(frontMatter?' · inspect raw source':'')),node('span',r.text.slice(0,230)+(r.text.length>230?'…':''),{dir:r.source_id==='wlc-ebible'?'rtl':'auto'}));root.append(b);});
    data.reading_rows.forEach(r=>{const b=button('',()=>openPassage(ref(r),'modern','nestle1904-xhtml'),'search-result');b.append(node('strong',ref(r)),node('small','World English Bible · reading translation'),node('span',r.text));root.append(b);});
    if(data.truncated||data.reading_truncated)root.append(node('p','Showing up to 50 matches per text collection. Add another word to narrow the results.',{class:'small'}));root.append(button('Close results',()=>{root.hidden=true;}));root.hidden=false;status(`${data.studies.length} study notes, ${wordMatches.length} word studies, ${data.rows.length}${data.truncated?'+':''} source matches, ${data.reading_rows.length}${data.reading_truncated?'+':''} WEB matches, ${data.witnesses.length} manuscripts.`);
  }catch(error){if(request===state.request)status(error.message,true);}
}
async function init(){
  window.Investigation?.configure?.(workId=>{if(workId==='work:jude'){const version=window.BibleReader?.getCurrent()?.version||'web';return openReader({version,book:'JUD',chapter:1});}if(workId==='work:1-enoch')return openPassage('1 Enoch 1','native','enoch-charles-spck-pg77935');return false;});
  try{state.meta=await api('/api/meta');for(const [id,[title]]of Object.entries(state.meta.sources))$('source').append(node('option',title,{value:id}));
    let total=0;Object.values(state.meta.counts).forEach(c=>total+=c.verse||0);$('corpus-count').textContent=`4 source editions · ${total.toLocaleString()} verse records · ${state.meta.studies.length} studies · WEB reading`;
    state.meta.studies.slice(0,5).forEach(n=>{const b=button('',()=>openPassage(n.reference,'modern','nestle1904-xhtml'),'pilot');b.dataset.id=n.id;b.append(node('strong',n.reference),node('span',n.title));$('pilots').append(b);});
    for(let ch=1;ch<=16;ch++)$('mark-chapter').append(node('option','Mark '+ch,{value:String(ch)}));
    $('mark-chapter').addEventListener('change',()=>openPassage('Mark '+$('mark-chapter').value,'modern','nestle1904-xhtml'));
    $('open-mark').addEventListener('click',()=>openPassage('Mark '+$('mark-chapter').value,'modern','nestle1904-xhtml'));
    (state.meta.word_studies||[]).forEach(e=>$('word-study').append(node('option',e.reference+' · '+e.title,{value:e.reference})));
    if(!state.meta.word_studies){$('word-study').disabled=true;$('open-word-study').disabled=true;$('word-study-help').textContent='Relaunch Word to the Wise to load the new word studies.';}
    $('open-word-study').addEventListener('click',()=>openPassage($('word-study').value,'modern','nestle1904-xhtml','words'));
    $('open-investigation-library')?.addEventListener('click',event=>window.Investigation.open('library',event.currentTarget,'Selected investigation library'));
    $('open-enoch').addEventListener('click',()=>openPassage('1 Enoch 1','native','enoch-charles-spck-pg77935'));
    $('open-witnesses').addEventListener('click',()=>openWitnessLibrary());$('close-witnesses').addEventListener('click',()=>{closeWitnessLibrary();$('open-witnesses').focus();});
    $('witness-form').addEventListener('submit',e=>{e.preventDefault();openWitnessLibrary($('witness-query').value,$('witness-order').value);});
    $('witness-order').addEventListener('change',()=>openWitnessLibrary($('witness-query').value,$('witness-order').value));
    $('lookup-form').addEventListener('submit',e=>{e.preventDefault();openPassage($('reference').value);});$('search-form').addEventListener('submit',e=>{e.preventDefault();runSearch($('query').value);});
    $('about-button').addEventListener('click',()=>{$('about').hidden=!$('about').hidden;});$('close-about').addEventListener('click',()=>{$('about').hidden=true;$('about-button').focus();});
    ReadingAppearance.init();
    const saved=StudySaves.init(restoreLocation,ReadingAppearance.apply);
    if(window.PersonalStudy)window.PersonalStudy.init((reference,mode='modern',source='nestle1904-xhtml')=>openPassage(reference,mode,source));else{$('notebook-menu').disabled=true;$('notebook-menu').title='Relaunch Word to the Wise to load notes and highlights.';}
    if(window.ReaderAnnotations)window.ReaderAnnotations.init();
    $('notebook-menu').addEventListener('click',event=>{if(window.ReaderAnnotations&&!window.ReaderAnnotations.close(false)){event.preventDefault();event.stopImmediatePropagation();return;}if(window.PersonalStudy&&!window.PersonalStudy.beforeRestore()){event.preventDefault();event.stopImmediatePropagation();return;}window.PersonalStudy?.refresh?.();},true);
    $('save-menu').addEventListener('click',()=>{const panel=$('study-saves');panel.hidden=!panel.hidden;$('save-menu').setAttribute('aria-expanded',String(!panel.hidden));});
    $('open-reader').addEventListener('click',()=>openReader());$('open-study').addEventListener('click',()=>{if(state.current){if(showWorkspace('study')){renderPassage();rememberReading();}}else openPassage('Matthew 6:11','modern','nestle1904-xhtml');});
    if(window.BibleReader)await window.BibleReader.init(saveReaderLocation,openReaderStudy);
    const params=new URLSearchParams(location.hash.slice(1));
    if(params.get('view')==='reader'){const target={version:params.get('version')||'web',book:params.get('book')||'GEN',chapter:Number(params.get('chapter'))||1};if(saved?.view==='reader'&&saved.version===target.version&&saved.book===target.book&&saved.chapter===target.chapter&&saved.position)target.position=saved.position;await openReader(target);}
    else if(params.has('q')){state.returnToReader=saved?.reference===params.get('q')?saved.returnToReader||null:null;await openPassage(params.get('q'),params.get('mode')||'modern',params.get('source')||'nestle1904-xhtml',saved?.reference===params.get('q')?saved.tab:null);}
    else if(saved)await restoreLocation(saved);else await openReader({version:'web',book:'GEN',chapter:1});
  }catch(error){status('Could not load the local library: '+error.message,true);}
}
init();
