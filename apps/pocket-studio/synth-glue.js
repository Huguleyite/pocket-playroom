/* Pocket Studio synth glue: connects synth-engine.js to the existing engine.
   studio-tools.js wraps the same functions, but only after the beat has loaded. So notes and saved data connect at once,
   and everything else waits for the app's own 'pocket-tools-ready' event. Installing it early silently loses glide and effects.
   Needs one edit in index.html: createGraph must also return its reverb and delayIn nodes. */
(async () => {
'use strict';
const Y=window.PocketSynth;
S.synth=Y.sanitize(S.synth);

// Every way of loading music (reload, Open, Ideas, recovery) passes through loadState, so clean synth data there.
const loadBefore=loadState;
loadState=function(candidate){const s=loadBefore(candidate);s.synth=Y.sanitize(s.synth);return s};

// 1. Notes. Chords, arpeggio, bass, layers, keyboard auditions and WAV exports all call voice().
const voiceBefore=voice;
voice=function(ctx,dest,sound,midi,t,dur,vel,sh,glide){
  const patch=Y.resolve(S.synth,sound);
  if(!patch)return voiceBefore(ctx,dest,sound,midi,t,dur,vel,sh,glide);
  Y.play(ctx,dest,patch,midi,t,dur,vel,glide??null,sound);
};

if(!window.pocketTools?.captureProject)await new Promise(r=>addEventListener('pocket-tools-ready',r,{once:true}));

// 2. Effects. When a part's main sound is a synth, its patch sets that part's reverb, delay and chorus,
// and the part's Brightness filter opens fully because the patch has its own.
const sends=(b,p,put)=>{put(b.wet.gain,p.cho/100);put(b.dry.gain,1-.3*p.cho/100);put(b.rs.gain,p.rev/100*.9);put(b.ds.gain,p.del/100*.8)};
const paramsBefore=applyParams;
applyParams=function(graph,instant){
  paramsBefore(graph,instant);
  const now=graph.ctx.currentTime,put=(a,v)=>{a.cancelScheduledValues(now);if(instant)a.value=v;else a.setTargetAtTime(v,now,.03)};
  for(const [id] of PARTS){const p=Y.resolve(S.synth,S.parts[id].sound);if(p){put(graph.buses[id].low.frequency,20000);sends(graph.buses[id],p,put)}}
  const m=graph.buses.motif;if(m?.synthIn){const p=Y.resolve(S.synth,S.studioTools?.motifSound);sends(m,p||{cho:0,rev:0,del:0},put)}
};

// 3. Motif. Same effects as the other parts, placed before the existing mix and sidechain gain. Pluck still goes straight in, unchanged.
function addMotif(graph){
  const m=graph?.buses.motif;if(!m||m.synthIn)return graph;const ctx=graph.ctx;
  Object.assign(m,{synthIn:gainNode(ctx,1),dry:gainNode(ctx,1,m.input),wet:gainNode(ctx,0,m.input),rs:gainNode(ctx,0,graph.reverb),ds:gainNode(ctx,0,graph.delayIn)});
  const mod=ctx.createDelay(.1);mod.delayTime.value=.018;m.lfo=ctx.createOscillator();m.lfo.frequency.value=.9;m.lfo.connect(gainNode(ctx,.004,mod.delayTime));m.lfo.start(0);
  m.synthIn.connect(m.dry);m.synthIn.connect(mod);mod.connect(m.wet);m.input.connect(m.rs);m.input.connect(m.ds);return graph;
}
const graphBefore=createGraph;
createGraph=function(...a){const g=addMotif(graphBefore(...a));applyParams(g,true);return g};
if(auditionGraph)applyParams(addMotif(auditionGraph),true);
const playBefore=playEvent;
playEvent=function(graph,ev,time,spb,beat){
  const sound=S.studioTools?.motifSound,p=ev.part==='motif'&&Y.resolve(S.synth,sound);
  if(!p)return playBefore(graph,ev,time,spb,beat);
  Y.play(graph.ctx,graph.buses.motif.synthIn,p,ev.midi,time,(ev.end-ev.t)*spb,ev.vel,ev.glide??null,sound);
};

// 4. Glide. Bass notes already know the note before them; give the same to chords, arpeggio and motif.
const loopBefore=buildLoop;
buildLoop=function(){
  const loop=loopBefore();
  for(const id of ['chords','arp','motif']){
    const p=Y.resolve(S.synth,id==='motif'?S.studioTools?.motifSound:S.parts[id].sound);
    if(!p||!(p.glide>0)||id!=='motif'&&partSounds(id).includes('808 bass'))continue;
    const groups=[];for(const e of loop.events)if(e.part===id){const g=groups.at(-1);if(g&&Math.abs(g[0].t-e.t)<1e-6)g.push(e);else groups.push([e])}
    groups.forEach((g,i)=>{const prev=groups[(i-1+groups.length)%groups.length];g.forEach((e,k)=>{e.glide=prev[Math.min(k,prev.length-1)].midi})});
  }
  return loop;
};
refreshParams();
Y.ready=true;dispatchEvent(new Event('pocket-synth-ready'));
})();
