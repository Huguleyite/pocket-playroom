const models=new Map();
export function model(n){
  if(![4,6,8].includes(n))throw Error('Choose a 4, 6, or 8 square grid.');
  if(models.has(n))return models.get(n);
  const cells=Array.from({length:n*n},(_,i)=>i),rows=Array.from({length:n},(_,r)=>cells.slice(r*n,r*n+n)),cols=Array.from({length:n},(_,c)=>rows.map(row=>row[c]));
  const adjacent=cells.map(i=>[i-n,i+n,i-1,i+1].filter(j=>j>=0&&j<n*n&&Math.abs(Math.floor(i/n)-Math.floor(j/n))+Math.abs(i%n-j%n)===1));
  const edge=cells.filter(i=>Math.floor(i/n)===0||Math.floor(i/n)===n-1||i%n===0||i%n===n-1);
  const result={n,cells,rows,cols,lines:[...rows,...cols],adjacent,edge};models.set(n,result);return result;
}
function flood(m,seeds,allowed){
  const reached=new Set(seeds),todo=[...seeds];
  while(todo.length)for(const j of m.adjacent[todo.pop()])if(!reached.has(j)&&allowed(j)){reached.add(j);todo.push(j);}
  return reached;
}
export function connectivity(board,n){
  const m=model(n),land=m.cells.filter(i=>board[i]===1),water=m.cells.filter(i=>board[i]===0);
  if(land.length){const possible=flood(m,[land[0]],i=>board[i]!==0);const cut=land.filter(i=>!possible.has(i));if(cut.length)return {rule:'land',cells:[...possible].filter(i=>board[i]===1),other:cut};}
  const sea=flood(m,m.edge.filter(i=>board[i]!==1),i=>board[i]!==1),trapped=water.filter(i=>!sea.has(i));
  if(trapped.length)return {rule:'water',cells:trapped,other:[]};
  return null;
}
export function inspect(board,puzzle){
  const m=model(puzzle.size),errors=new Set(),lines=m.lines.map((cells,k)=>{
    const land=cells.filter(i=>board[i]===1).length,blanks=cells.filter(i=>board[i]===-1).length,target=puzzle.counts[k];
    const invalid=land>target||land+blanks<target;
    if(invalid)cells.forEach(i=>errors.add(i));return {land,blanks,target,invalid,matched:land===target};
  });
  const failure=connectivity(board,puzzle.size);if(failure)[...failure.cells,...failure.other].forEach(i=>errors.add(i));
  const full=board.every(v=>v===0||v===1),solved=full&&board.includes(0)&&board.includes(1)&&!errors.size&&lines.every(l=>l.matched);
  return {errors,lines,failure,solved,filled:board.filter(v=>v!==-1).length};
}
export function deduction(board,puzzle,connections=true){
  const m=model(puzzle.size);
  for(const [line,cells] of m.lines.entries()){
    const blanks=cells.filter(i=>board[i]===-1);if(!blanks.length)continue;
    const land=cells.filter(i=>board[i]===1).length,target=puzzle.counts[line];
    if(land===target)return {index:blanks[0],value:0,rule:'quota_full',line,cells};
    if(land+blanks.length===target)return {index:blanks[0],value:1,rule:'quota_needed',line,cells};
  }
  if(connections)for(const i of m.cells){
    if(board[i]!==-1)continue;
    for(const value of [0,1]){
      board[i]=value;const failure=connectivity(board,puzzle.size);board[i]=-1;
      if(failure)return {index:i,value:1-value,rule:failure.rule==='land'?(value===0?'land_bridge':'land_isolation'):(value===0?'water_trap':'water_outlet'),cells:[i,...failure.cells,...failure.other]};
    }
  }
  return null;
}
export function solve(puzzle,board=puzzle.givens,connections=true){
  const values=[...board],steps=[];let step;
  while((step=deduction(values,puzzle,connections))){values[step.index]=step.value;steps.push(step);}
  return {board:values,steps,solved:inspect(values,puzzle).solved};
}
export function seedValue(text){let h=2166136261;for(const c of String(text))h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0;}
function random(seed){return()=>{seed=(seed+0x6d2b79f5)>>>0;let t=Math.imul(seed^(seed>>>15),seed|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};}
function shuffle(a,rng){a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
function makeSolution(n,rng){
  const m=model(n),board=m.cells.map(i=>Math.floor(i/n)%2===0||i%n===0?1:0);
  for(let turn=0;turn<2500;turn++){
    const roll=rng(),k=roll<.7?1:roll<.9?2:3,indices=[];
    while(indices.length<k){const i=Math.floor(rng()*board.length);if(!indices.includes(i))indices.push(i);}
    indices.forEach(i=>board[i]=1-board[i]);
    if(!board.includes(0)||!board.includes(1)||connectivity(board,n))indices.forEach(i=>board[i]=1-board[i]);
  }
  return board;
}
export function generate(seed,size=6,lesson='any'){
  const m=model(size);
  for(let attempt=0;attempt<40;attempt++){
    const rng=random(seedValue(`${seed}:${attempt}`)),solution=makeSolution(size,rng),counts=m.lines.map(line=>line.reduce((sum,i)=>sum+solution[i],0));
    const puzzle={version:1,size,seed:String(seed),counts,solution,givens:solution.map(()=>-1)};
    let path=solve(puzzle);
    while(!path.solved){const blanks=m.cells.filter(i=>path.board[i]===-1);if(!blanks.length)throw Error('Invalid generated puzzle');const i=blanks[Math.floor(rng()*blanks.length)];puzzle.givens[i]=solution[i];path=solve(puzzle);}
    for(const i of shuffle(m.cells.filter(i=>puzzle.givens[i]!==-1),rng)){
      puzzle.givens[i]=-1;if(!solve(puzzle).solved)puzzle.givens[i]=solution[i];
    }
    path=solve(puzzle);
    if(lesson==='land'&&!path.steps.some(s=>s.rule==='land_bridge'))continue;
    if(lesson==='water'&&!path.steps.some(s=>s.rule==='water_outlet'||s.rule==='water_trap'))continue;
    puzzle.techniques=[...new Set(path.steps.map(s=>s.rule))];puzzle.stepCount=path.steps.length;
    if(!path.solved||path.board.some((v,i)=>v!==solution[i]))throw Error('Puzzle certification failed');
    return puzzle;
  }
  throw Error('Could not prepare this lesson. Please try again.');
}
export function validPuzzle(p){
  if(!p||![4,6,8].includes(p.size)||!Array.isArray(p.counts)||p.counts.length!==p.size*2||p.counts.some(v=>!Number.isInteger(v)||v<0||v>p.size))return false;
  if(!Array.isArray(p.solution)||!Array.isArray(p.givens)||p.solution.length!==p.size**2||p.givens.length!==p.size**2)return false;
  if(p.solution.some(v=>v!==0&&v!==1)||p.givens.some((v,i)=>![-1,0,1].includes(v)||(v!==-1&&v!==p.solution[i])))return false;
  return inspect(p.solution,p).solved&&solve(p).solved;
}
