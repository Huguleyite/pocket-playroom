import { generatePuzzle, generatePractice, findDeduction, inspect, DIFFICULTIES } from './full-engine.js?v=full3';

const $ = id => document.getElementById(id);
const NS = 'binario:full:v1:';
const LEGACY = 'room-for-play:neon:';
const chapters = [
  { title:'Pairs', size:4, difficulty:'easy', rule:'pair', text:'Two identical neighbors need the other value beside them. Look along rows and columns.' },
  { title:'Gaps', size:4, difficulty:'easy', rule:'gap', text:'When matching values surround a blank, fill the gap with the opposite value to avoid a triple.' },
  { title:'Balance', size:6, difficulty:'easy', rule:'balance', text:'Count each value. Once half a line is filled with one value, every remaining tile must be the other.' },
  { title:'Patterns', size:6, difficulty:'standard', rule:'pattern', text:'Combine the rules within a line. If every legal arrangement agrees on a tile, that tile is forced.' },
  { title:'Uniqueness', size:6, difficulty:'advanced', rule:'duplicate', text:'No two completed rows can match; no two completed columns can match. Use finished lines to rule out patterns.' },
];
let storageFailed=false;
function read(key) { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } }
function write(key,value) {
  try { localStorage.setItem(key,JSON.stringify(value)); return true; }
  catch { storageFailed=true; $('storage-notice').hidden=false; $('storage-notice').textContent='Browser saving is unavailable. Keep this page open to continue your puzzle.'; $('saved-state').textContent='Not saved'; return false; }
}
const safeInt=(v,max=1e9)=>Number.isSafeInteger(v)&&v>=0&&v<=max?v:0;
const validDay=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T12:00:00Z'))&&new Date(v+'T12:00:00Z').toISOString().slice(0,10)===v;
const priorSettings=read(NS+'settings')||{};
const night=read('room-for-play:night');
let settings={ night:priorSettings.night??night?.overrides?.binario??night?.global??read(LEGACY+'mode')??true,
  timer:priorSettings.timer===true, check:priorSettings.check===true, theme:['original','moon','aurora'].includes(priorSettings.theme)?priorSettings.theme:'original' };
const priorStats=read(NS+'stats')||{};
const legacyStats=read(LEGACY+'stats');
let stats={days:[...new Set([...(Array.isArray(priorStats.days)?priorStats.days:[]),...(Array.isArray(legacyStats?.days)?legacyStats.days:[])].filter(validDay))],
  solved:safeInt(priorStats.solved), clean:safeInt(priorStats.clean), journey:safeInt(priorStats.journey,15), best:{}, collections:{}, recent:[]};
for(const [k,v] of Object.entries(priorStats.best||{}))if(Number.isFinite(v)&&v>=0)stats.best[k]=v;
for(const [k,v] of Object.entries(priorStats.collections||{}))stats.collections[k]=safeInt(v);
stats.recent=Array.isArray(priorStats.recent)?priorStats.recent.filter(x=>typeof x==='string').slice(-100):[];
let mode='daily', descriptor, puzzle, state, info, cells=[], history=[], hintState=null, focusIndex=0;
let lastTick=performance.now(), loading=false, lastSave=0;
let pendingAction=null;
const nowDay=()=>PocketDay.today();
const clock=ms=>`${Math.floor(ms/60000)}:${String(Math.floor(ms/1000)%60).padStart(2,'0')}`;
const status=message=>{$('status').textContent=message;};
const name=v=>settings.night?(v===0?'cyan circle':'magenta square'):String(v);
const locationName=i=>`row ${Math.floor(i/puzzle.size)+1}, column ${i%puzzle.size+1}`;
const bestKey=()=>`${descriptor.mode}:${puzzle.size}:${descriptor.difficulty||puzzle.level.name}${descriptor.wires?':wires':''}`;
const saveKey=()=>NS+'board:'+descriptor.id;
const isLegacy=()=>['balanced-v1','balanced-v2'].includes(puzzle.variant);

