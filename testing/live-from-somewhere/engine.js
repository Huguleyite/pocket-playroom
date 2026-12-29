(()=>{
const randomInt=n=>crypto.getRandomValues(new Uint32Array(1))[0]%n; const randomBytes=n=>({toString:()=>Array.from(crypto.getRandomValues(new Uint8Array(n)),x=>x.toString(16).padStart(2,'0')).join('')});
const stories = [
  { title: 'Every zoo animal has been replaced by the same horse', location: 'CITY ZOO', icon: '♞', secret: 'The horse appears to recognize you.', evidence: ['A certificate declaring “Definitely six different animals”', 'A hoofprint on the mayor’s resignation letter', 'A map labeling every enclosure “horse, probably”'], witness: 'An exhausted zookeeper', question: 'What suspicious instruction did your boss give you?', defaults: ['Never let the horse hear its real name.', 'The penguins have hired a lawyer.'], twists: ['The horse’s lawyer demands a televised apology', 'The mayor declares the horse a national treasure', 'A rival zoo claims this was their idea'], endings: ['The horse accepts your explanation', 'Six more identical horses arrive', 'The reporter is appointed zoo director'] },
  { title: 'A small cloud has been elected mayor', location: 'CITY HALL', icon: '☁', secret: 'The cloud has promised you a cabinet position.', evidence: ['A ballot that is inexplicably wet', 'A forecast showing four years of light drizzle', 'A tiny podium with a very large umbrella'], witness: 'The cloud’s campaign manager', question: 'What impossible campaign promise did the cloud make?', defaults: ['Free shade for every citizen.', 'Thunder will only happen on weekends.'], twists: ['The opposition demands a rain recount', 'The cloud announces a tax on umbrellas', 'The deputy mayor evaporates during a meeting'], endings: ['The city votes to move indoors', 'A rainbow is appointed treasurer', 'The reporter becomes minister of weather'] },
  { title: 'The museum’s newest exhibit is tomorrow', location: 'NATIONAL MUSEUM', icon: '◷', secret: 'You recognize yourself in one of the exhibits.', evidence: ['A receipt dated next Thursday', 'A velvet rope around an empty sandwich plate', 'A warning label reading “Do not remember this yet”'], witness: 'A deeply defensive museum curator', question: 'What rule must visitors follow around tomorrow?', defaults: ['No spoilers in the gift shop.', 'Please return all borrowed minutes.'], twists: ['Tomorrow demands to be returned immediately', 'The gift shop begins selling your future memoir', 'Yesterday files a formal complaint'], endings: ['Tomorrow is postponed until Monday', 'Everyone agrees to forget the interview', 'The reporter is declared a historical artifact'] },
  { title: 'An apartment building has started walking to work', location: 'DOWNTOWN', icon: '▥', secret: 'You promised the building you would cover its shift.', evidence: ['A size 900 business shoe', 'A commuter pass issued to “Entire Building”', 'A handwritten note: “Gone networking”'], witness: 'A tenant still inside the building', question: 'What unusual demand did the building make this morning?', defaults: ['It wants Fridays off.', 'All elevators must learn small talk.'], twists: ['The building is late for its performance review', 'A bridge asks the building out to lunch', 'The landlord attempts to charge a walking fee'], endings: ['The building gets promoted', 'The entire street calls in sick', 'The reporter is hired as the building’s assistant'] }
];
const locations = [
  ['CITY ZOO','the city zoo'], ['CENTRAL STATION','central station'],
  ['NATIONAL MUSEUM','the national museum'], ['CITY HALL','city hall'],
  ['SEASIDE HOTEL','the seaside hotel'], ['SHOPPING CENTRE','the shopping centre']
];
const motives = ['You are secretly responsible and must keep that hidden.', 'You are protecting your family business.', 'You think this will help sell your autobiography.', 'You are trying to earn a promotion.', 'You predicted this in a dream and want credit.', 'You are the unofficial spokesperson and wildly out of your depth.'];
const responses = [
  {name:'An official apology',anchor:'Ask for an apology without admitting any wrongdoing.',reporter:'You believe the subject is watching. Make your apology unusually personal.'},
  {name:'An emergency sales pitch',anchor:'The network wants sponsors. Ask why viewers should buy into this disaster.',reporter:'Sell this situation as a luxury experience. Refuse to mention a price.'},
  {name:'A delicate negotiation',anchor:'Ask your reporter to negotiate a peaceful settlement live.',reporter:'You can offer only things you find at a petrol station. Make a sincere offer.'},
  {name:'An official denial',anchor:'Ask the reporter to deny everything while explaining the evidence.',reporter:'Insist the event is completely normal. Accidentally reveal one much stranger fact.'},
  {name:'A surprise campaign speech',anchor:'Ask the reporter to make a public pledge that fixes the crisis.',reporter:'You are now running for office. Turn every answer into a ridiculous campaign promise.'}
];
const openingQuestions = ['Who is paying for all of this?', 'What are officials trying to hide?', 'Why should viewers believe your explanation?'];
function makeStory(r, pick = randomInt) {
  const base = stories[r.storyIndex];
  const place = locations[pick(locations.length)];
  const response = responses[pick(responses.length)];
  const templates = [p=>`Every visitor at ${p} has been greeted by the same mysterious horse`, p=>`A small cloud has taken charge of ${p}`, p=>`Tomorrow has arrived early at ${p}`, p=>`${p[0].toUpperCase()+p.slice(1)} has started walking to work`];
  return {...base,title:templates[r.storyIndex](place[1]),location:place[0],motive:motives[pick(motives.length)],response};
}
const phases = [
  { id: 'prep', label: 'Build the story', seconds: 18 },
  { id: 'opening', label: 'We’re live', seconds: 28 },
  { id: 'evidence', label: 'New evidence', seconds: 28 },
  { id: 'witness', label: 'Eyewitness account', seconds: 32 },
  { id: 'breaking', label: 'Breaking development', seconds: 25 },
  { id: 'signoff', label: 'The final word', seconds: 18 },
  { id: 'awards', label: 'Pick the headline moment', seconds: 10 },
  { id: 'results', label: 'That’s the broadcast', seconds: 0 }
];
const rooms = new Map();
const token = () => randomBytes(20).toString('hex');
const clean = (v, n = 100) => String(v ?? '').replace(/[\x00-\x1f]/g, '').trim().slice(0, n);
const assert = (condition, message, status = 400) => { if (!condition) { const e = new Error(message); e.status = status; throw e; } };
function code() { let c; do { c = Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[randomInt(24)]).join(''); } while (rooms.has(c)); return c; }
function current(r) { return phases[r.phase]; }
function voteWinner(r, field, fallback = 0) {
  const counts = [0, 0, 0];
  for (const p of r.players) if (Number.isInteger(p[field]) && p[field] >= 0 && p[field] < 3) counts[p[field]]++;
  return Math.max(...counts) ? counts.indexOf(Math.max(...counts)) : fallback;
}
function begin(r) {
  assert(r.players.length >= 3, 'Bring at least 3 players into the room.');
  r.round++;
  r.storyIndex = (r.storyIndex + 1) % stories.length;
  r.story = makeStory(r);
  const offset = (r.round - 1) % r.players.length;
  r.players.forEach((p, i) => {
    const place = (i - offset + r.players.length) % r.players.length;
    p.role = place === 0 ? 'anchor' : place === 1 ? 'reporter' : place === 2 ? 'witness' : 'producer';
    p.angle = null; p.detail = ''; p.evidence = null; p.ending = null; p.award = null; p.twist = null; p.question = null;
  });
  r.phase = 0; r.paused = false; r.remaining = 0;
  r.deadline = Date.now() + current(r).seconds * 1000;
  r.beganAt = Date.now(); r.fastTracked = false;
  r.onAir = 'anchor'; r.released = false; r.evidenceIndex = 0; r.evidenceCaption = '';
  r.twistIndex = 0; r.finalIndex = null; r.awardIndex = null; r.reporterUntil = 0; r.openingReveal = false; r.openingIndex=0;r.openingBy=[]; r.evidenceQueue = []; r.evidenceCursor = 0; r.callback = null;
}
function advance(r) {
  if (r.phase < 0 || r.phase >= phases.length - 1) return;
  if (r.phase === 0) {
    const desk = r.players.filter(p=>p.role==='producer'||p.role==='witness'&&r.players.length===3);
    r.evidenceQueue = desk.map((p,i)=>({owner:p.id,name:p.name,evidence:r.story.evidence[p.evidence ?? i%3],caption:p.role==='producer'?p.detail:'',released:false}));
    if(!r.evidenceQueue.length)r.evidenceQueue=[{owner:null,name:'News desk',evidence:r.story.evidence[0],caption:'',released:false}];
  }
  if (r.phase === 3) r.twistIndex = voteWinner(r,'twist',(r.round-1)%3);
  if (r.phase === 4) {
    const witness=r.players.find(p=>p.role==='witness'&&p.detail);
    const filed=r.evidenceQueue.filter(e=>e.caption);
    const source=witness?{name:witness.name,text:witness.detail}:filed.length?{name:filed[0].name,text:filed[0].caption}:{name:'News desk',text:r.story.defaults[0]};
    r.callback=source;
  }
  if (r.phase === 2) r.released = true;
  if (r.phase === 4) r.finalIndex = voteWinner(r, 'ending');
  if (r.phase === 6) r.awardIndex = voteWinner(r, 'award');
  r.phase++; r.paused = false; r.deadline = Date.now() + current(r).seconds * 1000;
  r.beganAt = Date.now(); r.fastTracked = false;
  if (r.phase === 2) { r.onAir = 'reporter'; r.deadline=Math.max(r.deadline,r.beganAt+(7+r.evidenceQueue.length*6)*1000); }
  if (r.phase === 3) r.onAir = 'witness';
  if (r.phase === 4) r.onAir = 'anchor';
  if (r.phase === 5) { r.onAir='reporter'; r.reporterUntil=r.beganAt+10000; }
}
function attention(r) {
  const phase=r.phase;
  const active=r.evidenceQueue?.[r.evidenceCursor];
  const phones=r.players.filter(p=>phase===-2?!p.tutorialReady:phase===0?!isReady(p):phase===1?!r.openingReveal&&!['anchor','reporter'].includes(p.role)&&p.question===null:phase===2?!r.released&&p.id===active?.owner:phase===3?p.role==='producer'&&p.twist===null:phase===4?!['anchor','reporter'].includes(p.role)&&p.ending===null:phase===6?p.award===null:false);
  const speakers=r.players.filter(p=>phase===1||phase===5?p.role===r.onAir:phase===2?p.role==='reporter':phase===3?['witness','reporter'].includes(p.role):phase===4?['anchor','reporter'].includes(p.role):false);
  return {key:`${phase}:${r.onAir}:${r.evidenceCursor||0}`,phones:phones.map(p=>p.name),speakers:speakers.map(p=>p.name)};
}
function isReady(p) { return p.role==='anchor'?p.angle!==null:p.role==='reporter'||p.role==='witness'?!!p.detail:p.evidence!==null; }
function view(r, p, host = false) {
  const witness = r.players.find(x => x.role === 'witness');
  return {
    code: r.code, round: r.round, phase: r.phase === -2 ? 'tutorial' : r.phase < 0 ? 'lobby' : current(r).id,
    phaseIndex: r.phase, phaseLabel: r.phase === -2 ? 'Sound check & briefing' : r.phase < 0 ? 'Newsroom lobby' : current(r).label,
    seconds: r.paused ? r.remaining : Math.max(0, Math.ceil((r.deadline - Date.now()) / 1000)), paused: r.paused,
    players: r.players.map(x => ({ id: x.id, name: x.name, role: x.role, connected: Date.now() - x.seen < 12000, ready: r.phase===-2?!!x.tutorialReady:isReady(x) })),
    story: r.phase < 0 ? null : { title: r.story.title, location: r.story.location, icon: r.story.icon },
    angle: r.players.find(x => x.role === 'anchor')?.angle ?? 0,
    onAir: r.onAir, released: r.released, cue:attention(r),
    openingQuestion:r.phase>=1&&r.openingReveal?{text:openingQuestions[r.openingIndex],by:r.openingBy}:null,
    evidenceQueue:r.phase>=2?r.evidenceQueue.slice(0,r.evidenceCursor+1).filter(e=>e.released):[], evidenceOwner:r.phase===2?r.evidenceQueue[r.evidenceCursor]?.owner:null, evidenceCursor:r.evidenceCursor||0, evidenceTotal:r.evidenceQueue?.length||0,
    twistVotes:r.phase>=3?r.players.filter(p=>p.role==='producer'&&p.twist!==null).map(p=>({name:p.name,text:r.story.twists[p.twist]})):[],
    response:r.phase>=4?r.story.response.name:null, callback:r.phase>=5?r.callback:null,
    evidence: r.phase >= 2 && r.released ? r.evidenceQueue[r.evidenceCursor]?.evidence : null,
    evidenceCaption: r.phase >= 2 && r.released ? r.evidenceQueue[r.evidenceCursor]?.caption : '',
    witnessDetail: r.phase >= 3 ? witness?.detail || r.story?.defaults[0] : null,
    twist: r.phase >= 4 ? r.story.twists[r.twistIndex] : null,
    ending: r.phase >= 5 ? r.story.endings[r.finalIndex ?? 0] : null,
    award: r.phase >= 7 ? ['The evidence explanation', 'The witness interview', 'The breaking-news response'][r.awardIndex ?? 0] : null,
    votes: r.players.filter(x => x.ending !== null).length,
    me: p ? { id: p.id, name: p.name, role: p.role, angle: p.angle, detail: p.detail, evidence: p.evidence, ending: p.ending, award: p.award, twist:p.twist,question:p.question,tutorialReady:p.tutorialReady } : null,
    private: p && r.phase >= 0 ? {
      secret: p.role === 'reporter' ? r.story.secret : null,
      question: p.role === 'witness' ? r.story.question : null,
      character: p.role === 'witness' ? r.story.witness : null, motive:p.role==='witness'?r.story.motive:null,
      openingQuestions:r.phase===1?openingQuestions:null,
      responseInstruction:r.phase===4?r.story.response[p.role]:null,
      evidence: p.role === 'producer' || p.role === 'witness' && r.players.length === 3 ? r.story.evidence : null,
      twists: r.story.twists,
      endings: r.phase >= 4 ? r.story.endings : null
    } : null,
    host
  };
}
function action(r, p, data, host) {
  const a = data.action;
  if (host) {
    if (a === 'start') { assert(r.phase === -1 || r.phase === 7, 'Finish this broadcast first.'); assert(r.players.length>=3,'Bring at least 3 players into the room.'); if(!r.tutorialDone){r.phase=-2;r.players.forEach(p=>p.tutorialReady=false);}else begin(r); }
    else if (a === 'ready') { assert(r.phase===-2,'The briefing is not open.'); r.tutorialDone=true; begin(r); }
    else if (a === 'next') { if(r.phase===-2){r.tutorialDone=true;begin(r);}else advance(r); }
    else if (a === 'pause') { assert(r.phase >= 0 && r.phase < 7, 'No active timer.'); r.paused = !r.paused; if (r.paused) {r.remaining = Math.max(0, Math.ceil((r.deadline - Date.now()) / 1000));r.pausedAt=Date.now();} else {const gap=Date.now()-r.pausedAt;r.beganAt+=gap;r.reporterUntil+=gap;r.deadline = Date.now() + r.remaining * 1000;} }
    else if (a === 'extend') { if (r.paused) r.remaining += 20; else r.deadline += 20000; }
    else if (a === 'release') { assert(r.phase === 2, 'Evidence is not on cue yet.'); r.released = true; r.evidenceQueue[r.evidenceCursor].released=true; }
    else throw new Error('Unknown host control.');
    return;
  }
  assert(p, 'Rejoin the newsroom.', 401);
  if(a==='ready'){assert(r.phase===-2,'Wait for the briefing.');p.tutorialReady=true;return;}
  if(a==='question'){assert(r.phase===1&&!r.openingReveal&&!['anchor','reporter'].includes(p.role),'The question window has closed. Watch the TV.');assert([0,1,2].includes(data.choice),'Choose a question.');p.question=data.choice;return;}
  if (a === 'prep') {
    assert(r.phase === 0, 'Preparation has ended.');
    if (p.role === 'anchor') { assert([0, 1, 2].includes(data.choice), 'Choose an angle.'); p.angle = data.choice; }
    else if (p.role === 'reporter' || p.role === 'witness') p.detail = clean(data.text, 100) || (p.role === 'reporter' ? 'Concerned' : r.story.defaults[0]);
    if (p.role === 'producer' || p.role === 'witness' && r.players.length === 3) { assert([0, 1, 2].includes(data.choice), 'Choose evidence.'); p.evidence = data.choice; if (p.role === 'producer') p.detail = clean(data.text, 70); }
  } else if (a === 'handover') { assert(p.role === 'anchor' && [1, 5].includes(r.phase), 'Wait for the handover cue.'); if(r.phase===1){assert(r.onAir==='anchor','Your reporter is already live.');r.onAir='reporter';r.reporterUntil=Date.now()+18000;r.deadline=Math.max(r.deadline,r.reporterUntil);}else{assert(Date.now()>=r.reporterUntil,'Give the reporter ten seconds to land the story.');r.onAir='anchor';} }
  else if (a === 'release') { assert((p.role === 'producer' || p.role === 'witness' && r.players.length === 3) && r.phase === 2 && p.id===r.evidenceQueue[r.evidenceCursor]?.owner, 'Wait for your named evidence cue.'); r.released = true; r.evidenceQueue[r.evidenceCursor].released=true; }
  else if (a === 'twist') { assert(p.role === 'producer' && r.phase === 3, 'Wait for the interview.'); assert([0, 1, 2].includes(data.choice), 'Choose a development.'); p.twist = data.choice; }
  else if (a === 'ending') { assert(r.phase === 4 && !['anchor', 'reporter'].includes(p.role), 'The desk votes during breaking news.'); assert([0, 1, 2].includes(data.choice), 'Choose an ending.'); p.ending = data.choice; }
  else if (a === 'award') { assert(r.phase === 6, 'Voting is not open.'); assert([0, 1, 2].includes(data.choice), 'Choose a moment.'); p.award = data.choice; }
  else throw new Error('Unknown control.');
}
function tickRoom(r) {
  if (r.phase < 0 || r.phase >= 7 || r.paused) return;
  const now = Date.now();
  const voters = r.players.filter(p => !['anchor', 'reporter'].includes(p.role));
  const allDone = r.phase === 0 ? r.players.every(isReady) : r.phase === 4 ? voters.every(p => p.ending !== null) : r.phase === 6 ? r.players.every(p => p.award !== null) : false;
  if (allDone && !r.fastTracked) { r.fastTracked = true; r.deadline = Math.min(r.deadline, Math.max(r.beganAt + (r.phase===4?20000:6000), now + 3000)); }
  if(r.phase===1){
    if(r.onAir==='anchor'&&now-r.beganAt>=8000){r.onAir='reporter';r.reporterUntil=now+18000;r.deadline=Math.max(r.deadline,r.reporterUntil);}
    if(now-r.beganAt>=12000&&!r.openingReveal){r.openingReveal=true;r.openingIndex=voteWinner(r,'question');r.openingBy=r.players.filter(p=>p.question===r.openingIndex).map(p=>p.name);if(!r.openingBy.length)r.openingBy=['News desk'];}
  }
  if(r.phase===2){
    const cursor=Math.min(r.evidenceQueue.length-1,Math.max(0,Math.floor((now-r.beganAt-5000)/6000)));
    for(let i=0;i<cursor;i++)r.evidenceQueue[i].released=true;
    if(cursor!==r.evidenceCursor){r.evidenceCursor=cursor;r.released=false;}
    // Each owner has two seconds to tap; every filed card is then released automatically.
    if(now-r.beganAt>=(r.evidenceCursor===0?5000:5000+r.evidenceCursor*6000+2000)){r.released=true;r.evidenceQueue[r.evidenceCursor].released=true;}
  }
  if(r.phase===5&&now>=r.reporterUntil)r.onAir='anchor';
  if (now >= r.deadline) advance(r);
}

window.LfsEngine={rooms,code,token,clean,assert,action,view,tickRoom};
})();
