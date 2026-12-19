import {Terrain} from './terrain.mjs';
import {model,inspect,deduction,validPuzzle} from './engine.mjs';

const $=id=>document.getElementById(id),NS='islands:3d:v1:',reduce=matchMedia('(prefers-reduced-motion: reduce)'),nowDay=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const chapters=[{name:'Read the shore',size:4,rule:'any',text:'Outside numbers count land. When a quota is filled, the remaining tiles are water. When every blank is needed, they must all be land.'},{name:'Connect the land',size:6,rule:'land',text:'Land must form one island. Keep an opening between land areas: water cannot permanently cut them apart.'},{name:'Keep the sea open',size:6,rule:'water',text:'Every water region needs an outlet to the edge. Preserve the last open route to the outside.'}];
function read(key){try{return JSON.parse(localStorage.getItem(NS+key));}catch{return null;}}
let storageFailed=false;
function write(key,value){try{localStorage.setItem(NS+key,JSON.stringify(value));return true;}catch{storageFailed=true;$('saving').textContent='Saving is unavailable. Keep this page open to keep playing.';return false;}}
const previous=read('settings')||{};
let settings={classic:previous.classic===true,motion:previous.motion!==false&&!reduce.matches,timer:previous.timer===true,checking:previous.checking===true};
const storedStats=read('stats')||{},safe=v=>Number.isInteger(v)&&v>=0?v:0;
let stats={solved:safe(storedStats.solved),clean:safe(storedStats.clean),journey:Math.min(9,safe(storedStats.journey)),days:Array.isArray(storedStats.days)?storedStats.days.filter(v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)):[]};
let puzzle=null,descriptor=null,state=null,history=[],tool=1,busy=false,mode='free',hint=null,focusIndex=0,layout=null,controls=[],rowClues=[],colClues=[],lastTick=performance.now(),lastSave=0,pending=null,returnTo=null,requestId=0;
const worker=new Worker(new URL('./worker.mjs',import.meta.url),{type:'module'}),requests=new Map();
worker.onmessage=({data})=>{const promise=requests.get(data.id);if(!promise)return;requests.delete(data.id);data.error?promise.reject(Error(data.error)):promise.resolve(data.puzzle);};
worker.onerror=()=>{for(const promise of requests.values())promise.reject(Error('Puzzle generation could not start.'));requests.clear();};
const generateAsync=(seed,size,lesson='any')=>new Promise((resolve,reject)=>{const id=++requestId;requests.set(id,{resolve,reject});worker.postMessage({id,seed,size,lesson});});
const say=message=>{$('status').textContent=message;};
const timeText=ms=>`${Math.floor(ms/60000)}:${String(Math.floor(ms/1000)%60).padStart(2,'0')}`;
const position=i=>`row ${Math.floor(i/puzzle.size)+1}, column ${i%puzzle.size+1}`;
const titleLine=k=>`${k<puzzle.size?'Row':'Column'} ${k%puzzle.size+1}`;
function elapsed(){const now=performance.now();if(state?.started&&!state.completed&&!document.hidden&&!busy&&!$('rules').open&&!$('confirm').open&&mode!=='example')state.elapsed+=Math.max(0,now-lastTick);lastTick=now;}
function persist(){
  if(!puzzle||!state||mode==='example')return;
  elapsed();write(descriptor.id,{version:1,descriptor,puzzle,board:state.board,elapsed:Math.round(state.elapsed),started:state.started,completed:state.completed,credited:state.credited,hints:[...state.hints],history:history.slice(-500)});
  if(write('active:'+mode,descriptor)&&!storageFailed)$('saving').textContent='Saved on this device.';
}
function validDescriptor(d){
  if(!d||typeof d.id!=='string'||!['daily','free','journey'].includes(d.mode))return false;
  if(d.mode==='daily')return /^\d{4}-\d{2}-\d{2}$/.test(d.day)&&d.id==='daily:'+d.day&&d.size===6;
  if(d.mode==='free')return [4,6,8].includes(d.size)&&typeof d.seed==='string'&&d.seed.length<100&&d.id==='free:'+d.seed;
  return Number.isInteger(d.stage)&&d.stage>=0&&d.stage<9&&d.id==='journey:'+d.stage;
}
function newDescriptor(which){
  if(which==='daily'){const day=nowDay();return {mode:which,id:'daily:'+day,day,size:6,seed:'islands-day:'+day};}
  if(which==='journey'){const stage=Math.min(8,stats.journey);return {mode:which,id:'journey:'+stage,stage,size:chapters[Math.floor(stage/3)].size,seed:'islands-journey:'+stage};}
  const seed=crypto.getRandomValues(new Uint32Array(2)).join('-');return {mode:'free',id:'free:'+seed,seed,size:Number($('grid-size').value)};
}
function restore(saved,p){
  const initial={board:[...p.givens],elapsed:0,started:false,completed:false,credited:false,hints:new Set()};
  if(!saved||!Array.isArray(saved.board)||saved.board.length!==p.size**2||saved.board.some((v,i)=>![-1,0,1].includes(v)||(p.givens[i]!==-1&&v!==p.givens[i])))return initial;
  return {...initial,board:[...saved.board],elapsed:safe(saved.elapsed),started:saved.started===true,completed:saved.completed===true&&inspect(saved.board,p).solved,credited:saved.credited===true,hints:new Set((Array.isArray(saved.hints)?saved.hints:[]).filter(i=>Number.isInteger(i)&&i>=0&&i<p.size**2&&p.givens[i]===-1))};
}
async function load(d){
  if(busy||!validDescriptor(d))return;
  persist();busy=true;document.body.classList.add('busy');$('loading').hidden=false;$('loading').lastChild.textContent=' Finding your next shore…';elapsed();
  try{
    const saved=read(d.id),existing=saved?.version===1&&validPuzzle(saved.puzzle)?saved.puzzle:null;
    const lesson=d.mode==='journey'?chapters[Math.floor(d.stage/3)].rule:'any';
    const p=existing||await generateAsync(d.seed,d.size,lesson);
    if(!validPuzzle(p)||p.size!==d.size)throw Error('This island could not be verified.');
    descriptor=d;mode=d.mode;puzzle=p;state=restore(saved,p);history=[];hint=null;
    if(Array.isArray(saved?.history)&&!state.completed){
      const board=[...state.board],accepted=[];
      for(const move of saved.history.slice(-500).reverse()){
        if(!move||!Number.isInteger(move.index)||puzzle.givens[move.index]!==-1||![-1,0,1].includes(move.prior)||![-1,0,1].includes(move.value)||board[move.index]!==move.value)break;
        board[move.index]=move.prior;accepted.unshift(move);
      }history=accepted;
    }
    focusIndex=p.givens.findIndex(v=>v===-1);$('hint-card').hidden=true;createControls();applySettings();setView();terrain.update(state.board,puzzle.size);
    say(state.completed?'This shore is complete. Another island is waiting.':state.started?'Your saved island is ready. Pick up where you left off.':'Follow the land counts. Keep the shore connected.');
    write('mode',mode);if(state.completed)showSuccess();else $('success').hidden=true;
  }catch(error){console.error(error);say('This island could not load. Choose another mode or try New island.');}
  finally{busy=false;lastTick=performance.now();document.body.classList.remove('busy');$('loading').hidden=true;if(state){persist();render();renderChapters();}}
}
function setView(){
  $('free-setup').hidden=mode!=='free';$('journey-setup').hidden=mode!=='journey';
  document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===mode)));
  $('grid-size').value=puzzle.size;
  $('board-title').textContent=`${puzzle.size} × ${puzzle.size} · ${state.completed?'Complete':'Coastline'}`;
  $('edition').textContent=mode==='daily'?descriptor.day:mode==='journey'?`Journey · ${descriptor.stage+1} of 9`:mode==='example'?'Completed example':'Free Play';
  $('lesson').textContent=mode==='journey'?chapters[Math.floor(descriptor.stage/3)].text:'';
  $('example').hidden=mode==='example';$('back-to-puzzle').hidden=mode!=='example';$('next-actions').hidden=!state.completed;
  $('next').textContent=mode==='journey'&&descriptor.stage<8?'Next shore ↗':mode==='example'?'Play an island ↗':'New island ↗';
  renderChapters();
}
function renderChapters(){
  $('journey-progress').textContent=`${stats.journey}/9 complete`;
  $('chapters').replaceChildren(...chapters.map((chapter,index)=>{
    const button=document.createElement('button'),span=document.createElement('span'),done=Math.max(0,Math.min(3,stats.journey-index*3));
    button.textContent=chapter.name;span.textContent=stats.journey<index*3?'Locked':done===3?'✓ Complete':`${done}/3 islands`;button.append(span);button.disabled=stats.journey<index*3||busy;
    if(mode==='journey'&&Math.floor(descriptor.stage/3)===index)button.setAttribute('aria-current','step');
    button.onclick=()=>{const stage=index*3+Math.min(2,done);load({mode:'journey',id:'journey:'+stage,stage,size:chapter.size,seed:'islands-journey:'+stage});};return button;
  }));
}
function createControls(){
  controls=puzzle.givens.map((v,i)=>{
    const b=document.createElement('button');b.className='cell-hit';b.type='button';b.dataset.cell=i;
    const symbol=document.createElement('span');symbol.setAttribute('aria-hidden','true');b.append(symbol);
    b.onclick=()=>{focusIndex=i;place(i,state.board[i]===tool?-1:tool);};
    b.oncontextmenu=e=>{e.preventDefault();focusIndex=i;place(i,state.board[i]===0?-1:0);};
    b.onfocus=()=>{focusIndex=i;};return b;
  });$('cell-controls').replaceChildren(...controls);
  const makeClue=(k,type)=>{const b=document.createElement('span');b.className='clue '+type;b.dataset.line=k;return b;};
  rowClues=Array.from({length:puzzle.size},(_,r)=>makeClue(r,'row'));colClues=Array.from({length:puzzle.size},(_,c)=>makeClue(puzzle.size+c,'column'));
  $('row-clues').replaceChildren(...rowClues);$('column-clues').replaceChildren(...colClues);if(layout)positionControls(layout);
}
function positionControls(data){
  layout=data;if(!puzzle||data.positions.length!==controls.length)return;
  for(let i=0;i<controls.length;i++){
    const p=data.positions[i],b=controls[i];b.style.left=p.x*100+'%';b.style.top=p.y*100+'%';b.style.width=data.dx*94+'%';b.style.height=data.dy*92+'%';
  }
  const viewport=$('viewport');
  data.columns.forEach((x,i)=>{if(colClues[i])colClues[i].style.left=viewport.offsetLeft+x*viewport.clientWidth+'px';});
  data.rows.forEach((y,i)=>{if(rowClues[i])rowClues[i].style.top=viewport.offsetTop+y*viewport.clientHeight+'px';});
}
const terrain=new Terrain($('terrain'),$('viewport'),positionControls);
function graphicsFailure(){document.documentElement.classList.add('flat');$('graphics-notice').hidden=false;$('graphics-notice').textContent='3D is unavailable in this browser. The flat board is still playable.';terrain.layout();}
terrain.onFailure=graphicsFailure;if(!terrain.available)graphicsFailure();
function applySettings(){
  document.documentElement.classList.toggle('classic',settings.classic);$('classic').setAttribute('aria-pressed',String(settings.classic));$('night').setAttribute('aria-pressed',String(!settings.classic));
  $('motion').checked=settings.motion;$('timing').checked=settings.timer;$('checking').checked=settings.checking;$('timer').hidden=!settings.timer||mode==='example';
  if(terrain.classic!==settings.classic)terrain.setPalette(settings.classic);terrain.setMotion(settings.motion&&!reduce.matches);render();
}
function render(){
  if(!puzzle||!state)return;const info=inspect(state.board,puzzle);
  const full=info.filled===state.board.length,fullInvalid=full&&!info.solved;
  const disconnected=info.failure?.rule==='land'?(info.failure.cells.length<=info.failure.other.length?info.failure.cells:info.failure.other):info.failure?.cells||[];
  const automaticErrors=new Set(fullInvalid?(info.failure?disconnected:[...info.errors]):[]);
  const sceneErrors=[...new Set([...(settings.checking?info.errors:[]),...automaticErrors])];
  const sceneHints=hint?(hint.stage?[hint.step.index]:hint.step.cells):[];
  terrain.setFeedback(sceneErrors,sceneHints);
  controls.forEach((b,i)=>{
    const value=state.board[i];b.dataset.value=value;b.disabled=busy||state.completed||puzzle.givens[i]!==-1;b.tabIndex=i===focusIndex?0:-1;
    b.classList.toggle('fixed',puzzle.givens[i]!==-1);b.classList.toggle('hint',Boolean(hint&&(hint.stage?i===hint.step.index:hint.step.cells.includes(i))));b.classList.toggle('error',(settings.checking&&info.errors.has(i))||automaticErrors.has(i));
    b.firstChild.textContent=value===1?'▰':value===0?'≈':'·';b.setAttribute('aria-label',`${position(i)}, ${value===1?'land':value===0?'water':'undecided'}${puzzle.givens[i]!==-1?', fixed starting tile':''}`);
    if((settings.checking&&info.errors.has(i))||automaticErrors.has(i))b.setAttribute('aria-invalid','true');else b.removeAttribute('aria-invalid');
  });
  [...rowClues,...colClues].forEach((el,k)=>{
    const line=info.lines[k];el.textContent=line.target;el.classList.toggle('matched',line.matched);el.classList.toggle('invalid',line.invalid);el.classList.toggle('hint',hint?.step.line===k);
    el.setAttribute('aria-label',`${titleLine(k)}: ${line.land} of ${line.target} land placed${line.matched?', quota reached':''}`);
  });
  $('filled').textContent=`${info.filled} / ${state.board.length} placed`;$('timer').textContent=timeText(state.elapsed);
  $('board-verdict').hidden=!full;
  $('board-verdict').dataset.kind=info.solved?'won':'invalid';
  $('board-verdict').textContent=info.solved?(mode==='example'?'✓ Completed example · All counts and connections are valid.':'✓ Island complete! All counts and connections are valid.'):info.failure?.rule==='land'?'Not complete yet: all land must connect. The outlined land area is isolated.':info.failure?.rule==='water'?'Not complete yet: the outlined water is trapped. Give it a route to an edge.':'Not complete yet: check the land counts in the marked rows and columns.';
  $('undo').disabled=busy||state.completed||!history.length;$('hint').disabled=busy||state.completed;$('restart').disabled=busy||state.completed;
  $('undo').parentElement.hidden=state.completed;
  $('board-help').textContent=state.completed?'All tiles placed. Every land count matches.':'Choose Land or Water, then tap a tile. Tap the same state again to clear.';
  document.querySelectorAll('[data-tool]').forEach(b=>{b.setAttribute('aria-pressed',String(!state.completed&&Number(b.dataset.tool)===tool));b.disabled=busy||state.completed;});
  $('notebook').textContent=stats.solved?`${stats.solved} island${stats.solved===1?'':'s'} completed · ${stats.clean} without hints${dailyStreak()?' · '+dailyStreak()+' day Daily streak':''}`:'Your first island is waiting.';
}
function clearHint(){hint=null;$('hint-card').hidden=true;}
function place(i,value){
  if(busy||!state||state.completed||puzzle.givens[i]!==-1||![-1,0,1].includes(value)||state.board[i]===value)return;
  if(mode==='daily'&&descriptor.day!==nowDay()){load(newDescriptor('daily'));return;}
  elapsed();state.started=true;history.push({index:i,prior:state.board[i],value});if(history.length>500)history.shift();state.board[i]=value;clearHint();terrain.update(state.board,puzzle.size);
  const info=inspect(state.board,puzzle);say(settings.checking&&info.errors.size?(info.failure?.rule==='land'?'These land areas can no longer connect.':info.failure?.rule==='water'?'This water has no route to an edge.':'Check the land counts in the marked lines.'):'');
  if(info.solved)finish();else{persist();render();}
}
function undo(){if(busy||!history.length||state.completed)return;elapsed();const move=history.pop();state.board[move.index]=move.prior;clearHint();terrain.update(state.board,puzzle.size);say('Last tile undone.');persist();render();}
function requestHint(){
  if(busy||state.completed)return;if(hint){$('hint-card').hidden=false;return;}
  elapsed();state.started=true;
  const wrong=state.board.findIndex((v,i)=>v!==-1&&v!==puzzle.solution[i]);
  const step=wrong===-1?deduction(state.board,puzzle):{index:wrong,value:-1,rule:'wrong',cells:[wrong]};
  if(!step){say('Try undoing your last move before asking for a hint.');return;}
  hint={step,stage:0};state.hints.add(step.index);$('hint-card').hidden=false;$('explain').hidden=false;$('reveal').hidden=true;
  $('hint-text').textContent=step.rule==='wrong'?'One entry needs another look. Start with the outlined tile.':step.line!==undefined?`Look at ${titleLine(step.line).toLowerCase()}. Compare its land count with its remaining undecided tiles.`:'Look at the outlined area. Is there a connection that must stay open?';say('A place to look. Ask why when you are ready.');persist();render();
}
function explanation(step){
  switch(step.rule){
    case 'quota_full':return `${titleLine(step.line)} has reached its land quota. Its remaining undecided tiles cannot add any more land.`;
    case 'quota_needed':return `${titleLine(step.line)} needs every remaining undecided tile to reach its land count. None can be water.`;
    case 'land_bridge':return 'If the highlighted tile became water, the outlined land areas would never connect—even through the remaining undecided tiles. Preserve their only possible land connection.';
    case 'water_outlet':return 'Making the highlighted tile land would cut the outlined water off from every edge. Its last possible water outlet must stay open.';
    case 'land_isolation':return 'Land placed here could not connect to the existing island, even through undecided tiles. It would create a separate island.';
    case 'water_trap':return 'Water placed here could never reach an outer edge, even through undecided tiles. It would become an enclosed lake.';
    default:return 'This entry conflicts with the unique solution. Clear it and reconsider the connections and land counts. This hint will clear the entry only if you ask.';
  }
}
function dailyStreak(){const days=new Set(stats.days);let day=nowDay(),count=0;if(!days.has(day))day=new Date(Date.parse(day+'T12:00:00Z')-86400000).toISOString().slice(0,10);while(days.has(day)){count++;day=new Date(Date.parse(day+'T12:00:00Z')-86400000).toISOString().slice(0,10);}return count;}
function finish(){
  elapsed();state.completed=true;clearHint();
  if(!state.credited&&mode!=='example'){
    const credited=mode==='daily'&&stats.days.includes(descriptor.day)||mode==='journey'&&descriptor.stage<stats.journey;
    if(!credited){stats.solved++;if(!state.hints.size)stats.clean++;if(mode==='daily')stats.days.push(descriptor.day);if(mode==='journey'&&descriptor.stage===stats.journey)stats.journey=Math.min(9,stats.journey+1);}
    state.credited=true;write('stats',stats);
  }
  persist();setView();render();showSuccess();say('Every count matched. One island, with a way out for every patch of sea.');
  $('victory-details').textContent=`${puzzle.size} × ${puzzle.size} solved${state.hints.size?' with '+state.hints.size+' hinted tile'+(state.hints.size===1?'':'s'):' without hints'}${settings.timer?' · '+timeText(state.elapsed):''}.`;
  $('victory-next').textContent=mode==='journey'&&descriptor.stage<8?'Next shore ↗':'New island ↗';
  if(!$('victory').open)$('victory').showModal();
}
function showSuccess(){
  $('success').hidden=false;$('next-actions').hidden=false;
  $('result-meta').textContent=mode==='example'?'Completed example · Your own puzzle is still saved.':`${state.hints.size?state.hints.size+' hinted tile'+(state.hints.size===1?'':'s'):'Solved without hints'}${settings.timer?' · '+timeText(state.elapsed):''}.`;
}
async function switchMode(which){
  if(busy||(mode===which&&puzzle))return;
  const saved=read('active:'+which),d=validDescriptor(saved)&&saved.mode===which&&(which!=='daily'||saved.day===nowDay())&&(which!=='journey'||saved.stage<=stats.journey)?saved:newDescriptor(which);
  returnTo=null;await load(d);
}
function confirmAction(title,text,button,action){elapsed();pending=action;$('confirm-title').textContent=title;$('confirm-copy').textContent=text;$('confirm-yes').textContent=button;$('confirm').showModal();}
function newIsland(){
  const next=()=>{returnTo=null;load(newDescriptor('free'));};
  if(mode==='free'&&state?.started&&!state.completed)confirmAction('Start a new island?','Your unfinished Free Play island will be replaced. Daily and Journey progress stays saved.','New island',next);else next();
}
function showExample(){
  if(busy)return;persist();returnTo=descriptor;mode='example';descriptor={mode:'example',id:'example',size:6};
  const solution=[0,0,1,0,1,0,0,1,1,0,1,0,1,1,0,0,1,0,1,1,1,1,1,0,1,1,0,0,0,0,1,0,0,0,0,0];
  puzzle={size:6,counts:[2,3,3,5,2,1,4,4,3,1,4,0],givens:solution.map(()=>-1),solution};
  state={board:[...solution],elapsed:0,started:false,completed:true,credited:true,hints:new Set()};history=[];clearHint();createControls();setView();terrain.update(state.board,6);applySettings();showSuccess();say('A completed island. Your own puzzle stays saved.');
}
document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>switchMode(b.dataset.mode));
document.querySelectorAll('[data-tool]').forEach(b=>b.onclick=()=>{tool=Number(b.dataset.tool);render();});
$('new-island').onclick=newIsland;$('undo').onclick=undo;$('hint').onclick=requestHint;
$('restart').onclick=()=>confirmAction('Try this island again?','Clear your placed tiles and undo history. Time and hint count stay with this attempt.','Restart',()=>{state.board=[...puzzle.givens];history=[];clearHint();terrain.update(state.board,puzzle.size);say('Island restarted. Time and hints are kept.');persist();render();});
$('confirm-yes').onclick=()=>{const action=pending;pending=null;$('confirm').close();lastTick=performance.now();action?.();};$('confirm-no').onclick=()=>{pending=null;$('confirm').close();lastTick=performance.now();};
$('explain').onclick=()=>{if(!hint)return;hint.stage=1;$('hint-text').textContent=explanation(hint.step);$('explain').hidden=true;$('reveal').hidden=false;$('reveal').textContent=hint.step.rule==='wrong'?'Clear this tile':'Place this tile';render();};
$('reveal').onclick=()=>{if(hint){const {index,value}=hint.step;place(index,value);}};$('dismiss-hint').onclick=()=>{clearHint();render();};
$('rules-open').onclick=()=>{elapsed();$('rules').showModal();};$('rules-close').onclick=()=>{$('rules').close();lastTick=performance.now();};
$('classic').onclick=()=>{settings.classic=true;write('settings',settings);applySettings();};$('night').onclick=()=>{settings.classic=false;write('settings',settings);applySettings();};
for(const [id,key] of [['motion','motion'],['timing','timer'],['checking','checking']])$(id).onchange=()=>{settings[key]=$(id).checked;write('settings',settings);applySettings();};
$('example').onclick=showExample;$('back-to-puzzle').onclick=()=>{const target=returnTo;returnTo=null;load(validDescriptor(target)?target:newDescriptor('free'));};
$('next').onclick=()=>{if(mode==='journey'&&descriptor.stage<8){const stage=descriptor.stage+1;load({mode:'journey',id:'journey:'+stage,stage,size:chapters[Math.floor(stage/3)].size,seed:'islands-journey:'+stage});}else if(mode==='example'&&returnTo){const target=returnTo;returnTo=null;load(target);}else newIsland();};
$('victory-view').onclick=()=>$('victory').close();
$('victory-next').onclick=()=>{$('victory').close();$('next').click();};
$('cell-controls').onkeydown=event=>{
  if(busy||!puzzle||state.completed)return;const i=Number(event.target.dataset.cell);if(!Number.isInteger(i))return;
  const key=event.key.toLowerCase(),delta={arrowleft:-1,arrowright:1,arrowup:-puzzle.size,arrowdown:puzzle.size}[key];
  if(delta){event.preventDefault();let j=i;for(let k=0;k<state.board.length;k++){j=(j+delta+state.board.length)%state.board.length;if(puzzle.givens[j]===-1){focusIndex=j;render();controls[j].focus();break;}}}
  else if(['1','l','0','w','delete','backspace','e'].includes(key)){event.preventDefault();place(i,['1','l'].includes(key)?1:['0','w'].includes(key)?0:-1);}
};
document.addEventListener('keydown',event=>{if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='z'&&!document.querySelector('dialog[open]')&&!['INPUT','SELECT'].includes(event.target.tagName)){event.preventDefault();undo();}});
document.addEventListener('visibilitychange',()=>{lastTick=performance.now();persist();if(!document.hidden&&mode==='daily'&&descriptor?.day!==nowDay())load(newDescriptor('daily'));});
addEventListener('pagehide',persist);reduce.addEventListener('change',()=>terrain.setMotion(settings.motion&&!reduce.matches));
setInterval(()=>{if(!state||busy)return;elapsed();if(mode==='daily'&&descriptor.day!==nowDay()){load(newDescriptor('daily'));return;}if(settings.timer)$('timer').textContent=timeText(state.elapsed);if(state.started&&!state.completed&&performance.now()-lastSave>5000){persist();lastSave=performance.now();}},500);
const savedMode=read('mode');switchMode(['daily','free','journey'].includes(savedMode)?savedMode:'free');
