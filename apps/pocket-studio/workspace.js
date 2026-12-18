// Workspace preferences are separate from saved music and beat project files.
(() => {
  'use strict';
  const key='chordially-workspace-v1', root=document.getElementById('workspace');
  const definitions=[['chord-section','Chord loop'],['kbcard','Keyboard'],['beatmaker','Beat'],['arp-section','Arpeggiator'],['sounds-section','Sounds'],['export-section','Export']];
  const sections=definitions.map(([id])=>document.getElementById(id));
  const lock=document.getElementById('layout-lock'), status=document.getElementById('layout-status');
  let prefs={order:definitions.map(([id])=>id),keyboard:true,locked:true},drag=null;
  try {
    const saved=JSON.parse(localStorage.getItem(key));
    if(saved){const ids=definitions.map(([id])=>id);prefs={order:[...new Set([...(Array.isArray(saved.order)?saved.order:[]).filter(id=>ids.includes(id)),...ids])],keyboard:saved.keyboard!==false,locked:saved.locked!==false};}
  } catch(e) {}
  function save(){
    prefs.order=[...root.childNodes].map(e=>sections.includes(e)?e.id:e.workspaceSectionId&&document.getElementById(e.workspaceSectionId)?.parentElement!==root?e.workspaceSectionId:null).filter(id=>definitions.some(([known])=>known===id));
    try{localStorage.setItem(key,JSON.stringify(prefs));}catch(e){status.textContent='Layout cannot be saved in this browser.';}
  }
  function paint(){
    root.classList.toggle('workspace-locked',prefs.locked);
    lock.textContent=prefs.locked?'Layout locked':'Lock layout';lock.setAttribute('aria-pressed',prefs.locked);
    document.getElementById('keyboard-toggle').checked=prefs.keyboard;
    document.getElementById('keyboard-body').hidden=!prefs.keyboard;
    document.getElementById('kbcard').classList.toggle('keyboard-collapsed',!prefs.keyboard);
    document.getElementById('keyboard-heading').textContent=prefs.keyboard?'Keyboard':'Keyboard hidden';
    const toggle=document.getElementById('keyboard-section-toggle');
    toggle.textContent=prefs.keyboard?'Hide keyboard':'Show keyboard';toggle.setAttribute('aria-expanded',prefs.keyboard);
    const visible=[...root.children].filter(e=>sections.includes(e));
    visible.forEach((section,i)=>{
      const up=section.querySelector('.layout-up'),down=section.querySelector('.layout-down');
      up.disabled=i===0;down.disabled=i===visible.length-1;
    });
  }
  function move(section,direction){
    if(prefs.locked)return;
    const ordered=[...root.children].filter(e=>sections.includes(e)),i=ordered.indexOf(section),other=ordered[i+direction];
    if(!other)return;
    if(direction<0)root.insertBefore(section,other);else other.after(section);
    save();paint();status.textContent='Section moved. Lock the layout when finished.';
  }
  function cancelDrag(){
    if(!drag)return;
    for(const id of drag.order)root.appendChild(document.getElementById(id));
    drag.section.classList.remove('layout-dragging');drag=null;paint();
  }
  for(const [id,name] of definitions){
    const section=document.getElementById(id),controls=document.createElement('div');controls.className='layout-controls';
    const handle=document.createElement('button');handle.type='button';handle.className='layout-handle';handle.textContent='⠿ '+name;handle.setAttribute('aria-label','Drag '+name+' section');
    handle.addEventListener('pointerdown',e=>{
      if(prefs.locked||e.button!==0)return;
      drag={section,pointer:e.pointerId,startY:e.clientY,started:false,order:[...root.children].filter(n=>sections.includes(n)).map(n=>n.id)};
      e.preventDefault();
    });
    const up=document.createElement('button'),down=document.createElement('button');
    up.type=down.type='button';up.className='layout-up';down.className='layout-down';
    up.textContent='Move up';down.textContent='Move down';
    up.setAttribute('aria-label','Move '+name+' section up');down.setAttribute('aria-label','Move '+name+' section down');
    up.onclick=()=>move(section,-1);down.onclick=()=>move(section,1);
    controls.append(handle,up,down);section.prepend(controls);
  }
  document.addEventListener('pointermove',e=>{
    if(!drag||e.pointerId!==drag.pointer||prefs.locked)return;
    if(!drag.started&&Math.abs(e.clientY-drag.startY)<8)return;
    drag.started=true;drag.section.classList.add('layout-dragging');e.preventDefault();
    const other=[...root.children].filter(n=>sections.includes(n)&&n!==drag.section).find(n=>{const r=n.getBoundingClientRect();return e.clientY<r.top+r.height/2;});
    if(other)root.insertBefore(drag.section,other);else root.appendChild(drag.section);
    if(e.clientY<70)window.scrollBy(0,-18);else if(e.clientY>innerHeight-70)window.scrollBy(0,18);
  },{passive:false});
  document.addEventListener('pointerup',e=>{
    if(!drag||e.pointerId!==drag.pointer)return;
    const moved=drag.started;drag.section.classList.remove('layout-dragging');drag=null;
    if(moved){save();paint();status.textContent='Section moved. Lock the layout when finished.';}
  });
  document.addEventListener('pointercancel',cancelDrag);
  addEventListener('blur',cancelDrag);
  document.addEventListener('keydown',e=>{if(e.key==='Escape')cancelDrag();});
  lock.onclick=()=>{dispatchEvent(new Event('chordially:layout-before-change'));cancelDrag();prefs.locked=!prefs.locked;paint();save();status.textContent=prefs.locked?'Layout locked.':'Layout unlocked. Use a section handle or Move up / Move down.';dispatchEvent(new Event('chordially:layout-changed'));};
  document.getElementById('keyboard-toggle').onchange=e=>{prefs.keyboard=e.target.checked;paint();save();};
  document.getElementById('keyboard-section-toggle').onclick=()=>{prefs.keyboard=!prefs.keyboard;paint();save();};
  document.getElementById('restore-default-layout').onclick=()=>{
    dispatchEvent(new Event('chordially:layout-before-change'));
    cancelDrag();for(const section of sections)root.appendChild(section);
    prefs.keyboard=true;prefs.locked=true;paint();save();status.textContent='Default order restored. Keyboard shown. Layout locked.';dispatchEvent(new Event('chordially:layout-changed'));
  };
  for(const id of prefs.order)root.appendChild(document.getElementById(id));
  paint();
})();
