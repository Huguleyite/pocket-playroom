(() => {
  'use strict';
  const key='chordially-appearance-v1',html=document.documentElement,header=document.getElementById('transport-section');
  const wall=document.createElement('div');wall.className='studio-wallpaper';wall.setAttribute('aria-hidden','true');document.body.prepend(wall);
  let state={wallpaper:'acoustic',dim:32,blur:1,keep:true},custom=null,objectUrl=null,db=null;
  try{const s=JSON.parse(localStorage.getItem(key));if(s&&s.keep!==false)state={wallpaper:['acoustic','midnight','slate','custom'].includes(s.wallpaper)?s.wallpaper:'acoustic',dim:Math.min(90,Math.max(0,+s.dim||0)),blur:Math.min(20,Math.max(0,+s.blur||0)),keep:true};}catch(e){}
  const toggle=document.createElement('button');toggle.type='button';toggle.id='appearance-toggle';toggle.textContent='Appearance';toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-controls','appearance-panel');
  const headerActions=document.createElement('div');headerActions.id='studio-header-actions';headerActions.append(toggle);header.querySelector('h1').after(headerActions);
  const panel=document.createElement('section');panel.id='appearance-panel';panel.hidden=true;panel.setAttribute('role','dialog');panel.setAttribute('aria-label','Appearance');
  panel.innerHTML=`<div class="appearance-head"><h2>Appearance</h2><button id="appearance-close" type="button" aria-label="Close Appearance">×</button></div><div>Wallpaper</div><div class="wallpaper-choices"><button type="button" class="wallpaper-choice" data-wallpaper="acoustic" aria-label="Acoustic studio wallpaper" style="background-image:url('assets/studio-acoustic.png')"></button><button type="button" class="wallpaper-choice" data-wallpaper="midnight" aria-label="Midnight ridges wallpaper" style="background-image:repeating-linear-gradient(155deg,#070811 0 10px,#29263c 12px,#090b14 18px)"></button><button type="button" class="wallpaper-choice" data-wallpaper="slate" aria-label="Slate wallpaper" style="background-image:url('assets/panel-grain.svg'),linear-gradient(120deg,#38424b,#080d14)"></button></div><button id="wallpaper-upload" type="button">Upload image</button><input id="wallpaper-file" type="file" accept="image/png,image/jpeg,image/webp,image/avif,image/gif" hidden><label class="appearance-slider"><span>Dim</span><input id="wallpaper-dim" type="range" min="0" max="90" value="32"><output id="wallpaper-dim-value">32%</output></label><label class="appearance-slider"><span>Blur</span><input id="wallpaper-blur" type="range" min="0" max="20" value="1"><output id="wallpaper-blur-value">1 px</output></label><label class="appearance-keep"><input id="wallpaper-keep" type="checkbox" checked> Keep on this device</label><p id="appearance-message" role="status"></p>`;
  const layoutSection=document.createElement('div');layoutSection.className='appearance-layout';
  const layoutTitle=document.createElement('h3');layoutTitle.textContent='Layout';
  layoutSection.append(layoutTitle,document.getElementById('layout-lock'));
  panel.append(layoutSection);
  header.append(panel);
  const $=id=>document.getElementById(id),message=text=>$('appearance-message').textContent=text;
  function paint(){
    wall.dataset.wallpaper=state.wallpaper;
    html.style.setProperty('--wall-dim',state.dim/100);html.style.setProperty('--wall-blur',state.blur+'px');
    if(state.wallpaper==='custom'&&objectUrl)html.style.setProperty('--wall-image',`url("${objectUrl}")`);else html.style.removeProperty('--wall-image');
    $('wallpaper-dim').value=state.dim;$('wallpaper-blur').value=state.blur;$('wallpaper-keep').checked=state.keep;
    $('wallpaper-dim-value').textContent=state.dim+'%';$('wallpaper-blur-value').textContent=state.blur+' px';
    panel.querySelectorAll('[data-wallpaper]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.wallpaper===state.wallpaper));
  }
  function persist(){try{if(state.keep)localStorage.setItem(key,JSON.stringify(state));else localStorage.removeItem(key);}catch(e){message('Appearance cannot be saved in this browser. Your music is unaffected.');}}
  function writeImage(blob){return new Promise((ok,no)=>{if(!db)return no(new Error('Storage unavailable'));const t=db.transaction('images','readwrite');if(blob)t.objectStore('images').put(blob,'custom');else t.objectStore('images').delete('custom');t.oncomplete=ok;t.onerror=t.onabort=()=>no(t.error);});}
  function close(){panel.hidden=true;toggle.setAttribute('aria-expanded','false');}
  toggle.onclick=()=>{panel.hidden=!panel.hidden;toggle.setAttribute('aria-expanded',!panel.hidden);if(!panel.hidden)$('appearance-close').focus({preventScroll:true});};
  $('appearance-close').onclick=()=>{close();toggle.focus({preventScroll:true});};
  document.addEventListener('pointerdown',e=>{if(!panel.hidden&&!panel.contains(e.target)&&!toggle.contains(e.target))close();});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden){close();toggle.focus({preventScroll:true});}});
  panel.querySelectorAll('[data-wallpaper]').forEach(b=>b.onclick=()=>{state.wallpaper=b.dataset.wallpaper;paint();persist();message('');});
  $('wallpaper-dim').oninput=e=>{state.dim=+e.target.value;paint();persist();};
  $('wallpaper-blur').oninput=e=>{state.blur=+e.target.value;paint();persist();};
  $('wallpaper-upload').onclick=()=>$('wallpaper-file').click();
  $('wallpaper-file').onchange=async e=>{
    const file=e.target.files[0];e.target.value='';if(!file)return;
    if(!['image/png','image/jpeg','image/webp','image/avif','image/gif'].includes(file.type)||file.size>15*1024*1024)return message('Choose a PNG, JPG, WebP, AVIF or GIF under 15 MB.');
    const url=URL.createObjectURL(file),image=new Image();image.src=url;
    try{await image.decode();if(!image.naturalWidth)throw new Error('Invalid image');if(objectUrl)URL.revokeObjectURL(objectUrl);objectUrl=url;custom=file;state.wallpaper='custom';paint();persist();
      if(state.keep){try{await ready;await writeImage(file);message('Wallpaper saved on this device.');}catch(err){state.keep=false;$('wallpaper-keep').checked=false;persist();message('Wallpaper is shown for this session; this browser could not save the image.');}}
      else message('Wallpaper is shown for this session only.');
    }catch(err){URL.revokeObjectURL(url);message('That image could not be opened. Try a JPG or PNG.');}
  };
  $('wallpaper-keep').onchange=async e=>{state.keep=e.target.checked;persist();try{await ready;await writeImage(state.keep?custom:null);message(state.keep?'Appearance saved on this device.':'Appearance will reset when this page is reloaded.');}catch(err){message('This browser could not save the wallpaper.');}};
  paint();
  const ready=(async()=>{
    try{db=await new Promise((ok,no)=>{const r=indexedDB.open('chordially-appearance',1);r.onupgradeneeded=()=>r.result.createObjectStore('images');r.onsuccess=()=>ok(r.result);r.onerror=r.onblocked=()=>no(r.error||new Error('Storage blocked'));});
      if(state.wallpaper==='custom'&&state.keep){const blob=await new Promise((ok,no)=>{const t=db.transaction('images'),r=t.objectStore('images').get('custom');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);});if(blob instanceof Blob){custom=blob;objectUrl=URL.createObjectURL(blob);paint();}else{state.wallpaper='acoustic';paint();persist();}}
    }catch(err){message('Wallpaper preferences are available for this session; image storage is unavailable.');}
  })();
  // Present basic instruments horizontally; retain layers/effects behind disclosure.
  const sounds=$('sounds-section'),instruments=document.createElement('div');instruments.id='studio-instruments';
  for(const [id,name] of [['chords','Chords'],['arp','Arpeggio'],['bass','Bass']]){
    const field=document.createElement('label');field.className='studio-instrument';field.append(name,$('snd-'+id));instruments.append(field);
    const oldLabel=sounds.querySelector(`#parts label:has(#lay-${id})`);if(oldLabel)oldLabel.previousElementSibling?.remove();
  }
  const details=document.createElement('details');details.id='studio-sound-design';details.className='studio-sound-design';
  const summary=document.createElement('summary');summary.textContent='Layers & sound design';details.append(summary);
  const remaining=[...sounds.children].filter(e=>!e.matches('h2,.layout-controls'));
  for(const e of remaining)details.append(e);
  sounds.append(instruments,details);
  const selected=document.querySelector('#beatmaker .bm-group[aria-label="Selected sound"]'),actions=document.querySelector('#beatmaker .bm-actions');
  const bottom=document.createElement('div');bottom.className='studio-beat-bottom';selected.before(bottom);bottom.append(selected,actions);
})();
