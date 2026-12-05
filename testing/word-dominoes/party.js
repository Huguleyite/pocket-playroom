// Party rounds and the Block Telephone editor adapter. No external media needed.
const partyStyle = document.createElement('style');
partyStyle.textContent = `
.party-box{padding:16px;border:1px solid #475569;border-radius:16px;background:#172238;margin:14px 0;color:#f8fafc}
.party-box h3{font-weight:800;font-size:20px;color:#fbbf24;margin-bottom:8px}
.party-box p{margin:8px 0;line-height:1.5}.party-box button{border:1px solid #64748b;border-radius:10px;padding:10px 14px;margin:4px;background:#24354d;color:white;font-weight:700;min-height:44px}
.party-box button:disabled{opacity:.45}.party-box input{width:100%;padding:12px;border-radius:10px;background:#0f172a;color:white;border:1px solid #64748b}
.party-box .primary{background:#059669}.party-box .pal{display:flex;flex-wrap:wrap;gap:6px}.party-box .pal button{width:36px;min-height:36px;padding:0;margin:2px}.party-box .on{outline:3px solid #fbbf24}
.party-box canvas{display:block;max-width:100%;touch-action:none;border-radius:12px}.edprev canvas{width:100%;height:170px;background:#0b1224}.edgrid canvas{width:100%;aspect-ratio:1;background:#0b1224}.layers{display:flex;flex-wrap:wrap;align-items:center}.layers button{padding:6px 9px;min-width:32px}.hint{font-size:12px;color:#cbd5e1}.party-gallery{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px}.party-gallery canvas{width:100%;background:#0b1224}
.reaction{display:flex;align-items:center;gap:14px}.reaction-face{font-size:42px;animation:reaction-pop .65s ease-out}.reaction p{font-size:18px;font-weight:700}
@keyframes reaction-pop{0%{transform:scale(.2) rotate(-20deg)}65%{transform:scale(1.3) rotate(10deg)}100%{transform:scale(1)}}
@keyframes domino-drop{0%{transform:rotate(0)}45%{transform:rotate(18deg) translateX(7px)}75%{transform:rotate(-6deg)}100%{transform:rotate(0)}}
.domino-hit{transform-origin:bottom right;animation:domino-drop .8s ease-in-out}
.domino-parade{display:flex;gap:14px;padding:12px 0 22px;overflow:hidden}.domino-parade i{display:block;width:24px;height:48px;border-radius:5px;background:linear-gradient(#34d399 46%,#0f172a 47%,#0f172a 52%,#34d399 53%);border:2px solid #a7f3d0;transform-origin:bottom right;animation:chain-fall 1.6s both}
@keyframes chain-fall{0%,15%{transform:rotate(0)}60%,100%{transform:rotate(72deg)}}
#tvDominoChain>div>div:last-child{font-size:14px;letter-spacing:.02em;white-space:nowrap}
@media(prefers-reduced-motion:reduce){.domino-hit,.reaction-face,.domino-parade i{animation:none}}
`;
document.head.appendChild(partyStyle);
const tvParty = document.createElement('div'); tvParty.id='tvParty';
$('tvBoardArea').appendChild(tvParty);
$('tvBoardArea').insertBefore(tvParty,$('tvDominoChain'));
const phoneParty = document.createElement('div'); phoneParty.id='phoneParty';
$('phonePanel').appendChild(phoneParty);
function partyNode(tag,text,parent,cls){const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;parent.appendChild(n);return n;}
function partyButton(parent,text,fn,disabled=false){const b=partyNode('button',text,parent);b.type='button';b.disabled=disabled;b.onclick=fn;return b;}
let partyVoice=safeLoadLocal('wdom_voice')!==false;
function stopPartyVoice(){try{window.speechSynthesis?.cancel();}catch(e){}}
function speakParty(text){
 if(!partyVoice||isMuted||!['host','demo'].includes(app.mode)||!window.speechSynthesis||!window.SpeechSynthesisUtterance)return;
 try{stopPartyVoice();const line=new SpeechSynthesisUtterance(text);line.lang='en-US';line.rate=1.04;const voice=window.speechSynthesis.getVoices().find(v=>v.localService&&/^en/i.test(v.lang));if(voice)line.voice=voice;window.speechSynthesis.speak(line);}catch(e){}
}
window.addEventListener('load',()=>{ $('muteBtn').addEventListener('click',()=>{if(isMuted)stopPartyVoice();});$('homeBtn').addEventListener('click',stopPartyVoice); });
function partySay(face,text){app.game.lastReaction={face,text,key:Date.now()+Math.random()};speakParty(text);}
const normalSend=sendToHost;
sendToHost=function(msg){msg.round=app.phoneState?.round;msg.turnToken=app.phoneState?.turnToken;normalSend(msg);};
const normalWedge=applyWedgeOnHost;
applyWedgeOnHost=function(wedge){app.game.turnToken=Date.now()+':'+Math.random();normalWedge(wedge);};
function celebrateLink(slot,name,steal){
 app.game.hitEvent={slot,key:Date.now()+Math.random()};
 const lines=steal?[name+' swooped in. Finders keepers!',name+' did the stealing. The points have changed addresses.',name+' would like to thank the previous guesser for warming up the word.']:[name+' linked it. The domino approves.',name+' has connected the dots. Wrong game, right energy.',name+' knew it all along. Allegedly.'];
 partySay(steal?'🦊':'😎',lines[Math.floor(Math.random()*lines.length)]);
}
const normalAdvance=advanceTurnOnHost;
advanceTurnOnHost=function(){
 const g=app.game;
 if(g.steal){g.activeIdx=g.steal.original;g.steal=null;}
 g.help=null;
 normalAdvance();
};
function beginSteal(slot){
 const g=app.game;
 const prior=g.steal;
 g.steal={slot,original:prior?prior.original:g.activeIdx,tried:prior?prior.tried:[g.players[g.activeIdx].id],claimant:null};
 if(!g.steal.tried.includes(g.players[g.activeIdx].id))g.steal.tried.push(g.players[g.activeIdx].id);
 g.help=null;
 if(g.steal.tried.length>=g.players.length){partySay('🤔','The word wins this exchange. More letters, fresh turn!');advanceTurnOnHost();return;}
 g.phase='steal';
 partySay('👀','A miss! Who wants to swoop in for 150 points?');
 broadcastHostState();
}
const funnyPrompts=[
 "Grandma opened her purse. Out fell a ___.",
 "There is a ___ in my shoe.",
 "The dog buried my ___ in the yard.",
 "Surprise! Your birthday cake is full of ___.",
 "Dad brought a ___ to the swimming pool.",
 "The pizza delivery came with a free ___.",
 "I opened the fridge and found a ___ wearing sunglasses.",
 "The cat thinks it is a ___.",
 "Instead of a pillow, I slept on a ___.",
 "The teacher pulled a ___ out of her lunchbox.",
 "Someone replaced all the chairs with ___.",
 "My new pet is a ___.",
 "The tooth fairy left a ___ under my pillow.",
 "The snowman has a ___ for a nose.",
 "I accidentally brushed my teeth with ___.",
 "The family photo was ruined by a flying ___.",
 "My sandwich has a secret ingredient: ___.",
 "The baby just said its first word: ___.",
 "The pirate opened his treasure chest. It was full of ___.",
 "I won first prize! It was a giant ___.",
 "The magician pulled a ___ out of his hat.",
 "At the zoo, a monkey stole my ___.",
 "The bus driver was actually a ___ in a hat.",
 "Someone put ___ in the popcorn.",
 "We went fishing and caught a ___.",
 "The king wears a ___ instead of a crown.",
 "There is a ___ taking a bath in our sink.",
 "For show-and-tell, I brought a ___.",
 "The alien came to Earth to borrow a ___.",
 "I sneezed and a ___ fell out."
];

