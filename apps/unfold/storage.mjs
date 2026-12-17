import{keyFrom,newProtection,sealJson,openJson,encryptBytes,decryptBytes}from'./crypto.mjs';

import{VERSION,validate}from'./model.mjs';

const DB='unfold-local-v3',protection=new WeakMap();

export class LockedError extends Error{}

export const isProtected=db=>protection.has(db);

const rawGet=(db,store,key)=>new Promise((resolve,reject)=>{const q=db.transaction(store).objectStore(store).get(key);q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error)});

const all=(db,store)=>new Promise((resolve,reject)=>{const tx=db.transaction(store),s=tx.objectStore(store),a=s.getAll(),k=s.getAllKeys();tx.oncomplete=()=>resolve(k.result.map((key,i)=>[key,a.result[i]]));tx.onerror=()=>reject(tx.error)});

async function wrapWorkspace(w,p){return p?{protected:true,revision:w.revision,salt:p.salt,iterations:p.iterations,...await sealJson(w,p.key)}:w}

async function wrapBlob(blob,p){return p?{protected:true,mime:blob.type,...await encryptBytes(await blob.arrayBuffer(),p.key)}:blob}

async function unwrapBlob(blob,p){if(!blob?.protected)return blob;if(!p)throw new LockedError('Unlock the workspace.');return new Blob([await decryptBytes(blob,p.key)],{type:blob.mime})}

export async function unlockStore(db,password){const raw=await rawGet(db,'workspace','main');if(!raw?.protected)return raw;const key=await keyFrom(password,raw.salt,raw.iterations);const w=await openJson(raw,key);validate(w);protection.set(db,{key,salt:raw.salt,iterations:raw.iterations});return w}

export async function protectStore(db,w,expectedRevision,password){const p=await newProtection(password),assets=await all(db,'assets'),recovery=await all(db,'recovery'),old=protection.get(db),newAssets=[];for(const[k,b]of assets)newAssets.push([k,await wrapBlob(await unwrapBlob(b,old),p)]);const newRecovery=[];for(const[k,r]of recovery)newRecovery.push([k,{protected:true,...await sealJson(r.protected?await openJson(r,old.key):r,p.key)}]);const copy=structuredClone(w);copy.revision=expectedRevision+1;const record=await wrapWorkspace(copy,p);await new Promise((resolve,reject)=>{const tx=db.transaction(['workspace','assets','recovery'],'readwrite'),q=tx.objectStore('workspace').get('main');let error;q.onsuccess=()=>{if((q.result?.revision||0)!==expectedRevision){error=new ConflictError('Another window saved changes. Reload before protecting.');tx.abort();return}tx.objectStore('workspace').put(record,'main');for(const[k,v]of newAssets)tx.objectStore('assets').put(v,k);for(const[k,v]of newRecovery)tx.objectStore('recovery').put(v,k)};tx.oncomplete=resolve;tx.onabort=tx.onerror=()=>reject(error||tx.error)});protection.set(db,p);return copy.revision}



export class ConflictError extends Error{}

export async function openStore(){return new Promise((resolve,reject)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>{const d=r.result;d.createObjectStore('workspace');d.createObjectStore('assets');d.createObjectStore('recovery',{autoIncrement:true})};r.onsuccess=()=>{const db=r.result;db.onversionchange=()=>db.close();resolve(db)};r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error('Close other Unfold tabs to open storage.'))})}

export async function readWorkspace(db){const raw=await rawGet(db,'workspace','main');if(raw?.protected)throw new LockedError('Workspace locked');return raw||null}

export async function commit(db,w,expectedRevision,blobs=[]){validate(w);const p=protection.get(db),copy=structuredClone(w);copy.revision=expectedRevision+1;const sealed=await wrapWorkspace(copy,p),sealedBlobs=[];for(const[k,b]of blobs)sealedBlobs.push([k,await wrapBlob(b,p)]);return new Promise((resolve,reject)=>{const tx=db.transaction(['workspace','assets'],'readwrite'),store=tx.objectStore('workspace');let next,error;const q=store.get('main');q.onsuccess=()=>{const actual=q.result?.revision||0;if(actual!==expectedRevision||(q.result?.protected&&q.result.salt!==p?.salt)){error=new ConflictError('Another window saved newer changes. Your edits are preserved here; export them or reload before continuing.');tx.abort();return}next=structuredClone(w);next.revision=actual+1;store.put(sealed,'main');for(const [id,blob]of sealedBlobs)tx.objectStore('assets').put(blob,id)};tx.oncomplete=()=>resolve(next.revision);tx.onerror=tx.onabort=()=>reject(error||tx.error||Error('Save aborted.'))})}

