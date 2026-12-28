/* Pocket Studio foundation. Existing Chordially save keys and engines stay in place. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const clone = value => JSON.parse(JSON.stringify(value));
  const past = [], future = [];
  const persistence = {chords:'saved', beat:'saved'};
  let ready = false, restoring = false, last = '', pending = 0, editDepth = 0;
  const snapshot = () => JSON.stringify({chords:S, beat:beatmaker.snapshot(),rhythm:window.pocketRhythm?.snapshot()||null});

  function savedStatus() {
    const states = Object.values(persistence);
    const failed = states.includes('failed');
    const named=window.pocketIdeas?.status();
    const text = !ready ? 'Loading' : failed ? 'Recovery failed' : states.includes('saving') ? 'Recovering draft…' : named?.activeId?(named.modified?'Unsaved changes · draft recovered':'Saved to Ideas'):'Draft recovered automatically';
    $('studio-save').textContent = text;
    $('studio-save').dataset.state = failed ? 'failed' : 'saved';
    $('studio-save').title = failed ? 'Draft recovery failed. Keep this page open and export a project-file backup.' : 'Automatic recovery keeps your working draft on this device. Save project stores a named copy in Ideas.';
  }
  function paint() {
    $('studio-key').textContent = TONICS[S.mode][S.key] + (S.mode === 'minor' ? 'm' : '');
    const transpose = Number.isInteger(S.transpose) ? S.transpose : 0;
    $('studio-transpose').textContent = transpose > 0 ? '+' + transpose : transpose;
    const dirty = ready && !restoring && snapshot() !== last;
    $('studio-undo').disabled = !past.length && !dirty;
    if($('phase2-undo'))$('phase2-undo').disabled=$('studio-undo').disabled;
    $('studio-redo').disabled = !future.length || dirty;
    savedStatus();
  }
  function commit() {
    clearTimeout(pending); pending = 0;
    if (!ready || restoring || editDepth) return;
    const next = snapshot();
    if (next !== last) {
      past.push(last); if (past.length > 60) past.shift();
      last = next; future.length = 0;
    }
    paint();
  }
  function changed(event) {
    const source = event.detail?.source || 'chords';
    persistence[source] = 'saving';
    if (ready && !restoring) { clearTimeout(pending); pending = setTimeout(commit, 180); }
    paint();
  }
  function syncControls() {
    for (const id of ['bpm','swing','rep','pattern','speed','octaves','notelen','strum']) $(id).value = S[id];
    $('fullchord').checked = !!S.fullChord;
    window.pocketSynthPanel?.menus();
    for (const [id] of PARTS) {
      $('snd-' + id).value = S.parts[id].sound;
      $('lay-' + id).value = S.parts[id].layer;
    }
    for (const [id] of STEMS) $('ex-' + id).checked = !!S.stems[id];
    $('key').innerHTML = TONICS[S.mode].map((name,i) => `<option value="${i}">${name}</option>`).join('');
    $('key').value = S.key; $('mode').value = S.mode;
    spellForKey(); renderPicker(); renderGrid(); renderShape(); render(); refreshParams(); paint(); window.pocketSynthPanel?.sync();
  }
  function travel(from, to) {
    if (!ready) return;
    commit();
    if (!from.length) return;
    const next = from.pop(); to.push(last);
    const state = JSON.parse(next);
    restoring = true;
    try {
      stopPlay(); preview = null;
      S = clone(state.chords);
      beatmaker.restoreSnapshot(state.beat);
      if(state.rhythm&&window.pocketRhythm)pocketRhythm.restoreSnapshot(state.rhythm);
      syncControls(); writeState();
      last = snapshot();
    } finally { restoring = false; paint(); }
  }
  function transpose(delta, root = (S.key + delta + 120) % 12, mode = S.mode) {
    if (!ready || !Number.isInteger(delta) || !['major','minor'].includes(mode)) return false;
    commit();
    const chords = clone(S.chords);
    for (const chord of chords) {
      const values = ['notes','home','closed'].flatMap(field => chord[field] || []);
      let octave = 0;
      if (values.length) {
        const low = Math.min(...values) + delta, high = Math.max(...values) + delta;
        while (low + octave < 36) octave += 12;
        while (high + octave > 71) octave -= 12;
        if (low + octave < 36 || high + octave > 71) {
          $('loopmsg').textContent = 'This voicing spans the whole keyboard. Narrow it before transposing.';
          syncControls(); return false;
        }
      }
      for (const field of ['notes','home','closed']) if (chord[field]) chord[field] = chord[field].map(note => note + delta + octave);
      if (chord.def) { chord.def.r = (chord.def.r + delta + 120) % 12; delete chord.def.n; }
    }
    const wasPlaying = !!play;
    if (wasPlaying) stopPlay();
    S.chords = chords; S.key = root; S.mode = mode;
    S.transpose = (Number.isInteger(S.transpose) ? S.transpose : 0) + delta;
    preview = null; $('loopmsg').textContent = '';
    syncControls(); save(); commit();
    if (wasPlaying) startPlay();
    return true;
  }
  window.pocketStudio = {
    refresh:syncControls,
    checkpoint:commit,
    beginEdit:()=>{if(!editDepth)commit();editDepth++;},
    endEdit:()=>{editDepth=Math.max(0,editDepth-1);if(!editDepth)commit();},
    resetHistory:()=>{clearTimeout(pending);past.length=0;future.length=0;last=snapshot();paint();},
    transpose,
    setKey:(root, mode) => transpose(((root - S.key + 18) % 12) - 6, root, mode),
    undo:() => travel(past, future), redo:() => travel(future, past),
    flush:async () => { commit(); writeState(); await beatmaker.flush(); },
    inspect:() => ({ready, undo:past.length, redo:future.length, persistence:{...persistence}})
  };
  $('studio-key-down').onclick = () => transpose(-1);
  $('studio-key-up').onclick = () => transpose(1);
  $('studio-transpose-down').onclick = () => transpose(-1);
  $('studio-transpose-up').onclick = () => transpose(1);
  $('studio-undo').onclick = pocketStudio.undo;
  $('studio-redo').onclick = pocketStudio.redo;
  addEventListener('chordially:changed', changed);
  addEventListener('chordially:project-status',savedStatus);
  addEventListener('chordially:saved', event => {
    persistence[event.detail.source] = event.detail.ok ? 'saved' : 'failed'; savedStatus();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { editDepth=0;commit(); writeState(); beatmaker.flush(); }
  });
  addEventListener('pagehide', () => { editDepth=0;commit(); writeState(); beatmaker.flush(); });
  beatmaker.ready.then(() => {
    persistence.beat = beatmaker.inspect().storageFailed ? 'failed' : 'saved';
    ready = true; last = snapshot(); paint();
  });
  paint();
})();
