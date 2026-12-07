export const iterations=250000;
export const base64=bytes=>{let s='';for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(s)};
export const unbase64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
export async function keyFrom(password,salt,rounds=iterations){if(typeof password!=='string'||!password)throw Error('Enter the password.');if(rounds!==iterations)throw Error('Unsupported password derivation settings.');const material=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveKey']);return crypto.subtle.deriveKey({name:'PBKDF2',salt:unbase64(salt),iterations:rounds,hash:'SHA-256'},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])}
export async function encryptBytes(bytes,key){const iv=crypto.getRandomValues(new Uint8Array(12)),cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,bytes);return{iv:base64(iv),cipher:base64(new Uint8Array(cipher))}}
export async function decryptBytes(envelope,key){return new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:unbase64(envelope.iv)},key,unbase64(envelope.cipher)))}
export async function sealJson(value,key){return encryptBytes(new TextEncoder().encode(JSON.stringify(value)),key)}
export async function openJson(value,key){return JSON.parse(new TextDecoder().decode(await decryptBytes(value,key)))}
export async function newProtection(password){if(password.length<10)throw Error('Use at least 10 characters.');const salt=base64(crypto.getRandomValues(new Uint8Array(16)));return{salt,iterations,key:await keyFrom(password,salt)}}