export async function getBlob(db,id){return unwrapBlob(await rawGet(db,'assets',id),protection.get(db))}

export async function preserveRecovery(db,w){const copy=structuredClone(w),p=protection.get(db),pairs=[];for(const a of copy.assets){if(a.builtin)continue;const old=a.id;a.id=crypto.randomUUID();pairs.push([old,a.id])}const map=new Map(pairs);for(const project of copy.projects)if(project.coverAssetId)project.coverAssetId=map.get(project.coverAssetId)||project.coverAssetId;for(const n of copy.nodes){if(n.currentDrawingAssetId)n.currentDrawingAssetId=map.get(n.currentDrawingAssetId)||n.currentDrawingAssetId;n.assetIds=n.assetIds.map(k=>map.get(k)||k);for(const h of n.history)h.assetIds=h.assetIds.map(k=>map.get(k)||k)}for(const b of copy.briefs||[]){for(const a of b.files)a.id=map.get(a.id)||a.id;if(b.config?.assetIds)b.config.assetIds=b.config.assetIds.map(k=>map.get(k)||k)}for(const d of Object.values(copy.view.ai||{})){if(Array.isArray(d.assetIds))d.assetIds=d.assetIds.map(k=>map.get(k)||k);for(const a of d.review?.files||[])a.id=map.get(a.id)||a.id;if(d.review?.config?.assetIds)d.review.config.assetIds=d.review.config.assetIds.map(k=>map.get(k)||k)}const record={at:Date.now(),workspace:copy},sealed=p?{protected:true,...await sealJson(record,p.key)}:record;return new Promise((resolve,reject)=>{const tx=db.transaction(['assets','recovery'],'readwrite'),assets=tx.objectStore('assets');for(const[old,next]of pairs){const q=assets.get(old);q.onsuccess=()=>{if(q.result)assets.put(q.result,next)}}tx.objectStore('recovery').add(sealed);tx.oncomplete=resolve;tx.onabort=tx.onerror=()=>reject(tx.error)})}

export async function recoveryList(db){const p=protection.get(db),rows=await all(db,'recovery'),out=[];for(const[,r]of rows)out.push(r.protected?await openJson(r,p.key):r);return out}

export async function exportBackup(db,w,pending=[]){const blobs=new Map(pending),assets=[];for(const a of w.assets){if(a.builtin)continue;const blob=blobs.get(a.id)||await getBlob(db,a.id);if(!blob)throw Error('An attachment is missing: '+a.name);const bytes=new Uint8Array(await blob.arrayBuffer());let s='';for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));assets.push({id:a.id,mime:blob.type,data:btoa(s)})}const payload={workspace:structuredClone(w),blobs:assets};const data={format:'unfold-backup',version:VERSION,exportedAt:Date.now(),...payload,integrity:{algorithm:'SHA-256',digest:await digest(payload)}};const p=db&&protection.get(db);return p?{format:'unfold-encrypted-backup',version:1,salt:p.salt,iterations:p.iterations,...await sealJson(data,p.key)}:data}

export async function parseBackup(text,password=''){let data=JSON.parse(text);if(data.format==='unfold-encrypted-backup'){if(!password)throw Error('Enter this backup’s password.');data=await openJson(data,await keyFrom(password,data.salt,data.iterations))}if(data.format!=='unfold-backup'||data.version!==VERSION||!Array.isArray(data.blobs))throw Error('Unsupported Unfold backup.');if(data.integrity?.algorithm!=='SHA-256'||data.integrity.digest!==await digest({workspace:data.workspace,blobs:data.blobs}))throw Error('Backup integrity check failed.');validate(data.workspace);const seen=new Set(),blobs=data.blobs.map(a=>{if(typeof a.id!=='string'||seen.has(a.id)||typeof a.data!=='string'||typeof a.mime!=='string')throw Error('Invalid backup attachment.');seen.add(a.id);const bytes=Uint8Array.from(atob(a.data),c=>c.charCodeAt(0));return[a.id,new Blob([bytes],{type:a.mime})]});for(const a of data.workspace.assets)if(!a.builtin&&!seen.has(a.id))throw Error('Backup attachment missing: '+a.name);for(const a of data.workspace.assets){if(a.builtin)continue;const b=blobs.find(([key])=>key===a.id)?.[1];if(b.size!==a.size||b.type!==a.mime.toLowerCase())throw Error('Attachment metadata mismatch.')}return{workspace:data.workspace,blobs}}



async function digest(payload){const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(payload)));return [...new Uint8Array(hash)].map(b=>b.toString(16).padStart(2,'0')).join('')}

