/* Pocket Studio phase 4. Existing beat project, sound engine and clock retained. */
(async()=>{
  'use strict';
  await beatmaker.ready;
  const core=beatmaker.studio,root=document.getElementById('beatmaker'),$=id=>document.getElementById('bm-'+id);
  const IDS=['A','B','C','D'],clone=x=>JSON.parse(JSON.stringify(x)),clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const E=(tag,props={},...children)=>Object.assign(document.createElement(tag),props);
  const B=(text,fn)=>E('button',{type:'button',textContent:text,onclick:fn});
  const project=()=>beatmaker.snapshot().project,view=()=>core.view();
  let selected=0,bar=0,recording=false,drag=null,normalizedState=null;
  const prefKey='chordially-beat-panels-v1';let prefs={beat:true,bass:true};
  try{Object.assign(prefs,JSON.parse(localStorage.getItem(prefKey)||'{}'));}catch{}
  function pref(){try{localStorage.setItem(prefKey,JSON.stringify(prefs));}catch{}}
  function state(){
    const raw=core.state(),p=project();
    if(raw.version!==1){core.setState({version:1,follow:true,notes:Object.fromEntries(IDS.map(id=>[id,[]]))});}
    const s=core.state();if(s===normalizedState)return s;s.follow=s.follow!==false;s.notes=s.notes||{};
    for(const id of IDS)s.notes[id]=(Array.isArray(s.notes[id])?s.notes[id]:[]).slice(0,256).filter(n=>n&&Number.isFinite(n.step)&&Number.isFinite(n.len)&&Number.isFinite(n.note)).map(n=>({step:clamp(Math.round(n.step),0,p.patterns[id].bars*16-1),len:clamp(Math.round(n.len),1,p.patterns[id].bars*16-Math.round(n.step)),note:clamp(Math.round(n.note),24,72),offset:Number.isFinite(n.offset)?clamp(n.offset,-24,24):n.note-rootNote(n.step),slide:!!n.slide}));
    normalizedState=s;return s;
  }
  const notes=()=>state().notes[view().pattern];
  function change(fn){core.change(()=>{state();fn();});draw();}
  function rootNote(step=bar*16){const loop=originalBuild();const t=(step/4)%loop.L;const span=loop.spans.find(x=>t>=x.start&&t<x.start+x.len)||loop.spans[0];return span?bassNote(span.chord):33;}
  const name=n=>['C','C♯','D','E♭','E','F','F♯','G','A♭','A','B♭','B'][((n%12)+12)%12]+(Math.floor(n/12)-1);
  function seedEditable(){if(view().bassMode==='editable')return;const snap=beatmaker.snapshot(),id=view().pattern;state().notes[id]=(snap.bassTracks[id]||[]).map((n,i,a)=>({step:Math.round(n.t*4),len:Math.max(1,Math.round(((a[i+1]?.t??project().patterns[id].bars*4)-n.t)*4)),note:rootNote(Math.round(n.t*4)),offset:0,slide:false}));core.setBass('editable');}
  const advanced=$('settings');advanced.classList.add('studio-advanced');advanced.open=false;
  $('editor').after(advanced);
  const bass=E('section',{className:'studio-bass bm-group'});
  bass.innerHTML='<div class="r bm-heading"><div><h2 class="h">808</h2><span id="bm-808-summary" class="note"></span></div><button type="button" id="bm-808-toggle" aria-controls="bm-808-editor">Close editor</button></div><div id="bm-808-editor"><div class="r bm-controls"><label><input type="checkbox" id="bm-808-follow"> Follow chord root</label><label class="bm-field">Starting pattern<select id="bm-808-preset"><option value="">Choose…</option><option value="root">Root</option><option value="bounce">Bounce</option><option value="slide">Slide</option></select></label><label class="bm-field">Bar<select id="bm-808-bar"></select></label><button id="bm-808-mute" type="button">Mute 808</button></div><p class="note" id="bm-808-mode"></p><div id="bm-808-ruler" aria-hidden="true"></div><div id="bm-808-track" aria-label="808 notes"></div><p class="note">Tap to place or select. Drag a note to move it; drag its edge to resize.</p><div class="r bm-controls"><label class="bm-field">Start<input id="bm-808-start" type="number" min="1" max="16"></label><label class="bm-field">Length<input id="bm-808-length" type="number" min="1" max="16"></label><label class="bm-field">Note<select id="bm-808-note"></select></label><label><input id="bm-808-slide" type="checkbox"> Slide</label><button id="bm-808-delete" type="button">Delete note</button></div><div id="bm-808-pads" class="bm-pads"></div><div class="r"><button id="bm-808-record" type="button" aria-pressed="false">Record 808</button><button id="bm-808-sound" type="button">808 sound</button></div><p class="note">Pads follow the key. Quantize and tap delay use the Beat recording settings. Existing bass sources stay available under Advanced.</p></div>';
  advanced.before(bass);
  $('808-ruler').innerHTML=Array.from({length:16},(_,i)=>'<span>'+([1,'e','&','a',2,'e','&','a',3,'e','&','a',4,'e','&','a'][i])+'</span>').join('');
  $('808-note').replaceChildren(...Array.from({length:49},(_,i)=>E('option',{value:i+24,textContent:name(i+24)})));
  function collapseBeat(open){$('editor').hidden=!open;$('toggle').textContent=open?'Close editor':'Edit beat';$('toggle').setAttribute('aria-expanded',String(open));}
  collapseBeat(prefs.beat);
  addEventListener('chordially:beat-collapse',e=>{prefs.beat=e.detail.open;pref();});
  $('808-toggle').onclick=()=>{prefs.bass=!prefs.bass;pref();draw();};
  $('808-bar').onchange=e=>{bar=+e.target.value;selected=0;draw();};
  $('808-follow').onchange=e=>change(()=>{seedEditable();state().follow=e.target.checked;});
  $('808-mute').onclick=()=>{const select=$('bass');core.change(()=>core.setBass(view().bassMode==='off'?'editable':'off'));draw();};
  $('808-sound').onclick=()=>core.host.editBass();
  $('808-preset').onchange=e=>{const key=e.target.value;if(!key)return;change(()=>{seedEditable();const patterns={root:[[0,6],[10,4]],bounce:[[0,3],[3,3],[6,3],[10,2],[12,4,12]],slide:[[0,8],[8,3],[12,4,7,true]]};const ns=notes().filter(n=>Math.floor(n.step/16)!==bar);for(const [step,len,oct=0,slide=false]of patterns[key])ns.push({step:bar*16+step,len,note:rootNote(bar*16)+oct,offset:oct,slide});state().notes[view().pattern]=ns.sort((a,b)=>a.step-b.step);selected=ns.findIndex(n=>Math.floor(n.step/16)===bar);});e.target.value='';};
  function selectedNote(){return notes()[selected];}
  function fits(n,index){return !notes().some((other,i)=>i!==index&&n.step<other.step+other.len&&n.step+n.len>other.step);}
  function edit(field,value){change(()=>{seedEditable();const old=selectedNote();if(!old)return;const n={...old};if(field==='step'){n.step=bar*16+clamp(value-1,0,15);}else n[field]=value;n.len=clamp(n.len,1,16-n.step%16);if(fits(n,selected))Object.assign(old,n);else core.notify('That note would overlap another 808 note.');});}
  $('808-start').onchange=e=>edit('step',+e.target.value);
  $('808-length').onchange=e=>edit('len',clamp(+e.target.value||1,1,16));
  $('808-note').onchange=e=>{const v=+e.target.value;change(()=>{seedEditable();state().follow=false;if(selectedNote()){selectedNote().note=v;selectedNote().offset=v-rootNote(selectedNote().step);}});};
  $('808-slide').onchange=e=>edit('slide',e.target.checked);
  $('808-delete').onclick=()=>change(()=>{seedEditable();notes().splice(selected,1);selected=Math.max(0,selected-1);});
  function displayNotes(){if(view().bassMode==='editable')return notes();return (beatmaker.snapshot().bassTracks[view().pattern]||[]).map((n,i,a)=>({step:Math.round(n.t*4),len:Math.min(16-Math.round(n.t*4)%16,Math.max(1,Math.round(((a[i+1]?.t??project().patterns[view().pattern].bars*4)-n.t)*4))),note:rootNote(Math.round(n.t*4)),offset:0,slide:false}));}
  function draw(){
    if(drag)return;
    const v=view(),p=project(),count=p.patterns[v.pattern].bars;
    bar=clamp(bar,0,count-1);const ns=displayNotes(),n=ns[selected];
    $('808-summary').textContent=`Pattern ${v.pattern} · ${v.bassMode==='off'?'off':v.bassMode==='editable'?ns.length+' notes':v.bassMode==='pads'?'recorded bass pads':'follows chords'}`;
    $('808-editor').hidden=!prefs.bass;$('808-toggle').textContent=prefs.bass?'Close editor':'Edit 808';$('808-toggle').setAttribute('aria-expanded',String(prefs.bass));
    $('808-mode').textContent=v.bassMode==='editable'?'Editing 808 notes.':v.bassMode==='follow'?'Original chord-following bass is preserved. Editing here creates a separate editable 808 pattern.':v.bassMode==='pads'?'Recorded bass pads remain active. Editing here switches to the editable 808.':'808 is off. Editing a note switches it on.';
    $('808-bar').replaceChildren(...Array.from({length:count},(_,i)=>E('option',{value:i,textContent:'Bar '+(i+1)})));$('808-bar').value=bar;
    $('808-follow').checked=state().follow;$('808-mute').textContent=v.bassMode==='off'?'Enable 808':'Mute 808';
    for(const key of ['start','length','note','slide','delete'])$('808-'+key).disabled=!n;
    $('808-start').value=n?n.step%16+1:1;$('808-length').value=n?n.len:1;$('808-note').value=n?n.note:rootNote();$('808-slide').checked=!!n?.slide;
    $('808-track').replaceChildren(...ns.flatMap((n,i)=>{if(Math.floor(n.step/16)!==bar)return [];const b=B(name(state().follow?rootNote(n.step)+(n.offset||0):n.note)+(n.slide?' ↗':''),()=>{});b.className='studio-808-note'+(i===selected?' selected':'');b.style.left=(n.step%16)*6.25+'%';b.style.width=Math.min(n.len,16-n.step%16)*6.25+'%';b.dataset.note=i;b.setAttribute('aria-label',`808 ${name(n.note)}, start ${n.step%16+1}, length ${n.len}`);b.onclick=()=>{selected=i;audition(n.note);draw();};return [b];}));
    const offsets=[0,3,7,12];$('808-pads').replaceChildren(...offsets.map((offset,i)=>{const midi=rootNote()+offset,b=B(name(midi)+' · '+['Root','♭3','5','Octave'][i],()=>pad(midi));return b;}));
    $('808-record').textContent=recording?'Stop recording 808':'Record 808';$('808-record').setAttribute('aria-pressed',String(recording));
  }
  $('808-record').onclick=()=>{if(recording){recording=false;}else{change(seedEditable);recording=true;core.host.start();}draw();};
  function audition(note){const a=core.host.audio();play808(a.graph,{midi:note,vel:1,t:0,end:1,offset:0},a.ctx.currentTime+.005,60/core.host.tempo());}
  function pad(note){audition(note);if(!recording)return;const clock=core.host.clock();if(!clock)return;const p=project(),quant=p.quant||.001,t=Math.max(0,clock.beat-p.delay/1000*core.host.tempo()/60),step=Math.floor((((Math.round(t/quant)*quant)%(p.patterns[p.cur].bars*4))*4)+.0001);core.changeLive(()=>{seedEditable();const ns=notes();const at=ns.findIndex(n=>n.step===step);const n={step,len:Math.min(4,16-step%16),note,offset:note-rootNote(step),slide:false};if(at>=0)ns[at]=n;else ns.push(n);});core.host.start();draw();}
  const track=$('808-track');
  track.addEventListener('pointerdown',e=>{if(e.button!==0)return;const box=track.getBoundingClientRect(),b=e.target.closest('[data-note]'),i=b?+b.dataset.note:-1;drag={id:e.pointerId,x:e.clientX,y:e.clientY,index:i,start:i>=0?clone(displayNotes()[i]):null,resize:b&&e.clientX>=b.getBoundingClientRect().right-Math.min(12,b.clientWidth/3),box,moved:false};track.setPointerCapture(e.pointerId);});
  track.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;const d=drag;if(Math.abs(e.clientY-d.y)>12&&Math.abs(e.clientY-d.y)>Math.abs(e.clientX-d.x)){drag=null;return;}if(Math.abs(e.clientX-d.x)<5)return;d.moved=true;const delta=Math.round((e.clientX-d.x)/d.box.width*16);if(d.start){d.next={...d.start};if(d.resize)d.next.len=clamp(d.start.len+delta,1,16-d.start.step%16);else d.next.step=bar*16+clamp(d.start.step%16+delta,0,16-Math.min(16,d.start.len));const b=track.querySelector(`[data-note="${d.index}"]`);b.style.left=d.next.step%16*6.25+'%';b.style.width=Math.min(d.next.len,16-d.next.step%16)*6.25+'%';}});
  track.addEventListener('pointerup',e=>{if(!drag)return;const d=drag;drag=null;if(d.next){change(()=>{seedEditable();if(fits(d.next,d.index))notes()[d.index]=d.next;else core.notify('That note would overlap another 808 note.');selected=d.index;});}else if(d.index<0&&!d.moved){const step=bar*16+clamp(Math.floor((e.clientX-d.box.left)/d.box.width*16),0,15);change(()=>{seedEditable();const found=notes().findIndex(n=>step>=n.step&&step<n.step+n.len);if(found>=0){selected=found;return;}notes().push({step,len:1,note:rootNote(step),offset:0,slide:false});selected=notes().length-1;});}else draw();});
  track.addEventListener('pointercancel',()=>{drag=null;draw();});
  addEventListener('chordially:beat-render',draw);addEventListener('chordially:changed',draw);
  // All live and offline rendering still passes through the existing shared transport.
  const originalBuild=buildLoop,originalPlay=playEvent;
  buildLoop=function(){const loop=originalBuild();if(view().bassMode!=='editable')return loop;const s=state(),ns=notes(),period=project().patterns[view().pattern].bars*4;
    if(view().enabled)for(let at=0;at<loop.L;at+=period)for(let i=0;i<ns.length;i++){const n=ns[i],t=at+n.step/4;if(t>=loop.L)continue;const midi=s.follow?rootFor(loop,t)+(n.offset||0):n.note,prev=ns[(i+ns.length-1)%ns.length];loop.events.push({part:'bass',studio808:true,t,end:Math.min(loop.L,t+n.len/4),midi,vel:1,offset:0,glide:n.slide?(s.follow?rootFor(loop,t)+(prev.offset||0):prev.note):null});}
    loop.events.sort((a,b)=>a.t-b.t);return loop;};
  function rootFor(loop,t){const span=loop.spans.find(x=>t%loop.L>=x.start&&t%loop.L<x.start+x.len)||loop.spans[0];return span?bassNote(span.chord):33;}
  function play808(graph,ev,time,spb){return originalPlay(graph,{...ev,part:'bass',studio808:false},time,spb,ev.t);}
  playEvent=function(graph,ev,time,spb,absoluteBeat){if(ev.studio808)return play808(graph,ev,time,spb);return originalPlay(graph,ev,time,spb,absoluteBeat);};
  const originalPaint=beatmaker.paint;beatmaker.paint=beat=>{originalPaint(beat);const step=(beat*4)%(project().patterns[view().pattern].bars*16);track.querySelectorAll('[data-note]').forEach(b=>{const n=displayNotes()[+b.dataset.note];b.classList.toggle('bm-now',!!n&&step>=n.step&&step<n.step+n.len);});};
  const originalStop=beatmaker.stop;beatmaker.stop=()=>{recording=false;originalStop();track.querySelectorAll('.bm-now').forEach(e=>e.classList.remove('bm-now'));draw();};
  // Presets change only the selected drum pattern. All bass sources are retained.
  const presets={
    'Trap half-time':['x.....x...x..x..','........x.......','xgxgxgxgxgxgxgrg','......x.........','.......x.....x..'],
    'Dance-trap':['x...x...x...x...','........x.......','xgxgxgxgxgxgxgrg','..x...x...x...x.','.......g.......g'],
    'ATL bounce':['x..x..x...x.x...','....x.......x...','x.x.x.x.x.x.x.xg','......x.......x.','.......x........'],
    'Sparse verse':['x.........x.....','........x.......','g...x...g...x.g.','................','.....g..........']};
  for(const key of Object.keys(presets))$('preset').append(E('option',{value:key,textContent:key}));
  const oldPreset=$('preset').onchange;$('preset').onchange=e=>{const data=presets[e.target.value];if(!data)return oldPreset(e);core.change(p=>{state().drumPreset=e.target.value;const pattern=p.patterns[p.cur];pattern.notes=pattern.notes.filter(n=>![0,1,2,3,7,13].includes(n.p));for(let bar=0;bar<pattern.bars;bar++)data.forEach((line,row)=>[...line].forEach((v,step)=>{if(v==='.')return;const pads=row===1?[1,2]:[[0],[],[3],[13],[7]][row];for(const pad of pads)pattern.notes.push({p:pad,t:bar*4+step/4,v:v==='g'?.45:1,g:.25,...(v==='r'?{roll:true}:{})});}));});e.target.value='';};
  const fill=B('Fill bar',()=>core.change(p=>{const pat=p.patterns[p.cur],b=view().bar,start=b*4;for(let step=0;step<16;step++)if(!pat.notes.some(n=>n.p===p.sel&&Math.abs(n.t-start-step/4)<.001))pat.notes.push({p:p.sel,t:start+step/4,v:1,g:.25});}));fill.id='bm-fill';$('page').after(fill);
  const midi=B('Bring in MIDI',()=>input.click()),input=E('input',{id:'bm-midi-file',type:'file',accept:'.mid,.midi',hidden:true});midi.id='bm-midi';advanced.querySelector('.bm-settings').prepend(midi,input);
  input.onchange=async()=>{try{const file=input.files[0];if(!file)return;if(file.size>2e6)throw Error('Choose a MIDI file under 2 MB.');const ns=parseMidi(new Uint8Array(await file.arrayBuffer()));if(!ns.length)throw Error('No drum notes found on MIDI channel 10.');const summary=E('p',{textContent:`Import ${ns.length} drum hits into pattern ${view().pattern}? This replaces its drum notes, keeps bass and shared tempo, and can be undone.`});const dialog=$('dialog');dialog.replaceChildren(E('h2',{textContent:'Bring in MIDI'}),summary,B('Import drums',()=>{core.change(p=>{const pat=p.patterns[p.cur],needed=Math.ceil(Math.max(...ns.map(n=>n.t+.25))/4);pat.bars=[1,2,4,8,16].find(n=>n>=needed)||16;pat.notes=ns.filter(n=>n.t<pat.bars*4);});dialog.close();}),B('Cancel',()=>dialog.close()));dialog.showModal();}catch(e){core.notify(e.message);}finally{input.value='';}};
  function parseMidi(bytes){const dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);let pos=0;function need(n){if(pos+n>bytes.length)throw Error('Incomplete MIDI file.');}function u32(){need(4);const n=dv.getUint32(pos);pos+=4;return n;}function tag(){need(4);return String.fromCharCode(...bytes.slice(pos,pos+=4));}function vl(){let n=0;for(let i=0;i<4;i++){need(1);const v=bytes[pos++];n=n*128+(v&127);if(!(v&128))return n;}throw Error('Invalid MIDI timing.');}if(tag()!=='MThd')throw Error('Choose a standard MIDI file.');const size=u32();need(size);if(size<6)throw Error('Invalid MIDI header.');const format=dv.getUint16(pos),tracks=dv.getUint16(pos+2),division=dv.getUint16(pos+4);if(format>1||(division&32768)||!division)throw Error('Use MIDI format 0 or 1 with beat-based timing.');pos+=size;const out=[],map={35:0,36:0,38:1,40:1,39:2,42:3,44:3,46:13,37:7,49:12,51:13,45:4,47:5,70:6};for(let tr=0;tr<tracks;tr++){if(tag()!=='MTrk')throw Error('Invalid MIDI track.');const length=u32();need(length);const end=pos+length;let tick=0,running=0;while(pos<end){tick+=vl();need(1);let status=bytes[pos];if(status<128){if(!running)throw Error('Invalid MIDI status.');status=running;}else pos++;if(status===255){need(1);pos++;const len=vl();need(len);pos+=len;running=0;continue;}if(status===240||status===247){const len=vl();need(len);pos+=len;running=0;continue;}if(status>=240)throw Error('Unsupported MIDI event.');running=status;const type=status>>4;need(type===12||type===13?1:2);const a=bytes[pos++],b=type===12||type===13?0:bytes[pos++];if(type===9&&(status&15)===9&&b&&map[a]!==undefined){if(out.length>=4000)throw Error('MIDI contains too many drum hits.');out.push({p:map[a],t:tick/division,v:Math.max(.05,b/127),free:true});}}if(pos!==end)throw Error('Invalid MIDI track length.');}return out;}
  // Song mode repeats the chord loop continuously beneath each chained beat.
  const song=E('details',{id:'bm-song'});song.innerHTML='<summary>Song builder</summary><p class="note">Chord loop repeats underneath the chain. Up to 64 steps.</p><div class="r"><button type="button" id="bm-play-pattern">Play pattern</button><button type="button" id="bm-play-song">Play song</button></div><div id="bm-song-steps"></div><button type="button" id="bm-song-add">Add step</button>';
  advanced.querySelector('.bm-settings').append(song);
  function songSteps(){const s=state();if(!Array.isArray(s.songSteps))s.songSteps=(project().song.length?project().song:['A']).map(pattern=>({pattern,repeats:1}));s.songSteps=s.songSteps.slice(0,64).filter(n=>IDS.includes(n.pattern)).map(n=>({pattern:n.pattern,repeats:clamp(Math.round(+n.repeats)||1,1,16)}));return s.songSteps;}
  function drawSong(){
    const p=project(),steps=songSteps(),list=$('song-steps');
    $('play-pattern').setAttribute('aria-pressed',String(p.mode!=='song'));$('play-song').setAttribute('aria-pressed',String(p.mode==='song'));$('song-add').disabled=steps.length>=64;
    while(list.children.length>steps.length)list.lastElementChild.remove();
    steps.forEach((step,i)=>{
      let row=list.children[i];
      if(!row){
        row=E('div',{className:'studio-song-row'});
        const pick=E('select',{ariaLabel:'Song step '+(i+1)+' pattern'}),repeat=E('input',{type:'text',inputMode:'numeric',pattern:'[0-9]+',ariaLabel:'Song step '+(i+1)+' repeats',style:'width:70px'});
        repeat.setAttribute('role','spinbutton');repeat.setAttribute('aria-valuemin','1');repeat.setAttribute('aria-valuemax','16');
        pick.append(...IDS.map(id=>E('option',{value:id,textContent:'Pattern '+id})));
        pick.onchange=()=>{const pattern=pick.value;change(()=>{songSteps()[i].pattern=pattern;});};
        repeat.oninput=()=>{repeat.dataset.draft=repeat.value;if(/^\d+$/.test(repeat.value))repeat.setAttribute('aria-valuenow',String(+repeat.value));else repeat.removeAttribute('aria-valuenow');};
        const commitRepeat=()=>{if(!('draft' in repeat.dataset)&&repeat.value===repeat.dataset.modelValue)return;const value=clamp(+repeat.value||1,1,16);delete repeat.dataset.draft;change(()=>{songSteps()[i].repeats=value;});};
        repeat.onchange=commitRepeat;repeat.onblur=commitRepeat;
        repeat.onkeydown=e=>{if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();repeat.value=clamp((+repeat.value||1)+(e.key==='ArrowUp'?1:-1),1,16);repeat.dataset.draft=repeat.value;commitRepeat();}};
        row.append(E('span',{textContent:String(i+1)}),pick,E('span',{textContent:'×'}),repeat,B('Remove',()=>change(()=>{songSteps().splice(i,1);})));list.append(row);
      }
      const pick=row.querySelector('select'),repeat=row.querySelector('input');
      if(pick.value!==step.pattern)pick.value=step.pattern;
      // Retain the actual focused input, its draft and native caret on redraw.
      const sameModel=repeat.dataset.modelValue===String(step.repeats);
      if(!sameModel||(document.activeElement!==repeat&&!('draft' in repeat.dataset))){
        if(repeat.value!==String(step.repeats))repeat.value=step.repeats;
      }
      if(!sameModel)delete repeat.dataset.draft;
      repeat.dataset.modelValue=String(step.repeats);
      if(/^\d+$/.test(repeat.value))repeat.setAttribute('aria-valuenow',String(+repeat.value));else repeat.removeAttribute('aria-valuenow');
    });
  }
  const drawBase=draw;draw=function(){drawBase();drawSong();};
  addEventListener('chordially:beat-render',drawSong);
  $('song-add').onclick=()=>change(()=>{if(songSteps().length<64)songSteps().push({pattern:view().pattern,repeats:1});});
  $('play-pattern').onclick=()=>{core.change(p=>{p.mode='pattern';});core.host.start();};
  $('play-song').onclick=()=>{if(!songSteps().length)return core.notify('Add a song step first.');core.change(p=>{p.mode='song';});core.host.start();};
  const patternBuild=buildLoop;
  buildLoop=function(){const loop=patternBuild(),p=project();if(p.mode!=='song')return loop;const chain=songSteps();if(!chain.length)return loop;let length=0;const segments=[];for(const step of chain)for(let r=0;r<step.repeats;r++){segments.push({pattern:step.pattern,at:length});length+=p.patterns[step.pattern].bars*4;}
    const events=[],spans=[];
    for(let at=0;at<length;at+=loop.L){for(const e of loop.events)if(e.part!=='drums'&&e.part!=='bass'&&at+e.t<length)events.push({...e,t:e.t+at,end:Math.min(length,e.end+at)});for(const sp of loop.spans)if(at+sp.start<length)spans.push({...sp,start:at+sp.start,len:Math.min(sp.len,length-at-sp.start)});}
    const result={L:length,events,spans};
    if(view().enabled)for(const seg of segments){const pat=p.patterns[seg.pattern],snapshot=beatmaker.snapshot();for(const n of pat.notes){const isBass=['bass1','bass2'].includes(p.pads[n.p].sound);if((isBass&&view().bassMode!=='pads')||snapshot.mutedPads.includes(n.p))continue;const grid=n.free?0:n.g||p.quant,t=grid?Math.round(n.t/grid)*grid:n.t;const pos=seg.at+(t%(pat.bars*4));events.push({part:'drums',t:pos,beatNote:n,offset:0});}
      if(view().bassMode==='editable')for(const n of state().notes[seg.pattern]){if(n.step>=pat.bars*16)continue;const t=seg.at+n.step/4,midi=state().follow?rootFor(result,t)+(n.offset||0):n.note;events.push({part:'bass',studio808:true,t,end:Math.min(length,t+n.len/4),midi,vel:1,offset:0,glide:n.slide?midi-7:null});}
      else if(view().bassMode==='follow'&&!snapshot.bassMuted){const ns=snapshot.bassTracks[seg.pattern];for(let i=0;i<ns.length;i++){const t=seg.at+ns[i].t;if(t>=seg.at+pat.bars*4)continue;const midi=rootFor(result,t);events.push({part:'bass',t,end:Math.min(seg.at+(ns[i+1]?.t??pat.bars*4),length),midi,vel:1,offset:0,glide:null});}}
    }
    events.sort((a,b)=>a.t-b.t);return result;
  };
  window.pocketBeatStudio={inspect:()=>clone(state()),parseMidi};
  const patternPaint=beatmaker.paint;
  beatmaker.paint=beat=>{const p=project();if(p.mode!=='song')return patternPaint(beat);const steps=songSteps(),length=steps.reduce((n,s)=>n+p.patterns[s.pattern].bars*4*s.repeats,0);if(!length)return;let at=((beat%length)+length)%length;for(let i=0;i<steps.length;i++){const step=steps[i],period=p.patterns[step.pattern].bars*4,span=period*step.repeats;if(at<span){$('summary').textContent=`Song · step ${i+1} of ${steps.length} · pattern ${step.pattern} · chord loop repeats underneath`;if(step.pattern===p.cur)patternPaint(at%period);else root.querySelectorAll('.bm-now').forEach(e=>e.classList.remove('bm-now'));return;}at-=span;}};
  draw();
})();
