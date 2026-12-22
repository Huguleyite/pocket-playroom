'use strict';
const $=id=>document.getElementById(id),key='doomsday-bingo-v1',libraryKey='doomsday-library-v1';
let card,editIndex,storage=true,library=[],shared,compact=false,large=false,fit=false;
const validMarks=a=>Array.isArray(a)&&a.length===25&&a.every(v=>typeof v==='boolean');
function valid(c){return c&&typeof c.id==='string'&&c.id.length>0&&c.id.length<80&&Array.isArray(c.cells)&&c.cells.length===25&&c.cells.every(s=>typeof s==='string'&&s.trim().length>0&&s.length<=90)&&validMarks(c.marks)&&typeof c.locked==='boolean'}
function normalize(c){return{id:c.id,cells:c.cells.map((s,i)=>i===12?'FREE SPACE':s),marks:c.marks.map((v,i)=>i===12||v),locked:c.locked,markHistory:Array.isArray(c.markHistory)?c.markHistory.filter(validMarks).slice(-50):[]}}
function fresh(){const a=[...pool];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}a.length=24;a.splice(12,0,'FREE SPACE');return{id:Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8),cells:a,marks:Array.from({length:25},(_,i)=>i===12),locked:false,markHistory:[]}}
try{card=JSON.parse(localStorage.getItem(key));const saved=JSON.parse(localStorage.getItem(libraryKey));if(Array.isArray(saved))library=saved.filter(valid).map(normalize);compact=localStorage.getItem('bingo-compact')==='true';large=localStorage.getItem('bingo-large')==='true';fit=localStorage.getItem('bingo-fit')==='true';if(fit)large=false}catch{storage=false}
if(!valid(card))card=fresh();else card=normalize(card);
try{const parsed=JSON.parse(decodeURIComponent(escape(atob(location.hash.slice(1)))));if(valid(parsed))shared=normalize(parsed)}catch{}
function save(){const i=library.findIndex(c=>c.id===card.id);const snapshot=normalize(card);if(i<0)library.unshift(snapshot);else library[i]=snapshot;try{localStorage.setItem(key,JSON.stringify(card));localStorage.setItem(libraryKey,JSON.stringify(library))}catch{storage=false}}
function rememberMarks(){card.markHistory.push([...card.marks]);if(card.markHistory.length>50)card.markHistory.shift()}
const lines=[];for(let i=0;i<5;i++){lines.push(Array.from({length:5},(_,j)=>i*5+j));lines.push(Array.from({length:5},(_,j)=>j*5+i))}lines.push([0,6,12,18,24],[4,8,12,16,20]);
// Keep the same button elements throughout play, preserving keyboard focus.
const squares=Array.from({length:25},(_,i)=>{const b=document.createElement('button');b.type='button';const label=document.createElement('span');label.className='square-label';b.appendChild(label);b.style.setProperty('--emblem-x',String((i%3)*50)+'%');b.style.setProperty('--emblem-y',String(Math.floor((i%6)/3)*100)+'%');b.onclick=()=>{if(i===12)return;if(card.locked){const before=completedLineIds();rememberMarks();card.marks[i]=!card.marks[i];save();render();if(card.marks[i])playCheckEffects(b,before)}else{editIndex=i;$('editor').returnValue='';$('prediction').value=card.cells[i];$('editor').showModal()}};return b});
$('grid').replaceChildren(...squares);
function setView(){document.body.classList.toggle('fit-card',fit);$('fit').setAttribute('aria-pressed',String(fit));$('fit').textContent=fit?'Readable view':'Fit entire card';document.body.classList.toggle('compact',compact);document.body.classList.toggle('large-text',large);$('compact').setAttribute('aria-pressed',String(compact));$('compact').textContent=compact?'Show poster':'Compact play';$('large').setAttribute('aria-pressed',String(large));$('large').textContent=large?'Standard text':'Large text';try{localStorage.setItem('bingo-compact',String(compact));localStorage.setItem('bingo-large',String(large));localStorage.setItem('bingo-fit',String(fit))}catch{}}
function render(){const wins=lines.filter(l=>l.every(i=>card.marks[i]));squares.forEach((b,i)=>{b.querySelector('.square-label').textContent=card.cells[i];b.className='square'+(card.marks[i]?' marked':'')+(wins.some(l=>l.includes(i))?' win':'');b.setAttribute('aria-label',card.cells[i]+(i===12?' · free space':card.locked?' · tap to mark':' · tap to edit'));if(card.locked)b.setAttribute('aria-pressed',String(card.marks[i]));else b.removeAttribute('aria-pressed');b.setAttribute('aria-disabled',String(i===12));b.title=card.cells[i]});$('undo').disabled=!card.locked||!card.markHistory.length;$('clear').disabled=!card.locked||!card.marks.some((v,i)=>v&&i!==12);$('lock').hidden=card.locked;$('identity').textContent='CARD '+card.id.toUpperCase();$('phase').textContent=card.locked?'LOCKED · PLAYING':'DRAFT · EDITABLE';$('status').textContent=wins.length?'BINGO! '+wins.length+' completed '+(wins.length===1?'line':'lines'):card.locked?'Predictions locked. Tap squares as they happen.':'Tap a square to edit your prediction, then lock & play.';$('help').textContent=storage?'Cards, marks, and undo history are saved in this browser. Find previous games in Saved cards.':'Browser storage is unavailable or full. Download or share this card before leaving.';setView()}
$('editor').addEventListener('close',()=>{const v=$('prediction').value.trim();if($('editor').returnValue==='save'&&v&&v.length<=90&&!card.locked){card.cells[editIndex]=v;save();render()}squares[editIndex]?.focus()});
$('lock').onclick=()=>{if(confirm('Lock these predictions? You cannot edit this card after locking.')){card.locked=true;compact=true;save();render();squares[0].focus()}};
function clearHash(){history.replaceState(null,'',location.pathname+location.search)}
$('new').onclick=()=>{stopCelebration();save();card=fresh();compact=false;clearHash();save();render();$('lock').focus()};
$('clear').onclick=()=>{if(!card.locked||!card.marks.some((v,i)=>v&&i!==12))return;if(confirm('Clear all marked squares? Your locked predictions stay the same. You can undo this.')){stopCelebration();rememberMarks();card.marks=Array.from({length:25},(_,i)=>i===12);save();render();$('undo').focus()}};
$('undo').onclick=()=>{if(!card.locked||!card.markHistory.length)return;stopCelebration();card.marks=card.markHistory.pop();card.marks[12]=true;save();render();if($('undo').disabled)squares[0].focus()};
$('compact').onclick=()=>{compact=!compact;setView()};$('large').onclick=()=>{large=!large;if(large)fit=false;setView()};
$('fit').onclick=()=>{fit=!fit;if(fit){large=false;compact=true}setView()};
$('dim').onclick=()=>{document.body.classList.toggle('dim');$('dim').setAttribute('aria-pressed',String(document.body.classList.contains('dim')));if(document.body.classList.contains('dim'))stopCelebration()};
$('print').onclick=()=>{save();location.href='print.html'};
$('saved').onclick=()=>{save();$('saved-list').replaceChildren(...library.map(c=>{const b=document.createElement('button');b.textContent=(c.id===card.id?'Current · ':'')+c.id.toUpperCase()+' · '+(c.locked?'Locked':'Draft')+' · '+c.marks.filter((v,i)=>v&&i!==12).length+' marked';b.onclick=()=>{save();card=normalize(c);compact=card.locked;clearHash();save();render();$('library').close();squares[0].focus()};return b}));$('library').showModal()};
$('open-shared').onclick=()=>{save();const existing=library.find(c=>c.id===shared.id);card=existing?normalize(existing):normalize({...shared,marks:Array.from({length:25},(_,i)=>i===12),markHistory:[]});compact=card.locked;save();clearHash();render();$('shared-dialog').close();squares[0].focus()};
$('keep-current').onclick=()=>{$('shared-dialog').close();clearHash()};
$('share').onclick=async()=>{const copy={...card,markHistory:[],marks:Array.from({length:25},(_,i)=>i===12)};const url=location.href.split('#')[0]+'#'+btoa(unescape(encodeURIComponent(JSON.stringify(copy))));try{if(navigator.share)await navigator.share({title:'Doomsday Prediction Bingo',text:'All predictions. Nothing confirmed. Play this card!',url});else{await navigator.clipboard.writeText(url);$('status').textContent='Card link copied. Each player keeps their own marks.'}}catch(e){if(e.name!=='AbortError')prompt('Copy your card link:',url)}};
save();render();if(shared&&shared.id!==card.id)$('shared-dialog').showModal();
if('serviceWorker' in navigator){navigator.serviceWorker.register('sw.js').then(()=>navigator.serviceWorker.ready).then(()=>{$('offline').textContent='Ready for offline play on this browser.'}).catch(()=>{$('offline').textContent='Offline setup unavailable. Keep this tab open or download your card.'})}else $('offline').textContent='Offline caching is unavailable in this browser. Download your card as a backup.';
window.addEventListener('offline',()=>{$('offline').textContent='You’re offline. Your card and marks still work.'});window.addEventListener('online',()=>{$('offline').textContent='Back online. Progress is saved in this browser.'});