const normalReveal=hostRevealChain;
hostRevealChain=function(){
 const g=app.game;if(!['spin','link','steal'].includes(g.phase))return;
 if(g.phase==='steal')g.phase='link';
 normalReveal();g.help=null;g.steal=null;
 if(g.round===1||g.funnyPromptOffset===undefined)g.funnyPromptOffset=Math.floor(Math.random()*funnyPrompts.length);
 g.funny={prompt:funnyPrompts[(g.funnyPromptOffset+g.round-1)%funnyPrompts.length],entries:{},votes:{},order:[],awarded:false};
 g.phase='funny_write';
 partySay('🎉','Chain down. Fill the blank with the first silly thing you think of!');
 broadcastHostState();
};
function openFunnyVote(){
 const g=app.game,f=g.funny;
 f.order=Object.keys(f.entries).map(id=>({id,sort:Math.random()})).sort((a,b)=>a.sort-b.sort).map(x=>x.id);
 if(f.order.length<2){finishFunny();return;}
 g.phase='funny_vote';broadcastHostState();
}
let intermissionTimer=null;
function cancelIntermissionTimer(){clearInterval(intermissionTimer);intermissionTimer=null;}
function resumeAfterIntermission(){
 const g=app.game;if(g.phase!=='funny_result')return;
 cancelIntermissionTimer();g.funny.resumeAt=null;g.phase='chain_end';
 if(g.round<g.maxRounds)hostStartChain();else broadcastHostState();
}
function scheduleIntermissionReturn(){
 cancelIntermissionTimer();const g=app.game;
 g.funny.resumeAt=Date.now()+20000;
 intermissionTimer=setInterval(()=>{
  if(app.game!==g||g.phase!=='funny_result'||!['host','demo'].includes(app.mode)){cancelIntermissionTimer();return;}
  if(Date.now()>=g.funny.resumeAt)resumeAfterIntermission();else broadcastHostState();
 },1000);
}
window.addEventListener('load',()=>{$('homeBtn').addEventListener('click',cancelIntermissionTimer);});
function finishFunny(){
 const g=app.game,f=g.funny;if(!f||f.awarded)return;
 const counts={};Object.values(f.votes).forEach(id=>counts[id]=(counts[id]||0)+1);
 const best=Math.max(0,...Object.values(counts));
 f.winners=best?g.players.filter(p=>(counts[p.id]||0)===best).map(p=>p.id):[];
 f.winners.forEach(id=>g.players.find(p=>p.id===id).score+=100);
 f.awarded=true;g.phase='funny_result';scheduleIntermissionReturn();partySay('😂',best?'The family has spoken. Comedy pays 100 points!':'No votes, no bonus. The comedy remains priceless.');broadcastHostState();
}
function validDrawing(grid){return Array.isArray(grid)&&grid.length===512&&grid.every(v=>Number.isInteger(v)&&v>=0&&v<=8)&&grid.some(Boolean);}
function handlePartyMessage(msg){
 const g=app.game,p=g.players.find(p=>p.id===msg.id);
 if(!p)return true;
 if(['HELP_DRAW','BUZZ','PASS_STEAL','FUNNY_ANSWER','FUNNY_VOTE','SUBMIT_LINK'].includes(msg.type)&&msg.round!==g.round)return true;
 if(['HELP_DRAW','BUZZ','PASS_STEAL','SUBMIT_LINK'].includes(msg.type)&&msg.turnToken!==g.turnToken)return true;
 if(msg.type==='HELP_DRAW'){
  if(g.phase==='link'&&g.help&&p.id!==g.players[g.activeIdx].id&&!g.help.drawings[p.id]&&validDrawing(msg.grid)){
   g.help.drawings[p.id]=msg.grid.slice();broadcastHostState();
  }return true;
 }
 if(msg.type==='BUZZ'){
  if(g.phase==='steal'&&g.steal&&!g.steal.tried.includes(p.id)){
   g.steal.claimant=p.id;g.activeIdx=g.players.indexOf(p);g.phase='link';g.wedge={id:0,name:'Stolen Link',pts:150,rule:'One guess at the missed word for 150 points. You can pass if you change your mind.'};
   app.selectedSlot=g.steal.slot;
   if(app.mode==='demo'){app.myId=p.id;app.demoActiveId=p.id;renderDemoTabs();}
   broadcastHostState();
  }return true;
 }
 if(msg.type==='PASS_STEAL'){
  if(g.steal&&g.steal.claimant===p.id&&g.phase==='link')beginSteal(g.steal.slot);
  return true;
 }
 if(msg.type==='FUNNY_ANSWER'){
  if(g.phase==='funny_write'&&typeof msg.text==='string'&&msg.text.trim()&&!g.funny.entries[p.id]){
   g.funny.entries[p.id]=msg.text.trim().slice(0,120);
   if(Object.keys(g.funny.entries).length===g.players.length)openFunnyVote();else broadcastHostState();
  }return true;
 }
 if(msg.type==='FUNNY_VOTE'){
  const f=g.funny;
  if(g.phase==='funny_vote'&&Number.isInteger(msg.choice)&&msg.choice>=0&&msg.choice<f.order.length&&!Object.hasOwn(f.votes,p.id)){
   const target=f.order[msg.choice];if(target===p.id)return true;
   f.votes[p.id]=target;
   if(Object.keys(f.votes).length===g.players.length)finishFunny();else broadcastHostState();
  }return true;
 }
 if(msg.type==='SUBMIT_LINK'&&g.steal&&msg.slot!==g.steal.slot)return true;
 return false;
}
const normalState=buildStateForPhone;
buildStateForPhone=function(id){
 const g=app.game,s=normalState(),f=g.funny,me=id||app.myId;
 s.turnToken=g.turnToken;
 s.reaction=g.lastReaction;
 s.steal=g.steal?{slot:g.steal.slot,eligible:!g.steal.tried.includes(me),claimant:g.steal.claimant}:null;
 s.help=g.help?{slot:g.help.slot,word:me!==s.activeId?g.chain[g.help.slot]:null,sent:!!g.help.drawings[me],drawings:me===s.activeId?Object.entries(g.help.drawings).map(([id,grid])=>({name:g.players.find(p=>p.id===id)?.name||'Helper',grid})):[]}:null;
 s.funny=f?{prompt:f.prompt,resumeSeconds:f.resumeAt?Math.max(0,Math.ceil((f.resumeAt-Date.now())/1000)):null,submitted:!!f.entries[me],voted:Object.hasOwn(f.votes,me),count:Object.keys(f.entries).length,voteCount:Object.keys(f.votes).length,entries:['funny_vote','funny_result'].includes(g.phase)?f.order.map((id,i)=>({choice:i,text:f.entries[id],mine:id===me,name:g.phase==='funny_result'?g.players.find(p=>p.id===id).name:null})):[],winners:f.winners||[]}:null;
 return s;
};
const normalTV=renderTV;
let seenHit=null,seenReaction=null;
renderTV=function(){
 normalTV();const g=app.game;tvParty.replaceChildren();if(g.phase==='lobby')return;
 const intermission=g.phase.startsWith('funny_');
 [$('tvDominoChain'),$('tvClues'),$('tvActiveWedge').closest('.rounded-2xl')].forEach(n=>n.style.display=intermission?'none':'');
 if(g.lastReaction){const box=partyNode('div','',tvParty,'party-box reaction');const face=partyNode('span',g.lastReaction.face,box,'reaction-face');face.style.fontSize='42px';if(seenReaction===g.lastReaction.key)face.style.animation='none';seenReaction=g.lastReaction.key;partyNode('p',g.lastReaction.text,box);partyButton(box,'Voice: '+(partyVoice?'ON':'OFF'),()=>{partyVoice=!partyVoice;safeSaveLocal('wdom_voice',partyVoice);if(!partyVoice)stopPartyVoice();renderTV();});}
 const cards=$('tvDominoChain').children;
 if(g.hitEvent&&seenHit!==g.hitEvent.key){const card=cards[g.hitEvent.slot*2];if(card)card.classList.add('domino-hit');seenHit=g.hitEvent.key;}
 if(g.phase==='steal'){
  $('tvPhaseBanner').textContent='STEAL! First buzz gets one guess at Word '+(g.steal.slot+1)+'.';
  const box=partyNode('div','',tvParty,'party-box');partyNode('h3','Someone knows it. Probably.',box);partyNode('p','Other players: buzz on your phone for 150 points. No timer.',box);
  partyButton(box,'No takers — next turn',()=>advanceTurnOnHost());
 }
 if(g.help&&g.phase==='link'){
  const box=partyNode('div','',tvParty,'party-box');partyNode('h3','Crowd Help · Word '+(g.help.slot+1),box);partyNode('p','Helpers: build a picture on your phone and send it. No written letters or spelling. The guesser receives the pictures privately.',box);
  partyNode('p',Object.keys(g.help.drawings).length+' of '+(g.players.length-1)+' clues delivered. The guesser can answer whenever ready.',box);
 }
 if(g.phase.startsWith('funny_')){
  $('tvStartRoundBtn').classList.add('hidden');$('tvRevealBtn').classList.add('hidden');
  $('tvPhaseBanner').textContent='Funny-answer intermission';
  const f=g.funny,box=partyNode('div','',tvParty,'party-box');partyNode('h3',f.prompt,box);
  if(g.phase==='funny_write'){
   const parade=partyNode('div','',box,'domino-parade');parade.setAttribute('aria-label','Chain complete');for(let i=0;i<5;i++){const tile=partyNode('i','',parade);tile.style.animationDelay=(i*.15)+'s';}
   partyNode('p','Fill the blank with one word or a short phrase. Go with your first silly thought! Answers stay secret until the reveal. '+Object.keys(f.entries).length+'/'+g.players.length+' submitted.',box);
   partyButton(box,'Reveal submitted answers',openFunnyVote,Object.keys(f.entries).length<2);
   partyButton(box,'Skip intermission',()=>{f.winners=[];f.awarded=true;g.phase='funny_result';scheduleIntermissionReturn();broadcastHostState();});
  }else{
   f.order.forEach((id,i)=>partyNode('p',String.fromCharCode(65+i)+'. '+f.entries[id]+(g.phase==='funny_result'?' — '+g.players.find(p=>p.id===id).name:''),box));
   if(g.phase==='funny_vote'){
    partyNode('p','Vote on your phone. No voting for yourself. '+Object.keys(f.votes).length+'/'+g.players.length+' voted.',box);partyButton(box,'Finish voting',finishFunny);
   }else{
    partyNode('p',f.winners.length?'Funniest: '+g.players.filter(p=>f.winners.includes(p.id)).map(p=>p.name).join(' & ')+' · +100 each':'No comedy bonus this time.',box);
    const seconds=Math.max(0,Math.ceil((f.resumeAt-Date.now())/1000));
    partyNode('p',g.round>=g.maxRounds?'Final scores in '+seconds+' seconds…':'Next chain starts in '+seconds+' seconds…',box);
    partyButton(box,g.round>=g.maxRounds?'Show final scores now':'Start next chain now',resumeAfterIntermission);
   }
  }
 }else if(g.phase!=='chain_end'){$('tvStartRoundBtn').classList.add('hidden');}
};
let helperEditor=null,helperKey='';
const blockDrafts=new Map(),funnyDrafts=new Map();
const normalPhone=renderPhone;
renderPhone=function(){
 const preserveFunnyFocus=document.activeElement?.id==='funnyAnswer';
 const caret=preserveFunnyFocus?[document.activeElement.selectionStart,document.activeElement.selectionEnd]:null;
 normalPhone();const s=app.phoneState;if(!s)return;
 if(!s.funny)funnyDrafts.clear();
 if(s.phase==='lobby'){blockDrafts.clear();funnyDrafts.clear();}
 if(s.phase.startsWith('funny_'))$('phoneStatusBox').textContent=s.phase==='funny_write'?'Quick comedy break! Fill in the blank.':s.phase==='funny_vote'?'The answers are in. Pick your favorite.':'Comedy results are in!';
 const key=s.phase==='link'&&s.help&&s.activeId!==app.myId&&!s.help.sent?s.turnToken+':'+app.myId:'';
 if(key&&key===helperKey&&helperEditor)return;
 if(helperEditor&&helperKey)blockDrafts.set(helperKey,helperEditor.editor);
 helperKey=key;helperEditor=null;phoneParty.replaceChildren();
 if(s.phase==='lobby')return;
 if(s.phase==='steal'){
  $('phoneStatusBox').textContent='Steal opportunity!';const box=partyNode('div','',phoneParty,'party-box');partyNode('h3','Know Word '+(s.steal.slot+1)+'?',box);
  partyButton(box,s.steal.eligible?'BUZZ IN · 150 points':'You already had a guess',()=>sendToHost({type:'BUZZ'}),!s.steal.eligible);
 }
 if(s.steal?.claimant===app.myId&&s.phase==='link'){
  app.selectedSlot=s.steal.slot;renderSlotButtons(s);
  [...$('phoneSlotButtons').children].forEach((b,i)=>b.disabled=i+1!==s.steal.slot);
  partyButton(phoneParty,'Pass this steal',()=>sendToHost({type:'PASS_STEAL'}));
 }
 if(s.help&&s.phase==='link'){
  const box=partyNode('div','',phoneParty,'party-box');
  if(s.activeId!==app.myId){
   if(s.help.sent){partyNode('h3','Clue delivered!',box);partyNode('p','Watch the guesser put the pieces together.',box);}
   else{partyNode('h3','Build a clue for '+s.help.word,box);partyNode('p','Word '+(s.help.slot+1)+'. Use a picture, no letters or spelling. Tap blocks to place or erase. Layers add height.',box);helperEditor=new HelpBlockEditor(box,grid=>sendToHost({type:'HELP_DRAW',grid}),blockDrafts.get(key));}
  }else{
   partyNode('h3','Pictures from your crowd',box);partyNode('p',s.help.drawings.length?'Your helpers have suggestions for Word '+(s.help.slot+1)+'.':'Your family is building visual clues. You can still guess now.',box);
   const gallery=partyNode('div','',box,'party-gallery');s.help.drawings.forEach(d=>{const item=partyNode('div','',gallery);partyNode('p',d.name,item);const cv=partyNode('canvas','',item);cv.width=300;cv.height=230;drawHelpPreview(cv,d.grid,.6);});
  }
 }
 if(s.phase.startsWith('funny_')){
  const f=s.funny,box=partyNode('div','',phoneParty,'party-box');partyNode('h3',f.prompt,box);
  if(s.phase==='funny_write'){
   partyNode('p','One word or a short phrase is plenty. Go with your first silly thought.',box);
   if(f.submitted)partyNode('p','Answer locked in. Keep your poker face.',box);
   else{const input=partyNode('input','',box),draftKey=app.myId+':'+s.round+':'+f.prompt;input.id='funnyAnswer';input.maxLength=120;input.placeholder='One silly word or short phrase…';input.setAttribute('aria-label','Funny answer');input.value=funnyDrafts.get(draftKey)||'';input.oninput=()=>funnyDrafts.set(draftKey,input.value);const submit=()=>{if(input.value.trim()){funnyDrafts.delete(draftKey);sendToHost({type:'FUNNY_ANSWER',text:input.value});}};input.onkeydown=e=>{if(e.key==='Enter')submit();};partyButton(box,'Lock in answer',submit);}
  }else if(s.phase==='funny_vote'){
   partyNode('p',f.voted?'Vote locked in.':'Pick the funniest. Authors stay secret until the results.',box);
   f.entries.forEach(e=>partyButton(box,String.fromCharCode(65+e.choice)+'. '+e.text+(e.mine?' (yours)':''),()=>sendToHost({type:'FUNNY_VOTE',choice:e.choice}),f.voted||e.mine));
  }else partyNode('p',(s.round>=s.maxRounds?'Final scores':'Next chain')+' in '+f.resumeSeconds+' seconds. Results are on the shared board!',box);
 }
 if(preserveFunnyFocus&&$('funnyAnswer')){$('funnyAnswer').focus({preventScroll:true});$('funnyAnswer').setSelectionRange(...caret);}
};
// Block Telephone's 8×8×8 grid, palette, layers, undo, and pointer painting.
const G=8,CELLS=512,COLORS=['#ef4444','#f99333','#ffce32','#88e7bf','#4dbfe8','#b583e5','#fff0d7','#35303e'];
function idx(x,y,z){return x+z*8+y*64;}
function vib(){} // Keep shared editor interactions quiet during guessing.
const sfx={place(){},erase(){}};
// Reused from Block Telephone: shaded voxel faces, studs and a toy baseplate.
const RGB=COLORS.map(c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)));
function renderVoxels(ctx, W, H, grid, yaw, o = {}) {
  const pitch = o.pitch == null ? 0.62 : o.pitch;
  { let h = 0; for (let i = 0; i < CELLS; i++) h = (h * 31 + grid[i]) | 0;
    const key = 0 + '|' + yaw + '|' + pitch + '|' + (o.layer == null ? '' : o.layer) + '|' + W + '|' + H + '|' + (o.fit || '') + '|' + (o.dy || 0) + '|' + h;
    if (ctx.canvas._rk === key) return; ctx.canvas._rk = key; }
  const cp = Math.cos(pitch), sp = Math.sin(pitch), cy = Math.cos(yaw), sy = Math.sin(yaw);
  const s = Math.min(W, H) / ((o.fit || 12.6) * 1.16);
  const ox = W / 2, oy = H / 2 + (o.dy || 0) * s;
  const proj = (X, Y, Z) => { const xr = X * cy - Z * sy, zr = X * sy + Z * cy; return [ox + xr * s, oy - ((Y - 2.3) * cp - zr * sp) * s]; };
  ctx.clearRect(0, 0, W, H);
  if (o.bg) {
    ctx.drawImage(spaceBg(W, H), 0, 0);
    ctx.save(); ctx.translate(ox, oy + 2.68 * cp * s); ctx.scale(1, Math.max(.3, sp)); ctx.globalCompositeOperation = 'lighter';
    const gl = ctx.createRadialGradient(0, 0, s * .5, 0, 0, s * 6.4); gl.addColorStop(0, 'rgba(70,220,255,.42)'); gl.addColorStop(.55, 'rgba(120,90,255,.2)'); gl.addColorStop(1, 'rgba(120,90,255,0)');
    ctx.fillStyle = gl; ctx.fillRect(-s * 6.4, -s * 6.4, s * 12.8, s * 12.8); ctx.restore();
  }
  const vox = [];
  for (let y = 0; y < G; y++) for (let z = 0; z < G; z++) for (let x = 0; x < G; x++) {
    const v = grid[idx(x, y, z)];
    if (!v) continue;
    const X = x - 4 + 0.5, Z = z - 4 + 0.5, Y = y + 0.5;
    const zr = X * sy + Z * cy;
    vox.push({ x, y, z, v, top: y === G - 1 || !grid[idx(x, y + 1, z)], dep: (Y - 4) * sp + zr * cp });
  }
  vox.sort((a, b) => a.dep - b.dep);
  const lw = Math.max(1, s * 0.035);
  const polys = (p, fill, stroke) => {
    ctx.beginPath(); ctx.moveTo(p[0][0], p[0][1]);
    for (let i = 1; i < p.length; i++) ctx.lineTo(p[i][0], p[i][1]);
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
  };
  const studs = s > 9;
  const stud = (cx, y, cz, r, h, col, alpha) => {
    const n = 8, base = [], top = [];
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, px = cx + Math.cos(a) * r, pz = cz + Math.sin(a) * r; base.push(proj(px, y, pz)); top.push(proj(px, y + h, pz)); }
    ctx.globalAlpha = alpha;
    for (let i = 0; i < n; i++) {
      const a = (i + 0.5) / n * Math.PI * 2, nz = Math.cos(a) * sy + Math.sin(a) * cy;
      if (nz <= 0) continue;
      const j = (i + 1) % n, nx = Math.cos(a) * cy - Math.sin(a) * sy;
      polys([base[i], base[j], top[j], top[i]], col(0.8 - 0.17 * nx), null);
    }
    polys(top, col(1.16), null);
    const c = proj(cx - r * 0.3, y + h, cz - r * 0.3);
    ctx.fillStyle = 'rgba(255,255,255,.38)'; ctx.beginPath(); ctx.arc(c[0], c[1], Math.max(0.6, s * 0.045), 0, 7); ctx.fill();
    ctx.globalAlpha = 1;
  };
  const drawVox = (b, alpha) => {
    const X0 = b.x - 4, X1 = X0 + 1, Y0 = b.y, Y1 = b.y + 1, Z0 = b.z - 4, Z1 = Z0 + 1;
    const [r, g, bl] = RGB[b.v - 1] || [200, 200, 200];
    const col = k => `rgb(${Math.min(255, r * k) | 0},${Math.min(255, g * k) | 0},${Math.min(255, bl * k) | 0})`;
    const edge = alpha < 1 ? null : 'rgba(0,0,0,.30)';
    ctx.globalAlpha = alpha;
    const sides = [
      { n: [1, 0], q: [[X1, Y0, Z0], [X1, Y0, Z1], [X1, Y1, Z1], [X1, Y1, Z0]] },
      { n: [-1, 0], q: [[X0, Y0, Z1], [X0, Y0, Z0], [X0, Y1, Z0], [X0, Y1, Z1]] },
      { n: [0, 1], q: [[X1, Y0, Z1], [X0, Y0, Z1], [X0, Y1, Z1], [X1, Y1, Z1]] },
      { n: [0, -1], q: [[X0, Y0, Z0], [X1, Y0, Z0], [X1, Y1, Z0], [X0, Y1, Z0]] }
    ];
    for (const f of sides) {
      const nz = f.n[0] * sy + f.n[1] * cy;
      if (nz <= 0.001) continue;
      const nx = f.n[0] * cy - f.n[1] * sy;
      polys(f.q.map(p => proj(p[0], p[1], p[2])), col(0.74 - 0.17 * nx), edge);
    }
    const topP = [[X0, Y1, Z0], [X1, Y1, Z0], [X1, Y1, Z1], [X0, Y1, Z1]].map(p => proj(p[0], p[1], p[2]));
    polys(topP, col(1.08), edge);
    if (alpha >= 1) {
      ctx.fillStyle = 'rgba(255,255,255,.17)'; ctx.beginPath(); ctx.moveTo(topP[0][0], topP[0][1]); ctx.lineTo(topP[1][0], topP[1][1]); ctx.lineTo(topP[3][0], topP[3][1]); ctx.closePath(); ctx.fill();
      if (studs && b.top) stud(b.x - 4 + 0.5, Y1, b.z - 4 + 0.5, 0.29, 0.17, col, 1);
    }
    ctx.globalAlpha = 1;
  };
  // toy baseplate
  const basePlate = () => {
    const E = 4.45, Yb = -0.38, pl = [92, 140, 215];
    const pc = k => `rgb(${Math.min(255, pl[0] * k) | 0},${Math.min(255, pl[1] * k) | 0},${Math.min(255, pl[2] * k) | 0})`;
    const sidesB = [
      { n: [1, 0], q: [[E, Yb, -E], [E, Yb, E], [E, 0, E], [E, 0, -E]] }, { n: [-1, 0], q: [[-E, Yb, E], [-E, Yb, -E], [-E, 0, -E], [-E, 0, E]] },
      { n: [0, 1], q: [[E, Yb, E], [-E, Yb, E], [-E, 0, E], [E, 0, E]] }, { n: [0, -1], q: [[-E, Yb, -E], [E, Yb, -E], [E, 0, -E], [-E, 0, -E]] }
    ];
    ctx.globalAlpha = 1;
    for (const f of sidesB) { const nz = f.n[0] * sy + f.n[1] * cy; if (nz <= 0.001) continue; const nx = f.n[0] * cy - f.n[1] * sy; polys(f.q.map(p => proj(p[0], p[1], p[2])), pc(0.62 - 0.15 * nx), 'rgba(0,0,0,.28)'); }
    polys([[-E, 0, -E], [E, 0, -E], [E, 0, E], [-E, 0, E]].map(p => proj(p[0], p[1], p[2])), pc(1), o.bg ? 'rgba(140,240,255,.95)' : 'rgba(0,0,0,.28)');
    if (studs) {
      const list = [];
      for (let z = 0; z < G; z++) for (let x = 0; x < G; x++) if (!grid[idx(x, 0, z)]) list.push({ x, z, dep: (x - 4 + 0.5) * sy + (z - 4 + 0.5) * cy });
      list.sort((a, b) => a.dep - b.dep);
      for (const q of list) stud(q.x - 4 + 0.5, 0, q.z - 4 + 0.5, 0.22, 0.09, pc, 1);
    }
  };
  // floor
  const plane = (Y, a) => {
    ctx.globalAlpha = 1;
    polys([[-4, Y, -4], [4, Y, -4], [4, Y, 4], [-4, Y, 4]].map(p => proj(p[0], p[1], p[2])), `rgba(255,255,255,${a})`, null);
    ctx.strokeStyle = 'rgba(255,255,255,.16)'; ctx.lineWidth = Math.max(1, lw * 0.6);
    ctx.beginPath();
    for (let i = 0; i <= G; i++) {
      let a1 = proj(-4 + i, Y, -4), a2 = proj(-4 + i, Y, 4); ctx.moveTo(a1[0], a1[1]); ctx.lineTo(a2[0], a2[1]);
      a1 = proj(-4, Y, -4 + i); a2 = proj(4, Y, -4 + i); ctx.moveTo(a1[0], a1[1]); ctx.lineTo(a2[0], a2[1]);
    }
    ctx.stroke();
  };
  const L = o.layer;
  if (L == null) {
    basePlate();
    for (const b of vox) drawVox(b, 1);
  } else {
    basePlate();
    if (L === 0) plane(0, 0.14);
    for (const b of vox) if (b.y < L) drawVox(b, 1);
    if (L > 0) plane(L, 0.12);
    for (const b of vox) if (b.y >= L) drawVox(b, b.y === L ? 1 : 0.16);
  }
}

