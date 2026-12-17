import {makeNode} from './model.mjs';
// Navigation references only: closing a tab never edits or deletes a thought.
export function createProjectNote(w,projectId,title='Untitled note'){
 const p=w.projects.find(p=>p.id===projectId&&!p.deleted),root=w.nodes.find(n=>n.id===p?.rootId&&!n.deleted);
 if(!p||!root)throw Error('Open a project before creating a new note.');
 const n=makeNode(title,p.id,p.rootId,'<p><br></p>');w.nodes.push(n);keepThoughtOpen(w,n.id);return n;
}
export function openThoughts(w){
 const projects=new Set(w.projects.filter(p=>!p.deleted).map(p=>p.id));
 const available=new Set(w.nodes.filter(n=>!n.deleted&&(!n.projectId||projects.has(n.projectId))).map(n=>n.id));
 const list=Array.isArray(w.view.openThoughts)?w.view.openThoughts:[];
 return [...new Set(list.filter(k=>typeof k==='string'&&available.has(k)))];
}
export function keepThoughtOpen(w,key){
 const list=openThoughts(w),n=w.nodes.find(n=>n.id===key);
 if(n&&!n.deleted&&(!n.projectId||w.projects.some(p=>p.id===n.projectId&&!p.deleted))&&!list.includes(key))list.push(key);
 w.view.openThoughts=list;return list;
}
export function closeThought(w,key,activeId){
 const list=openThoughts(w),index=list.indexOf(key);
 w.view.openThoughts=list.filter(k=>k!==key);
 if(activeId!==key)return activeId;
 return w.view.openThoughts[Math.min(Math.max(index,0),w.view.openThoughts.length-1)]||null;
}
export function visibleThoughts(w,activeId,limit=4){
 const list=openThoughts(w),visible=list.slice(-limit);
 if(list.includes(activeId)&&!visible.includes(activeId))visible[0]=activeId;
 const keys=new Set(visible);return list.filter(k=>keys.has(k));
}
