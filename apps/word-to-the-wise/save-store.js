(function(root,factory){
  const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.ScriptureSaveStore=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const MAX_BYTES=8*1024*1024,KEY='scripture-study.save.v1',PREVIOUS_KEY=KEY+'.previous';
  function fail(message){throw new Error(message);}
  function object(value){return value!==null&&typeof value==='object'&&!Array.isArray(value)&&Object.getPrototypeOf(value)===Object.prototype;}
  function keys(value,allowed){if(!object(value)||Object.keys(value).some(k=>!allowed.includes(k)))fail('Unrecognized study-file fields.');}
  function str(value,max=500){if(typeof value!=='string'||value.length>max)fail('Invalid or oversized study-file text.');}
  function date(value){str(value,40);if(!/^\d{4}-\d\d-\d\dT/.test(value)||!Number.isFinite(Date.parse(value)))fail('Invalid save date.');}
  function number(value,min,max){if(!Number.isFinite(value)||value<min||value>max)fail('Invalid study-file number.');}
  function list(value,max,check){if(!Array.isArray(value)||value.length>max)fail('Invalid or oversized study-file list.');value.forEach(check);}
  function validate(doc){
    keys(doc,['format','version','id','revision','updatedAt','reading','notes','highlights','bookmarks','handwriting','settings']);
    if(doc.format!=='scripture-study-save'||doc.version!==1)fail('Unsupported study-file format or version.');
    str(doc.id,100);if(!doc.id)fail('Missing study identifier.');
    if(!Number.isSafeInteger(doc.revision)||doc.revision<0)fail('Invalid save revision.');date(doc.updatedAt);
    keys(doc.reading,['reference','mode','source','tab','view','version','book','chapter','position','returnToReader']);str(doc.reading.reference,200);str(doc.reading.source,100);str(doc.reading.tab,50);
    if(['view','version','book','chapter'].some(k=>doc.reading[k]!==undefined)){
      if(doc.reading.view!=='reader'||!['web','asv','kjv'].includes(doc.reading.version))fail('Invalid Bible reader location.');
      str(doc.reading.book,10);if(!doc.reading.book||!Number.isSafeInteger(doc.reading.chapter)||doc.reading.chapter<1||doc.reading.chapter>200)fail('Invalid Bible reader chapter.');
    }
    function position(p){keys(p,['verse','offset']);str(p.verse,10);if(!/^\d+[a-z]?(?:[-–]\d+[a-z]?)?$/.test(p.verse))fail('Invalid reader position.');number(p.offset,-100000,100000);}
    if(doc.reading.position!==undefined){if(doc.reading.view!=='reader')fail('Reader position requires reader view.');position(doc.reading.position);}
    if(doc.reading.returnToReader!==undefined){const r=doc.reading.returnToReader;keys(r,['version','book','chapter','position']);if(!['web','asv','kjv'].includes(r.version)||!Number.isSafeInteger(r.chapter)||r.chapter<1||r.chapter>200)fail('Invalid return location.');str(r.book,10);if(!/^[A-Z0-9]{2,10}$/.test(r.book))fail('Invalid return book.');if(r.position!==undefined)position(r.position);}
    if(!['modern','native'].includes(doc.reading.mode))fail('Invalid reading reference system.');
    if(!['understand','words','reading','history','manuscripts','sources','evidence'].includes(doc.reading.tab))fail('Invalid reading tab.');
    list(doc.notes,10000,n=>{keys(n,['id','reference','text','updatedAt','anchor','title','source_id','book','chapter','verse','verses']);str(n.id,100);str(n.reference,200);str(n.text,100000);date(n.updatedAt);if(n.anchor!==undefined)str(n.anchor,n.verses===undefined?500:10000);if(n.title!==undefined)str(n.title,200);
      // Reader notes carry a complete translation/verse identity. Older personal
      // notes remain valid, but are never inferred to belong to an edition.
      if(['source_id','book','chapter','verse','verses'].some(k=>n[k]!==undefined)){
        if(!['engwebp','eng-asv','eng-kjv'].includes(n.source_id))fail('Invalid reader-note edition.');
        str(n.book,10);str(n.verse,10);
        if(!/^[A-Z0-9]{2,10}$/.test(n.book)||!/^\d+[a-z]?(?:-\d+[a-z]?)?$/i.test(n.verse)||!Number.isSafeInteger(n.chapter)||n.chapter<1||n.chapter>200)fail('Invalid reader-note verse.');
        let target=n.verse;
        if(n.verses!==undefined){
          list(n.verses,1000,label=>{str(label,10);if(!/^\d+[a-z]?(?:-\d+[a-z]?)?$/i.test(label))fail('Invalid section-note verse label.');});
          if(n.verses.length<2||new Set(n.verses).size!==n.verses.length||n.verse!==n.verses[0])fail('Invalid section-note selection.');
          // Preserve the explicit source-ordered selection, including gaps; do
          // not infer a numeric range or silently include unselected verses.
          target='section:'+n.verses.join(',');
        }
        if(n.anchor!=='reader:'+n.source_id+':'+n.book+':'+n.chapter+':'+target)fail('Reader-note anchor does not match its edition and verse selection.');
      }
    });
    list(doc.highlights,20000,n=>{keys(n,['id','reference','text','color','anchor','source_id','book','chapter','verse','start','end','label']);str(n.id,100);str(n.reference,200);str(n.text,10000);str(n.color,40);if(n.label!==undefined)str(n.label,100);
      const fields=['anchor','source_id','book','chapter','verse','start','end'];
      if(fields.some(k=>n[k]!==undefined)){
        str(n.anchor,500);str(n.source_id,100);str(n.book,10);str(n.verse,10);
        for(const [key,min,max]of [['chapter',1,200],['start',0,100000],['end',0,100000]])if(!Number.isSafeInteger(n[key])||n[key]<min||n[key]>max)fail('Invalid highlight anchor number.');
        if(n.end<=n.start||n.text.length!==n.end-n.start)fail('Highlight offsets do not match its selected wording.');
        if(!['yellow','green','blue','purple','rose'].includes(n.color))fail('Invalid highlight color.');
      }
    });
    list(doc.bookmarks,10000,n=>{keys(n,['id','reference','label']);str(n.id,100);str(n.reference,200);str(n.label,500);});
    list(doc.handwriting,1000,n=>{keys(n,['id','reference','strokes','anchor','source_id','book','chapter','verse','verses','page']);str(n.id,100);str(n.reference,200);
      const bound=['anchor','source_id','book','chapter','verse','verses','page'].some(k=>n[k]!==undefined);
      if(bound){
        if(!['engwebp','eng-asv','eng-kjv'].includes(n.source_id))fail('Invalid writing edition.');
        str(n.book,10);str(n.verse,10);str(n.anchor,10000);
        if(!/^[A-Z0-9]{2,10}$/.test(n.book)||!/^\d+[a-z]?(?:-\d+[a-z]?)?$/i.test(n.verse)||!Number.isSafeInteger(n.chapter)||n.chapter<1||n.chapter>200)fail('Invalid writing target.');
        let target=n.verse;
        if(n.verses!==undefined){list(n.verses,1000,v=>{str(v,10);if(!/^\d+[a-z]?(?:-\d+[a-z]?)?$/i.test(v))fail('Invalid writing verse.');});if(n.verses.length<2||new Set(n.verses).size!==n.verses.length||n.verse!==n.verses[0])fail('Invalid writing section.');target='section:'+n.verses.join(',');}
        if(n.anchor!=='reader:'+n.source_id+':'+n.book+':'+n.chapter+':'+target)fail('Writing anchor does not match its edition/selection.');
        keys(n.page,['width','height']);if(n.page.width!==1000||n.page.height!==1400)fail('Invalid writing page dimensions.');
      }
      list(n.strokes,10000,s=>{keys(s,['color','width','points']);str(s.color,40);if(bound&&!/^#[0-9a-f]{6}$/i.test(s.color))fail('Invalid writing ink.');number(s.width,.1,100);list(s.points,100000,p=>{if(!Array.isArray(p)||p.length!==3)fail('Invalid pen point.');number(p[0],bound?0:-100000,bound?1000:100000);number(p[1],bound?0:-100000,bound?1400:100000);number(p[2],0,1);});if(bound&&!s.points.length)fail('Empty writing stroke.');});
    });
    const boundPages=doc.handwriting.filter(n=>n.anchor);
    if(new Set(boundPages.map(n=>n.id)).size!==boundPages.length||boundPages.some(n=>doc.handwriting.some(other=>other!==n&&other.id===n.id)))fail('Duplicate bound writing identifiers.');if(new Set(boundPages.map(n=>n.anchor)).size!==boundPages.length)fail('Duplicate passage writing pages.');
    keys(doc.settings,['theme','font','fontSize','lineHeight','readingWidth','hideVerseNumbers','backgroundColor','textColor']);
    if(doc.settings.theme!==undefined&&!['light','night','tan','white','black','twilight'].includes(doc.settings.theme))fail('Invalid reading theme.');
    for(const key of ['backgroundColor','textColor'])if(doc.settings[key]!==undefined&&(typeof doc.settings[key]!=='string'||!/^#[0-9a-f]{6}$/i.test(doc.settings[key])))fail('Invalid reading color; use #RRGGBB.');
    if(doc.settings.hideVerseNumbers!==undefined&&typeof doc.settings.hideVerseNumbers!=='boolean')fail('Invalid verse-number preference.');
    if(doc.settings.font!==undefined)str(doc.settings.font,100);
    for(const [k,min,max] of [['fontSize',10,80],['lineHeight',1,3],['readingWidth',30,160]])if(doc.settings[k]!==undefined)number(doc.settings[k],min,max);
    if(new TextEncoder().encode(JSON.stringify(doc)).length>MAX_BYTES)fail('Study file exceeds the 8 MB limit.');
    return doc;
  }
  function parse(text){if(typeof text!=='string'||new TextEncoder().encode(text).length>MAX_BYTES)fail('Study file exceeds the 8 MB limit.');let doc;try{doc=JSON.parse(text);}catch(_){fail('This is not a valid JSON study file.');}return validate(doc);}
  function serialize(doc){validate(doc);const text=JSON.stringify(doc,null,2);if(new TextEncoder().encode(text).length>MAX_BYTES)fail('Study file exceeds the 8 MB limit.');return text;}
  function createDocument(){return {format:'scripture-study-save',version:1,id:'study-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2),revision:0,updatedAt:new Date().toISOString(),reading:{reference:'Matthew 6:11',mode:'modern',source:'nestle1904-xhtml',tab:'understand'},notes:[],highlights:[],bookmarks:[],handwriting:[],settings:{}};}
  class Store {
    constructor(storage){this.storage=storage;this.blocked=false;this.observed=undefined;}
    load(){try{const text=this.storage.getItem(KEY);this.observed=text;this.blocked=false;let recoveryAvailable=false;try{const previous=this.storage.getItem(PREVIOUS_KEY);if(previous){parse(previous);recoveryAvailable=true;}}catch(_){}if(text===null)return {document:null,recoveryAvailable,error:null};try{return {document:parse(text),recoveryAvailable,error:null};}catch(error){this.blocked=true;return {document:null,recoveryAvailable,error:error.message};}}catch(error){this.blocked=true;return {document:null,recoveryAvailable:false,error:'Browser storage unavailable: '+error.message};}}
    commit(doc,options={}){
      if(this.blocked&&!options.replace)fail('Local saving paused to protect unreadable saved work. Open a valid study file or recover the previous save.');
      const text=serialize(doc),backup=options.backup===undefined?null:serialize(options.backup),current=this.storage.getItem(KEY);
      if(!options.replace&&current!==(this.observed===undefined?null:this.observed)){this.blocked=true;fail('Another tab changed the local save. Open the updated study or explicitly restore a file before saving.');}
      // Preserve a validated old document before replacing it. A failed write leaves current intact.
      if(backup!==null)this.storage.setItem(PREVIOUS_KEY,backup);
      else if(current!==null){let valid=true;try{parse(current);}catch(error){valid=false;if(!options.replace)throw error;}if(valid)this.storage.setItem(PREVIOUS_KEY,current);}
      this.storage.setItem(KEY,text);this.observed=text;this.blocked=false;return doc;
    }
    restore(text){const doc=parse(text);this.commit(doc,{replace:true});return doc;}
    recoverPrevious(){const text=this.storage.getItem(PREVIOUS_KEY);if(!text)fail('No previous local save is available.');const doc=parse(text);this.commit(doc,{replace:true});return doc;}
  }
  return {MAX_BYTES,KEY,PREVIOUS_KEY,createDocument,validate,parse,serialize,Store};
});
