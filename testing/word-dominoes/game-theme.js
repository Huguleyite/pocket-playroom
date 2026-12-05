// Presentation adapter: the host remains authoritative for all gameplay.
const themeEl=(tag,cls,text,parent)=>{const n=document.createElement(tag);n.className=cls;if(text!==undefined)n.textContent=text;if(parent)parent.appendChild(n);return n;};
const mascot=(kind,parent,cls='')=>{const n=themeEl('span','mascot mascot-'+kind+' '+cls,undefined,parent);n.setAttribute('aria-hidden','true');return n;};
const characterKind=i=>['coral','mint','grandma','gold'][i%4];
const stageToolbar=$('tvRoomBadge').parentElement.parentElement;stageToolbar.classList.add('stage-toolbar');
$('tvPeerStatus').classList.add('stage-peer-status');
$('tvRoundBadge').classList.add('game-round');document.querySelector('body>header').appendChild($('tvRoundBadge'));
document.querySelector('.header-controls').prepend($('tvRoomBadge'));
const stageHeading=themeEl('div','stage-heading');
const headingCopy=themeEl('div','stage-heading-copy',undefined,stageHeading);
const stageBadge=themeEl('p','task-chip','YOUR TURN',headingCopy);
headingCopy.appendChild($('tvPhaseBanner'));
const duo=themeEl('div','stage-duo',undefined,stageHeading);mascot('coral',duo);mascot('gold',duo);
$('tvBoardArea').prepend(stageHeading);
const stageMain=themeEl('div','stage-main',undefined,$('tvBoardArea'));
const chainArea=themeEl('div','stage-chain-area',undefined,stageMain);chainArea.append($('tvDominoChain'),$('tvClues'));
const rail=$('tvActiveWedge').closest('.rounded-2xl');rail.className='stage-rail rounded-2xl';stageMain.append(rail);
const railWheel=themeEl('div','rail-wheel',undefined);railWheel.setAttribute('aria-hidden','true');railWheel.innerHTML='<i></i>';
rail.insertBefore(railWheel,$('tvActiveWedge').parentElement.nextSibling);
const railPoints=themeEl('div','rail-points','+200 POINTS',rail);
const railSpeech=themeEl('div','rail-speech',"You've got this. Probably.",rail);mascot('mint',rail,'rail-mascot');
const scoreWrap=$('tvScoreboard').parentElement;scoreWrap.classList.add('stage-scores');$('tvBoardArea').append(tvParty,scoreWrap);
const stageFooter=themeEl('p','stage-footer','Guess on your phone · No rush',$('tvBoardArea'));
const phoneOwner=$('phonePlayerName').parentElement.parentElement;phoneOwner.classList.add('phone-owner');
const phoneIdentity=themeEl('div','phone-identity',undefined,document.querySelector('body>header'));
const guessHeading=themeEl('div','guess-heading',undefined);guessHeading.innerHTML='<h2>What\'s the<br><em>missing word?</em></h2>';mascot('coral',guessHeading);
$('phoneLinkBox').before(guessHeading);
const phoneWedge=themeEl('div','phone-wedge');$('phoneLinkBox').prepend(phoneWedge);
const guessTile=themeEl('div','guess-domino');
const guessClue=themeEl('div','guess-clue');
const guessContext=themeEl('p','guess-context');
$('phoneSlotButtons').after(guessTile,guessClue,guessContext);
$('phoneWordInput').placeholder='Your word…';$('phoneWordInput').setAttribute('inputmode','none');$('phoneWordInput').autocomplete='off';
$('submitLinkBtn').textContent='Place word';
const keyboard=themeEl('div','word-keyboard',undefined,$('phoneLinkBox'));keyboard.setAttribute('aria-label','Word keyboard');
for(const row of ['QWERTYUIOP','ASDFGHJKL','⌫ZXCVBNM↵']){
 const line=themeEl('div','keyboard-row',undefined,keyboard);
 for(const key of row){const b=themeEl('button','keyboard-key',key,line);b.type='button';b.setAttribute('aria-label',key==='⌫'?'Backspace':key==='↵'?'Submit word':key);b.onclick=()=>{const input=$('phoneWordInput');if(key==='↵'){submitPhoneLink();return;}input.value=key==='⌫'?input.value.slice(0,-1):(input.value+key).slice(0,30);input.dispatchEvent(new Event('input',{bubbles:true}));};}
}
const localView=themeEl('div','local-view-switch',undefined,$('workspaceView'));
let localViewWasChosen=false;
for(const [name,value]of [['Shared board','board'],['Controller','controller']]){const b=themeEl('button','',name,localView);b.type='button';b.onclick=()=>{localViewWasChosen=true;document.body.dataset.localView=value;localView.querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b));};}
window.addEventListener('resize',()=>{if(app.mode==='demo'&&!localViewWasChosen)document.body.dataset.localView=innerWidth<800&&app.game.phase!=='lobby'?'controller':'both';});
function syncThemeMode(){
 document.body.dataset.mode=app.mode||'home';document.body.dataset.phase=app.game?.phase||'lobby';
 if(app.mode==='demo'&&!document.body.dataset.localView)document.body.dataset.localView=innerWidth<800?'controller':'both';
 if(app.mode==='demo'&&app.game.phase==='lobby')document.body.dataset.localView='both';
}
function avatar(parent,i){const a=themeEl('span','player-avatar',undefined,parent);mascot(characterKind(i),a);return a;}
const themeBaseTV=renderTV;
renderTV=function(){
 themeBaseTV();syncThemeMode();const g=app.game;if(g.phase==='lobby')return;
 if(app.mode==='demo'&&innerWidth<800&&document.body.dataset.localView==='both')document.body.dataset.localView='controller';
 stageBadge.textContent=g.phase.startsWith('funny_')?'COMEDY BREAK':g.phase==='steal'?'STEAL OPPORTUNITY':g.phase==='chain_end'?'THAT’S A WRAP':'YOUR TURN';
 if(['spin','link'].includes(g.phase)){
  $('tvPhaseBanner').replaceChildren(document.createTextNode((g.players[g.activeIdx]?.name||'Player')+', '),themeEl('em','',g.phase==='spin'?'give it a spin.':'make your move.'));
 }
 $('tvRoundBadge').textContent='CHAIN '+g.round+' / '+g.maxRounds;
 const selected=!g.solvedSlots[app.selectedSlot]?app.selectedSlot:[1,2,3].find(i=>!g.solvedSlots[i]);
 const cards=[...$('tvDominoChain').children].filter(n=>n.tagName==='DIV');
 cards.forEach((card,i)=>{
  card.classList.add('word-domino');card.classList.toggle('anchor',i===0||i===4);card.classList.toggle('solved',g.solvedSlots[i]&&i>0&&i<4);card.classList.toggle('selected',i===selected);
  const val=card.children[1];val.classList.add('domino-word');val.textContent=g.solvedSlots[i]?g.chain[i]:g.chain[i].split('').map((c,j)=>g.revealedHints[i].includes(j)?c:'_').join('');
  const pips=themeEl('div','tile-pips',undefined,card);pips.innerHTML='<i></i><i></i><i></i>';
 });
 [...$('tvClues').children].forEach((clue,j)=>{const i=j+1;clue.className='stage-clue';clue.replaceChildren(themeEl('b','',g.chain[i].length+' letters'),themeEl('p','',g.chain[i]==='TRUCK'?'A large vehicle for heavy loads.':g.chain[i]==='SIGN'?'A notice with a message.':slotClue(i)));});
 $('tvActiveWedge').textContent=g.wedge?g.wedge.name.replace(/\s*\([^)]*\)/g,''):'MAKE IT SPIN';
 railPoints.textContent=g.wedge?'+'+g.wedge.pts+' POINTS':'YOUR NEXT MOVE';
 $('tvActiveWedgeRule').textContent=g.wedge?.id===4?'New letters. Fresh ideas.':g.wedge?.id===9?'Your crowd has a picture for that.':g.wedge?'Clues are in. Connect the words.':'Spin on your phone. Find your next link.';
 const scoreCards=[...$('tvScoreboard').children],best=Math.max(...g.players.map(p=>p.score));
 scoreCards.forEach((card,i)=>{const p=g.players[i];card.className='player-score player-color-'+i%3;card.classList.toggle('active',i===g.activeIdx&&!g.phase.startsWith('funny_'));card.replaceChildren();avatar(card,i);themeEl('strong','',p.name,card);themeEl('b','score-number',p.score,card);if(p.score===best&&best>0)themeEl('span','leader-crown','♛',card);});
 let reaction=tvParty.querySelector('.reaction');
 if(!reaction){reaction=themeEl('div','party-box reaction');themeEl('p','',g.phase==='spin'?'Good clues. Questionable guesses.':'Big brain energy. Probably.',reaction);tvParty.prepend(reaction);}
 mascot(g.phase.startsWith('funny_')?'gold':'coral',reaction,'reaction-mascot');
 tvParty.querySelectorAll('.party-box:not(.reaction)').forEach(b=>b.classList.add('stage-party-card'));
 stageFooter.textContent=app.mode==='demo'?'Pass the controls below · No rush':'Guess on your phone · No rush';
};
function decorateGuess(s){
 const active=s.phase==='link'&&s.activeId===app.myId;
 guessHeading.hidden=!active;
 if(!active)return;
 const slot=app.selectedSlot;
 phoneWedge.textContent=(s.wedge?.name||'Your turn').replace(/\s*\([^)]*\)/g,'')+' · +'+(s.wedge?.pts||0);
 [...$('phoneSlotButtons').children].forEach((b,i)=>{b.textContent='Word '+(i+2);b.classList.toggle('selected',i+1===slot);});
 guessTile.replaceChildren(themeEl('strong','',s.chainMask[slot].replaceAll(' ','')));
 const pips=themeEl('div','tile-pips',undefined,guessTile);pips.innerHTML='<i></i><i></i><i></i><i></i><i></i>';
 const wordLength=s.chainMask[slot].replaceAll(' ','').length;
 guessClue.replaceChildren(themeEl('b','',wordLength+' letters'),themeEl('p','',s.clues[slot]));
 guessContext.textContent=(s.chainMask[slot-1]||'…').replaceAll(' ','')+' → your word';
}
const themeBaseSlots=renderSlotButtons;
renderSlotButtons=function(s){themeBaseSlots(s);decorateGuess(s);};
const themeBasePhone=renderPhone;
renderPhone=function(){
 themeBasePhone();syncThemeMode();const s=app.phoneState;if(!s)return;
 const index=s.players.findIndex(p=>p.id===app.myId),me=s.players[index];
 phoneIdentity.replaceChildren();avatar(phoneIdentity,Math.max(index,0));themeEl('strong','',me?.name||app.myName,phoneIdentity);themeEl('b','',me?.score||0,phoneIdentity);
 phoneParty.dataset.task=s.phase.startsWith('funny_')?'comedy':s.help&&s.activeId!==app.myId?'build':s.phase;
 $('phonePanel').dataset.task=phoneParty.dataset.task;
 const guessing=s.phase==='link'&&s.activeId===app.myId;
 $('phoneStatusBox').textContent=s.phase.startsWith('funny_')?'COMEDY BREAK':s.help&&s.activeId!==app.myId?'CROWD HELP':s.phase==='steal'?'STEAL OPPORTUNITY':guessing?'YOUR TURN':s.phase==='spin'&&s.activeId===app.myId?'YOUR TURN TO SPIN':$('phoneStatusBox').textContent;
 decorateGuess(s);
 if(s.help&&s.activeId!==app.myId&&!s.help.sent){
  const box=phoneParty.querySelector('.party-box');box?.classList.add('build-task');
  const title=box?.querySelector('h3');if(title)title.replaceChildren(document.createTextNode('Build a clue for '),themeEl('strong','',s.help.word));
  const sub=box?.querySelector('p');if(sub)sub.textContent='Pictures only. No letters!';
  if(helperEditor){helperEditor.el.classList.add('help-editor');if(!helperEditor.el.querySelector('.preview-mascot'))mascot('mint',helperEditor.el.querySelector('.edprev'),'preview-mascot');}
 }
 if(s.phase.startsWith('funny_')){
  const box=phoneParty.querySelector('.party-box');box.classList.add('comedy-task');
  if(!box.querySelector('.comedy-mascot')){const m=mascot('gold',null,'comedy-mascot');box.prepend(m);}
  if(s.phase==='funny_write'){
   const hint=box.querySelector('p');if(hint)hint.textContent='One silly word or a short phrase.';
   if(!box.querySelector('.comedy-progress')){
    const progress=themeEl('div','comedy-progress',undefined,box);themeEl('b','',s.funny.count+' of '+s.players.length+' answers in',progress);
    const people=themeEl('div','comedy-people',undefined,progress);s.players.forEach((p,i)=>{const a=avatar(people,i);if(p.id===app.myId&&s.funny.submitted)a.classList.add('submitted');});
    themeEl('small','', 'Keep your poker face.',box);
   }
  }
 }
};
window.addEventListener('load',()=>{$('homeBtn').addEventListener('click',()=>{document.body.dataset.mode='home';delete document.body.dataset.localView;localViewWasChosen=false;});syncThemeMode();});
