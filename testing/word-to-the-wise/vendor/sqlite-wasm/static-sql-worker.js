'use strict';
/* Retained official SQLite WASM executes local read-only queries off the UI thread. */
importScripts('sqlite3.js');
let runtime=null,current=null,queue=Promise.resolve();
async function database(kind){
 if(!['search','study'].includes(kind))throw Error('Unknown local index.');
 if(current?.kind===kind)return current.db;
 const sqlite=runtime||(runtime=await sqlite3InitModule());
 const response=await fetch(new URL('../../data/'+kind+'.sqlite3.gz',self.location.href).href);
 if(!response.ok)throw Error('The local search index could not be downloaded. Please retry.');
 const bytes=new Uint8Array(await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
 if(current){current.db.close();current=null;}
 const db=new sqlite.oo1.DB(':memory:'),pointer=sqlite.wasm.allocFromTypedArray(bytes);
 const result=sqlite.capi.sqlite3_deserialize(db.pointer,'main',pointer,bytes.length,bytes.length,sqlite.capi.SQLITE_DESERIALIZE_FREEONCLOSE|sqlite.capi.SQLITE_DESERIALIZE_READONLY);
 if(result){sqlite.wasm.dealloc(pointer);db.close();throw Error('The local index could not be opened.');}
 db.exec('PRAGMA query_only=ON');current={kind,db};return db;
}
self.onmessage=({data})=>{queue=queue.then(async()=>{try{if(!/^SELECT\b/i.test(data.sql.trim()))throw Error('Only local read queries are allowed.');const db=await database(data.kind);const rows=db.exec({sql:data.sql,bind:data.bind||[],rowMode:'object',returnValue:'resultRows'});self.postMessage({id:data.id,rows});}catch(error){self.postMessage({id:data.id,error:error.message});}});};
