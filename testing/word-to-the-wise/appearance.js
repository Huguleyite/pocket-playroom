'use strict';
window.ReadingAppearance=(()=>{
 const defaults={theme:'twilight',font:'serif',fontSize:20,lineHeight:1.7,readingWidth:65,hideVerseNumbers:false};
 const $=id=>document.getElementById(id);let current={...defaults};
 const palettes={light:['#f3f1e9','#fffdf7','#26332f','#ecefe8'],tan:['#e7d7bb','#f4e8d2','#352e24','#e8dac1'],night:['#191f22','#232b2f','#e4e9e6','#2b3539'],white:['#ffffff','#ffffff','#000000','#ffffff'],black:['#000000','#000000','#ffffff','#000000'],twilight:['#131126','#24203a','#f3edf7','#2c2545']};
 const colorKeys=['--bg','--surface','--surface-soft','--ink','--muted','--teal','--line','--control-line','--accent-soft','--accent-line','--primary-ink','--badge-bg','--badge-ink','--annotation-bg','--annotation-ink','--error-bg','--error-ink','--focus'];
 function hex(value){return typeof value==='string'&&/^#[0-9a-f]{6}$/i.test(value);}
 function luminance(c){const rgb=[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;}
 function contrast(a,b){const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);}
 function best(c){return contrast(c,'#000000')>=contrast(c,'#ffffff')?'#000000':'#ffffff';}
 function mix(a,b,t){return '#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-t)+parseInt(b.slice(i,i+2),16)*t).toString(16).padStart(2,'0')).join('');}
 function colors(){const root=document.documentElement,[base,surface,ink,soft]=palettes[current.theme],bg=current.backgroundColor||base,fg=current.textColor||(current.backgroundColor?best(bg):ink);
  root.style.setProperty('--contrast-notice-bg',bg);root.style.setProperty('--contrast-notice-ink',best(bg));
  colorKeys.forEach(k=>root.style.removeProperty(k));
  root.style.removeProperty('--lit-surface');root.style.removeProperty('--shaded-surface');
  if(current.backgroundColor){root.style.setProperty('--lit-surface',bg);root.style.setProperty('--shaded-surface',mix(bg,best(fg),.08));for(const k of ['--bg','--surface','--surface-soft','--accent-soft','--badge-bg','--annotation-bg','--error-bg'])root.style.setProperty(k,bg);}
  if(current.backgroundColor||current.textColor){for(const k of ['--ink','--muted','--teal','--badge-ink','--annotation-ink','--error-ink'])root.style.setProperty(k,fg);for(const k of ['--line','--control-line','--accent-line','--focus'])root.style.setProperty(k,best(bg));root.style.setProperty('--primary-ink',best(fg));}
  $('reading-background').value=bg;$('reading-background-hex').value=bg;$('reading-text-color').value=fg;$('reading-text-hex').value=fg;
  const ratio=Math.min(contrast(fg,bg),contrast(fg,current.backgroundColor?mix(bg,best(fg),.08):surface),contrast(fg,current.backgroundColor?bg:soft));$('reading-contrast').textContent='Text contrast: '+ratio.toFixed(1)+':1.'+(ratio<4.5?' Low contrast: these colors may be difficult to read.':'');$('reading-contrast').className=ratio<4.5?'small color-warning':'small';
 }
 function normalize(settings={}){const n={...defaults};if(['light','tan','night','white','black','twilight'].includes(settings.theme))n.theme=settings.theme;if(settings.font==='sans')n.font='sans';for(const [k,min,max]of [['fontSize',10,80],['lineHeight',1,3],['readingWidth',30,160]])if(Number.isFinite(settings[k]))n[k]=Math.max(min,Math.min(max,settings[k]));n.hideVerseNumbers=settings.hideVerseNumbers===true;for(const k of ['backgroundColor','textColor'])if(hex(settings[k]))n[k]=settings[k].toLowerCase();return n;}
 function apply(settings){current=normalize(settings);const root=document.documentElement;root.dataset.theme=current.theme;root.dataset.customText=String(!!current.textColor);root.dataset.customPalette=String(!!(current.backgroundColor||current.textColor));root.dataset.readingFont=current.font;root.dataset.hideVerses=String(current.hideVerseNumbers);root.style.setProperty('--reading-size',current.fontSize+'px');root.style.setProperty('--reading-line',String(current.lineHeight));root.style.setProperty('--reading-width',current.readingWidth+'ch');
  $('reading-theme').value=current.theme;$('reading-font').value=current.font;$('reading-size').value=current.fontSize;$('reading-spacing').value=current.lineHeight;$('reading-width').value=current.readingWidth;$('reading-verses').checked=!current.hideVerseNumbers;
  colors();$('reading-size-value').textContent=current.fontSize+' px';$('reading-spacing-value').textContent=String(current.lineHeight);$('reading-width-value').textContent=current.readingWidth+' characters';
 }
 function commit(settings){try{if(!StudySaves.updateSettings(normalize(settings))){apply(StudySaves.getSettings());$('appearance-status').textContent='Changes paused: open Save to resolve the local-save warning.';return;}$('appearance-status').textContent='Appearance applied. Open Save to check browser and file save status.';}catch(e){apply(StudySaves.getSettings());$('appearance-status').textContent='Could not apply appearance: '+e.message;}}
 function read(){return {...current,theme:$('reading-theme').value,font:$('reading-font').value,fontSize:Number($('reading-size').value),lineHeight:Number($('reading-spacing').value),readingWidth:Number($('reading-width').value),hideVerseNumbers:!$('reading-verses').checked};}
 function init(){apply(defaults);$('appearance-menu').addEventListener('click',()=>{const panel=$('reading-appearance');panel.hidden=!panel.hidden;$('appearance-menu').setAttribute('aria-expanded',String(!panel.hidden));});
  $('reading-theme').addEventListener('change',()=>{const next=read();if(next.theme==='twilight'){delete next.backgroundColor;delete next.textColor;}commit(next);});
  for(const id of ['reading-font','reading-verses'])$(id).addEventListener('change',()=>commit(read()));
  for(const id of ['reading-size','reading-spacing','reading-width']){$(id).addEventListener('input',()=>{apply(read());$('appearance-status').textContent='Previewing appearance; release the slider to save.';});$(id).addEventListener('change',()=>commit(read()));}
  for(const [picker,field,key]of [['reading-background','reading-background-hex','backgroundColor'],['reading-text-color','reading-text-hex','textColor']]){
   $(picker).addEventListener('input',()=>{const value=$(picker).value;apply({...current,[key]:value});$('appearance-status').textContent='Previewing color; finish choosing to save.';});
   $(picker).addEventListener('change',()=>commit({...current,[key]:$(picker).value}));
   $(field).addEventListener('change',()=>{let value=$(field).value.trim();if(/^[0-9a-f]{6}$/i.test(value))value='#'+value;if(!hex(value)){$('appearance-status').textContent='Enter six hexadecimal digits, for example #663399.';return;}commit({...current,[key]:value});});
  }
  $('reading-colors-reset').addEventListener('click',()=>{const next={...current};delete next.backgroundColor;delete next.textColor;commit(next);});
  $('reading-smaller').addEventListener('click',()=>commit({...current,fontSize:Math.max(10,current.fontSize-2)}));$('reading-larger').addEventListener('click',()=>commit({...current,fontSize:Math.min(80,current.fontSize+2)}));$('reading-reset').addEventListener('click',()=>commit(defaults));
 }
 return {init,apply,normalize,contrast};
})();
