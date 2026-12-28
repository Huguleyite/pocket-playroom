/* Pocket Studio synth engine. No page elements, no storage, no second AudioContext.
   Taken from the preview Sim approved (Synth-Preview.html). Load it before the synth panel and glue code.
   A patch is a flat object of numbers and four short strings; INIT lists every field. */
(() => {
'use strict';
const hz=m=>440*2**((m-69)/12);
const gain=(ctx,v,to)=>{const g=ctx.createGain();g.gain.value=v;if(to)g.connect(to);return g};
const filt=(ctx,f,q,to)=>{const n=ctx.createBiquadFilter();n.type='lowpass';n.frequency.value=f;n.Q.value=q;if(to)n.connect(to);return n};
function rng(s){return()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const noises=new WeakMap();
function noiseFor(ctx){if(!noises.has(ctx)){const sr=ctx.sampleRate,b=ctx.createBuffer(1,sr,sr),d=b.getChannelData(0),r=rng(4242);for(let i=0;i<sr;i++)d[i]=r()*2-1;noises.set(ctx,b)}return noises.get(ctx)}
const curves=new Map();
function driveCurve(d){d=Math.round(d/5)*5;if(!curves.has(d)){const k=.2+d/100*6,c=new Float32Array(1025);for(let i=0;i<1025;i++){const x=i/512-1;c[i]=Math.tanh(k*x)/Math.tanh(k)}curves.set(d,c)}return curves.get(d)}
// ADSR on any AudioParam. at(x) gives the exact value at time x, so a held key can be let go at any moment.
function envelope(param,base,amt,A,D,S,t,off){
  A=Math.max(.002,A);const tau=Math.max(.01,D)/3;
  const at=x=>x<=t?base:x<t+A?base+amt*(x-t)/A:base+amt*(S+(1-S)*Math.exp(-(x-t-A)/tau));
  param.setValueAtTime(base,t);
  if(off<t+A)param.linearRampToValueAtTime(at(off),off);
  else{param.linearRampToValueAtTime(base+amt,t+A);param.setTargetAtTime(base+amt*S,t+A,tau)}
  return at;
}
// One note. dur = Infinity holds the note until release() is called.
function synthVoice(ctx,dest,p,midi,t,dur,vel=1,from=null){
  const f=hz(midi),off=t+dur,srcs=[];
  const amp=gain(ctx,0,dest),trem=gain(ctx,1,amp);
  let head=trem;
  if(p.drive>0){const sh=ctx.createWaveShaper();sh.curve=driveCurve(p.drive);sh.connect(trem);head=sh}
  const track=2**((midi-60)/12*.4),lp=filt(ctx,Math.min(18000,p.cut*track),p.res,head);
  const tune=[],mix=1/Math.max(1,p.l1+p.l2+p.sub+p.noise);
  const osc=(type,ratio,cents,level,to)=>{const o=ctx.createOscillator();o.type=type;const end=f*ratio;
    if(from!=null&&p.glide>0){o.frequency.setValueAtTime(hz(from)*ratio,t);o.frequency.exponentialRampToValueAtTime(end,t+p.glide)}else o.frequency.setValueAtTime(end,t);
    o.detune.value=cents;o.connect(gain(ctx,level*mix,to));o.start(t);srcs.push(o);tune.push(o)};
  for(let u=0;u<p.uni;u++){
    const pos=p.uni===1?0:u/(p.uni-1)*2-1,lev=1/Math.sqrt(p.uni);let to=lp;
    if(pos&&p.spread){to=ctx.createStereoPanner();to.pan.value=pos*p.spread/100*.8;to.connect(lp)}
    const c=pos*p.spread/100*24;
    if(p.l1>0)osc(p.w1,2**p.o1,p.d1+c,p.l1*lev,to);
    if(p.l2>0)osc(p.w2,2**p.o2,p.d2-c,p.l2*lev,to);
  }
  if(p.sub>0)osc('sine',.5,0,p.sub,lp);
  if(p.noise>0){const n=ctx.createBufferSource();n.buffer=noiseFor(ctx);n.loop=true;n.connect(gain(ctx,p.noise*mix*.6,lp));n.start(t,(midi*.137)%1);srcs.push(n)}
  if(p.lfoD>0){const d=p.lfoD/100,l=ctx.createOscillator();l.frequency.value=p.lfoR;l.start(t);srcs.push(l);
    if(p.lfoT==='pitch'){const g=gain(ctx,d*d*100);l.connect(g);tune.forEach(o=>g.connect(o.detune))}
    else if(p.lfoT==='filter')l.connect(gain(ctx,d*3000,lp.detune));
    else{trem.gain.value=1-d/2;l.connect(gain(ctx,d/2,trem.gain))}}
  const peak=(p.vol/100)**2*.5*vel;
  const ampAt=envelope(amp.gain,0,peak,p.a,p.d,p.s,t,off),cents=p.env/100*4800;
  const filAt=cents?envelope(lp.detune,0,cents,p.fa,p.fd,p.fs,t,off):null;
  let relAt=Infinity,relTau=1;
  // Level at time x, also correct when the note is already fading, so cutting it short never clicks.
  const fade=(at,x,tau)=>x<relAt?at(x):at(relAt)*Math.exp(-(x-relAt)/tau);
  const v={lp,track,oscs:tune.length,done:false,release(x,r=p.r){
    r=Math.max(.015,r);const av=fade(ampAt,x,relTau),fv=filAt?fade(filAt,x,relTau*2):0;
    if(v.live){amp.gain.cancelScheduledValues(x);if(filAt)lp.detune.cancelScheduledValues(x)}
    amp.gain.setValueAtTime(av,x);amp.gain.setTargetAtTime(0,x,r/4);
    if(filAt){lp.detune.setValueAtTime(fv,x);lp.detune.setTargetAtTime(0,x,r/2)}
    if(relAt===Infinity){relAt=x;relTau=r/4}srcs.forEach(s=>s.stop(x+r*2+.05))}};
  if(srcs[0])srcs[0].onended=()=>{v.done=true;amp.disconnect()};else v.done=true;
  if(dur<Infinity)v.release(off);
  v.live=true;v.start=t;return v;
}

/* ---------- patches ---------- */
const INIT={w1:'sawtooth',o1:0,d1:-5,l1:.8,w2:'sawtooth',o2:0,d2:5,l2:.6,sub:0,noise:0,uni:1,spread:40,cut:2400,res:1,env:0,fa:.005,fd:.3,fs:.3,a:.01,d:.4,s:.7,r:.3,lfoR:5,lfoD:0,lfoT:'pitch',glide:0,drive:0,rev:30,del:0,cho:10,vol:50};
const PRESETS=[
 ['Velvet pad','held',{uni:3,spread:70,cut:950,res:2,env:18,fa:1.1,fd:1.5,fs:.6,a:.5,d:1,s:.85,r:1.3,sub:.3,rev:50,cho:35,vol:65}],
 ['Night keys','held',{w1:'triangle',d1:0,l1:.9,w2:'sine',o2:1,d2:3,l2:.35,cut:1700,env:30,fd:.45,fs:.15,a:.004,d:1.6,s:.25,r:.5,lfoT:'volume',lfoR:4.6,lfoD:28,drive:15,rev:35,cho:25,vol:69}],
 ['Chopped vibes','chop',{w1:'sine',d1:0,l1:.9,w2:'sine',o2:2,d2:0,l2:.28,cut:6500,res:0,a:.002,d:.7,s:.05,r:.35,lfoT:'volume',lfoR:6,lfoD:45,rev:40,del:18,cho:0,vol:68}],
 ['Brass swell','held',{uni:2,spread:45,cut:600,res:3,env:48,fa:.28,fd:.7,fs:.55,a:.09,d:.5,s:.85,r:.3,drive:20,rev:30,vol:55}],
 ['Dusty strings','held',{uni:3,spread:85,w2:'square',l2:.25,noise:.1,cut:2100,res:1,a:.35,d:.8,s:.8,r:.8,lfoT:'pitch',lfoR:.6,lfoD:35,rev:42,cho:45,vol:61}],
 ['Glass pluck','arp',{w1:'triangle',l1:.8,d1:0,w2:'square',o2:1,d2:4,l2:.22,cut:900,res:6,env:55,fd:.18,fs:.05,a:.002,d:.35,s:.08,r:.35,rev:38,del:35,cho:15,vol:83}],
 ['Neon stab','chop',{uni:3,spread:60,cut:750,res:7,env:62,fd:.22,fs:.1,a:.002,d:.3,s:.3,r:.16,drive:25,rev:28,del:15,vol:66}],
 ['Round sub','bass',{w1:'triangle',o1:0,d1:0,l1:.6,l2:0,sub:.8,cut:420,res:1,env:22,fd:.15,fs:.1,a:.004,d:.8,s:.7,r:.12,glide:.05,drive:30,rev:0,cho:0,vol:98}],
 ['Wobble bass','bass',{w1:'sawtooth',d1:-6,w2:'square',d2:6,l2:.5,sub:.6,cut:420,res:8,a:.004,d:.5,s:.9,r:.12,lfoT:'filter',lfoR:3.07,lfoD:55,glide:.06,drive:35,rev:4,cho:0,vol:86}],
 ['Slide lead','motif',{w1:'square',d1:0,l1:.5,w2:'sawtooth',d2:7,l2:.5,cut:2600,res:3,env:20,fd:.3,fs:.4,a:.008,d:.4,s:.75,r:.25,lfoT:'pitch',lfoR:5.4,lfoD:32,glide:.09,rev:34,del:32,vol:64}]
].map(([name,part,p])=>({name,part,p:{...INIT,...p}}));


/* ---------- control ranges, labels and curves (same as the preview) ---------- */
const pct=v=>Math.round(v)+'%',sec=v=>v<.995?Math.round(v*1000)+' ms':v.toFixed(1)+' s',oct=v=>v>0?'+'+v:''+v;
// id: [label, min, max, format, curve (1 = straight, higher = finer at the low end), step]
const D={l1:['Level',0,1,v=>pct(v*100)],o1:['Octave',-2,2,oct,1,1],d1:['Detune',-50,50,v=>Math.round(v)+' cents'],l2:['Level',0,1,v=>pct(v*100)],o2:['Octave',-2,2,oct,1,1],d2:['Detune',-50,50,v=>Math.round(v)+' cents'],
 sub:['Sub',0,1,v=>pct(v*100)],noise:['Noise',0,1,v=>pct(v*100)],uni:['Unison voices',1,3,v=>''+v,1,1],spread:['Width',0,100,pct],
 cut:['Brightness',80,14000,v=>v<1000?Math.round(v)+' Hz':(v/1000).toFixed(1)+' kHz','x'],res:['Resonance',0,18,v=>pct(v/18*100)],env:['Sweep',-100,100,v=>(v>0?'+':'')+Math.round(v)+'%'],
 fa:['Sweep attack',.002,2,sec,3],fd:['Sweep decay',.02,3,sec,3],fs:['Sweep sustain',0,1,v=>pct(v*100)],
 a:['Attack',.002,3,sec,3],d:['Decay',.02,4,sec,3],s:['Sustain',0,1,v=>pct(v*100)],r:['Release',.02,4,sec,3],
 lfoR:['Speed',.1,12,v=>v.toFixed(1)+' Hz',2],lfoD:['Depth',0,100,pct],glide:['Glide',0,.4,sec,2],drive:['Drive',0,100,pct],
 rev:['Reverb',0,100,pct],del:['Delay',0,100,pct],cho:['Chorus',0,100,pct],vol:['Volume',0,100,pct]};
const toPos=(k,v)=>{const[,lo,hi,,c=1]=D[k];return c==='x'?Math.log(v/lo)/Math.log(hi/lo):((v-lo)/(hi-lo))**(1/c)};
const toVal=(k,x)=>{const[,lo,hi,,c=1,st]=D[k];x=Math.min(1,Math.max(0,x));const v=c==='x'?lo*(hi/lo)**x:lo+(hi-lo)*x**c;return st?Math.round(v):+v.toPrecision(4)};
const WAVES={sine:['Sine','M2 8Q9.5-6 17 8T32 8'],triangle:['Triangle','M2 8L9.5 2 24.5 14 32 8'],sawtooth:['Saw','M2 14L17 2V14L32 2'],square:['Square','M2 14V2H17V14H32V2']};

const clean=p=>{const o={...INIT};if(p&&typeof p==='object')for(const k in INIT){const v=p[k];if(k==='w1'||k==='w2'){if(Object.hasOwn(WAVES,v))o[k]=v}else if(k==='lfoT'){if(['pitch','filter','volume'].includes(v))o[k]=v}else if(Number.isFinite(v))o[k]=Math.min(D[k][2],Math.max(D[k][1],D[k][5]?Math.round(v):v))}return o};

function surprise(part){
  const R=Math.random,a=(...x)=>x[Math.floor(R()*x.length)],u=(lo,hi)=>lo+(hi-lo)*R(),bass=part==='bass',held=part==='held'||part==='chords',w=Object.keys(WAVES);
  return clean({w1:a(...w),w2:a(...w),o1:0,o2:bass?a(0,0,1):a(-1,0,0,1),d1:-u(0,9),d2:u(0,9),l1:u(.6,1),l2:u(0,.8),sub:bass?u(.4,.9):a(0,0,u(.1,.4)),noise:a(0,0,0,u(.03,.15)),uni:bass?1:a(1,2,3),spread:u(20,85),
    cut:bass?u(250,900):400*20**R(),res:u(0,9),env:a(0,u(15,65),u(15,65),-u(10,30)),fa:held?u(.005,.8):.004,fd:u(.1,1),fs:u(0,.6),a:held?u(.004,.6):u(.002,.02),d:u(.2,1.4),s:held?u(.45,.95):u(.05,.7),r:bass?u(.08,.2):held?u(.3,1.6):u(.12,.5),
    lfoR:a(u(.2,1.5),u(4,7)),lfoD:a(0,u(10,40)),lfoT:a('pitch','filter','volume'),glide:held?0:a(0,u(.03,.12)),drive:a(0,u(5,45)),rev:bass?u(0,8):u(15,55),del:bass?0:a(0,u(10,40)),cho:bass?0:u(0,45),vol:bass?90:62});
}

/* ---------- saved state ----------
   state = {version:1, edits:{slot:{p,part}}, sounds:[{id,name,part,p}]}
   slot  = 'p:<preset name>' | 'm:<saved sound id>' | 's:' (last Surprise)
   A part stores its sound as the string 'synth:' + slot. */
const PREFIX='synth:',PART_IDS=['held','chop','arp','bass','motif'],okPart=x=>PART_IDS.includes(x)?x:'held';
const isSynth=sound=>typeof sound==='string'&&sound.startsWith(PREFIX);
const base=(state,slot)=>slot[0]==='p'?PRESETS.find(x=>'p:'+x.name===slot):slot[0]==='m'?state?.sounds?.find(x=>'m:'+x.id===slot):null;
function sanitize(raw){
  const out={version:1,edits:{},sounds:[]};if(!raw||typeof raw!=='object')return out;
  if(Array.isArray(raw.sounds))for(const m of raw.sounds.slice(0,60))if(m&&typeof m.id==='string'&&/^\w{1,24}$/.test(m.id)&&!out.sounds.some(x=>x.id===m.id))out.sounds.push({id:m.id,name:String(m.name||'Sound').slice(0,30),part:okPart(m.part),p:clean(m.p)});
  if(raw.edits&&typeof raw.edits==='object')for(const k of Object.keys(raw.edits)){const e=raw.edits[k];if(e&&(k==='s:'||base(out,k)))out.edits[k]={p:clean(e.p),part:okPart(e.part)}}
  return out;
}
// The patch to play for a sound name, or null for the app's own sounds. An unknown slot falls back to the first preset, never to silence.
function resolve(state,sound){if(!isSynth(sound))return null;const slot=sound.slice(PREFIX.length);return(state?.edits?.[slot]||base(state,slot)||PRESETS[0]).p}
function soundName(state,sound){const slot=sound.slice(PREFIX.length);return slot==='s:'?'Surprise':base(state,slot)?.name||PRESETS[0].name}

/* ---------- playing ---------- */
const live=new WeakMap(),MAX=40; // most synth notes sounding at once in live play; exports are never limited
function play(ctx,dest,patch,midi,t,dur,vel=1,from=null,sound=''){
  const v=synthVoice(ctx,dest,patch,midi,t,Math.max(.03,dur),vel,from);v.sound=sound;
  if(!(typeof OfflineAudioContext!=='undefined'&&ctx instanceof OfflineAudioContext)){
    const list=(live.get(ctx)||[]).filter(x=>!x.done);list.push(v);
    while(list.length>MAX)list.shift().release(ctx.currentTime,.03);live.set(ctx,list)}
  return v;
}
// Call while Brightness or Resonance moves, so notes already sounding follow the knob.
function follow(ctx,sound,patch){for(const v of live.get(ctx)||[])if(!v.done&&v.sound===sound){v.lp.frequency.setTargetAtTime(Math.min(18000,patch.cut*v.track),ctx.currentTime,.02);v.lp.Q.setTargetAtTime(patch.res,ctx.currentTime,.02)}}

window.PocketSynth={PREFIX,INIT,PRESETS,CONTROLS:D,WAVES,toPos,toVal,clean,surprise,sanitize,isSynth,resolve,soundName,play,follow,
  sounding:ctx=>(live.get(ctx)||[]).filter(v=>!v.done).length};
})();