function completedLineIds(){return lines.flatMap((line,index)=>line.every(i=>card.marks[i])?[index]:[])}
function motionAllowed(){return !document.body.classList.contains('dim')&&!(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches)}
function playCheckEffects(button,before){
  if(!motionAllowed())return;
  if(button.animate){button.getAnimations().filter(a=>a.id==='check-energy').forEach(a=>a.cancel());const pulse=button.animate([{boxShadow:'inset 0 0 0 2px #e8ffc5, inset 0 0 45px #9aff6677',filter:'brightness(1.18)'},{boxShadow:'inset 0 0 0 7px #9aff5555, inset 0 0 18px #7dff3333',filter:'brightness(1.06)',offset:.45},{boxShadow:'inset 0 0 0 12px #8aff0000, inset 0 0 0 #7dff0000',filter:'brightness(1)'}],{duration:440,easing:'ease-out'});pulse.id='check-energy'}
  if(!completedLineIds().some(id=>!before.includes(id)))return;
  document.getElementById('bingo-celebration')?.remove();
  const celebration=document.createElement('div');celebration.id='bingo-celebration';celebration.className='bingo-celebration';celebration.setAttribute('aria-hidden','true');
  const title=document.createElement('span');title.className='bingo-ribbon';title.textContent='BINGO!';celebration.appendChild(title);
  for(let i=0;i<20;i++){const spark=document.createElement('span');spark.className='bingo-spark';const angle=Math.PI*2*i/20;spark.style.setProperty('--spark-x',Math.cos(angle)*(110+(i%4)*35)+'px');spark.style.setProperty('--spark-y',Math.sin(angle)*(90+(i%3)*30)+'px');spark.style.setProperty('--spark-delay',(i%5)*25+'ms');celebration.appendChild(spark)}
  document.body.appendChild(celebration);setTimeout(()=>celebration.remove(),2100);
}
function stopCelebration(){document.getElementById('bingo-celebration')?.remove();squares.forEach(b=>b.getAnimations?.().filter(a=>a.id==='check-energy').forEach(a=>a.cancel()))}
if(window.matchMedia)window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',e=>{if(e.matches)stopCelebration()});

