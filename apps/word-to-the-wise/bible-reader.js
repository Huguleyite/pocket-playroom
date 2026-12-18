'use strict';

window.BibleReader=(()=>{

 const $=id=>document.getElementById(id);let meta=null,current=null,chapterData=null,request=0,mounted=false,onChange=()=>{},onStudyOpen=()=>{},studySequence=0,activePopup=null;

 const el=(tag,text,attrs={})=>{const n=document.createElement(tag);if(text!==undefined&&text!==null)n.textContent=text;for(const [k,v]of Object.entries(attrs))n.setAttribute(k,v);return n;};

 const button=(text,fn,id)=>{const n=el('button',text,{type:'button',class:'quiet',id});n.addEventListener('click',fn);return n;};

 function status(text,error=false){$('reader-status').textContent=text;$('reader-status').className=error?'reader-status error':'reader-status';}

 async function api(path,params){const r=await fetch(path+(params?'?'+new URLSearchParams(params):''));let data;try{data=await r.json();}catch(_){throw Error('The reader could not load this chapter.');}if(!r.ok)throw Error(data.error||'The reader could not load this chapter.');return data;}

 function version(id){return meta.versions.find(v=>v.id===id);}

 function control(id,label){const field=el('div');field.append(el('label',label,{for:id}),el('select',null,{id}));return field;}

 function nav(){const row=el('nav',null,{class:'reader-edge-navigation','aria-label':'Chapter navigation'});for(const [direction,label,glyph]of [['previous','Previous chapter','‹'],['next','Next chapter','›']]){const arrow=button(glyph,()=>move(direction),'reader-'+direction+'-top');arrow.className='reader-edge-arrow reader-edge-'+direction;arrow.setAttribute('aria-label',label);arrow.setAttribute('title',label);row.append(arrow);}return row;}
 function closePopup(focus=false){if(!activePopup)return;const item=activePopup;activePopup=null;if(item.native&&item.panel.matches?.(':popover-open'))item.panel.hidePopover();item.panel.hidden=true;item.trigger.setAttribute('aria-expanded','false');if(focus)item.trigger.focus({preventScroll:true});}
 function popup(trigger,panel){panel.hidden=true;panel.className+=' reader-detail-popup';panel.setAttribute('role','region');panel.setAttribute('aria-label',trigger.getAttribute('aria-label'));const native=typeof panel.showPopover==='function';if(native)panel.setAttribute('popover','auto');trigger.setAttribute('aria-expanded','false');trigger.setAttribute('aria-controls',panel.id||panel.getAttribute('id'));trigger.addEventListener('click',()=>{if(activePopup?.panel===panel){closePopup(true);return;}closePopup();panel.hidden=false;const box=trigger.getBoundingClientRect(),width=Math.min(440,(window.innerWidth||800)-32),height=window.innerHeight||700;panel.style.width=width+'px';panel.style.left=Math.max(16,Math.min(box.left||16,(window.innerWidth||800)-width-16))+'px';panel.style.top=Math.max(16,Math.min(box.bottom+8,height-Math.min(300,height-32)-16))+'px';activePopup={panel,trigger,native};trigger.setAttribute('aria-expanded','true');if(native)panel.showPopover();});panel.addEventListener('toggle',event=>{if(event.newState==='closed'&&activePopup?.panel===panel){activePopup=null;panel.hidden=true;trigger.setAttribute('aria-expanded','false');}});}
 function mount(){if(mounted)return;const root=$('bible-reader');root.replaceChildren();const heading=el('div',null,{class:'reader-heading'});heading.append(el('div','Read the Bible',{class:'eyebrow'}),el('h1','Your Bible reader'));

  const controls=el('div',null,{class:'reader-controls'});controls.append(control('reader-version','Bible version'),control('reader-book','Book'),control('reader-chapter','Chapter'));const about=el('details',null,{id:'reader-about-translation',class:'reader-translation-about'});about.append(el('summary','About this translation'));const deskButton=button('Study desk',()=>window.ReaderDesk?.show(getReturnPosition()?.verse||chapterData?.rows[0]?.verse,'related',deskButton));controls.append(deskButton);const workspace=el('div',null,{id:'reader-workspace',class:'reader-workspace'});workspace.append(el('article',null,{id:'reader-chapter-content',class:'panel reading-card reader-chapter','aria-label':'Bible chapter'}));root.append(heading,controls,about,nav(),el('p','Loading Bible versions…',{id:'reader-status',role:'status','aria-live':'polite'}),workspace);window.ReaderDesk?.mount(workspace);window.MobileReader?.mount(root);mounted=true;document.addEventListener?.('keydown',event=>{if(event.key==='Escape'&&activePopup){event.preventDefault();closePopup(true);}});document.addEventListener?.('click',event=>{if(activePopup&&!activePopup.panel.contains(event.target)&&!activePopup.trigger.contains(event.target))closePopup();});

  $('reader-version').addEventListener('change',()=>open({version:$('reader-version').value,book:current?.book||$('reader-book').value,chapter:current?.chapter||1}));

  $('reader-book').addEventListener('change',()=>open({version:$('reader-version').value,book:$('reader-book').value,chapter:1}));

  $('reader-chapter').addEventListener('change',()=>open({version:$('reader-version').value,book:$('reader-book').value,chapter:Number($('reader-chapter').value)}));

 }

 function setOptions(select,options,value){select.replaceChildren(...options.map(o=>el('option',o.label,{value:String(o.value)})));select.value=String(value);}

 function sync(location){if(!meta)return;const v=version(location.version);if(!v)return;setOptions($('reader-version'),meta.versions.map(x=>({value:x.id,label:x.title})),v.id);setOptions($('reader-book'),v.books.map(b=>({value:b.id,label:b.name+(b.collection&&/apocry|additional|deutero/i.test(b.collection)?' · '+b.collection:'')})),location.book);const b=v.books.find(x=>x.id===location.book);setOptions($('reader-chapter'),(b?.chapters||[]).map(c=>({value:c,label:'Chapter '+c})),location.chapter);}

 function busy(value){window.MobileReader?.busy(value);for(const id of ['reader-version','reader-book','reader-chapter'])$(id).disabled=value;for(const suffix of ['top','middle','bottom']){const previous=$('reader-previous-'+suffix),next=$('reader-next-'+suffix);if(previous)previous.disabled=value||!chapterData?.previous;if(next)next.disabled=value||!chapterData?.next;}$('reader-chapter-content').setAttribute('aria-busy',String(value));}

 function resolve(location={}){const messages=[];let v=version(location.version)||version(meta.default_version)||meta.versions[0];if(location.version&&!version(location.version))messages.push('That version is unavailable; opened '+v.title+'.');let b=v.books.find(x=>x.id===location.book);const missingBook=!b;if(!b){if(location.book)messages.push(v.title+' does not include the selected book; opened '+v.books[0].name+'.');b=v.books[0];}

  let ch=missingBook?b.chapters[0]:(Number(location.chapter)||b.chapters[0]);if(!b.chapters.includes(ch)){const below=b.chapters.filter(c=>c<=ch);ch=below.length?below[below.length-1]:b.chapters[0];messages.push('Opened chapter '+ch+', available in this version.');}return {location:{view:'reader',version:v.id,book:b.id,chapter:ch},notice:messages.join(' ')};

 }

 function noteText(note){return typeof note==='string'?note:String(note?.text||'');}

 function studyControl(verse,p,row,data){const links=data.study_links?.verse_links?.[String(row.verse)];if(!links?.studies?.length)return;const id='reader-study-'+(++studySequence),panel=el('div',null,{id,class:'reader-study-disclosure',hidden:''}),toggle=button('✦',()=>{});toggle.className='quiet reader-study-badge';toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-controls',id);toggle.setAttribute('aria-label','Study material for '+data.reference+':'+row.verse);panel.hidden=true;if(window.ReaderDesk)toggle.addEventListener('click',()=>{closePopup();window.ReaderDesk.show(String(row.verse),'understand',toggle);});else popup(toggle,panel);

  panel.append(el('p',(links.categories||[]).join(' · '),{class:'claim-kind'}));for(const study of links.studies){const label=study.reference+' · '+study.title,link=button(label,async()=>{try{await onStudyOpen({reference:study.reference,tab:study.tab,verse:String(row.verse)});}catch(_){status('The study could not be opened. Your reading position remains here.',true);}});link.className='quiet reader-study-link';panel.append(link,el('p',(study.scope||'Reference-linked study')+(study.kind?' · '+String(study.kind).replaceAll('_',' '):'')+' · '+({understand:'Context',history:'Passage history',words:'Wording',manuscripts:'Manuscript evidence'}[study.tab]||'Study'),{class:'small'}));}panel.append(button('Close',()=>closePopup(true)));p.append(toggle);verse.append(panel);

 }

 function verseElements(){return Array.from($('reader-chapter-content')?.querySelectorAll?.('.reader-verse')||[]);}

 function getReturnPosition(){const verses=verseElements();const visible=verses.find(v=>v.getBoundingClientRect().bottom>0)||verses.at(-1);return visible?{verse:visible.getAttribute('data-verse'),offset:visible.getBoundingClientRect().top}:null;}

 async function restorePosition(pos){if(!pos||typeof pos.verse!=='string'||!Number.isFinite(pos.offset))return false;const verse=verseElements().find(v=>v.getAttribute('data-verse')===pos.verse);if(!verse)return false;verse.setAttribute('tabindex','0');verse.focus({preventScroll:true});verse.scrollIntoView({block:'start',behavior:'auto'});window.scrollBy({top:verse.getBoundingClientRect().top-pos.offset,left:0,behavior:'instant'});return true;}

 function render(data){closePopup();const root=$('reader-chapter-content');root.replaceChildren();root.append(el('div',data.title,{class:'claim-kind'}),el('h2',data.reference,{id:'reader-reference'}));

  if(data.study_links?.notice){const help=el('details',null,{class:'reader-study-help'});help.append(el('summary','About Study indicators'),el('p',data.study_links.notice,{class:'small reader-study-notice'}));root.append(help);}const text=el('div',null,{class:'reader-verses'});root.append(text);for(const [index,row] of data.rows.entries()){const verse=el('section',null,{class:'reader-verse','data-verse':String(row.verse)}),p=el('p',null,{class:'reader-verse-text'});p.append(el('span',String(row.verse)+' ',{class:'verse-number'}));let body=null;

   if(row.text_status==='no_verse_body_in_provider'||!row.text){p.append(el('span','This edition supplies a note here rather than verse text.',{class:'reader-note-only'}));}else{body=el('span',row.text,{class:'reader-verse-body'});p.append(body);}verse.append(p);studyControl(verse,p,row,data);const investigation=data.investigations?.[String(row.verse)];if(investigation){const label=investigation.passage_id==='passage:jude-14-15'?'Jude and Enoch':(investigation.title||'this passage');const action=button('Investigate · '+label,()=>window.Investigation?.open(investigation.passage_id,action,data.title+' · '+data.reference+':'+row.verse));action.className='quiet reader-investigate';action.setAttribute('aria-label','Investigate '+label+' from '+data.reference+':'+row.verse);verse.append(action);}

   if(row.notes?.length){const id='reader-translation-note-'+(++studySequence),trigger=button('ⓘ',()=>{}),panel=el('div',null,{id,class:'reader-translation-note-content'});trigger.className='reader-translation-note-icon';trigger.setAttribute('aria-label','Translation notes for '+data.title+' · '+data.reference+':'+row.verse);trigger.setAttribute('title','Translation notes');panel.append(el('strong',data.reference+':'+row.verse+' · '+data.title),el('p','Translation footnote',{class:'claim-kind'}));for(const n of row.notes)panel.append(el('p',noteText(n)));const dismiss=button('Close',()=>closePopup(true));panel.append(dismiss);popup(trigger,panel);p.append(trigger);verse.append(panel);}const relatedCount=data.related_counts?.[String(row.verse)]||0;if(relatedCount&&window.ReaderDesk){const related=button('',()=>window.ReaderDesk.show(String(row.verse),'related',related));related.className='reader-related-icon';related.append(el('span',null,{class:'reader-link-glyph','aria-hidden':'true'}));related.setAttribute('aria-label',relatedCount+' related passages for '+data.reference+':'+row.verse);related.setAttribute('title','Related passages');p.append(related);}text.append(verse);if(window.ReaderAnnotations)window.ReaderAnnotations.decorateVerse(verse,body,row,data);

  }

  const about=$('reader-about-translation');about.open=false;about.replaceChildren(el('summary','About this translation'),el('h2',data.title),el('p','Publisher-provided introductions, headings and edition material. These are separate from scripture verses and the app’s research explanations.',{class:'small'}));
  for(const [label,items] of [['Publisher introduction and reference material',data.translation_material],['Headings and edition material for '+data.reference,data.material]]){if(!items?.length)continue;const section=el('section',null,{class:'reader-edition-material'});section.append(el('h3',label));for(const m of items)section.append(el('p',noteText(m),{class:'small'}));about.append(section);}about.append(el('p',data.rights_notice||'',{class:'small'}));

  window.ReaderDesk?.setChapter(data,onStudyOpen);window.MobileReader?.setChapter(data,meta);root.append(el('p',data.rights_notice||version(data.version)?.rights_notice||'',{class:'small reader-rights'}));

 }

 async function init(callback,studyCallback){if(callback)onChange=callback;if(studyCallback)onStudyOpen=studyCallback;mount();if(meta)return true;busy(true);try{const data=await api('/api/reader/meta');if(!Array.isArray(data.versions)||!data.versions.length||data.versions.some(v=>!Array.isArray(v.books)||!v.books.length))throw Error('Bible reading files are unavailable. Relaunch the app after installing its reading data.');meta=data;const initial=resolve().location;sync(initial);status('Choose a version, book and chapter.');return true;}catch(e){status(e.message,true);return false;}finally{busy(false);}}

 async function open(location){mount();if(!meta&&!await init())return false;if(window.ReaderAnnotations&&!window.ReaderAnnotations.beforeNavigate()){if(current)sync(current);status('Your note has unsaved edits. Resolve the Save warning before changing chapters.',true);return false;}const token=++request,{location:target,notice}=resolve(location||current||{});sync(target);busy(true);status('Opening chapter…');try{const data=await api('/api/reader/chapter',{version:target.version,book:target.book,chapter:target.chapter});if(token!==request)return false;if(!Array.isArray(data.rows))throw Error('The reader returned an invalid chapter.');if(window.ReaderAnnotations&&!window.ReaderAnnotations.beforeNavigate()){if(current)sync(current);status('Your note has unsaved edits. The previous chapter remains below.',true);return false;}if(window.ReaderAnnotations&&!window.ReaderAnnotations.setChapter(data)){if(current)sync(current);status('Your note has unsaved edits. The previous chapter remains below.',true);return false;}window.Investigation?.close(false);chapterData=data;current={view:'reader',version:data.version,book:typeof data.book==='string'?data.book:data.book.id,chapter:Number(data.chapter)};sync(current);render(data);status(notice);try{await onChange({...current});}catch(_){status('Chapter opened, but the reading position could not be saved.',true);}return true;}catch(e){if(token!==request)return false;if(current)sync(current);status(e.message+(current?' Your previous chapter remains below.':''),true);return false;}finally{if(token===request)busy(false);}}

 async function move(direction){const next=chapterData?.[direction];if(!next)return false;const generation=request+1,opened=await open({version:current.version,book:typeof next.book==='string'?next.book:next.book.id,chapter:next.chapter});if(opened&&generation===request)$('reader-reference').scrollIntoView({block:'start',behavior:'auto'});return opened;}

 return {init,open,getMetadata:()=>meta,getReturnPosition,restorePosition,cancel:()=>{window.Investigation?.close(false);window.MobileReader?.cancel();closePopup();window.ReaderDesk?.close(false);request++;if(mounted)busy(false);},getCurrent:()=>current?{...current}:null};

})();