function elapsedTick() {
  const now=performance.now();
  if(state?.started&&!state.completed&&!document.hidden&&!loading&&!$('replace').open&&!$('restart-dialog').open&&!$('rules').open)state.elapsed+=Math.max(0,now-lastTick);
  lastTick=now;
}
function persist() {
  if(!state||!descriptor)return;
  elapsedTick();
  const ok=write(saveKey(),{version:1,descriptor,board:state.board,elapsed:Math.round(state.elapsed),started:state.started,completed:state.completed,hinted:[...state.hinted],history,credited:state.credited,moves:state.moves});
  if(ok&&!storageFailed)$('saved-state').textContent='Saved on this device';
}
function streak() {
  const days=new Set(stats.days); let day=days.has(nowDay())?nowDay():PocketDay.previous(nowDay()),count=0;
  while(days.has(day)){count++;day=PocketDay.previous(day);}return count;
}
function validDescriptor(d) {
  if(!d||typeof d!=='object')return false;
  if(d.mode==='daily')return validDay(d.day)&&d.id==='daily:'+d.day&&['wired-v3','balanced-v1','balanced-v2'].includes(d.variant);
  if(d.mode==='free')return typeof d.seed==='string'&&d.seed.length<100&&d.id==='free:'+d.seed&&[4,6,8].includes(d.size)&&Boolean(DIFFICULTIES[d.difficulty])&&!(d.size===4&&d.difficulty!=='easy')&&(d.wires===undefined||typeof d.wires==='boolean');
  return d.mode==='journey'&&Number.isInteger(d.stage)&&d.stage>=0&&d.stage<15&&d.id==='journey:'+d.stage;
}
function restore(saved) {
  const initial={board:[...puzzle.clues],elapsed:0,started:false,completed:false,hinted:new Set(),credited:false,moves:0};
  if(!saved||!Array.isArray(saved.board)||saved.board.length!==puzzle.clues.length||saved.board.some((v,i)=>![null,0,1].includes(v)||(puzzle.clues[i]!==null&&v!==puzzle.clues[i])))return initial;
  const completed=saved.completed===true&&inspect(saved.board,puzzle).solved;
  return {...initial,board:[...saved.board],elapsed:safeInt(saved.elapsed),started:saved.started===true,completed,credited:saved.credited===true,moves:safeInt(saved.moves),hinted:new Set((Array.isArray(saved.hinted)?saved.hinted:[]).filter(i=>Number.isInteger(i)&&i>=0&&i<puzzle.clues.length&&puzzle.clues[i]===null))};
}
function importDaily(saved) {
  if(!saved)return null;
  let board=saved.board;
  if(isLegacy()&&Array.isArray(board)&&board.length===6&&board.every(r=>Array.isArray(r)&&r.length===6))board=board.flat().map(v=>v==='C'?0:v==='M'?1:v);
  return {...saved,board,credited:saved.completed===true};
}
function teachingStep(board,rule) {
  if(!['pair','gap','balance'].includes(rule))return findDeduction(board,puzzle);
  for(const [axis,lines] of puzzle.axes.entries())for(const [line,{cells}] of lines.entries()){
    const values=cells.map(i=>board[i]);
    if(rule==='balance')for(const v of [0,1]){
      const blank=values.indexOf(null);
      if(blank!==-1&&values.filter(x=>x===v).length===puzzle.size/2)return {rule:'balance',index:cells[blank],value:1-v,axis,line};
    }
    for(let start=0;start<values.length-2;start++){
      const triple=values.slice(start,start+3),empty=triple.indexOf(null),filled=triple.filter(v=>v!==null);
      if(empty===-1||filled.length!==2||filled[0]!==filled[1]||(rule==='gap'?empty!==1:empty===1))continue;
      return {rule:'triple',index:cells[start+empty],value:1-filled[0],axis,line};
    }
  }
  return null;
}
function journeyPuzzle(stage) {
  const chapter=chapters[Math.floor(stage/3)];
  for(let attempt=0;attempt<100;attempt++){
    const p=generatePractice(`journey-v1:${stage}:${attempt}`,chapter.size,chapter.difficulty);
    if(!['pair','gap','balance'].includes(chapter.rule))return p;
    const old=puzzle;puzzle=p;
    const step=teachingStep(p.clues,chapter.rule);puzzle=old;
    if(step)return p;
  }
  throw Error('Could not prepare this lesson.');
}
function dailyDescriptor(day=nowDay()) {
  const existing=read(NS+'board:daily:'+day)?.descriptor;
  const legacy=read(LEGACY+day);
  return {mode:'daily',id:'daily:'+day,day,variant:validDescriptor(existing)?existing.variant:['balanced-v1','balanced-v2'].includes(legacy?.difficulty)?legacy.difficulty:'wired-v3'};
}
function boardTitle() {
  if(mode==='daily')return 'Today’s Binario';
  if(mode==='free')return 'Your next puzzle';
  const chapter=chapters[Math.floor(descriptor.stage/3)];return `${Math.floor(descriptor.stage/3)+1}. ${chapter.title}`;
}
function setControls() {
  $('free-options').hidden=mode!=='free';$('journey-options').hidden=mode!=='journey';
  document.querySelectorAll('[data-mode]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.mode===mode)));
  $('puzzle-title').textContent=boardTitle();
  $('puzzle-meta').textContent=mode==='daily'?`${descriptor.day} · ${puzzle.level.name} · ${puzzle.size} × ${puzzle.size}`:mode==='free'?`Free Play · ${puzzle.size} × ${puzzle.size} · ${DIFFICULTIES[descriptor.difficulty].name} · ${descriptor.wires?'Wires on':'Wires off'}`:`Journey · Puzzle ${descriptor.stage%3+1} of 3 · ${puzzle.size} × ${puzzle.size}`;
  $('lesson').hidden=mode!=='journey';
  $('lesson').textContent=mode==='journey'?chapters[Math.floor(descriptor.stage/3)].text:'';
  $('wire-key').hidden=!puzzle.wires.length;
  if(mode==='free'){$('size').value=descriptor.size;$('difficulty').value=descriptor.difficulty;$('wires').value=descriptor.wires?'on':'off';updateOptions();}
  renderChapters();
}
async function load(d) {
  if(loading||!validDescriptor(d))return;
  persist();loading=true;lastTick=performance.now();status('Preparing your puzzle…');
  try {
    const next=d.mode==='daily'?generatePuzzle(d.day,'daily',d.variant):d.mode==='free'?generatePractice(d.seed,d.size,d.difficulty,d.wires===true):journeyPuzzle(d.stage);
    descriptor=d;mode=d.mode;puzzle=next;
    let saved=read(saveKey());
    if(!saved&&mode==='daily')saved=importDaily(read(LEGACY+d.day));
    state=restore(saved);history=[];
    if(Array.isArray(saved?.history)){
      // Replay saved undo history backward to reject inconsistent/corrupt moves.
      const board=[...state.board],accepted=[];
      for(const entry of saved.history.slice(-500).reverse()){
        if(!entry||!Number.isInteger(entry.index)||puzzle.clues[entry.index]!==null||![null,0,1].includes(entry.prior)||![null,0,1].includes(entry.value)||board[entry.index]!==entry.value)break;
        board[entry.index]=entry.prior;accepted.unshift(entry);
      }
      history=accepted;
    }
    focusIndex=puzzle.clues.findIndex(v=>v===null);hintState=null;
    $('hint-panel').hidden=true;$('complete').close();
    createBoard();setControls();applyAppearance();
    write(NS+'active-mode',mode);if(mode==='free')write(NS+'free-active',d);if(mode==='journey')write(NS+'journey-active',d);
    status(state.completed?'This page is complete. Choose another whenever you like.':state.started?'Your puzzle is saved. Pick up where you left off.':mode==='journey'?'Read the lesson, then find your first move.':'Take your time. Your next move is yours.');
  } catch(error){console.error(error);status('This puzzle could not load. Try a new puzzle or choose Daily.');}
  finally {loading=false;lastTick=performance.now();if(state){persist();render();}}
}
function createBoard() {
  const board=$('board'),size=puzzle.size;
  board.style.setProperty('--size',size);board.dataset.size=size;board.setAttribute('aria-label',`${mode==='daily'?'Daily':mode==='free'?'Free Play':'Journey'} puzzle, ${size} rows and columns`);
  cells=puzzle.clues.map((clue,i)=>{
    const button=document.createElement('button'),mark=document.createElement('span');
    button.type='button';button.className='cell'+(clue!==null?' fixed':'');button.dataset.cell=i;button.style.setProperty('--diagonal',Math.floor(i/size)+i%size);mark.className='mark';mark.setAttribute('aria-hidden','true');button.append(mark);
    for(const {a,b,same} of puzzle.wires)if(a===i){const wire=document.createElement('span');wire.className=`wire ${b===a+size?'vertical':'horizontal'} ${same?'solid':'broken'}`;wire.setAttribute('aria-hidden','true');button.append(wire);}
    button.onclick=()=>{focusIndex=i;place(i,[0,1,null][[null,0,1].indexOf(state.board[i])]);};
    button.onfocus=()=>{focusIndex=i;};
    return {button,mark};
  });board.replaceChildren(...cells.map(c=>c.button));
}
function applyAppearance() {
  document.documentElement.classList.toggle('classic',!settings.night);document.documentElement.dataset.theme=settings.theme;
  const half=puzzle.size/2;
  const balance=settings.night
    ? `Each row and column needs exactly ${half} cyan circles and ${half} magenta squares.`
    : `Each row and column needs exactly ${half} zeros and ${half} ones.`;
  $('balance-guide').textContent=balance;
  $('balance-rule').textContent=`On this ${puzzle.size} × ${puzzle.size} board: ${balance.charAt(0).toLowerCase()+balance.slice(1)}`;
  $('edition').hidden=!settings.night;
  $('classic-look').setAttribute('aria-pressed',String(!settings.night));$('night-look').setAttribute('aria-pressed',String(settings.night));
  $('appearance-description').textContent=settings.night?'Glowing shapes · dark background':'Cream tiles · numbers · cobalt background';
  $('timer-option').checked=settings.timer;$('check-option').checked=settings.check;$('timer-stat').hidden=!settings.timer;
  $('theme').options[1].disabled=stats.solved<5;$('theme').options[2].disabled=stats.solved<15;
  if((settings.theme==='moon'&&stats.solved<5)||(settings.theme==='aurora'&&stats.solved<15))settings.theme='original';
  document.documentElement.dataset.theme=settings.theme;$('theme').value=settings.theme;
  render();
}
function showMistakes() {
  const filledLines = puzzle.axes.flat().filter(({cells}) => cells.every(i => state.board[i] !== null)).length;
  return settings.check || (puzzle.size === 8 && filledLines >= 5);
}
function render() {
  if(!state||!puzzle)return;
  info=inspect(state.board,puzzle);
  const line=hintState?.step;
  cells.forEach(({button,mark},i)=>{
    const value=state.board[i],fixed=puzzle.clues[i]!==null;
    button.dataset.value=value??'';mark.textContent=!settings.night&&value!==null?value:'';
    button.disabled=fixed||state.completed;button.tabIndex=i===focusIndex?0:-1;
    button.classList.toggle('lit',info.lit.has(i));button.classList.toggle('error',showMistakes()&&info.errors.has(i));
    const inLine=line&&(line.axis===0?Math.floor(i/puzzle.size)===line.line:line.axis===1?i%puzzle.size===line.line:i===line.index||i===line.partner);
    button.classList.toggle('hint-line',Boolean(inLine));button.classList.toggle('hinted',Boolean(line&&hintState.stage>0&&i===line.index));
    const wireLabels=puzzle.wires.filter(w=>w.a===i||w.b===i).map(w=>`${w.same?'match':'differ from'} ${locationName(w.a===i?w.b:w.a)}`);
    button.setAttribute('aria-label',`${locationName(i)}, ${value===null?'blank':name(value)}${fixed?', starting tile':''}${wireLabels.length?', '+wireLabels.join(', '):''}`);
    if(showMistakes()&&info.errors.has(i))button.setAttribute('aria-invalid','true');else button.removeAttribute('aria-invalid');
  });
  $('time').textContent=clock(state.elapsed);$('lines').textContent=`${info.linesLit}/${puzzle.size*2}`;$('hints').textContent=state.hinted.size;$('streak').textContent=streak();
  $('undo').disabled=!history.length||state.completed;$('hint').disabled=state.completed;$('restart').disabled=state.completed;
  $('total-solved').textContent=stats.solved;$('clean-solved').textContent=stats.clean;
  const best=stats.best[bestKey()];$('personal-best').textContent=best===undefined?'—':clock(best);$('best-label').textContent=`unassisted best · ${puzzle.size}×${puzzle.size}`;
  $('collection').textContent=Object.entries(stats.collections).filter(([,n])=>n>0).map(([k,n])=>`${k}: ${n}`).join(' · ')||'Your first completed puzzle starts the collection.';
}
function clearHint(){hintState=null;$('hint-panel').hidden=true;}
function place(i,value) {
  if(loading||state.completed||puzzle.clues[i]!==null||![null,0,1].includes(value)||state.board[i]===value)return;
  if(mode==='daily'&&descriptor.day!==nowDay()){load(dailyDescriptor());return;}
  elapsedTick();state.started=true;history.push({index:i,prior:state.board[i],value});if(history.length>500)history.shift();state.board[i]=value;state.moves++;clearHint();
  try{navigator.vibrate?.(8);}catch{}
  info=inspect(state.board,puzzle);
  status(showMistakes()&&info.errors.size?'Check the outlined tiles against the rules.':'');
  if(info.solved)finish();else {persist();render();}
}
function undo() {
  if(!history.length||state.completed||loading)return;
  elapsedTick();const move=history.pop();state.board[move.index]=move.prior;clearHint();status('Last move undone.');persist();render();
}
function explain(step) {
  const line=step.axis===0?`Row ${step.line+1}`:`Column ${step.line+1}`;
  if(step.rule==='wrong')return `Your entries contradict a forced solution. Clear the highlighted tile at ${locationName(step.index)}, then continue. This hint does not replace your entry.`;
  if(step.rule==='wire')return `The ${step.same?'solid':'broken'} wire means this tile must ${step.same?'match':'differ from'} ${locationName(step.partner)}. Follow the wire and compare the connected tile.`;
  if(step.rule==='triple')return 'Use the no-three rule. Two matching neighbors, or two matching tiles around a gap, cannot become a run of three. Look at the neighbors of the highlighted tile.';
  if(step.rule==='balance')return `${line} already contains ${puzzle.size/2} of one value. That value has reached its limit. Which value belongs in the remaining blanks?`;
  if(step.rule==='pattern')return `${line}: combine equal counts and the no-three rule. Consider the legal ways to finish this line, and find what they agree on at the highlighted tile.`;
  const done=puzzle.axes[step.axis].map(({cells},i)=>cells.every(index=>state.board[index]!==null)?i+1:null).filter(Boolean);
  return `${line}: compare with completed ${step.axis===0?'rows':'columns'} ${done.join(', ')}. Rule out identical patterns, then apply equal counts and the no-three rule. What do the remaining patterns agree on at the highlighted tile?`;
}
function requestHint() {
  if(state.completed||loading)return;
  if(hintState){$('hint-panel').hidden=false;return;}
  elapsedTick();state.started=true;
  const wrong=state.board.findIndex((v,i)=>v!==null&&v!==puzzle.solution[i]);
  let step;
  if(wrong!==-1)step={rule:'wrong',index:wrong,value:null,axis:0,line:Math.floor(wrong/puzzle.size)};
  else step=mode==='journey'?(teachingStep(state.board,chapters[Math.floor(descriptor.stage/3)].rule)||findDeduction(state.board,puzzle)):findDeduction(state.board,puzzle);
  if(!step){status('No deduction found here. Try undoing your last move.');return;}
  hintState={step,stage:0};state.hinted.add(step.index);
  $('hint-panel').hidden=false;$('hint-explain').hidden=false;$('hint-reveal').hidden=true;
  $('hint-message').textContent=step.rule==='wrong'?'An entry needs another look. Start with the highlighted row.':step.axis===0?`Look at row ${step.line+1}. What do its counts and neighboring tiles tell you?`:step.axis===1?`Look at column ${step.line+1}. What can you deduce?`:'Look at the highlighted connected tiles.';
  status('A place to look. Ask for an explanation when you want one.');persist();render();
}
function renderChapters() {
  $('journey-progress').textContent=`${stats.journey}/15 complete`;
  $('chapters').replaceChildren(...chapters.map((chapter,index)=>{
    const button=document.createElement('button'),title=document.createElement('strong'),progress=document.createElement('span');
    title.textContent=`${index+1}. ${chapter.title}`;
    const done=Math.max(0,Math.min(3,stats.journey-index*3));progress.textContent=done===3?'✓ Complete':stats.journey<index*3?'Locked':`${done}/3 complete`;
    button.append(title,progress);button.disabled=stats.journey<index*3;
    if(mode==='journey'&&Math.floor(descriptor.stage/3)===index)button.setAttribute('aria-current','step');
    button.onclick=()=>load({mode:'journey',stage:index*3+Math.min(done,2),id:'journey:'+(index*3+Math.min(done,2))});return button;
  }));
}
function finish() {
  elapsedTick();state.completed=true;clearHint();
  let record=false;
  if(!state.credited){
    const credited=stats.recent.includes(descriptor.id)||(mode==='daily'&&stats.days.includes(descriptor.day))||(mode==='journey'&&descriptor.stage<stats.journey);
    if(!credited){
      stats.solved++;if(!state.hinted.size)stats.clean++;
      const collection=mode==='daily'?'Daily':mode==='journey'?'Journey':`${puzzle.size}×${puzzle.size} ${DIFFICULTIES[descriptor.difficulty].name}${descriptor.wires?' · wires':''}`;
      stats.collections[collection]=(stats.collections[collection]||0)+1;
      if(!state.hinted.size&&(stats.best[bestKey()]===undefined||state.elapsed<stats.best[bestKey()])){stats.best[bestKey()]=Math.round(state.elapsed);record=true;}
      if(mode==='daily'){
        if(!stats.days.includes(descriptor.day))stats.days.push(descriptor.day);
        const legacy=read(LEGACY+'stats')||{};
        write(LEGACY+'stats',{...legacy,days:[...new Set([...(Array.isArray(legacy.days)?legacy.days.filter(validDay):[]),descriptor.day])]});
        write('room-for-play:completed:binario',descriptor.day);
        if(parent!==window)parent.postMessage({type:'room:completed',id:'binario',date:descriptor.day},location.origin);
      }
      if(mode==='journey'&&descriptor.stage===stats.journey)stats.journey=Math.min(15,stats.journey+1);
      stats.recent.push(descriptor.id);stats.recent=stats.recent.slice(-100);
    }
    state.credited=true;write(NS+'stats',stats);
  }
  persist();applyAppearance();renderChapters();
  $('complete-title').textContent=mode==='journey'&&stats.journey===15?'Your Journey is complete.':'Beautifully balanced.';
  $('complete-summary').textContent=`${puzzle.size} × ${puzzle.size} complete${settings.timer?' in '+clock(state.elapsed):''}. ${state.hinted.size?`${state.hinted.size} hinted tile${state.hinted.size===1?'':'s'}.`:'Solved without hints.'}`;
  $('complete-best').textContent=record&&settings.timer?'A new personal best for this format.':stats.solved===5?'Moonlight accent unlocked in Play your way.':stats.solved===15?'Aurora accent unlocked in Play your way.':'Another page in your collection.';
  $('continue').textContent=mode==='journey'&&descriptor.stage<14?'Next lesson':'Play Free Play';status('Every line is balanced. Puzzle complete.');const ad=$('postgame-ad')?.querySelector('img[data-src]');if(ad){ad.src=ad.dataset.src;ad.removeAttribute('data-src');}$('complete').showModal();
}
function updateOptions() {
  const small=$('size').value==='4';
  for(const option of $('difficulty').options)option.disabled=small&&option.value!=='easy';
  if(small)$('difficulty').value='easy';
  $('difficulty-description').textContent=small?'4 × 4 introduces triples, gaps, and equal counts. Choose 6 × 6 or 8 × 8 for more advanced reasoning.':DIFFICULTIES[$('difficulty').value].description+'. Difficulty follows the deductions, not just the board size.';
}
function newFree() {
  const seed=crypto.getRandomValues(new Uint32Array(3)).join('-');
  return load({mode:'free',id:'free:'+seed,seed,size:Number($('size').value),difficulty:$('difficulty').value,wires:$('wires').value==='on'});
}
function switchMode(next) {
  if(loading)return;
  if(next===mode&&state)return;
  if(next==='daily')load(dailyDescriptor());
  else if(next==='free'){
    const active=read(NS+'free-active');if(validDescriptor(active))load(active);else newFree();
  }else{
    const active=read(NS+'journey-active');
    const stage=validDescriptor(active)&&active.stage<=stats.journey?active.stage:Math.min(stats.journey,14);
    load({mode:'journey',id:'journey:'+stage,stage});
  }
}
function saveSettings(){write(NS+'settings',settings);applyAppearance();}
function publishAppearance(){
  const current=read('room-for-play:night')||{};
  write('room-for-play:night',{...current,overrides:{...current.overrides,binario:settings.night}});
  write(LEGACY+'mode',settings.night);
  if(parent!==window)parent.postMessage({type:'room:neon',enabled:settings.night},location.origin);
}
addEventListener('message',event=>{
  if(event.source!==parent||event.origin!==location.origin||event.data?.type!=='room:night')return;
  settings.night=event.data.enabled===true;saveSettings();
});
document.querySelectorAll('[data-mode]').forEach(button=>button.onclick=()=>switchMode(button.dataset.mode));
$('size').onchange=updateOptions;$('difficulty').onchange=updateOptions;
$('new-puzzle').onclick=()=>{
  if(mode==='free'&&state.started&&!state.completed){pendingAction=newFree;$('replace').showModal();}else newFree();
};
$('replace-confirm').onclick=()=>{const action=pendingAction;pendingAction=null;$('replace').close();lastTick=performance.now();action?.();};
$('replace-cancel').onclick=()=>{pendingAction=null;$('replace').close();lastTick=performance.now();};
$('undo').onclick=undo;$('hint').onclick=requestHint;
$('hint-explain').onclick=()=>{
  if(!hintState)return;hintState.stage=1;$('hint-message').textContent=explain(hintState.step);$('hint-explain').hidden=true;$('hint-reveal').hidden=false;$('hint-reveal').textContent=hintState.step.rule==='wrong'?'Clear this tile':'Reveal this move';render();
};
$('hint-reveal').onclick=()=>{if(!hintState)return;const {index,value}=hintState.step;place(index,value);};
$('hint-close').onclick=()=>{clearHint();render();};
$('restart').onclick=()=>{elapsedTick();$('restart-dialog').showModal();};
$('restart-confirm').onclick=()=>{$('restart-dialog').close();lastTick=performance.now();state.board=[...puzzle.clues];history=[];clearHint();status('Puzzle restarted. Time and hint count are kept.');persist();render();};
$('restart-cancel').onclick=()=>{$('restart-dialog').close();lastTick=performance.now();};
$('classic-look').onclick=()=>{settings.night=false;saveSettings();publishAppearance();};
$('night-look').onclick=()=>{settings.night=true;saveSettings();publishAppearance();};
$('timer-option').onchange=()=>{settings.timer=$('timer-option').checked;saveSettings();};
$('check-option').onchange=()=>{settings.check=$('check-option').checked;saveSettings();};
$('theme').onchange=()=>{settings.theme=$('theme').value;saveSettings();};
$('rules-open').onclick=()=>{elapsedTick();$('rules').showModal();};$('rules-close').onclick=()=>{$('rules').close();lastTick=performance.now();};
$('complete-close').onclick=()=>$('complete').close();
$('continue').onclick=()=>{
  $('complete').close();
  if(mode==='journey'&&descriptor.stage<14){const stage=descriptor.stage+1;load({mode:'journey',id:'journey:'+stage,stage});}else {if(mode!=='free'){$('size').value='6';$('difficulty').value='easy';}newFree();}
};
$('board').addEventListener('keydown',event=>{
  if(loading||!state||state.completed)return;
  const i=Number(event.target.dataset.cell);if(!Number.isInteger(i))return;
  if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key)){
    event.preventDefault();const size=puzzle.size;
    let next=i;
    const delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:-size,ArrowDown:size}[event.key];
    for(let tries=0;tries<state.board.length;tries++){next=(next+delta+state.board.length)%state.board.length;if(puzzle.clues[next]===null){focusIndex=next;render();cells[next].button.focus();break;}}
  }else if(['0','1','Backspace','Delete'].includes(event.key)){
    event.preventDefault();place(i,/^[01]$/.test(event.key)?Number(event.key):null);
  }
});
document.addEventListener('keydown',event=>{
  if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='z'&&!document.querySelector('dialog[open]')&&!['INPUT','SELECT','TEXTAREA'].includes(event.target.tagName)){event.preventDefault();undo();}
});
document.addEventListener('visibilitychange',()=>{lastTick=performance.now();persist();if(!document.hidden&&mode==='daily'&&descriptor?.day!==nowDay())load(dailyDescriptor());});
addEventListener('pagehide',persist);
setInterval(()=>{
  if(!state||loading)return;
  if(mode==='daily'&&descriptor.day!==nowDay()){load(dailyDescriptor());return;}
  elapsedTick();if(settings.timer)$('time').textContent=clock(state.elapsed);
  if(state.started&&!state.completed&&performance.now()-lastSave>5000){persist();lastSave=performance.now();}
},500);
let reportedHeight=0;
new ResizeObserver(()=>{const height=Math.ceil(document.querySelector('main').getBoundingClientRect().bottom+scrollY+24);if(height!==reportedHeight){reportedHeight=height;parent.postMessage({type:'room:height',height},location.origin);}}).observe(document.querySelector('main'));
updateOptions();
const active=read(NS+'active-mode');
if(active==='free'&&validDescriptor(read(NS+'free-active')))load(read(NS+'free-active'));
else if(active==='journey'&&validDescriptor(read(NS+'journey-active'))&&read(NS+'journey-active').stage<=stats.journey)load(read(NS+'journey-active'));
else load(dailyDescriptor());
