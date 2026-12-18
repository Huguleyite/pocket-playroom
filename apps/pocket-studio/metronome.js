/* Live monitor only: shared AudioContext and transport scheduler; never an export event. */
(()=>{
 'use strict';
 const bpm=document.getElementById('bpm').closest('label'),group=document.createElement('div'),toggle=document.createElement('button');
 group.className='studio-tempo';bpm.before(group);group.append(bpm,toggle);
 toggle.id='metronome';toggle.type='button';toggle.setAttribute('aria-pressed','false');toggle.textContent='Metronome off';
 toggle.title='Practice click at the current BPM. Follows the loop; stays out of exported audio.';
 let enabled=false,source=null,next=0,soloTime=null,soloBpm=0;
 const voices=new Set();
 function silence(){for(const osc of voices){try{osc.stop();}catch{}}voices.clear();}
 function clickAt(time,beat){
   const osc=actx.createOscillator(),gain=actx.createGain();osc.frequency.value=beat%4===0?1400:1000;
   gain.gain.setValueAtTime(0,time);gain.gain.linearRampToValueAtTime(.16,time+.002);gain.gain.exponentialRampToValueAtTime(.0001,time+.045);
   osc.connect(gain);gain.connect(limiter);voices.add(osc);
   osc.onended=()=>{voices.delete(osc);osc.disconnect();gain.disconnect();};osc.start(time);osc.stop(time+.05);
 }
 function schedule(){
   if(!enabled||!actx)return;
   const now=actx.currentTime,horizon=now+(document.hidden?1.6:.12);
   if(play){
     if(source!==play){source=play;next=Math.max(0,Math.ceil(beatNow()-1e-6));}
     const spb=60/play.bpm;
     while(play.anchorTime+(next-play.anchorBeat)*spb<horizon){const time=play.anchorTime+(next-play.anchorBeat)*spb;if(time>=now-.001)clickAt(Math.max(now,time),next);next++;}
   }else{
     if(source||soloTime===null||soloBpm!==S.bpm){source=null;soloTime=now+.03;soloBpm=S.bpm;next=0;}
     const spb=60/soloBpm;
     while(soloTime+next*spb<horizon){const time=soloTime+next*spb;if(time>=now-.001)clickAt(Math.max(now,time),next);next++;}
   }
 }
 function reset(){silence();source=null;soloTime=null;next=0;if(enabled){schedule();wakeScheduler();}}
 function setEnabled(value){
   enabled=!!value;toggle.textContent=enabled?'Metronome on':'Metronome off';toggle.setAttribute('aria-pressed',String(enabled));toggle.classList.toggle('on',enabled);
   if(enabled)ensureAudio();reset();
 }
 toggle.onclick=()=>setEnabled(!enabled);
 window.pocketMetronome={active:()=>enabled,schedule,reset,inspect:()=>({enabled,following:!!source,voices:voices.size})};
 // Listen owns microphone preview; Record already has its own count-in.
 new MutationObserver(()=>{if(document.body.dataset.studioScreen!=='studio'&&enabled)setEnabled(false);}).observe(document.body,{attributes:true,attributeFilter:['data-studio-screen']});
 addEventListener('pagehide',()=>setEnabled(false));
})();
