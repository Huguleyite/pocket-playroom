/* Pocket Studio chord selection and details. Existing music and persistence stay intact. */
(() => {
  'use strict';
  const $=id=>document.getElementById(id),section=$('chord-section');
  const sheet=document.createElement('dialog');sheet.id='phase2-sheet';sheet.setAttribute('aria-labelledby','phase2-title');
  sheet.innerHTML='<div class="phase2-sheet-head"><h2 id="phase2-title">Edit chord</h2><button id="phase2-close" type="button">Done</button></div><div id="phase2-tabs" role="group" aria-label="Chord details"></div>';
  document.body.append(sheet);
  const chord=document.createElement('div');chord.id='detail-chord';
  for(const child of [...section.children])if(!child.classList.contains('layout-controls'))chord.append(child);
  // Root workspace sections stay in place so saved order, locking and drag handles survive.
  const panels={Chord:chord};
  for(const [name,id]of [['Keyboard','kbcard'],['Sound','sounds-section'],['Arp','arp-section']]){
    const root=$(id),panel=document.createElement('div');panel.id='detail-'+name.toLowerCase();
    for(const child of [...root.children])if(!child.classList.contains('layout-controls'))panel.append(child);
    root.classList.add('phase2-launcher');
    const button=document.createElement('button');button.type='button';button.textContent='Open '+name.toLowerCase();button.onclick=()=>show(name);root.append(button);
    panels[name]=panel;
  }
  const keyboardLabel=chord.querySelector('#keyboard-toggle').closest('label');
  panels.Keyboard.prepend(keyboardLabel);
  // Reuse the live controls in a roomy toolbar and responsive two-column workspace.
  const toolbar=document.createElement('div');toolbar.className='phase2-chord-toolbar';
  toolbar.append(chord.querySelector('#len').closest('.r'),chord.querySelector('#pick').parentElement,chord.querySelector('#loopmsg'));
  const workspace=document.createElement('div');workspace.className='phase2-chord-workspace';
  workspace.append(chord.querySelector('#chord-editor'),chord.querySelector('#pickwrap'));
  chord.append(toolbar,workspace);
  for(const [name,panel]of Object.entries(panels)){
    sheet.append(panel);panel.hidden=true;
    const button=document.createElement('button');button.type='button';button.textContent=name;
    button.setAttribute('aria-controls',panel.id);button.onclick=()=>show(name);$('phase2-tabs').append(button);
  }
  section.insertAdjacentHTML('beforeend','<h2 class="h">Chords</h2><div id="phase2-cards" role="group" aria-label="Chord loop"></div><div id="phase2-tools"></div><p id="phase2-selection" role="status"></p>');
  let activePanel='Chord',returnFocus=null,playing=-1;
  function show(name='Chord',options={}){
    if(!panels[name])return;
    if(!sheet.open)returnFocus=document.activeElement;
    activePanel=name;
    for(const [key,panel]of Object.entries(panels))panel.hidden=key!==name;
    for(const tab of $('phase2-tabs').children){tab.classList.toggle('on',tab.textContent===name);tab.setAttribute('aria-pressed',tab.textContent===name);}
    $('phase2-title').textContent='Edit '+chordLabel(cur());
    if(!sheet.open)sheet.showModal();
    sheet.scrollTop=0;
    if(options.picker)openPicker(true);
    if(options.voicing)$('chord-voicing').open=true;
    renderChord();
  }
  function inversionLabel(c){
    const home=c.home||c.notes,notes=c.closed||c.notes;
    if(!c.home||notes.join()===home.join())return 'Root';
    const ordered=[...notes].sort((a,b)=>a-b),bass=ordered[0];
    const list=inversions(bass,[...new Set(ordered.slice(1).map(n=>n%12))],home[0]===bass?home.slice(1):null);
    const current=list.findIndex(v=>v.join()===ordered.slice(1).join());
    const root=list.findIndex(v=>v.join()===home.slice(1).join());
    if(current<0||root<0)return 'Voiced';
    const count=(current-root+list.length)%list.length;
    return count===0?'Root':count+(['','st','nd','rd'][count]||'th');
  }
  function moveChord(from,to){
    if(from===to||to<0||to>=S.chords.length)return;
    const rhythm=window.pocketRhythm?.snapshot(),order=S.chords.map((_,i)=>i);
    if(rhythm?.historical){if(!pocketRhythm.beforeStructureChange())return;}else pocketStudio.checkpoint();
    stopPlay();preview=null;
    order.splice(to,0,order.splice(from,1)[0]);
    S.chords=order.map(i=>S.chords[i]);S.cur=to;
    if(rhythm){
      let next;
      if(rhythm.mode==='rhythm'){next=PocketRhythmCore.reflow(PocketRhythmCore.upgrade(rhythm),order);}
      else{next=PocketRhythmCore.migrate(true);if(rhythm.edited){next.previousRhythm=structuredClone(rhythm);delete next.previousRhythm.previousRhythm;}}
      pocketRhythm.restoreSnapshot(next);
    }
    render();save();pocketRhythm?.flush();
    $('phase2-cards').querySelector(`[data-chord-select="${to}"]`)?.focus({preventScroll:true});
  }
  function select(index,focus=false){
    S.cur=index;preview=null;$('pvmsg').textContent='';$('loopmsg').textContent='';
    if(!play&&S.chords[index].notes.length)audition(S.chords[index]);
    render();save();
    dispatchEvent(new CustomEvent('chordially:selection',{detail:{index}}));
    if(focus)$('phase2-cards').querySelector(`[data-chord-select="${index}"]`)?.focus({preventScroll:true});
  }
  function draw(){
    const root=$('phase2-cards');root.replaceChildren();let bars=0;
    S.chords.forEach((c,i)=>{
      const card=document.createElement('div');card.className='phase2-card'+(i===S.cur?' selected':'');card.classList.toggle('playing',i===playing);card.dataset.chordCard=i;
      const button=document.createElement('button');button.type='button';button.dataset.chordSelect=i;
      button.setAttribute('aria-label','Select chord '+(i+1)+': '+chordLabel(c));button.setAttribute('aria-pressed',i===S.cur);
      const name=document.createElement('strong');name.textContent=chordLabel(c);
      const label=document.createElement('small');label.textContent='bar '+(Math.floor(bars)+1)+(Number.isInteger(bars)?'':' · beat '+(1+(bars%1)*4));
      button.append(name,label);button.onclick=()=>select(i,true);
      button.onkeydown=e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();select((i+(e.key==='ArrowLeft'?-1:1)+S.chords.length)%S.chords.length,true);}};
      card.append(button);
      const handle=document.createElement('button');handle.type='button';handle.className='phase2-move-handle';handle.textContent='⠿ Move';handle.setAttribute('aria-label','Drag chord '+(i+1)+' to reorder');
      let drag=null,moved=false;
      handle.onpointerdown=e=>{if(e.button!==0)return;drag={id:e.pointerId,x:e.clientX,y:e.clientY};moved=false;};
      handle.onpointermove=e=>{if(!drag||e.pointerId!==drag.id)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(!moved&&Math.abs(dy)>8&&Math.abs(dy)>Math.abs(dx)){drag=null;return;}if(Math.abs(dx)>8){moved=true;e.preventDefault();handle.setPointerCapture(e.pointerId);card.classList.add('phase2-moving');}};
      handle.onpointerup=e=>{if(!drag)return;drag=null;card.classList.remove('phase2-moving');if(!moved)return;const cards=[...root.children];let target=0,distance=Infinity;cards.forEach((c,index)=>{const r=c.getBoundingClientRect(),d=Math.abs(e.clientX-r.left-r.width/2);if(d<distance){target=index;distance=d;}});moveChord(i,target);};
      handle.onpointercancel=()=>{drag=null;moved=false;card.classList.remove('phase2-moving');};
      handle.onclick=()=>{if(!moved)select(i,true);moved=false;};
      handle.onkeydown=e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();moveChord(i,i+(e.key==='ArrowLeft'?-1:1));}};
      card.append(handle);const row=document.createElement('div');row.className='phase2-inversion';
      for(const direction of [-1,1]){
        const arrow=document.createElement('button');arrow.type='button';arrow.textContent=direction<0?'‹':'›';arrow.dataset.chordInversion=i+':'+direction;
        arrow.setAttribute('aria-label','Chord '+(i+1)+' inversion '+(direction<0?'down':'up'));arrow.disabled=c.notes.length<3;
        arrow.onclick=()=>{S.cur=i;preview=null;reshape(direction<0?'down':'up');render();root.querySelector(`[data-chord-inversion="${i}:${direction}"]`)?.focus({preventScroll:true});};
        row.append(arrow);if(direction<0){const text=document.createElement('span');text.textContent=inversionLabel(c);text.title='Upper-voice inversion; the existing bass voicing is retained.';row.append(text);}
      }
      card.append(row);
      const duration=document.createElement('label');duration.className='phase2-duration';duration.textContent='Duration';
      const length=document.createElement('select');length.setAttribute('aria-label','Chord '+(i+1)+' duration');length.dataset.chordDuration=i;
      for(const value of LENGTHS){const option=document.createElement('option');option.value=value;option.textContent=value===.5?'½ bar · half note':barText(value);length.append(option);}length.value=c.bars;
      length.onchange=()=>{pocketRhythm.setDuration(i,+length.value);root.querySelector(`[data-chord-duration="${i}"]`)?.focus({preventScroll:true});};duration.append(length);card.append(duration);
      root.append(card);bars+=c.bars;
    });
    $('phase2-selection').textContent='Selected: '+chordLabel(cur())+' · chord '+(S.cur+1)+' of '+S.chords.length+' · '+bars+' bars in progression';
    $('phase2-title').textContent='Edit '+chordLabel(cur());
    $('phase2-add').disabled=S.chords.length>=(window.pocketRhythm?.chordLimit()||8);
    $('phase2-replace').disabled=false;
    $('phase2-left').disabled=S.cur===0;$('phase2-right').disabled=S.cur===S.chords.length-1;
  }
  const originalRender=render;
  render=()=>{originalRender();draw();};
  const actions=[['Add chord','phase2-add',()=>{if(S.chords.length>=8)return;pocketStudio.checkpoint();stopPlay();S.chords.push(mk([],1));S.cur=S.chords.length-1;preview=null;render();save();show('Chord',{picker:true});}],['Replace','phase2-replace',()=>show('Chord',{picker:true})],['Remove','phase2-remove',()=>{preview=null;$('del').click();}],['Undo','phase2-undo',()=>$('studio-undo').click()],['Open voicing','phase2-voicing',()=>show('Chord',{voicing:true})],['Sound','phase2-sound',()=>show('Sound')],['Arp','phase2-arp',()=>show('Arp')]];
  for(const [label,id,action]of actions){const button=document.createElement('button');button.type='button';button.id=id;button.textContent=label;button.onclick=action;$('phase2-tools').append(button);}
  for(const [label,id,delta]of [['Move ←','phase2-left',-1],['Move →','phase2-right',1]]){const button=document.createElement('button');button.type='button';button.id=id;button.textContent=label;button.setAttribute('aria-label',delta<0?'Move selected chord left':'Move selected chord right');button.onclick=()=>moveChord(S.cur,S.cur+delta);$('phase2-tools').append(button);}
  $('phase2-undo').disabled=$('studio-undo').disabled;
  $('phase2-close').onclick=()=>sheet.close();
  sheet.addEventListener('close',()=>{if(play?.testLoop)stopPlay();if(picking||preview)openPicker(false);returnFocus?.isConnected&&returnFocus.focus({preventScroll:true});});
  window.pocketChords={open:show,move:moveChord,close:()=>{if(sheet.open)sheet.close();},paint:index=>{playing=index;for(const card of $('phase2-cards').children)card.classList.toggle('playing',+card.dataset.chordCard===index);},inspect:()=>({open:sheet.open,panel:activePanel,selected:S.cur,count:S.chords.length})};
  draw();
})();
