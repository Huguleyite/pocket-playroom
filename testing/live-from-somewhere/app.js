const app = document.querySelector('#app');
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hostMode = new URLSearchParams(location.search).get('mode') === 'host';
const storageKey = hostMode ? 'lfs-web-host-v1' : 'lfs-web-player-v1';
let session; try { session = JSON.parse(sessionStorage.getItem(storageKey)); } catch {}
// Rehearsal frames have independent controllers, without replacing the normal session.
let rehearsal = false;
try { if (location.hash.startsWith('#rehearsal=')) { session = JSON.parse(decodeURIComponent(location.hash.slice(11))); rehearsal = true; } } catch {}
let state, info, lastKey = '', busy = false, connected = true, polling = false;
const roles = { anchor: 'Studio anchor', reporter: 'Field reporter', witness: 'Eyewitness', producer: 'News producer' };
const angles = ['Public safety', 'Political scandal', 'Heartwarming event'];
const awards = ['The evidence explanation', 'The witness interview', 'The breaking-news response'];
async function api(path,data){return window.LfsNetwork.request(path,data);}
function toast(message) { const el = document.querySelector('#toast'); el.textContent = message; el.classList.add('show'); setTimeout(() => el.classList.remove('show'), 4500); }
function save(s) { session = s; if (!rehearsal) sessionStorage.setItem(storageKey, JSON.stringify(s)); }
function logo(small = false) { return `<a class="logo ${small ? 'small' : ''}" href="./">LIVE FROM<span>SOMEWHERE<span class="logo-dot">●</span></span></a>`; }
function buttons(options, action, selected) { return `<div class="choices">${options.map((x, i) => `<button class="choice ${selected === i ? 'selected' : ''}" data-action="${action}" data-choice="${i}" ${selected === i ? 'aria-pressed="true"' : 'aria-pressed="false"'}><span class="choice-number">0${i + 1}</span>${esc(x)}${selected === i ? ' <span class="tick">✓</span>' : ''}</button>`).join('')}</div>`; }
function renderHome() {
  app.innerHTML = `<main class="landing"><div class="eyebrow"><i></i> THE IMPROVISED BREAKING NEWS GAME</div>${logo()}<p class="lede">Big stories. Questionable sources.<br>Absolutely no preparation.</p><div class="landing-actions"><a class="button red" href="?mode=host">Host on this screen <span>↗</span></a><a class="button cream" href="?mode=play">Join on your phone <span>→</span></a></div><div class="meta">3–8 PLAYERS <span>•</span> TV + PHONES <span>•</span> ~2½ MIN / ROUND</div><div class="how-grid"><article><b>01 / GO LIVE</b><p>Two of you anchor the news. Everyone else runs the story.</p></article><article><b>02 / MAKE TROUBLE</b><p>Send evidence, play a witness, and decide what happens next.</p></article><article><b>03 / COMMIT TO IT</b><p>Whatever appears on screen is now an extremely serious fact.</p></article></div><footer>A local party prototype · Perform aloud, together in the room.</footer></main>`;
}
function renderJoin() {
  const preset = new URLSearchParams(location.search).get('room') || '';
  app.innerHTML = `<main class="phone join">${logo(true)}<div class="eyebrow">YOUR NEWSROOM NEEDS YOU</div><h1>Get on<br>the air.</h1><form id="join"><label>ROOM CODE<input name="code" autocomplete="off" autocapitalize="characters" maxlength="4" placeholder="ABCD" value="${esc(preset)}" required pattern="[A-Za-z]{4}"></label><label>YOUR ON-AIR NAME<input name="name" autocomplete="nickname" maxlength="20" placeholder="e.g. Jamie" required></label><button class="red" type="submit">Join the newsroom →</button></form><p class="muted">Use the address shown on the TV. Keep the TV host open. Phones join this room over the internet.</p></main>`;
}
function joinAddress(){return location.origin+location.pathname+'?mode=play';}
const joinQrCache = new Map();
function joinLink(code) {
  const url = new URL(joinAddress());
  url.searchParams.set('room',code);
  return url.href;
}
function joinQr(code) {
  const target=joinLink(code);
  if(joinQrCache.has(target))return joinQrCache.get(target);
  if(!globalThis.LfsQRCode?.create)return '<p class="muted">Use the address and room code beside this panel.</p>';
  const {modules}=globalThis.LfsQRCode.create(target,{errorCorrectionLevel:'M'});
  const size=modules.size+8;let pixels='';
  for(let y=0;y<modules.size;y++)for(let x=0;x<modules.size;x++)if(modules.get(y,x))pixels+=`M${x+4} ${y+4}h1v1h-1z`;
  const svg=`<a class="join-qr" href="${esc(target)}" aria-label="Join room ${esc(code)} on your phone"><svg role="img" aria-label="Scan to join room ${esc(code)}" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="264" height="264" shape-rendering="crispEdges"><rect width="${size}" height="${size}" fill="#fff"/><path fill="#000" d="${pixels}"/></svg></a>`;
  if(joinQrCache.size>=8)joinQrCache.delete(joinQrCache.keys().next().value);
  joinQrCache.set(target,svg);return svg;
}
function header(s) { return `<header>${logo(true)}<div class="room-tag">ROOM <strong>${s.code}</strong></div><div class="clock ${s.seconds < 11 ? 'urgent' : ''}" id="clock">${s.paused ? 'Ⅱ ' : ''}${String(Math.floor(s.seconds / 60)).padStart(2, '0')}:${String(s.seconds % 60).padStart(2, '0')}</div></header>`; }
function tvCue(s) {
  const c=s.cue||{phones:[],speakers:[]};
  return `<div class="named-cues" aria-live="polite">${c.phones.length?`<div class="named-phone">↓ ${c.phones.map(esc).join(', ')}: CHECK YOUR PHONE</div>`:''}${c.speakers.length?`<div class="named-speaker">● ${c.speakers.map(esc).join(' + ')}: YOU’RE LIVE</div>`:''}</div>`;
}
function hostControls(s) {
  if(s.phase==='tutorial')return `<nav class="host-controls"><span>FIRST BROADCAST / BRIEFING</span><button id="sound-test-scene">Play scene cue</button><button id="sound-test-turn">Play phone ping</button><button class="red" data-action="ready">Go live →</button></nav>`;
  return `<nav class="host-controls"><span>HOST DESK</span>${s.phase === 'lobby' || s.phase === 'results' ? `<button class="red" data-action="start" ${s.players.length < 3 ? 'disabled' : ''}>${s.phase === 'results' ? 'Next broadcast · rotate roles' : 'Start broadcast'} →</button>` : `<button data-action="pause">${s.paused ? 'Resume' : 'Pause'}</button><button data-action="extend">+20 seconds</button>${s.phase === 'evidence' && !s.released ? '<button data-action="release">Release evidence</button>' : ''}<button class="red" data-action="next">${s.phase === 'awards' ? 'Reveal award' : 'Next segment'} →</button>`}<button class="quiet" id="fullscreen">⛶ Fullscreen</button><button class="quiet" id="leave">${s.phase === 'lobby' || s.phase === 'results' ? 'New room' : 'Exit room'}</button></nav>`;
}
function renderHost(s) {
  const cast = s.players.map(p => `<div class="cast-player ${!p.connected ? 'offline' : ''}"><span class="avatar">${esc(p.name.slice(0, 1))}</span><div><strong>${esc(p.name)}</strong><small>${p.role ? roles[p.role] : 'Ready for assignment'}${!p.connected ? ' · reconnecting' : ''}</small></div>${s.phase === 'prep' && p.ready ? '<span class="ready-mark">✓</span>' : ''}</div>`).join('');
  if (s.phase === 'lobby') {
    app.innerHTML = `<div class="tv">${header(s)}<main class="lobby"><section><div class="eyebrow">THE NEWS IS ABOUT TO GET WEIRD</div><h1>Your newsroom<br>is assembling.</h1><p class="lede">Join on your phone. We’ll make the headlines together.</p><div class="join-panel qr-panel"><figure class="scan-join">${joinQr(s.code)}<figcaption>SCAN TO JOIN</figcaption></figure><div class="join-details"><small>OR OPEN ON YOUR PHONE</small><strong class="join-url">${esc(joinAddress())}</strong><small class="room-code-label">ROOM CODE</small><div class="big-code">${s.code}</div><p class="qr-hint">Scanning fills in the room code.<br>Just enter your name and join.</p></div></div><p class="muted">3–8 players · Speak aloud in the room · Keep this TV tab open</p></section><aside><div class="panel-label">THE NEWS TEAM <span>${s.players.length}/8</span></div><div class="cast">${cast || '<p class="muted empty">Your first correspondent is on the way…</p>'}</div><div class="desk-note">The TV sets the scene.<br>Your phones pull the strings.</div></aside></main>${hostControls(s)}</div>`; return;
  }
  if(s.phase==='tutorial') {
    app.innerHTML=`<div class="tv">${header(s)}<main class="broadcast tutorial"><div class="eyebrow">FIRST BROADCAST / NO TIMER YET</div><h1>A quick sound check.<br>Then we’re live.</h1><div class="tutorial-steps"><article><b>1 / SCENE SOUND</b><p>Look at the TV. A new part of the story is starting.</p></article><article><b>2 / PHONE PING</b><p>Read the names on the TV. If yours appears, check your phone.</p></article><article><b>3 / ON AIR</b><p>Speak aloud in the room. Treat every new fact as true.</p></article></div><p class="stage-instruction">${s.players.filter(p=>p.ready).length} / ${s.players.length} phones ready. Sound is optional; all cues also appear on screen.</p><button class="red" data-action="ready">Go live →</button>${tvCue(s)}</main>${hostControls(s)}</div>`;return;
  }
  const active = s.players.find(p => p.role === s.onAir);
  let content = '';
  if (s.phase === 'prep') content = `<div class="story-art">${s.story.icon}</div><div class="eyebrow">COMING UP / ${esc(s.story.location)}</div><h1>${esc(s.story.title)}</h1><p class="stage-instruction">Check your phones. You each have a piece of the story.</p><div class="prep-status">${s.players.filter(p => p.ready).length} / ${s.players.length} newsroom assignments ready</div>`;
  if (s.phase === 'opening') content = `<div class="eyebrow"><span class="live-label">● LIVE</span> ${esc(s.story.location)}</div><div class="story-art small-art">${s.story.icon}</div><h1>${esc(s.story.title)}</h1><p class="stage-instruction">${s.onAir === 'anchor' ? 'Anchor: introduce the story, then hand over to your reporter.' : 'Reporter: describe the scene. What’s happening out there?'}</p><div class="fact-pill">TONIGHT’S ANGLE / ${angles[s.angle].toUpperCase()}</div>${s.openingQuestion?`<div class="audience-interruption"><b>THE DESK WANTS TO KNOW</b><p>${esc(s.openingQuestion.text)}</p><small>Sent by ${s.openingQuestion.by.map(esc).join(", ")}</small></div>`:""}`;
  if (s.phase === 'evidence') content = `<div class="eyebrow"><span class="live-label">● LIVE</span> EVIDENCE DESK</div><h1>${s.evidence ? esc(s.evidence) : 'Something has<br>just come in…'}</h1>${s.evidenceCaption ? `<div class="quote">“${esc(s.evidenceCaption)}”</div>` : ''}<p class="stage-instruction">${s.evidence ? 'Reporter: explain this discovery. Anchor: ask the obvious question.' : 'News desk: release your evidence from your phone.'}</p><div class="evidence-stamp">${s.evidence ? 'EXCLUSIVE' : 'INCOMING'}</div><div class="evidence-ledger">${(s.evidenceQueue||[]).map(e=>`<div><b>${esc(e.name)} FILED</b><span>${esc(e.evidence)}</span>${e.caption?`<small>“${esc(e.caption)}”</small>`:''}</div>`).join('')}</div>`;
  if (s.phase === 'witness') { const w = s.players.find(p => p.role === 'witness'); content = `<div class="eyebrow"><span class="live-label">● LIVE</span> EYEWITNESS INTERVIEW</div><h1>“${esc(s.witnessDetail)}”</h1><div class="fact-pill">${esc(w?.name)} / EYEWITNESS</div><p class="stage-instruction">Reporter: interview the witness.<br>Producers: vote for the next development. Every vote counts.</p>`; }
  if (s.phase === 'breaking') content = `<div class="eyebrow"><span class="live-label">● BREAKING</span> DEVELOPING STORY</div><h1>${esc(s.twist)}</h1><p class="stage-instruction">Anchor & reporter: keep the broadcast together.<br>News desk: decide how this ends on your phones.</p><div class="fact-pill">${s.votes} NEWS DESK VOTE${s.votes === 1 ? '' : 'S'} RECEIVED / ${esc(s.response)}</div><div class="twist-votes">${(s.twistVotes||[]).map(v=>`<span><b>${esc(v.name)}</b> → ${esc(v.text)}</span>`).join('')}</div>`;
  if (s.phase === 'signoff') content = `<div class="eyebrow"><span class="live-label">● LIVE</span> THE FINAL WORD</div><h1>${esc(s.ending)}</h1><p class="stage-instruction">Reporter: tell us what happens next.<br>Anchor: leave viewers with some useful advice.</p><div class="fact-pill">AND THAT’S THE NEWS. SOMEHOW.</div>${s.callback?`<div class="callback"><b>THE DETAIL THAT STARTED IT ALL / ${esc(s.callback.name)}</b><p>Officials cite: “${esc(s.callback.text)}”</p><small>Bring this back in your final report and advice.</small></div>`:""}`;
  if (s.phase === 'awards') content = `<div class="eyebrow">OFF AIR / YOUR VERDICT</div><h1>What was the<br>headline moment?</h1><p class="stage-instruction">Vote on your phone for the segment that made the broadcast.</p><div class="award-options">${awards.map((a, i) => `<div><b>0${i + 1}</b>${a}</div>`).join('')}</div>`;
  if (s.phase === 'results') content = `<div class="eyebrow">OUTSTANDING COMMITMENT TO AN UNVERIFIED CLAIM</div><div class="story-art small-art">✦</div><h1>${esc(s.award)}</h1><p class="stage-instruction">Tonight’s headline: ${esc(s.ending)}</p><div class="fact-pill">NEXT BROADCAST / NEW ROLES, NEW DISASTER</div>${s.callback?`<div class="callback"><b>FINAL HEADLINE / THE EXPLANATION</b><p>“${esc(s.callback.text)}” — ${esc(s.callback.name)}</p></div>`:""}`;
  app.innerHTML = `<div class="tv">${header(s)}<div class="broadcast-layout"><main class="broadcast ${s.phase === 'breaking' ? 'breaking' : ''}">${tvCue(s)}${content}</main><aside class="broadcast-sidebar"><div class="panel-label">BROADCAST ${String(s.round).padStart(2, '0')}</div><div class="segment-list">${['Build the story', 'Go live', 'New evidence', 'Eyewitness', 'Breaking news', 'Sign off', 'Awards'].map((n, i) => `<div class="${i === s.phaseIndex ? 'active' : i < s.phaseIndex ? 'done' : ''}"><span>${i < s.phaseIndex ? '✓' : String(i + 1).padStart(2, '0')}</span>${n}</div>`).join('')}</div><div class="panel-label">ON THE NEWS DESK</div><div class="cast compact">${cast}</div></aside></div><div class="lower-third"><strong>${['prep', 'awards', 'results'].includes(s.phase) ? 'NEWSROOM' : 'ON AIR'}</strong><span>${['prep', 'awards', 'results'].includes(s.phase) ? 'LIVE FROM SOMEWHERE · WHERE THE FACTS ARE A WORK IN PROGRESS' : `${esc(active?.name || '')} / ${roles[s.onAir]?.toUpperCase() || ''}`}</span><b>${esc(s.story.location)}</b></div>${hostControls(s)}</div>`;
}
function phoneTask(s) {
  const p = s.me, role = p.role;
  const card = (title, body, extra = '') => `<div class="task-card"><h2>${title}</h2><p>${body}</p>${extra}</div>`;
  if(s.phase==='tutorial')return card('Learn the two cues.', 'The scene sound means look at the TV. The ping means check the names: is it your turn?', `<button id="sound-test-scene">Hear scene cue</button><button id="sound-test-turn">Hear phone ping</button><button class="red" data-action="ready" ${p.tutorialReady?'disabled':''}>${p.tutorialReady?'✓ Ready · look at the TV':'I’m ready →'}</button><p>The host starts when the room is ready. Sound is optional.</p>`);
  if (s.phase === 'lobby') return card('You’re on the team.', 'Look at the TV. Your role will arrive when the host starts the broadcast.', '<div class="waiting-dots">● ● ●</div>');
  if (s.phase === 'prep') {
    if (role === 'anchor') return card('Choose your angle.', 'You’ll introduce the story. What kind of news is this?', buttons(angles, 'prep', p.angle));
    if (role === 'reporter') return card('Your private observation', esc(s.private.secret), `<div class="secret-label">KEEP THIS TO YOURSELF UNTIL YOU GO LIVE</div><h3>Choose your reporting attitude</h3><div class="choices">${['Deeply concerned', 'Unreasonably delighted', 'Suspicious of everyone'].map(x => `<button class="choice ${p.detail === x ? 'selected' : ''}" data-action="attitude" data-text="${x}">${x}${p.detail === x ? ' ✓' : ''}</button>`).join('')}</div>`);
    if (role === 'witness') return card(esc(s.private.character), esc(s.private.question), `<div class="secret-label">YOUR PRIVATE MOTIVE / ${esc(s.private.motive)}</div><form id="prep-form"><textarea name="text" maxlength="100" placeholder="One strange detail…">${esc(p.detail)}</textarea>${s.private.evidence ? `<label>You’re also on the evidence desk<select name="choice">${s.private.evidence.map((x, i) => `<option value="${i}" ${p.evidence === i ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label>` : ''}<button class="red">${p.detail ? 'Update your detail' : 'Send to the newsroom'} →</button></form>${p.detail ? '<div class="saved">✓ Filed. Look up at the TV.</div>' : ''}`);
    return card('Find the evidence.', 'Choose a discovery. Add a short caption if you like.', `<form id="prep-form"><div class="radio-options">${s.private.evidence.map((x, i) => `<label><input type="radio" name="choice" value="${i}" ${p.evidence === i || p.evidence === null && i === 0 ? 'checked' : ''}>${esc(x)}</label>`).join('')}</div><input name="text" maxlength="70" placeholder="Optional caption" value="${esc(p.detail)}"><button class="red">${p.evidence !== null ? 'Update evidence' : 'File evidence'} →</button></form>${p.evidence !== null ? '<div class="saved">✓ Filed. Look up at the TV.</div>' : ''}`);
  }
  if (s.phase === 'opening') {
    if (role === 'anchor') return card(s.onAir === 'anchor' ? 'You’re on air.' : 'Your reporter is live.', `Introduce the story as ${angles[s.angle].toLowerCase()}. Ask your reporter what’s happening.`, `<button class="red" data-action="handover" ${s.onAir==='reporter'?'disabled':''}>${s.onAir === 'anchor' ? 'Hand over to reporter →' : '✓ Your reporter is live'}</button>`);
    if (role === 'reporter') return card(s.onAir === 'reporter' ? 'You’re live on location.' : 'Stand by for your anchor.', `Describe the scene. Your private observation: ${esc(s.private.secret)}`, `<div class="cue">YOUR ATTITUDE / ${esc(p.detail || 'Deeply concerned')}</div>${s.openingQuestion?`<div class="audience-interruption"><b>ANSWER THE DESK</b><p>${esc(s.openingQuestion.text)}</p></div>`:''}`);
    if(s.openingQuestion)return card('The desk’s question is live.', esc(s.openingQuestion.text), '<div class="saved">✓ Question window closed · look at the TV.</div>');
    return card('Put the reporter on the spot.', 'Choose one question for the live report. The most popular question appears on the TV; ties use the first tied option.', buttons(s.private.openingQuestions, 'question', p.question));
  }
  if (s.phase === 'evidence') {
    if (role === 'producer' || role === 'witness' && s.players.length === 3) { const mine=s.evidenceOwner===p.id; const filed=(s.evidenceQueue||[]).some(e=>e.owner===p.id); return card(filed?'Your evidence is on the board.':mine?'Your evidence is next.':'Stand by for your named cue.', filed?'Your name and contribution stay on the TV. Listen to the explanation.':mine?'Tap to release your card. The reporter must explain it.':'Every producer gets a card. Watch for your name on the TV.', mine&&!s.released?'<button class="red" data-action="release">Put MY evidence on air →</button>':''); }
    if (role === 'reporter') return card('Explain the evidence.', 'Whatever just appeared on the TV is a fact. Tell us why it matters.');
    if (role === 'anchor') return card('Ask the obvious question.', 'Who made this? Why was it hidden? How worried should viewers be? Pick one and ask your reporter.');
    return card('You’re almost up.', `Your character: ${esc(s.private.character)}. Remember your claim: “${esc(p.detail || s.witnessDetail || 'Something is very wrong here.')}”`);
  }
  if (s.phase === 'witness') {
    if (role === 'witness') return card('You’re the eyewitness.', `You are ${esc(s.private.character)}. Answer the reporter aloud and defend your claim: “${esc(s.witnessDetail)}”`, '<div class="cue live-cue">● YOU ARE ON AIR</div>');
    if (role === 'reporter') return card('Interview the witness.', 'Ask what they saw, how they know, and what they think should happen next.');
    if (role === 'producer') return card('Escalate the story.', 'Every producer gets one vote. The most popular development wins; ties use the first tied option. Your vote is credited on TV.', buttons(s.private.twists, 'twist', p.twist));
    return card('Keep the interview moving.', 'Listen for a detail worth challenging. Ask one follow-up question from the studio.');
  }
  if (s.phase === 'breaking') {
    if (role === 'anchor') return card(esc(s.response), esc(s.private.responseInstruction), '<div class="secret-label">PRIVATE STUDIO INSTRUCTION / YOU HAVE AT LEAST 20 SECONDS</div>');
    if (role === 'reporter') return card(esc(s.response), esc(s.private.responseInstruction), '<div class="secret-label">PRIVATE FIELD INSTRUCTION</div>');
    return card('How does this end?', 'Vote for the final development. A tie goes to the first tied option.', buttons(s.private.endings, 'ending', p.ending));
  }
  if (s.phase === 'signoff') {
    if (role === 'anchor') return card('Bring us home.', `Let your reporter land the story. Then give viewers advice. Bring back this earlier detail: “${esc(s.callback?.text)}”.`, `<div class="cue">${s.onAir==='anchor'?'YOU’RE LIVE · SIGN OFF NOW':'REPORTER LIVE · YOUR CUE FOLLOWS AUTOMATICALLY'}</div>`);
    if (role === 'reporter') return s.onAir==='reporter'?card('Your final report.', `${esc(s.ending)}. Work this earlier detail into your final report: “${esc(s.callback?.text)}”. You have ten seconds before the anchor signs off.`):card('Back to the studio.', 'Your anchor is signing off. Look up at the TV.');
    return card('Watch the sign-off.', 'Your work here is done. See how the team lands the story.');
  }
  if (s.phase === 'awards') return card('The headline moment?', 'Which segment deserves an award?', buttons(awards, 'award', p.award));
  return card('That’s a wrap.', `Tonight’s award goes to: ${esc(s.award)}.`, '<p>Look at the TV. Next round rotates the roles.</p>');
}
function phoneCue(s) {
  const p=s.me;
  let action=false;
  if(s.phase==='tutorial') action=!p.tutorialReady;
  if(s.phase==='prep') action=p.role==='anchor'?p.angle===null:p.role==='producer'?p.evidence===null:!p.detail;
  if(s.phase==='opening') action=p.role==='anchor'?s.onAir==='anchor':!s.openingQuestion&&p.role!=='reporter'&&p.question===null;
  if(s.phase==='evidence') action=!s.released&&s.evidenceOwner===p.id;
  if(s.phase==='witness') action=p.role==='producer'&&p.twist==null;
  if(s.phase==='breaking') action=!['anchor','reporter'].includes(p.role)&&p.ending===null;
  if(s.phase==='awards') action=p.award===null;
  const speaking=(['opening','signoff'].includes(s.phase)&&s.onAir===p.role)||(['evidence','witness'].includes(s.phase)&&p.role==='reporter')||(s.phase==='witness'&&p.role==='witness')||(s.phase==='breaking'&&['anchor','reporter'].includes(p.role));
  return {action,text:action?'YOUR TURN · TAP BELOW':speaking?'YOU’RE ON AIR · SPEAK ALOUD':s.phase==='prep'||s.phase==='awards'||s.phase==='breaking'?'✓ FILED · LOOK AT THE TV':'LOOK UP · FOLLOW THE BROADCAST'};
}
function renderPhone(s) {
  const cue=phoneCue(s);
  app.innerHTML = `<main class="phone ${cue.action?'needs-action':''}">${logo(true)}<div class="phone-top"><span>ROOM <b>${s.code}</b></span><span id="phone-clock">${s.paused ? 'PAUSED' : s.phase === 'lobby' || s.phase === 'results' ? '' : s.seconds + 's'}</span></div><div class="identity"><div class="avatar">${esc(s.me.name[0])}</div><div><strong>${esc(s.me.name)}</strong><small>${roles[s.me.role] || 'News team'}</small></div><span class="connection-dot" title="Connected"></span></div><div class="phone-action-cue">${cue.action?'<span class="tap-indicator">↓</span> ':''}${cue.text}</div><div class="phase-tag">${esc(s.phaseLabel)}</div>${s.story ? `<div class="phone-headline">${esc(s.story.title)}</div>` : ''}${phoneTask(s)}<footer>Speak aloud in the room. Look up between cues.<br><button class="quiet" id="leave">Leave controller</button></footer></main>`;
}
function render(s, force = false) {
  globalThis.LfsSound?.update(s, hostMode, !!globalThis.LFS_SHARED_SOUND && !hostMode);
  // Exclude the countdown so polling never overwrites an in-progress form.
  const key = JSON.stringify({ ...s, seconds: 0 });
  if (key !== lastKey || force) {
    const draft = document.querySelector('#prep-form');
    const draftData = draft ? new FormData(draft) : null;
    const focused = document.activeElement?.name;
    const oldPhase = state?.phase;
    state = s; lastKey = key;
    hostMode ? renderHost(s) : renderPhone(s);
    if (draftData && s.phase === oldPhase) {
      for (const [name, value] of draftData.entries()) {
        const fields = document.querySelectorAll(`#prep-form [name="${name}"]`);
        fields.forEach(el => { if (el.type === 'radio') el.checked = el.value === value; else el.value = value; });
      }
      if (focused) document.querySelector(`#prep-form [name="${focused}"]`)?.focus();
    }
  } else state = s;
  const clock = document.querySelector('#clock'); if (clock) { clock.textContent = `${s.paused ? 'Ⅱ ' : ''}${String(Math.floor(s.seconds / 60)).padStart(2, '0')}:${String(s.seconds % 60).padStart(2, '0')}`; clock.classList.toggle('urgent', s.seconds < 11 && s.phase !== 'lobby' && s.phase !== 'results'); }
  const pc = document.querySelector('#phone-clock'); if (pc) pc.textContent = s.paused ? 'PAUSED' : s.phase === 'lobby' || s.phase === 'results' ? '' : s.seconds + 's';
}
async function poll() {
  if (!session || busy || polling) return;
  polling=true;
  try {
    const s = await api(`state?code=${encodeURIComponent(session.code)}&token=${encodeURIComponent(session.token)}`);
    if (!connected) { connected = true; toast('Back in the newsroom.'); }
    render(s);
  } catch (e) {
    if ([401, 404].includes(e.status)) { sessionStorage.removeItem(storageKey); session = null; toast(e.message); hostMode ? renderHostSetup() : renderJoin(); }
    else if (connected) { connected = false; toast('Connection interrupted. Reconnecting automatically…'); }
  }finally{polling=false;}
}
function renderHostSetup() { app.innerHTML = `<main class="landing">${logo()}<p class="lede">Ready to make the news?</p><button class="red" id="create">Create a newsroom →</button><p class="muted">Open this page on your TV or computer.<br>Everyone else joins on a phone using the web address and code shown next. Keep this TV tab open throughout the game.</p><a href="./">← Back</a></main>`; }
document.addEventListener('click', async e => {
  const button = e.target.closest('button'); if (!button) return;
  if(button.id==='sound-test-scene'||button.id==='sound-test-turn'){await globalThis.LfsSound?.preview(button.id==='sound-test-scene'?'scene':'turn');return;}
  if (button.id === 'fullscreen') { if (document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen().catch(() => toast('Fullscreen is unavailable in this browser.')); return; }
  if (button.id === 'leave') { if (hostMode && !confirm('Leave this room and create a new one? Existing players will need the new code.')) return; sessionStorage.removeItem(storageKey); session = null; lastKey = ''; hostMode ? renderHostSetup() : renderJoin(); return; }
  if (busy) return;
  busy = true;
  try {
    if (button.id === 'create') { button.disabled=true;button.textContent='Opening newsroom…'; save(await api('create', {})); await pollAfter(); }
    else if (button.dataset.action) {
      const action = button.dataset.action;
      render(await api('action', { ...session, action: action === 'attitude' ? 'prep' : action, choice: button.dataset.choice === undefined ? undefined : Number(button.dataset.choice), text: button.dataset.text }));
    }
  } catch (err) { toast(err.message);if(button.id==='create'){button.disabled=false;button.textContent='Create a newsroom →';} } finally { busy = false; }
});
async function pollAfter() { render(await api(`state?code=${session.code}&token=${session.token}`), true); }
document.addEventListener('submit', async e => {
  e.preventDefault(); if (busy) return; busy = true;
  try {
    const fd = new FormData(e.target);
    if (e.target.id === 'join') { save(await api('join', { code: fd.get('code').toUpperCase(), name: fd.get('name') })); await pollAfter(); }
    if (e.target.id === 'prep-form') { render(await api('action', { ...session, action: 'prep', text: fd.get('text'), choice: fd.has('choice') ? Number(fd.get('choice')) : undefined }), true); toast('Filed with the newsroom.'); }
  } catch (err) { toast(err.message); } finally { busy = false; }
});
(async () => {
  if (!hostMode && new URLSearchParams(location.search).get('mode') !== 'play') { renderHome(); return; }
  try { info = await api('info'); } catch {}
  if (session) await poll(); else hostMode ? renderHostSetup() : renderJoin();
  setInterval(poll, 800);
})();
