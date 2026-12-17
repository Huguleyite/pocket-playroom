// Use native insertHTML transactions so browser undo and editor input handling remain active.
export function checklistItems(editor,range=null){
 const all=[...new Set([...editor.querySelectorAll('input[type=checkbox]')].map(c=>{const b=c.closest('p,li,div');return b&&b!==editor?b:c}))];
 if(!range||!editor.contains(range.commonAncestorContainer))return all;
 const selected=all.filter(b=>range.collapsed?b.contains(range.startContainer):range.intersectsNode(b));
 return selected.length?selected:all;
}
export function applyChecklistEdit(editor,items,mode='uncheck',caret=false){
 const root=editor.ownerDocument,all=checklistItems(editor),indices=items.map(b=>all.indexOf(b)).filter(i=>i>=0),copy=editor.cloneNode(true),targets=checklistItems(copy);
 if(!indices.length)return 0;
 for(const i of indices){const item=targets[i];if(mode==='delete'){item.remove();continue}if(item.matches('input'))item.remove();else{item.querySelectorAll('input[type=checkbox]').forEach(c=>c.remove());if(caret)item.insertAdjacentHTML('afterbegin','<span data-check-caret>\u200b</span>')}}
 for(const list of copy.querySelectorAll('ul,ol'))if(!list.children.length)list.remove();
 const selection=root.getSelection(),r=root.createRange();editor.focus();r.selectNodeContents(editor);selection.removeAllRanges();selection.addRange(r);root.execCommand('insertHTML',false,copy.innerHTML||'<p><br></p>');
 const marker=editor.querySelector('[data-check-caret]');if(marker){const cursor=root.createRange();cursor.setStartBefore(marker);cursor.collapse(true);selection.removeAllRanges();selection.addRange(cursor);marker.remove()}
 return indices.length;
}
export function bindChecklists(root,onChange){
 let changing=false;
 const cleanText=el=>(el.textContent||'').replace(/[\s\u200b\u00a0]/g,'');
 function context(){const s=root.getSelection();if(!s?.rangeCount)return;const r=s.getRangeAt(0),el=r.startContainer.nodeType===1?r.startContainer:r.startContainer.parentElement,editor=el?.closest('[data-edit][data-field="html"]');if(!editor||!editor.contains(r.endContainer)||editor.closest('[inert]'))return;let block=el.closest('p,li,div');if(!block||block===editor)return{editor,r,s,block:null};if(!editor.contains(block)||!block.contains(r.endContainer)||block.closest('pre,code,table,[data-node-link]'))return;return{editor,r,s,block}}
 function select(r,s){s.removeAllRanges();s.addRange(r)}
 function replace(ctx,target,html){const r=root.createRange();r.selectNode(target);select(r,ctx.s);root.execCommand('insertHTML',false,html);const marker=ctx.editor.querySelector('[data-check-caret]');if(marker){const caret=root.createRange();caret.setStartBefore(marker);caret.collapse(true);select(caret,ctx.s);marker.remove()}onChange(ctx.editor)}
 function paragraph(ctx){const{block,r,editor}=ctx;if(!block)return false;const checks=block.querySelectorAll('input[type=checkbox]');if(checks.length!==1||checks[0].closest('p,li,div')!==block)return false;
  if(!cleanText(block)){
   if(block.tagName==='LI'){
    const contents=root.createRange();contents.selectNodeContents(block);select(contents,ctx.s);
    root.execCommand('insertHTML',false,'<br>');root.execCommand('insertParagraph',false,null);onChange(editor);
   }else replace(ctx,block,'<p><span data-check-caret>\u200b</span><br></p>');
   return true;
  }
  const head=block.cloneNode(false),tail=block.cloneNode(false),left=root.createRange(),right=root.createRange();
  left.selectNodeContents(block);left.setEnd(r.startContainer,r.startOffset);right.selectNodeContents(block);right.setStart(r.endContainer,r.endOffset);
  head.append(left.cloneContents());tail.append(right.cloneContents());
  // Each new item starts unchecked, including splits of completed items.
  head.querySelectorAll('input').forEach(x=>x.remove());tail.querySelectorAll('input').forEach(x=>x.remove());
  const original=checks[0].cloneNode(true);original.toggleAttribute('checked',checks[0].checked);head.prepend(original);
  tail.insertAdjacentHTML('afterbegin','<input type="checkbox" aria-label="Task"> <span data-check-caret>\u200b</span>');
  if(!cleanText(tail))tail.append(root.createElement('br'));
  replace(ctx,block,head.outerHTML+tail.outerHTML);return true;
 }
 function shortcut(ctx){if(!ctx)return false;let{block,r,editor}=ctx;if(!r.collapsed)return false;const prefix=root.createRange();prefix.selectNodeContents(block||editor);prefix.setEnd(r.startContainer,r.startOffset);if(prefix.toString()!=='- [ ]')return false;if(block?.querySelector('input')||(!block&&editor.children.length))return false;if(!block){root.execCommand('formatBlock',false,'p');return shortcut(context())}
  select(prefix,ctx.s);root.execCommand('insertHTML',false,'<input type="checkbox" aria-label="Task"> ');onChange(editor);return true;
 }
 const handler=e=>{if(changing||e.isComposing||!['insertParagraph','insertText','deleteContentBackward'].includes(e.inputType)||e.inputType==='insertText'&&e.data!==' ')return;const ctx=context();if(!ctx)return;changing=true;try{if(e.inputType==='deleteContentBackward'){const{block,r}=ctx;if(!block||!r.collapsed||!block.querySelector('input[type=checkbox]'))return;const before=root.createRange();before.selectNodeContents(block);before.setEnd(r.startContainer,r.startOffset);if(!before.toString().replace(/[\s\u200b\u00a0]/g,'')){e.preventDefault();applyChecklistEdit(ctx.editor,[block],'uncheck',true);onChange(ctx.editor)}return}if(e.inputType==='insertParagraph'?paragraph(ctx):shortcut(ctx))e.preventDefault()}finally{changing=false}};
 root.addEventListener('beforeinput',handler);return()=>root.removeEventListener('beforeinput',handler);
}
