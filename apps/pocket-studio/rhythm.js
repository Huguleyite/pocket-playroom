/* Pocket Studio rhythm editor. Versioned persistence; legacy source retained. */
(() => {
  const C=PocketRhythmCore,KEY='chordially-rhythm-editor-v1',BACKUP='chordially-rhythm-source-v1';
  let doc,storageFailed=false;
  let original=null,saved=null;
  try {
    original=localStorage.getItem(STORE);saved=localStorage.getItem(KEY);
    if(saved){const value=JSON.parse(saved);if(!C.valid(value)||value.signature!==C.signature())throw new Error('Saved chords changed outside the rhythm editor.');doc=value;}
    else if(original){
      if(!localStorage.getItem(BACKUP))localStorage.setItem(BACKUP,original);
      doc=C.migrate(true);
    }else{
      S.chords=[mk([57,60,64,67,71],1,{r:9,q:'m9'}),mk([50,53,57,60,64],1,{r:2,q:'m9'}),mk([57,60,64,67,71],1,{r:9,q:'m9'}),mk([53,57,60,64,67],1,{r:5,q:'maj9'})];S.cur=0;S.key=9;S.mode='minor';spellForKey();doc=C.fresh();
    }
    if(doc.version===1&&doc.mode==='rhythm'){
      if(!localStorage.getItem('chordially-rhythm-before-flex-v2'))localStorage.setItem('chordially-rhythm-before-flex-v2',JSON.stringify(doc));
      doc=C.upgrade(doc);
    }
    localStorage.setItem(KEY,JSON.stringify(doc));
  }catch(error){storageFailed=true;doc={version:1,mode:'legacy',historical:true,lengthSteps:S.chords.reduce((n,c)=>n+Math.round(c.bars*16),0),signature:C.signature(),references:C.clone(S.chords),reason:'Legacy playback preserved. Rhythm save could not be loaded safely; keep this page and its saved data.'};}
  function state(){doc=C.reconcile(doc);if(typeof bars!=='undefined')bars=doc.bars||[];return doc;}
  function backupBeforeConversion(){try{if(storageFailed)throw Error('Recovery unavailable');if(!localStorage.getItem('chordially-rhythm-before-flex-v2'))localStorage.setItem('chordially-rhythm-before-flex-v2',JSON.stringify(doc));return true;}catch{const message='A recovery copy could not be saved. Export a project file before converting this loop.';if(doc.mode==='legacy')$('legacy').textContent=message;else say(message);return false;}}
  function flush(){
    if(storageFailed){dispatchEvent(new CustomEvent('chordially:saved',{detail:{source:'rhythm',ok:false}}));return false;}
    try{localStorage.setItem(KEY,JSON.stringify(state()));dispatchEvent(new CustomEvent('chordially:saved',{detail:{source:'rhythm',ok:true}}));return true;}
    catch(error){dispatchEvent(new CustomEvent('chordially:saved',{detail:{source:'rhythm',ok:false}}));return false;}
  }
  function targetChord(step){const slots=C.positions(),total=slots.reduce((n,s)=>n+s.len,0)||16;return slots.find(s=>step%total>=s.at&&step%total<s.at+s.len)?.index??S.cur;}
  function chordHits(start,len,rowBar,extra={}){
    const result=[],slots=C.positions(),total=slots.reduce((n,s)=>n+s.len,0)||16;let step=start;
    while(step<start+len){const at=(rowBar*16+step)%total,slot=slots.find(s=>at>=s.at&&at<s.at+s.len),length=Math.min(start+len-step,slot?slot.at+slot.len-at:16-step);result.push(C.hit(step,length,slot?.index??S.cur,extra));step+=length;}
    return result;
  }
  function breakTie(h){if(h.tieId){const id=h.tieId;doc.bars=bars=bars.map(list=>list.filter(item=>item===h||item.tieId!==id));delete h.tieId;delete h.continuation;h.holdToNext=false;say('This held chord now ends in the selected bar. Hold to next can extend it again.');}delete h.legacy;}
  function changed(){doc.edited=true;doc.signature=C.signature();doc.references=C.clone(S.chords);save();render();}
  let bar=0,selected=0,gesture=null,bars=doc.bars||[];
  const section=document.createElement('section');section.className='c';section.id='rhythm-preview';
  section.innerHTML=`<div id="rhythm-head"><h2 class="h">Rhythm</h2><div id="rhythm-pager"><button type="button" id="rhythm-prev" aria-label="Previous bar">‹</button><span id="rhythm-bar"></span><button type="button" id="rhythm-next" aria-label="Next bar">›</button></div></div><p id="rhythm-legacy" class="rhythm-note" hidden></p><div id="rhythm-content"><div class="rhythm-count" id="rhythm-count"></div><div id="rhythm-lanes"></div><div id="rhythm-overview" role="group" aria-label="Four-bar overview"></div><p class="rhythm-note">Tap to place or select. Drag a hit to move it; drag its edge to resize.</p><div id="rhythm-editor"><div id="rhythm-selected"></div><div class="rhythm-exact"><label>Start <span class="rhythm-stepper"><button id="rhythm-start-down" type="button" aria-label="Earlier start">−</button><output id="rhythm-start"></output><button id="rhythm-start-up" type="button" aria-label="Later start">+</button></span></label><label>Length <span class="rhythm-stepper"><button id="rhythm-length-down" type="button" aria-label="Shorter hit">−</button><output id="rhythm-length"></output><button id="rhythm-length-up" type="button" aria-label="Longer hit">+</button></span></label></div><div class="rhythm-actions" id="rhythm-styles"></div><div class="rhythm-checks"><label><input type="checkbox" id="rhythm-hold"> Hold to next hit</label><label><input type="checkbox" id="rhythm-ghost"> Ghost</label></div><div class="rhythm-actions"><button id="rhythm-delete" type="button">Delete hit</button><button id="rhythm-copy" type="button">Copy rhythm to all bars</button><button id="rhythm-starting" type="button" aria-expanded="false">Starting rhythms</button><button id="rhythm-feel" type="button" disabled title="Progression auditions are outside this rhythm preview">Audition feel</button></div><div id="rhythm-feels" hidden><button type="button" id="rhythm-hold-preset">Hold</button><button type="button" id="rhythm-stabs-preset">Syncopated hits</button></div><div id="rhythm-status" role="status"></div></div></div>`;
  document.getElementById('chord-section').after(section);
  const $=id=>document.getElementById('rhythm-'+id),hit=()=>bars[bar][selected];
  const legacyStyles=document.createElement('div');legacyStyles.id='rhythm-legacy-styles';legacyStyles.hidden=true;$('legacy').after(legacyStyles);
  function drawLegacyStyles(){
    legacyStyles.replaceChildren();
    const hint=document.createElement('p');hint.className='rhythm-note';hint.textContent='Choose Block, Arp or Strum for each chord across the full loop. Original uses your existing sound settings. Timing stays unchanged.';legacyStyles.append(hint);
    const enable=document.createElement('button');enable.type='button';enable.textContent='Enable full rhythm editing';enable.onclick=()=>{if(!backupBeforeConversion())return;pocketStudio.checkpoint();stopPlay();doc=C.fromLegacy(doc);bars=doc.bars;render();save();};legacyStyles.append(enable);
    let at=0;
    S.chords.forEach((c,index)=>{
      const row=document.createElement('div');row.className='legacy-style-row';
      const label=document.createElement('span');label.className='legacy-style-label';
      label.textContent=`${chordLabel(c)} · ${Number.isInteger(at)?'bar '+(at+1):'slot '+(index+1)}`;at+=c.notes.length?c.bars:0;
      const controls=document.createElement('div');controls.className='rhythm-actions';controls.setAttribute('role','group');controls.setAttribute('aria-label',`Chord ${index+1} playback style`);
      for(const [value,text] of [['','Original'],['block','Block'],['arp','Arp'],['strum','Strum']]){
        const button=document.createElement('button');button.type='button';button.textContent=text;button.disabled=!c.notes.length;button.dataset.legacyStyle=value||'original';button.dataset.chordIndex=index;
        button.setAttribute('aria-pressed',(c.playStyle||'')===value);button.classList.toggle('on',(c.playStyle||'')===value);
        button.onclick=()=>{pocketStudio.checkpoint();stopPlay();S.cur=index;preview=null;if(value)c.playStyle=value;else delete c.playStyle;render();save();legacyStyles.querySelector(`[data-chord-index="${index}"][data-legacy-style="${value||'original'}"]`)?.focus({preventScroll:true});};
        controls.append(button);
      }
      row.append(label,controls);legacyStyles.append(row);
    });
  }
  function say(text){$('status').textContent=text;}
  function selectBar(index){state();if(!bars.length)return;bar=(index+bars.length)%bars.length;selected=0;S.cur=bars[bar][0]?.chordIndex??Math.min(bar,S.chords.length-1);preview=null;render();save();draw();}
  function cells(track){for(let i=0;i<16;i++){const cell=document.createElement('span');cell.className='rhythm-cell'+(i%4===0?' quarter':'');track.append(cell);}}
  function position(node,start,len){node.style.left=`calc(${start/16*100}% + 1px)`;node.style.width=`calc(${len/16*100}% - 2px)`;}
  function edit(mutator,split=false){if(!hit())return;let h=hit();if(h.continuation){const id=h.tieId;bar=bars.findIndex(list=>list.some(n=>n.tieId===id&&!n.continuation));selected=bars[bar].findIndex(n=>n.tieId===id&&!n.continuation);h=hit();}if(split)breakTie(h);const style=h.style;mutator(h);if(h.tieId){for(const list of bars)for(const other of list)if(other.tieId===h.tieId){other.ghost=h.ghost;other.style=h.style;if(style!==h.style)delete other.legacy;}if(!h.holdToNext)breakTie(h);}if(style!==h.style)delete h.legacy;changed();}
  function limits(h){const list=bars[bar];const prior=list[selected-1],next=list[selected+1];return {min:prior?prior.start+prior.len:0,max:next?next.start:16};}
  function changeStart(delta){edit(h=>{const bounds=limits(h);h.start=Math.max(bounds.min,Math.min(bounds.max-h.len,h.start+delta));},true);}
  function changeLength(delta){edit(h=>{h.len=Math.max(1,Math.min(limits(h).max-h.start,h.len+delta));},true);}
  function dragPlacement(g,x){
    const delta=Math.round((x-g.x)/g.box.width*16);
    if(g.resize){const next=bars[g.bar][g.index+1];return {start:g.start,len:Math.max(1,Math.min((next?next.start:16)-g.start,g.len+delta))};}
    const desired=Math.max(0,Math.min(16-g.len,g.start+delta)),allowed=[];
    for(let start=0;start+g.len<=16;start++)if(bars[g.bar].every((h,i)=>i===g.index||start+g.len<=h.start||start>=h.start+h.len))allowed.push(start);
    allowed.sort((a,b)=>Math.abs(a-desired)-Math.abs(b-desired)||Math.abs(a-g.start)-Math.abs(b-g.start));
    return {start:allowed[0]??g.start,len:g.len};
  }
  function cancelGesture(){
    const g=gesture;gesture=null;if(!g)return;
    if(g.block?.isConnected){position(g.block,g.start,g.len);g.block.classList.remove('rhythm-dragging');}
    try{if(g.track.hasPointerCapture(g.pointer))g.track.releasePointerCapture(g.pointer);}catch(error){}
  }
  function draw(){
    if(gesture?.dragging)return;
    state();$('legacy').hidden=doc.mode!=='legacy';$('content').hidden=doc.mode==='legacy';document.body.classList.toggle('rhythm-native',doc.mode==='rhythm');
    section.querySelector('h2').textContent=doc.mode==='legacy'?'Legacy loop':'Rhythm';$('prev').disabled=$('next').disabled=doc.mode==='legacy';
    legacyStyles.hidden=doc.mode!=='legacy';
    if(doc.mode==='legacy'){$('legacy').textContent=doc.reason||'Legacy loop: original length and playback preserved.';$('bar').textContent=(doc.lengthSteps/16)+' bars';drawLegacyStyles();return;}
    bar=Math.max(0,Math.min(bar,bars.length-1));selected=Math.min(selected,bars[bar].length-1);
    $('bar').textContent=bars.length+' bars';$('count').innerHTML='<span></span>'+Array.from({length:16},(_,i)=>'<span>'+(i%4===0?i/4+1:['','e','&','a'][i%4])+'</span>').join('');
    $('lanes').replaceChildren();
    for(let rowBar=0;rowBar<bars.length;rowBar++){const name='Bar '+(rowBar+1),type='chord';
      const row=document.createElement('div');row.className='rhythm-row'+(rowBar===bar?' selected-bar':'');row.dataset.rhythmBar=rowBar;const label=document.createElement('span');label.className='rhythm-label';label.textContent=name;row.append(label);
      const track=document.createElement('div');track.className='rhythm-track';track.setAttribute('aria-label',name+' 16-step timeline');cells(track);
      if(type==='chord'){
        track.id=rowBar===bar?'rhythm-chord-track':'rhythm-bar-track-'+rowBar;track.dataset.rhythmBar=rowBar;
        bars[rowBar].forEach((h,i)=>{const block=document.createElement('span');block.className='rhythm-hit'+(h.ghost?' ghost':'')+(h.holdToNext?' held':'')+(rowBar===bar&&i===selected?' selected':'');block.dataset.hit=i;block.tabIndex=0;block.setAttribute('role','button');block.setAttribute('aria-label','Select hit '+(i+1)+', start '+(h.start+1)+', length '+h.len);block.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();bar=rowBar;selected=i;S.cur=h.chordIndex;render();save();$('chord-track').querySelector(`[data-hit="${i}"]`)?.focus({preventScroll:true});}};block.textContent=h.style==='block'?chordLabel(S.chords[h.chordIndex]):h.style==='arp'?'Arp':'Strum';position(block,h.start,h.len);const resize=document.createElement('span');resize.className='rhythm-resize';resize.dataset.resize=i;block.append(resize);track.append(block);});
        track.onpointerdown=e=>{
          if(e.button!==0)return;cancelGesture();const block=e.target.closest('[data-hit]'),index=block?+block.dataset.hit:null,h=index===null?null:bars[rowBar][index];
          gesture={bar:rowBar,x:e.clientX,y:e.clientY,index,box:track.getBoundingClientRect(),block,track,pointer:e.pointerId,resize:!!e.target.closest('[data-resize]'),start:h?.start,len:h?.len,dragging:false};
        };
        track.onpointermove=e=>{
          if(!gesture||gesture.pointer!==e.pointerId)return;const g=gesture,dx=e.clientX-g.x,dy=e.clientY-g.y;
          if(!g.dragging&&Math.abs(dy)>8&&Math.abs(dy)>Math.abs(dx)){cancelGesture();return;}
          if(g.index===null||(!g.dragging&&Math.abs(dx)<=8))return;
          g.dragging=true;e.preventDefault();try{track.setPointerCapture(e.pointerId);}catch(error){}
          const next=dragPlacement(g,e.clientX);position(g.block,next.start,next.len);g.block.classList.add('rhythm-dragging');
        };
        track.onpointercancel=cancelGesture;
        track.onlostpointercapture=e=>{if(e.target===track&&gesture?.pointer===e.pointerId)cancelGesture();};
        track.onpointerup=e=>{
          if(!gesture||gesture.pointer!==e.pointerId)return;const g=gesture,dx=e.clientX-g.x,dy=e.clientY-g.y;cancelGesture();
          if(Math.abs(dy)>8&&Math.abs(dy)>Math.abs(dx))return;
          const step=Math.max(0,Math.min(15,Math.floor((e.clientX-g.box.left)/g.box.width*16)));
          bar=g.bar;let edited=false;
          if(g.index!==null){selected=g.index;S.cur=hit().chordIndex;if(hit().continuation){const id=hit().tieId;bar=bars.findIndex(list=>list.some(h=>h.tieId===id&&!h.continuation));selected=bars[bar].findIndex(h=>h.tieId===id&&!h.continuation);draw();say('Editing the start of this held chord.');return;}if(Math.abs(dx)>8){const h=hit(),next=dragPlacement(g,e.clientX);if(next.start!==h.start||next.len!==h.len){breakTie(h);h.start=next.start;h.len=next.len;bars[bar].sort((a,b)=>a.start-b.start);selected=bars[bar].indexOf(h);edited=true;}else say(g.resize?'No room to resize this hit.':'No free span fits this hit. Shorten it or move a neighboring hit.');}}
          else if(Math.abs(dx)<8&&Math.abs(dy)<8){const existing=bars[bar].findIndex(h=>step>=h.start&&step<h.start+h.len);if(existing>=0)selected=existing;else{const next=bars[bar].find(h=>h.start>step);const added=C.hit(step,Math.min(2,(next?next.start:16)-step),targetChord(bar*16+step));bars[bar].push(added);bars[bar].sort((a,b)=>a.start-b.start);selected=bars[bar].indexOf(added);S.cur=added.chordIndex;}}
          if(g.index===null||edited)changed();else{render();save();}
        };
      }
      row.append(track);$('lanes').append(row);
    }
    $('overview').replaceChildren();bars.forEach((list,i)=>{const button=document.createElement('button');button.type='button';button.classList.toggle('on',i===bar);button.setAttribute('aria-label','Go to bar '+(i+1));button.textContent='Bar '+(i+1);const mini=document.createElement('div');mini.className='rhythm-mini';list.forEach(h=>{const mark=document.createElement('span');position(mark,h.start,h.len);mini.append(mark);});button.append(mini);button.onclick=()=>selectBar(i);$('overview').append(button);});
    const h=hit();$('selected').textContent=h?'Bar '+(bar+1)+' · '+chordLabel(S.chords[h.chordIndex])+' · steps '+(h.start+1)+'–'+(h.start+h.len)+' (hit length; chord duration is set above)':'Tap an empty step to add a hit';
    $('start').value=h?h.start+1:'—';$('length').value=h?h.len:'—';$('hold').checked=!!h?.holdToNext;$('ghost').checked=!!h?.ghost;
    for(const id of ['start-down','start-up','length-down','length-up','hold','ghost','delete'])$(id).disabled=!h;
    $('styles').replaceChildren();for(const style of ['block','arp','strum']){const button=document.createElement('button');button.type='button';button.textContent=style[0].toUpperCase()+style.slice(1);button.classList.toggle('on',h?.style===style);button.disabled=!h;button.onclick=()=>edit(h=>h.style=style);$('styles').append(button);}
  }
  $('prev').onclick=()=>selectBar(bar-1);$('next').onclick=()=>selectBar(bar+1);
  $('start-down').onclick=()=>changeStart(-1);$('start-up').onclick=()=>changeStart(1);$('length-down').onclick=()=>changeLength(-1);$('length-up').onclick=()=>changeLength(1);
  $('hold').onchange=e=>edit(h=>h.holdToNext=e.target.checked);$('ghost').onchange=e=>edit(h=>h.ghost=e.target.checked);
  $('delete').onclick=()=>{if(!hit())return;breakTie(hit());bars[bar].splice(selected,1);selected=Math.min(selected,bars[bar].length-1);changed();};
  $('copy').onclick=()=>{const template=C.clone(bars[bar]);for(let i=0;i<bars.length;i++)bars[i]=template.flatMap(h=>chordHits(h.start,h.len,i,{ghost:h.ghost,style:h.style,holdToNext:h.holdToNext}));changed();say('Rhythm copied. Chord changes follow their durations.');};
  $('starting').onclick=()=>{$('feels').hidden=!$('feels').hidden;$('starting').setAttribute('aria-expanded',!$('feels').hidden);};
  function preparePreset(){for(const h of [...bars[bar]])if(h.tieId){const root=bars.flat().find(n=>n.tieId===h.tieId&&!n.continuation);if(root)breakTie(root);}}
  $('hold-preset').onclick=()=>{preparePreset();bars[bar]=chordHits(0,16,bar);selected=0;changed();say('Hold starting rhythm loaded. Chord changes follow their durations.');};
  $('stabs-preset').onclick=()=>{preparePreset();bars[bar]=[[0,2],[3,2],[6,2],[10,3]].flatMap(([start,len])=>chordHits(start,len,bar));selected=0;changed();say('Syncopated starting rhythm loaded.');};
  addEventListener('chordially:selection',e=>{state();if(!bars.length)return;const found=bars.findIndex(list=>list.some(h=>h.chordIndex===e.detail.index));bar=found>=0?found:Math.min(e.detail.index,bars.length-1);selected=bars[bar].findIndex(h=>h.chordIndex===e.detail.index);draw();});
  const oldRender=render;render=()=>{oldRender();draw();};
  window.pocketRhythm={beforeStructureChange:()=>{state();pocketStudio.checkpoint();return true;},structureChanged:(prior,mapping)=>{doc=prior.mode==='legacy'?C.reconcile(prior):C.reflow(C.upgrade(prior),mapping);bars=doc.bars||[];},setDuration:(index,duration)=>{if(!LENGTHS.includes(duration))return;pocketStudio.checkpoint();stopPlay();const prior=state();if(prior.mode==='legacy'){if(!backupBeforeConversion())return;doc=C.fromLegacy(prior);}S.chords[index].bars=duration;doc=C.reflow(doc);bars=doc.bars;render();save();},active:()=>state().mode==='rhythm',buildLoop:()=>C.build(state()),snapshot:()=>C.clone(state()),restoreSnapshot:next=>{if(next&&C.valid(next)){doc=C.upgrade(next);bars=doc.bars||[];bar=0;selected=0;draw();}},flush,inspect:()=>({...C.clone(state()),bar,selected,storageFailed}),chordLimit:()=>8,paint:beat=>{
    if(doc.mode!=='rhythm')return;const relative=beat===null?-1:((beat*4%doc.lengthSteps)+doc.lengthSteps)%doc.lengthSteps,playing=Math.floor(relative/16);
    for(const track of document.querySelectorAll('#rhythm-preview .rhythm-track')){let line=track.querySelector('.rhythm-playhead');if(!line){line=document.createElement('span');line.className='rhythm-playhead';track.append(line);}line.hidden=playing!==+track.dataset.rhythmBar||relative<0;line.style.left=(relative%16/16*100)+'%';}
    for(const row of $('lanes').children)row.classList.toggle('rhythm-playing',+row.dataset.rhythmBar===playing&&relative>=0);
    [...$('overview').children].forEach((button,i)=>button.classList.toggle('rhythm-playing',i===playing&&relative>=0));
  }};
  beatmaker.ready.then(draw);
  draw();render();if(!original&&!storageFailed)writeState();else flush();pocketStudio.resetHistory();
})();
