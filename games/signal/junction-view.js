/* Engine-derived presentation. No puzzle state, scoring, or save mutations. */
(() => {
  const TYPES={straight:[0,2],corner:[0,1],splitter:[0,1,3],filter:[0,2]};
  const NAMES=['North','East','South','West'], DELTAS=[[-1,0],[0,1],[1,0],[0,-1]];
  const COLORS={cyan:'#08e5f2',magenta:'#f51ee8',gold:'#ffd34b'};
  const NS='http://www.w3.org/2000/svg';
  function connections(tile){return (TYPES[tile.type]||[]).map(p=>(p+tile.rotation)%4);}
  function arrivals(board,trace,row,col){
    const tile=board.grid[row][col],open=connections(tile),seen=new Set();
    return trace.segments.filter(s=>s.to.row===row&&s.to.col===col).flatMap(s=>{
      const side=DELTAS.findIndex(([dr,dc])=>row+dr===s.from.row&&col+dc===s.from.col),key=side+':'+s.color;
      if(seen.has(key))return [];seen.add(key);
      const reason=!open.includes(side)?'closed':tile.type==='filter'&&tile.color!==s.color?'filter':null;
      return [{side,color:s.color,reason,exits:reason?[]:open.filter(p=>p!==side)}];
    });
  }
  function node(parent,name,attrs={}){const e=document.createElementNS(NS,name);for(const [k,v]of Object.entries(attrs))e.setAttribute(k,v);parent.append(e);return e;}
  // One ribbon per color and physical route. Direction remains available in
  // the arrival model, but opposite rays are not drawn as duplicate wires.
  const LANE={cyan:-13,magenta:0,gold:13}, RIBBON=11;
  function point(side,radius,lane=0){const [dy,dx]=DELTAS[side];return [dx*radius+(side%2===0?lane:0),dy*radius+(side%2===1?lane:0)];}
  function curve(a,b,radius,lane,signA=1,signB=1){
    return SignalRibbonGeometry.offsetCurve(a,b,radius,lane,signA,signB);
  }
  function ribbons(parent,paths){
    for(const color of ['cyan','magenta','gold']){
      const unique=[...new Set(paths.filter(p=>p.color===color).map(p=>p.d))];
      const g=node(parent,'g',{'data-ribbon-color':color});
      // Back every branch together before adding the color, so a T does not
      // acquire dark cuts between branches belonging to the same signal.
      for(const d of unique)node(g,'path',{d,fill:'none',stroke:'#071327','stroke-width':RIBBON+4,'stroke-linecap':'butt','stroke-linejoin':'round'});
      for(const d of unique)node(g,'path',{d,fill:'none',stroke:COLORS[color],'stroke-width':RIBBON,'stroke-linecap':'butt','stroke-linejoin':'round',class:'signal-ribbon','data-color':color});
    }
  }
  function defs(){}
  function drawInterior(parent,board,trace,row,col,radius,id,layout,base=true){
    const tile=board.grid[row][col],open=connections(tile),paths=[],seen=new Set(),hits=arrivals(board,trace,row,col);
    const lit=hits.some(a=>!a.reason);parent.setAttribute('data-channel-state',lit?'lit':'unlit');
    if(base){
      let channel='';
      if(open.length===2)channel=curve(open[0],open[1],radius,0);
      else for(const side of open)channel+=`M0 0 L${point(side,radius)} `;
      node(parent,'path',{d:channel,fill:'none',stroke:lit?'#35426f':'#6a8ba7','stroke-dasharray':lit?'none':'5 7','stroke-opacity':lit?1:.65,'stroke-width':43,'stroke-linecap':'butt','stroke-linejoin':'round',class:'junction-channel'});
      node(parent,'path',{d:channel,fill:'none',stroke:lit?'#0b1c39':'#183454','stroke-width':39,'stroke-linecap':'butt','stroke-linejoin':'round'});
    }
    for(const arrival of hits){
      const lane=LANE[arrival.color],signedLane=lane*layout.sign(row,col,arrival.side);
      if(arrival.reason){const from=point(arrival.side,radius,signedLane),to=point(arrival.side,arrival.reason==='closed'?radius-3:17,signedLane);paths.push({d:`M${from} L${to}`,color:arrival.color});}
      else for(const exit of arrival.exits){const pair=[arrival.side,exit].sort((a,b)=>a-b),key=arrival.color+':'+pair.join(',');if(seen.has(key))continue;seen.add(key);paths.push({d:curve(pair[0],pair[1],radius,lane,layout.sign(row,col,pair[0]),layout.sign(row,col,pair[1])),color:arrival.color});}
    }
    ribbons(parent,paths);
    if(tile.type==='filter')node(parent,'path',{d:'M0 -13 L13 0 L0 13 L-13 0 Z',fill:'#10213a','fill-opacity':.05,stroke:lit?COLORS[tile.color]:'#83b3c8','stroke-opacity':lit?1:.7,'stroke-width':2.5,class:'junction-filter'});
  }
  class View {
    constructor({boardElement,layer,panel,onMode,onRotate}){
      this.boardElement=boardElement;this.layer=layer;this.panel=panel;this.selected=[1,1];this.inspect=false;
      this.toggle=document.getElementById('inspect-button');this.toggle.addEventListener('click',()=>{this.inspect=!this.inspect;panel.hidden=!this.inspect;this.toggle.setAttribute('aria-checked',String(this.inspect));this.toggle.textContent=this.inspect?'Inspect mode: On':'Inspect a junction';onMode(this.inspect);});
      document.getElementById('junction-rotate').addEventListener('click',()=>onRotate(...this.selected));
    }
    select(row,col){this.selected=[row,col];}
    render(board,trace,{completed,revealed}){
      this.board=board;this.trace=trace;
      const layout=SignalRibbonGeometry.assignLaneSigns(board,trace);
      const root=this.layer;root.replaceChildren();defs(root,'board-flow');
      const links=[],terminals=[],seenLinks=new Set();
      for(const s of trace.segments){
        const aID=s.from.row*6+s.from.col,bID=s.to.row*6+s.to.col,key=s.color+':'+[aID,bID].sort((a,b)=>a-b).join(',');
        if(seenLinks.has(key))continue;seenLinks.add(key);
        const side=DELTAS.findIndex(([dr,dc])=>s.from.row+dr===s.to.row&&s.from.col+dc===s.to.col),lane=LANE[s.color];
        const fromLane=lane*layout.sign(s.from.row,s.from.col,side),toLane=lane*layout.sign(s.to.row,s.to.col,(side+2)%4);
        const start=point(side,50,fromLane),end=point((side+2)%4,50,toLane);
        const from=board.grid[s.from.row][s.from.col],to=board.grid[s.to.row][s.to.col];
        const a=[s.from.col*100+50+start[0],s.from.row*100+50+start[1]],b=[s.to.col*100+50+end[0],s.to.row*100+50+end[1]];
        links.push({d:`M${a} L${b}`,color:s.color});
        if(from.type==='source'){
          const origin=[s.from.col*100+50,s.from.row*100+50],absolute=p=>[origin[0]+p[0],origin[1]+p[1]];
          const center=absolute(point(side,0)),c1=absolute(point(side,20)),c2=absolute(point(side,30,fromLane));
          terminals.push({d:`M${center} C${c1} ${c2} ${a}`,color:s.color});
        }
        if(to.type==='target'){
          const sideIn=(side+2)%4,origin=[s.to.col*100+50,s.to.row*100+50],absolute=p=>[origin[0]+p[0],origin[1]+p[1]];
          const center=absolute(point(sideIn,0)),c1=absolute(point(sideIn,30,toLane)),c2=absolute(point(sideIn,20));
          terminals.push({d:`M${b} C${c1} ${c2} ${center}`,color:s.color});
        }
      }
      ribbons(root,links);
      // Edge cells are adapters: fan each physical lane into the terminal's
      // center. No dark wire cap across the emitter or target silhouette.
      for(const path of terminals)node(root,'path',{d:path.d,fill:'none',stroke:COLORS[path.color],'stroke-width':RIBBON,'stroke-linecap':'butt',class:'signal-terminal','data-color':path.color});
      for(let row=0;row<6;row++)for(let col=0;col<6;col++){
        const tile=board.grid[row][col];
        if(tile.type==='target'){
          const hits=trace.hitTargets.filter(h=>h.row===row&&h.col===col),wrong=hits.some(h=>!h.matched),matched=!wrong&&hits.some(h=>h.matched);
          const g=node(root,'g',{transform:`translate(${col*100+50} ${row*100+50})`,class:'signal-terminal-face'});
          node(g,'circle',{r:19,fill:'#101725',stroke:COLORS[tile.color],'stroke-width':3});
          node(g,'circle',{r:7,fill:COLORS[tile.color],'fill-opacity':.8});
          node(g,'circle',{r:28,fill:'none',stroke:wrong?'#ff6269':COLORS[tile.color],'stroke-width':2,'stroke-dasharray':matched?'none':'4 5',opacity:wrong||matched?1:.25});
        }
        if(tile.type!=='source')continue;
        node(root,'path',{d:'M 0 -17 L 15 13 L -15 13 Z',fill:COLORS[tile.color],transform:`translate(${col*100+50} ${row*100+50}) rotate(${tile.direction*90})`,class:'signal-emitter'});
      }
      for(let r=1;r<5;r++)for(let c=1;c<5;c++){const g=node(root,'g',{transform:`translate(${c*100+50} ${r*100+50})`,'data-junction':`${r},${c}`});drawInterior(g,board,trace,r,c,50,'board-flow',layout);}
      const [r,c]=this.selected,tile=board.grid[r][c];
      if(this.inspect)node(root,'rect',{x:c*100+4,y:r*100+4,width:92,height:92,rx:10,fill:'none',stroke:'#ffe0a0','stroke-width':3});
      const rotate=document.getElementById('junction-rotate');rotate.disabled=completed||revealed;rotate.textContent='Rotate clockwise · 1 move';
      if(this.panel.hidden)return;
      document.getElementById('junction-title').textContent=`Inside row ${r+1}, column ${c+1} · ${tile.color?tile.color+' ':''}${tile.type}`;
      const art=document.getElementById('junction-diagram');art.replaceChildren();defs(art,'inspect-flow');
      node(art,'rect',{x:44,y:24,width:172,height:172,rx:18,fill:'#122846',stroke:'#7b9bbd','stroke-width':1.5});
      const g=node(art,'g',{transform:'translate(130 110) scale(1.65)'});drawInterior(g,board,trace,r,c,49,'inspect-flow',layout);
      const open=connections(tile);for(let d=0;d<4;d++){const [x,y]=point(d,104);const text=node(art,'text',{x:130+x,y:114+y,'text-anchor':'middle',fill:open.includes(d)?'#e5f2ff':'#aabbd1','font-size':14});text.textContent=NAMES[d]+(open.includes(d)?'':' · closed');}
      const after=open.map(d=>(d+1)%4).sort();document.getElementById('junction-next').textContent=`After a clockwise turn: ${after.map(d=>NAMES[d]).join(', ')} open. This preview does not change the puzzle.`;
      const list=document.getElementById('junction-flows');list.replaceChildren();const hits=arrivals(board,trace,r,c);
      if(!hits.length){const li=document.createElement('li');li.textContent='No light reaches this tile yet. The visible channels still show its open ports.';list.append(li);}
      for(const a of hits){const li=document.createElement('li');const badge=document.createElement('span');badge.className='signal-color '+a.color;badge.textContent=a.color;li.append(badge,document.createTextNode(` enters from ${NAMES[a.side]}. ${a.reason==='closed'?'Stops: this port is closed.':a.reason==='filter'?`Stops: this filter passes only ${tile.color}.`:`Leaves through ${a.exits.map(d=>NAMES[d]).join(' and ')}.`}`));list.append(li);}
      document.getElementById('junction-rule').textContent=tile.type==='splitter'?'A splitter sends each color through the other open ports. Colors share the junction; they do not become a new color.':tile.type==='filter'?`This filter passes ${tile.color} through its two open ports. Other colors stop at the diamond.`:tile.type==='corner'?'A corner connects its two open ports. The other two sides are closed.':'A straight channel connects opposite ports. Its other two sides are closed.';
    }
  }
  const api={connections,arrivals,View};if(typeof module!=='undefined')module.exports=api;globalThis.SignalJunctions=api;
})();
