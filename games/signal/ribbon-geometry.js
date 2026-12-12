/* Presentation-only lane layout. Never changes board or trace. */
'use strict';
const TYPES={straight:[0,2],corner:[0,1],splitter:[0,1,3],filter:[0,2]};
const DELTAS=[[-1,0],[0,1],[1,0],[0,-1]];
const key=(r,c,s)=>`${r},${c},${s}`;
const relation=(a,b)=>(a+2)%4===b?1:((a+b)%4===1?-1:1);
const ports=t=>(TYPES[t.type]||[]).map(s=>(s+t.rotation)%4);
function assignLaneSigns(board,trace={segments:[]}){
  const grid=board.grid,parent=new Map(),weight=new Map(),conflicts=[];
  function find(k){if(!parent.has(k)){parent.set(k,k);weight.set(k,1);}if(parent.get(k)!==k){const [root,w]=find(parent.get(k));weight.set(k,weight.get(k)*w);parent.set(k,root);}return [parent.get(k),weight.get(k)];}
  function unite(a,b,rel,label){const [ra,wa]=find(a),[rb,wb]=find(b);if(ra===rb){if(wb!==rel*wa){conflicts.push(label);return false;}return true;}parent.set(rb,ra);weight.set(rb,rel*wa*wb);return true;}
  const cells=[],junctions=[];
  grid.forEach((row,r)=>row.forEach((tile,c)=>{for(let s=0;s<4;s++)find(key(r,c,s));cells.push({r,c,tile,open:ports(tile)});}));
  // Ghost (closed) ports participate so a blocked incoming ray remains aligned.
  for(const {r,c} of cells)for(const s of [1,2]){const [dr,dc]=DELTAS[s];if(grid[r+dr]?.[c+dc])unite(key(r,c,s),key(r+dr,c+dc,(s+2)%4),1,{type:'edge',r,c,s});}
  for(const {r,c,open} of cells)if(open.length===2)unite(key(r,c,open[0]),key(r,c,open[1]),relation(...open),{type:'two-port',r,c,pair:open});
  // Preserve straight-through lanes first. A T cannot satisfy all three pairs.
  for(const {r,c,open} of cells)if(open.length===3){const pairs=open.flatMap((a,i)=>open.slice(i+1).map(b=>[a,b]));const through=pairs.find(([a,b])=>(a+2)%4===b);unite(key(r,c,through[0]),key(r,c,through[1]),1,{type:'through',r,c,pair:through});junctions.push({row:r,col:c,pairs,through});}
  function traffic(j,pair){return (trace.segments||[]).filter(s=>s.to.row===j.row&&s.to.col===j.col&&pair.some(side=>{const [dr,dc]=DELTAS[side];return s.from.row===j.row+dr&&s.from.col===j.col+dc;})).length;}
  for(const j of junctions){const bends=j.pairs.filter(p=>p!==j.through).sort((a,b)=>traffic(j,b)-traffic(j,a)||a[0]-b[0]||a[1]-b[1]);j.priorityBend=bends[0];for(const pair of bends)unite(key(j.row,j.col,pair[0]),key(j.row,j.col,pair[1]),relation(...pair),{type:'branch-crossover',row:j.row,col:j.col,pair});}
  const signs={};for(const k of parent.keys())signs[k]=find(k)[1];
  const sign=(r,c,s)=>signs[key(r,c,s)]??1;
  for(const j of junctions)j.crossoverPairs=j.pairs.filter(([a,b])=>sign(j.row,j.col,b)!==relation(a,b)*sign(j.row,j.col,a));
  return {signs,sign,junctions,conflicts};
}
function point(side,extent,lane=0,sign=1){const [dy,dx]=DELTAS[side];return [dx*extent+(side%2===0?lane*sign:0),dy*extent+(side%2===1?lane*sign:0)];}
function cornerGeometry(a,b,extent,lane,signA=1,signB=1,baseRadius=28){
  const p=point(a,extent,lane,signA),q=point(b,extent,lane,signB);
  if((a+2)%4===b)return {p,q,straight:true,compatible:signA===signB};
  const u=[-DELTAS[a][1],-DELTAS[a][0]],v=[DELTAS[b][1],DELTAS[b][0]];
  const center=[(v[0]-u[0])*baseRadius,(v[1]-u[1])*baseRadius];
  const vertical=a%2===0?p:q,horizontal=a%2===1?p:q,I=[vertical[0],horizontal[1]];
  const rx=Math.abs(center[0]-vertical[0]),ry=Math.abs(center[1]-horizontal[1]);
  const compatible=signB===relation(a,b)*signA,r=compatible?rx:baseRadius;
  const before=[I[0]-u[0]*r,I[1]-u[1]*r],after=[I[0]+v[0]*r,I[1]+v[1]*r];
  return {p,q,center:compatible?center:[before[0]+v[0]*r,before[1]+v[1]*r],r,rx,ry,before,after,sweep:u[0]*v[1]-u[1]*v[0]>0?1:0,compatible};
}
function offsetCurve(a,b,extent,lane,signA=1,signB=1,baseRadius=28){
  const g=cornerGeometry(a,b,extent,lane,signA,signB,baseRadius);
  if(g.straight)return `M${g.p} L${g.q}`;
  // An incompatible T branch is a deliberate crossover, never a lost color.
  return `M${g.p} L${g.before} A${g.r} ${g.r} 0 0 ${g.sweep} ${g.after} L${g.q}`;
}
const api={assignLaneSigns,point,cornerGeometry,offsetCurve,relation};
if(typeof module!=='undefined')module.exports=api;
if(typeof globalThis!=='undefined')globalThis.SignalRibbonGeometry=api;
