/* Session undo and a live-only metronome. Music exports remain unchanged. */
(() => {
  const toggle = document.createElement('button');
  toggle.id = 'metronome'; toggle.type = 'button';
  toggle.textContent = 'Metronome off'; toggle.setAttribute('aria-pressed', 'false');
  $('bpm').closest('label').after(toggle);
  let enabled = false, timer = 0, next = 0, voices = new Set();
  function clickAt(time, beat) {
    const osc = actx.createOscillator(), gain = actx.createGain();
    osc.frequency.value = beat % 4 === 0 ? 1400 : 1000;
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(.16, time + .002);
    gain.gain.exponentialRampToValueAtTime(.0001, time + .045);
    osc.connect(gain); gain.connect(actx.destination);
    voices.add(osc); osc.onended = () => { voices.delete(osc); osc.disconnect(); gain.disconnect(); };
    osc.start(time); osc.stop(time + .05);
  }
  let soloTime = 0, soloBeat = 0, following = false;
  function schedule() {
    if (!enabled) return;
    const now = actx.currentTime;
    if (play) {
      const b = beatNow();
      if (!following) next = Math.max(0, Math.ceil(b - 1e-6));
      following = true;
      while (next < b + .1 * play.bpm / 60) {
        const t = play.anchorTime + (next - play.anchorBeat) * 60 / play.bpm;
        if (t >= now) clickAt(t, next);
        next++;
      }
    } else {
      if (following) { soloTime = now + .03; soloBeat = 0; }
      following = false;
      while (soloTime < now + .1) {
        if (soloTime >= now) clickAt(soloTime, soloBeat++);
        soloTime += 60 / S.bpm;
      }
    }
  }
  function silence() { for (const voice of voices) { try { voice.stop(); } catch {} } voices.clear(); }
  toggle.onclick = () => {
    enabled = !enabled;
    toggle.textContent = enabled ? 'Metronome on' : 'Metronome off';
    toggle.setAttribute('aria-pressed', String(enabled)); toggle.classList.toggle('on', enabled);
    clearInterval(timer); silence();
    if (enabled) { ensureAudio(); following = false; soloBeat = 0; soloTime = actx.currentTime + .03; schedule(); timer = setInterval(schedule, 25); }
  };
  const originalStart = startPlay, originalStop = stopPlay;
  startPlay = function () { silence(); following = false; originalStart(); schedule(); };
  stopPlay = function () { originalStop(); silence(); following = true; schedule(); };
  addEventListener('pagehide', () => { clearInterval(timer); silence(); });

  const groups = [
    {id:'chord-section', label:'chords', keys:['chords']},
    {id:'arp-section', label:'arpeggiator', keys:['pattern','speed','octaves','notelen','strum','fullChord']}
  ];
  const snapshot = g => JSON.stringify(Object.fromEntries(g.keys.map(k => [k, S[k]])));
  for (const g of groups) {
    g.past = []; g.future = []; g.last = snapshot(g);
    const row = document.createElement('div'); row.className = 'r'; row.style.marginBottom = '8px';
    for (const action of ['Undo','Redo']) {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = action;
      b.id = `${g.label}-${action.toLowerCase()}`; b.setAttribute('aria-label', `${action} ${g.label}`);
      row.append(b); g[action] = b;
      b.onclick = () => {
        const from = action === 'Undo' ? g.past : g.future, to = action === 'Undo' ? g.future : g.past;
        if (!from.length) return;
        stopPlay(); to.push(snapshot(g)); Object.assign(S, JSON.parse(from.pop()));
        S.cur = Math.min(S.cur, S.chords.length - 1);
        g.last = snapshot(g); render();
        for (const id of ['pattern','speed','octaves','notelen','strum']) $(id).value = S[id];
        $('fullchord').checked = S.fullChord;
        save(); refreshButtons();
      };
    }
    $(g.id).querySelector('h2').closest(g.id === 'chord-section' ? '.r' : 'h2').after(row);
  }
  function refreshButtons() { for (const g of groups) { g.Undo.disabled = !g.past.length; g.Redo.disabled = !g.future.length; } }
  const originalSave = save;
  save = function () {
    for (const g of groups) {
      const value = snapshot(g);
      if (value !== g.last) { g.past.push(g.last); if (g.past.length > 60) g.past.shift(); g.future.length = 0; g.last = value; }
    }
    refreshButtons(); originalSave();
  };
  refreshButtons();
})();
