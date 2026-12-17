import {makeNode,id} from './model.mjs';
export const engines={duckduckgo:{name:'DuckDuckGo',base:'https://duckduckgo.com/?q='},google:{name:'Google',base:'https://www.google.com/search?q='},bing:{name:'Bing',base:'https://www.bing.com/search?q='}};
export function searchUrl(query,engine='duckduckgo'){const q=String(query||'').trim();if(!q)throw Error('Enter something to explore.');if(q.length>2000)throw Error('Keep the search under 2,000 characters.');if(!engines[engine])throw Error('Choose a supported search engine.');return engines[engine].base+encodeURIComponent(q)}
export function sourceUrl(value){const s=String(value||'').trim();if(!s)return '';let u;try{u=new URL(s)}catch{throw Error('Use a complete source URL, starting with https:// or http://.')}if(!['http:','https:'].includes(u.protocol)||u.username||u.password)throw Error('Use an HTTP or HTTPS source URL without sign-in details.');return u.href}
const escape=s=>String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function collectSource(w,draft,files=[]){
 const url=sourceUrl(draft.url),passage=String(draft.passage||'').trim(),note=String(draft.note||'').trim(),title=String(draft.title||'').trim();
 if(!url&&!passage&&!note&&!files.length)throw Error('Add a link, passage, note or file to collect.');
 const target=draft.targetId?w.nodes.find(n=>n.id===draft.targetId&&!n.deleted):null;
 if(draft.targetId&&!target)throw Error('That destination is unavailable. Choose another fold.');
 if(target?.projectId&&!w.projects.some(p=>p.id===target.projectId&&!p.deleted))throw Error('That project is in Trash.');
 for(const f of files)if(!Number.isFinite(f.size)||f.size<0||f.size>30*1024*1024)throw Error('Each collected file must be 30 MB or smaller.');
 const name=title||(url?new URL(url).hostname:passage.slice(0,70)||files[0]?.name||'Collected note');
 const at=Date.now(),n=makeNode(name,target?.projectId||null,target?.id||null,[url?`<p><a href="${escape(url)}" target="_blank" rel="noopener noreferrer">${escape(title||url)}</a></p>`:'',passage?`<blockquote>${escape(passage).replace(/\n/g,'<br>')}</blockquote>`:'',note?`<p>${escape(note).replace(/\n/g,'<br>')}</p>`:''].join(''));
 n.source={url,title:name,passage,note,collectedAt:at,method:'manual'};
 const assets=files.map(f=>({id:id(),name:f.name||'Collected file',mime:f.type||'application/octet-stream',size:f.size,created:at,text:'',sourceUrl:url}));n.assetIds=assets.map(a=>a.id);
 w.nodes.push(n);w.assets.push(...assets);return{node:n,assets};
}