function drawHelpPreview(cv,grid,yaw){
 renderVoxels(cv.getContext('2d'),cv.width,cv.height,grid,yaw,{fit:11.6});
}
class HelpBlockEditor{
 constructor(parent,send,draft){
  this.el=partyNode('div','',parent);this.send=send;
  this.editor=draft||{grid:new Uint8Array(CELLS),layer:0,color:1,k:0,yaw:.5,off:0,pitch:.66,undo:[],dirty:false,sent:false};
  this.el.innerHTML='<div class="edprev"><canvas width="400" height="220" aria-label="Rotating clue preview"></canvas><div class="rot"><button id="rl" aria-label="Rotate left">⟲</button><button id="rr" aria-label="Rotate right">⟳</button></div></div><div class="edgrid"><canvas width="400" height="400" aria-label="Clue block drawing grid"></canvas></div><div class="layers"><span class="hint">LAYER ↑</span>'+Array.from({length:8},(_,i)=>'<button data-l="'+i+'">'+(i+1)+'</button>').join('')+'</div><div class="pal">'+COLORS.map((c,i)=>'<button data-c="'+(i+1)+'" style="background:'+c+'" aria-label="Color '+(i+1)+'"></button>').join('')+'</div><div class="acts"><button id="undo" aria-label="Undo">↶ Undo</button><button id="clr" aria-label="Clear">🗑 Clear</button><button id="done" class="primary">Send clue ✔</button></div>';
  this.editor.gcv=this.el.querySelector('.edgrid canvas');this.bindEditor();
  const refresh=()=>{if(!this.el.isConnected)return;this.drawGrid(this.editor.gcv.getContext('2d'),400,400);drawHelpPreview(this.el.querySelector('.edprev canvas'),this.editor.grid,this.editor.k*Math.PI/2+.5);};
  this.el.addEventListener('pointerup',refresh);this.el.addEventListener('pointermove',refresh);this.el.addEventListener('pointerdown',()=>requestAnimationFrame(refresh));this.el.addEventListener('click',refresh);refresh();
 }
  toGrid(dx, dz) {
    const k = this.editor.k & 3, yaw = k * Math.PI / 2, c = Math.round(Math.cos(yaw)), s = Math.round(Math.sin(yaw));
    const u = dx - 3.5, v = dz - 3.5, X = u * c + v * s, Z = -u * s + v * c;
    return [Math.round(X + 3.5), Math.round(Z + 3.5)];
  }
  drawGrid(ctx, W, H) {
    const ed = this.editor; if (!ed) return;
    const cs = W / G, pad = Math.max(1, cs * 0.05);
    ctx.clearRect(0, 0, W, H);
    for (let dz = 0; dz < G; dz++) for (let dx = 0; dx < G; dx++) {
      const [x, z] = this.toGrid(dx, dz);
      const v = ed.grid[idx(x, ed.layer, z)];
      let col = '#fff1d8', a = 1;
      if (v) col = COLORS[v - 1];
      else for (let y = ed.layer - 1; y >= 0; y--) { const b = ed.grid[idx(x, y, z)]; if (b) { col = COLORS[b - 1]; a = 0.28; break; } }
      ctx.globalAlpha = a; ctx.fillStyle = col;
      ctx.beginPath(); ctx.roundRect(dx * cs + pad, dz * cs + pad, cs - pad * 2, cs - pad * 2, cs * 0.14); ctx.fill();
    }
    ctx.globalAlpha = 1; ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.font = `800 ${Math.round(cs * 0.3)}px system-ui`; ctx.textAlign = 'center';
    ctx.fillText('▼ front', W / 2, H - cs * 0.12);
  }
  bindEditor() {
    const ed = this.editor, el = this.el;
    const sync = () => {
      el.querySelectorAll('.layers button').forEach(b => b.classList.toggle('on', +b.dataset.l === ed.layer));
      el.querySelectorAll('.pal button').forEach(b => b.classList.toggle('on', +b.dataset.c === ed.color));
    };
    sync();
    el.querySelectorAll('.layers button').forEach(b => b.onclick = () => { ed.layer = +b.dataset.l; sync(); });
    el.querySelectorAll('.pal button').forEach(b => b.onclick = () => { ed.color = +b.dataset.c; sync(); });
    el.querySelector('#rl').onclick = () => { ed.k--; ed.off = 0; ed.pitch = 0.66; };
    el.querySelector('#rr').onclick = () => { ed.k++; ed.off = 0; ed.pitch = 0.66; };
    const pushUndo = () => { ed.undo.push(ed.grid.slice()); if (ed.undo.length > 40) ed.undo.shift(); };
    el.querySelector('#undo').onclick = () => { if (ed.undo.length) { ed.grid = ed.undo.pop(); ed.dirty = true; } };
    const clr = el.querySelector('#clr');
    clr.onclick = () => {
      if (!ed.clearSure) { ed.clearSure = true; clr.textContent = '❓'; setTimeout(() => { ed.clearSure = false; clr.textContent = '🗑'; }, 2000); return; }
      pushUndo(); ed.grid = new Uint8Array(CELLS); ed.dirty = true; ed.clearSure = false; clr.textContent = '🗑';
    };
    const rnd = el.querySelector('#rnd');
    if (rnd) rnd.onclick = () => { pushUndo(); const n = 8 + Math.floor(Math.random() * 25), c = 1 + Math.floor(Math.random() * 8); for (let i = 0; i < n; i++) { const x = 1 + Math.floor(Math.random() * 6), z = 1 + Math.floor(Math.random() * 6), h = 1 + Math.floor(Math.random() * 4); for (let y = 0; y < h; y++) ed.grid[idx(x, y, z)] = Math.random() < 0.7 ? c : 1 + Math.floor(Math.random() * 8); } ed.dirty = true; };
    const done = el.querySelector('#done');
    done.onclick = () => {
      if (!ed.sure) { ed.sure = true; done.textContent = 'Sure? Tap again'; done.classList.add('sure'); setTimeout(() => { if (!ed.sent) { ed.sure = false; done.textContent = 'Done ✔'; done.classList.remove('sure'); } }, 2200); return; }
      this.submit(false);
    };
    // painting on the layer grid
    const gcv = ed.gcv; let mode = null, lastCell = -1, painting = false;
    const cellAt = e => { const r = gcv.getBoundingClientRect(); const dx = Math.floor((e.clientX - r.left) / r.width * G), dz = Math.floor((e.clientY - r.top) / r.height * G); if (dx < 0 || dz < 0 || dx >= G || dz >= G) return null; return this.toGrid(dx, dz); };
    const apply = c => {
      if (!c) return; const [x, z] = c, i = idx(x, ed.layer, z); if (i === lastCell) return; lastCell = i;
      if (mode === 'place') { if (ed.grid[i] !== ed.color) { ed.grid[i] = ed.color; ed.dirty = true; vib(8); sfx.place(ed.color); } }
      else if (ed.grid[i]) { ed.grid[i] = 0; ed.dirty = true; vib(8); sfx.erase(); }
    };
    gcv.addEventListener('pointerdown', e => {
      if (ed.sent) return; e.preventDefault(); const c = cellAt(e); if (!c) return;
      painting = true; lastCell = -1; gcv.setPointerCapture(e.pointerId); pushUndo();
      mode = ed.grid[idx(c[0], ed.layer, c[1])] === ed.color ? 'erase' : 'place'; apply(c);
    });
    gcv.addEventListener('pointermove', e => { if (painting) apply(cellAt(e)); });
    const up = () => { painting = false; };
    gcv.addEventListener('pointerup', up); gcv.addEventListener('pointercancel', up);
  }

 submit(){if(!this.editor.grid.some(Boolean)){showToast('Add a few blocks before sending.');return;}if(this.editor.sent)return;this.editor.sent=true;this.send(Array.from(this.editor.grid));}
}
