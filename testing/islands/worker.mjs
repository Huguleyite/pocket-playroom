import {generate} from './engine.mjs';
self.onmessage=({data})=>{try{self.postMessage({id:data.id,puzzle:generate(data.seed,data.size,data.lesson)});}catch(e){self.postMessage({id:data.id,error:e.message});}};
