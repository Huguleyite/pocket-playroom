/* Versioned rhythm model and audio events shared by live playback and WAV export. */
(() => {
  const clone=v=>JSON.parse(JSON.stringify(v)),gcd=(a,b)=>b?gcd(b,a%b):a;
  const signature=()=>JSON.stringify(S.chords);
  const hit=(start,len,chordIndex,extra={})=>({start,len,chordIndex,ghost:false,style:'block',holdToNext:false,...extra});
  function migrate(historical=true){
    const total=S.chords.reduce((sum,c)=>sum+(c.notes.length?Math.round(c.bars*16):0),0)||16;
    const cycles=16/gcd(total,16),lengthSteps=total*cycles;
    const base={version:1,historical,lengthSteps,signature:signature(),references:clone(S.chords)};
    if(lengthSteps>64)return {...base,mode:'legacy',reason:'Legacy mode: this saved loop keeps its original length and playback.'};
    const bars=Array.from({length:lengthSteps/16},()=>[]);let at=0,group=0;
    for(let cycle=0;cycle<cycles;cycle++)S.chords.forEach((c,chordIndex)=>{
      if(!c.notes.length)return;
      const length=Math.round(c.bars*16),tieId='source-'+group++;
      let remaining=length,continuation=false;
      while(remaining){const len=Math.min(remaining,16-at%16);bars[Math.floor(at/16)].push(hit(at%16,len,chordIndex,{style:partSounds('arp').length?'arp':'block',legacy:true,tieId,continuation,holdToNext:remaining>len}));at+=len;remaining-=len;continuation=true;}
    });
    return {...base,mode:'rhythm',bars};
  }
  function positions(chords=S.chords){let at=0;return chords.map((c,index)=>{const slot={index,at,len:Math.round(c.bars*16)};at+=slot.len;return slot;});}
  function period(chords=S.chords){const total=positions(chords).reduce((n,s)=>n+s.len,0)||16;return total*16/gcd(total,16);}
  function splitHits(hits,lengthSteps){
    const bars=Array.from({length:lengthSteps/16},()=>[]);let group=0;
    for(const h of hits){let at=h.at,remaining=Math.min(h.len,lengthSteps-at),continuation=false;const tieId='flow-'+group++;
      while(remaining>0){const len=Math.min(remaining,16-at%16),part={...h,start:at%16,len};delete part.at;delete part.tieId;delete part.continuation;
        if(h.len>len||continuation)Object.assign(part,{tieId,continuation,holdToNext:remaining>len});
        bars[Math.floor(at/16)].push(part);at+=len;remaining-=len;continuation=true;
      }
    }
    for(const list of bars)list.sort((a,b)=>a.start-b.start);
    return bars;
  }
  function fresh(chords=S.chords){
    const slots=positions(chords),total=slots.reduce((n,s)=>n+s.len,0)||16,lengthSteps=period(chords),hits=[];
    for(let cycle=0;cycle<lengthSteps;cycle+=total)for(const s of slots)if(chords[s.index].notes.length)hits.push({...hit(0,s.len,s.index),at:cycle+s.at});
    return {version:2,historical:false,mode:'rhythm',lengthSteps,bars:splitHits(hits,lengthSteps),signature:JSON.stringify(chords),references:clone(chords)};
  }
  function upgrade(doc){if(doc.version!==1||doc.mode==='legacy')return clone(doc);const next=clone(doc);next.version=2;next.historical=false;next.previousRhythm=clone(doc);delete next.previousRhythm.previousRhythm;return next;}
  function fromLegacy(doc){
    const next=fresh();
    for(const list of next.bars)for(const h of list){const c=S.chords[h.chordIndex];h.style=c.playStyle||(partSounds('arp').length?'arp':'block');if(c.playStyle!=='block')h.legacy=true;}
    next.previousRhythm=clone(doc);delete next.previousRhythm.previousRhythm;return next;
  }
  // Reflow rhythm hits by their offset inside each chord, rather than by bar number.
  function reflow(doc,mapping){
    if(doc.mode==='legacy')return reconcile(doc);
    const old=positions(doc.references),next=positions(),oldTotal=old.reduce((n,s)=>n+s.len,0)||16,total=next.reduce((n,s)=>n+s.len,0)||16,lengthSteps=period(),hits=[];
    const source=logicalHits(doc);
    for(let cycle=0;cycle<lengthSteps;cycle+=total)for(const slot of next){
      if(!S.chords[slot.index].notes.length)continue;
      const oldIndex=mapping?mapping[slot.index]:slot.index,prior=old[oldIndex];
      if(!prior||!doc.references[oldIndex]?.notes.length){hits.push({...hit(0,slot.len,slot.index),at:cycle+slot.at});continue;}
      for(const h of source.filter(h=>h.at>=prior.at&&h.at<prior.at+prior.len&&h.at<oldTotal)){
        const offset=h.at-prior.at;if(offset<0||offset>=slot.len)continue;
        const len=offset===0&&h.len===prior.len?slot.len:Math.min(h.len,slot.len-offset);
        const played=h.chordIndex===oldIndex?slot.index:mapping?mapping.indexOf(h.chordIndex):h.chordIndex;
        if(played>=0&&played<S.chords.length)hits.push({...h,at:cycle+slot.at+offset,len,chordIndex:played,holdToNext:!h.tieId&&h.holdToNext});
      }
    }
    const nextDoc={...clone(doc),version:2,historical:false,lengthSteps,bars:splitHits(hits,lengthSteps),signature:signature(),references:clone(S.chords)};
    nextDoc.previousRhythm=clone(doc);delete nextDoc.previousRhythm.previousRhythm;
    return nextDoc;
  }
  function valid(doc,chords=S.chords){
    if(!doc||![1,2].includes(doc.version)||!['legacy','rhythm'].includes(doc.mode)||!Number.isInteger(doc.lengthSteps)||doc.lengthSteps<1||doc.lengthSteps>4096)return false;
    if(doc.mode==='legacy')return true;
    if(typeof doc.historical!=='boolean'||(doc.version===1&&!doc.historical&&doc.lengthSteps!==64)||!Array.isArray(doc.references))return false;
    if(doc.lengthSteps>(doc.version===1?64:4096)||doc.lengthSteps%16||!Array.isArray(doc.bars)||doc.bars.length!==doc.lengthSteps/16)return false;
    return doc.bars.every(list=>Array.isArray(list)&&list.length<=16&&list.every((h,i)=>Number.isInteger(h.start)&&h.start>=0&&Number.isInteger(h.len)&&h.len>=1&&h.start+h.len<=16&&Number.isInteger(h.chordIndex)&&h.chordIndex>=0&&h.chordIndex<chords.length&&typeof h.ghost==='boolean'&&typeof h.holdToNext==='boolean'&&['block','arp','strum'].includes(h.style)&&(i===0||list[i-1].start+list[i-1].len<=h.start)));
  }
  function fillVacantSlots(doc){
    if(doc.version===2&&doc.mode==='rhythm')return reconcile(doc);
    if(doc.mode!=='rhythm')return doc;
    let at=0;
    const missing=S.chords.map((c,i)=>{const outside=doc.historical&&at>=doc.lengthSteps;if(c.notes.length)at+=Math.round(c.bars*16);return c.notes.length&&(!doc.references?.[i]?.notes.length||outside)&&!doc.bars.some(list=>list.some(h=>h.chordIndex===i))?i:-1;}).filter(i=>i>=0);
    if(!missing.length)return doc;
    if(!doc.historical){const next=clone(doc);for(const i of missing)if(!next.bars[i].length)next.bars[i]=[hit(0,16,i)];return next;}
    const proposed=migrate(true),previous=clone(doc);delete previous.previousRhythm;
    if(proposed.mode==='rhythm'){
      const next=clone(doc);next.lengthSteps=Math.max(doc.lengthSteps,proposed.lengthSteps);
      while(next.bars.length<next.lengthSteps/16)next.bars.push([]);
      for(let b=0;b<proposed.bars.length;b++)for(const h of proposed.bars[b])if(missing.includes(h.chordIndex))next.bars[b].push(clone(h));
      next.bars.forEach(list=>list.sort((a,b)=>a.start-b.start));
      if(valid(next))return next;
    }
    proposed.previousRhythm=previous;return proposed;
  }
  function reconcile(doc){
    if(doc.version===2&&doc.mode==='rhythm'){
      if(doc.signature===signature())return doc;
      if(doc.references.length!==S.chords.length||doc.references.some((c,i)=>c.bars!==S.chords[i].bars||!!c.notes.length!==!!S.chords[i].notes.length))return reflow(doc);
      doc.signature=signature();doc.references=clone(S.chords);return doc;
    }
    doc=fillVacantSlots(doc);
    if(doc.signature===signature())return doc;
    if(doc.mode==='legacy'){
      const total=S.chords.reduce((n,c)=>n+(c.notes.length?Math.round(c.bars*16):0),0),cycle=total?total*16/gcd(total,16):16,beat=beatmaker?Math.round(beatmaker.length()*4):16;
      return {...doc,lengthSteps:cycle*beat/gcd(cycle,beat),signature:signature(),references:clone(S.chords)};
    }
    if(!doc.historical){
      for(let bar=0;bar<4;bar++){
        if(bar>=S.chords.length)doc.bars[bar]=[];
        else if(bar>=(doc.references?.length||0))doc.bars[bar]=[hit(0,16,bar)];
        else doc.bars[bar].forEach(h=>h.chordIndex=bar);
      }
    }else if(doc.references?.length!==S.chords.length){
      const previous=clone(doc);delete previous.previousRhythm;
      const rebuilt=migrate(true);rebuilt.previousRhythm=previous;return rebuilt;
    }
    doc.signature=signature();doc.references=clone(S.chords);return doc;
  }
  function logicalHits(doc){
    const all=doc.bars.flatMap((list,bar)=>list.map(h=>({...h,at:bar*16+h.start})));
    return all.filter(h=>!h.continuation).map(h=>{
      let len=h.len;
      if(h.tieId){let next=all.find(n=>n.tieId===h.tieId&&n.continuation&&n.at===h.at+len);while(next){len+=next.len;next=all.find(n=>n.tieId===h.tieId&&n.continuation&&n.at===h.at+len);}}
      else if(h.holdToNext){const next=all.find(n=>n.at>h.at);len=(next?next.at:doc.lengthSteps+(all[0]?.at||0))-h.at;}
      return {...h,len};
    });
  }
  function build(doc){
    const beatSteps=beatmaker?Math.round(beatmaker.length()*4):16;
    const L=doc.lengthSteps*beatSteps/gcd(doc.lengthSteps,beatSteps)/4;
    const period=doc.lengthSteps/4,events=[],spans=[];
    if(doc.historical){
      const old=buildLegacyLoop();for(let offset=0;offset<L;offset+=old.L)for(const sp of old.spans)if(offset+sp.start<L)spans.push({...sp,start:offset+sp.start});
    }else{const slots=positions(),total=slots.reduce((n,s)=>n+s.len,0)||16;for(let at=0;at<L*4;at+=total)for(const s of slots)if(S.chords[s.index].notes.length)spans.push({index:s.index,chord:S.chords[s.index],start:(at+s.at)/4,len:s.len/4});}
    for(let offset=0;offset<L;offset+=period)for(const h of logicalHits(doc)){
      const c=S.chords[h.chordIndex];if(!c?.notes.length)continue;
      const raw=offset+h.at/4,rawEnd=raw+h.len/4;
      const start=h.legacy?raw:swingBeat(raw,S.swing),end=h.legacy?rawEnd:swingBeat(rawEnd,S.swing);
      const velocity=h.ghost ? 0.45 : 1;
      if(h.style!=='arp'||S.fullChord||!partSounds('arp').length){
        [...c.notes].sort((a,b)=>a-b).forEach((midi,k)=>events.push({part:'chords',t:start,end,midi,offset:(h.style==='strum'||h.legacy)?k*S.strum/100*.08:0,vel:velocity,rhythm:true}));
      }
      if(h.style==='arp'){
        const seq=arpOrder(c),step=+S.speed,whole=x=>Math.abs(x-Math.round(x))<1e-6,triplet=whole(step*6)&&!whole(step*4);
        const rand=rng(9001+h.chordIndex*131+c.notes.reduce((a,m)=>a*31+m,7));let prev=-1;
        for(let k=0;k*step<h.len/4-1e-6;k++){
          let i=k%seq.length;if(S.pattern==='Random'){i=Math.floor(rand()*seq.length);if(i===prev&&seq.length>1)i=(i+1)%seq.length;prev=i;}
          const t=triplet?raw+k*step:swingBeat(raw+k*step,S.swing);
          if(t<end)events.push({part:'arp',t,end:Math.min(end,t+step*(.1+S.notelen/100*1.4)),midi:seq[i],offset:0,vel:velocity*(k%seq.length===0?1:.82),rhythm:true});
        }
      }
    }
    if(beatmaker){
      events.push(...beatmaker.events(L));
      if(beatmaker.bass()==='follow'){
        const hits=[];
        for(const t of beatmaker.bassEvents(L)){const sp=spans.find(sp=>t>=sp.start-1e-6&&t<sp.start+sp.len-1e-6);if(sp)hits.push({t,sp});}
        if(beatmaker.bassHasNotes())for(const sp of spans)if(sp.len<4&&!hits.some(h=>h.sp===sp))hits.push({t:sp.start,sp});
        hits.sort((a,b)=>a.t-b.t);hits.forEach((h,i)=>{const next=i+1<hits.length?hits[i+1].t:L+hits[0].t;const midi=bassNote(h.sp.chord),before=bassNote(hits[(i-1+hits.length)%hits.length].sp.chord);events.push({part:'bass',t:h.t,end:Math.min(next,h.sp.start+h.sp.len),midi,offset:0,vel:1,glide:before!==midi?before:null});});
      }
    }
    events.sort((a,b)=>a.t-b.t);return {L,events,spans};
  }
  window.PocketRhythmCore={clone,signature,hit,migrate,fresh,valid,reconcile,build,fillVacantSlots,positions,upgrade,reflow,logicalHits,fromLegacy};
})();
