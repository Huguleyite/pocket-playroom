// Short, event-driven cues. One shared mixer in rehearsal prevents doubled sounds.
(() => {
  try {
    if (window.parent !== window && window.parent.LfsSound) {
      window.LfsSound = window.parent.LfsSound;
      window.LFS_SHARED_SOUND = true;
      return;
    }
  } catch {}
  let context, gain, enabled = false, lastStart = 0, generation = 0;
  const buffers = {}, seen = new Set(), sources = new Set();
  const button = document.createElement('button');
  button.className = 'sound-toggle'; button.id = 'sound-toggle'; button.type = 'button';
  function label() {
    button.textContent = enabled ? '♫ Sound on · mute' : '♫ Enable sound cues';
    button.setAttribute('aria-pressed', String(enabled));
    button.title = 'Scene changes and phone prompts. Starts after your first tap.';
  }
  async function enable(confirm = true) {
    const version = ++generation;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) throw new Error('Audio unavailable');
      if (!context) { context = new AudioContext(); gain = context.createGain(); gain.gain.value = .34; gain.connect(context.destination); }
      // Resume within the tap handler, before any decoding work.
      await context.resume();
      for (const name of ['scene', 'turn']) if (!buffers[name]) {
        const data = window.LFS_AUDIO_CLIPS[name].split(',')[1];
        const bytes = Uint8Array.from(atob(data), c => c.charCodeAt(0));
        const buffer = await context.decodeAudioData(bytes.buffer);
        // OS samples are very quiet; normalize before applying the modest master gain.
        let peak = 0;
        for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
          for (const sample of buffer.getChannelData(channel)) peak = Math.max(peak, Math.abs(sample));
        }
        if (peak > 0) for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
          const samples = buffer.getChannelData(channel);
          for (let i = 0; i < samples.length; i++) samples[i] *= .65 / peak;
        }
        buffers[name] = buffer;
      }
      if (version !== generation) return;
      enabled = true; label(); if(confirm)play('turn');
    } catch {
      enabled = false; label(); button.textContent = 'Sound blocked · tap to retry';
    }
  }
  function mute() {
    generation++; enabled = false;
    for (const source of sources) { try { source.stop(); } catch {} }
    sources.clear(); lastStart = 0; label();
  }
  function play(name) {
    if (!enabled || !context || context.state !== 'running' || !buffers[name]) return;
    const source = context.createBufferSource(); source.buffer = buffers[name]; source.connect(gain);
    // Separate simultaneous scene and turn cues, without building a long queue.
    const start = Math.max(context.currentTime, lastStart + .42);
    if (start > context.currentTime + 1.3) return;
    lastStart = start; sources.add(source);
    source.onended = () => sources.delete(source);
    source.start(start);
  }
  function once(key, name) {
    if (seen.has(key)) return;
    seen.add(key); if (seen.size > 300) seen.delete(seen.values().next().value);
    play(name);
  }
  function update(s, host, sharedPhone = false) {
    if (sharedPhone || ['lobby','tutorial'].includes(s.phase) || s.paused) return;
    const key = `${s.code}:${s.round}:${s.phase}`;
    if (host) {
      once(`scene:${key}`, 'scene');
      if(s.cue){
        if(s.cue.phones.length||s.cue.speakers.length)once(`attention:${key}:${s.cue.key}`,'turn');
        return;
      }
      // The TV alerts the room even if individual phones are silent.
      if (['prep','evidence','witness','breaking','awards'].includes(s.phase)) once(`attention:${key}`, 'turn');
      if (['opening','signoff'].includes(s.phase)) once(`speaker:${key}:${s.onAir}`, 'turn');
    } else if (s.me) {
      const p = s.me;
      if(s.cue){
        if(s.cue.phones.includes(p.name)||s.cue.speakers.includes(p.name))once(`turn:${key}:${p.id}:${s.cue.key}`,'turn');
        return;
      }
      const act = s.phase === 'prep' ? !s.players.find(x=>x.id===p.id)?.ready
        : s.phase === 'evidence' ? !s.released && (p.role==='producer'||p.role==='witness'&&s.players.length===3)
        : s.phase === 'witness' ? p.role==='producer'&&p.twist==null
        : s.phase === 'breaking' ? !['anchor','reporter'].includes(p.role)&&p.ending===null
        : s.phase === 'awards' ? p.award===null : false;
      const speak = ['opening','signoff'].includes(s.phase) && s.onAir===p.role
        || s.phase==='witness'&&p.role==='witness'
        || ['evidence','breaking'].includes(s.phase)&&p.role==='reporter';
      if (act || speak) once(`turn:${key}:${p.id}:${speak?'speak':'tap'}`, 'turn');
    }
  }
  button.addEventListener('click', () => enabled ? mute() : enable());
  label(); document.body.appendChild(button);
  window.LfsSound = { update, enable, mute, async preview(name) { if(!enabled)await enable(false);play(name); }, get enabled() { return enabled; } };
})();
