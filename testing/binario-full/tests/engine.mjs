import assert from 'node:assert/strict';
import {generatePractice,generatePuzzle,solveByDeduction,inspect} from '../engine.js';
function countSolutions(p){
 const board=Array(p.size*p.size).fill(null);let count=0;
 const rows=Array.from({length:p.size},(_,r)=>p.patterns.filter(row=>row.every((v,c)=>p.clues[r*p.size+c]===null||p.clues[r*p.size+c]===v)));
 function visit(r){
  if(r===p.size){if(inspect(board,p).solved)count++;return;}
  for(const row of rows[r]){for(let c=0;c<p.size;c++)board[r*p.size+c]=row[c];
   if(!inspect(board,p).errors.size)visit(r+1);
   if(count>=2)break;
  }
  for(let c=0;c<p.size;c++)board[r*p.size+c]=null;
 }
 visit(0);return count;
}
let checked=0,maxMs=0;
for(const size of [4,6,8])for(const difficulty of ['easy','standard','advanced']){
 if(size===4&&difficulty!=='easy')continue;
 for(let seed=0;seed<30;seed++){
  const start=performance.now(),p=generatePractice('verification:'+seed,size,difficulty);maxMs=Math.max(maxMs,performance.now()-start);
  const solved=solveByDeduction(p);assert(solved.solved);assert.deepEqual(solved.board,p.solution);assert(inspect(p.solution,p).solved);
  assert.equal(countSolutions(p),1);assert.deepEqual(generatePractice('verification:'+seed,size,difficulty).clues,p.clues);
  if(p.level.logic>1)assert.equal(solveByDeduction(p,p.clues,p.level.logic-1).solved,false);
  checked++;
 }
}
for(const day of ['2026-12-14','2026-12-16','2026-12-18','2026-12-19']){const p=generatePuzzle(day);assert(solveByDeduction(p).solved);assert.equal(countSolutions(p),1);checked++;}
console.log(`${checked} puzzles: unique by independent solution counting, deterministic, deduction-solvable. Harder levels require their stated reasoning. Slowest generation ${Math.round(maxMs)} ms.`);

for(const size of [4,6,8])for(const difficulty of ['easy','standard','advanced']){
 if(size===4&&difficulty!=='easy')continue;
 for(let seed=0;seed<10;seed++){
  const p=generatePractice('wired-verification:'+seed,size,difficulty,true);
  assert(p.wires.length>0);assert(p.techniques.includes('wire'));
  assert(p.wires.every(({a,b,same})=>((p.solution[a]===p.solution[b])===same)&&(p.clues[a]===null||p.clues[b]===null)));
  assert.equal(countSolutions(p),1);assert.deepEqual(solveByDeduction(p).board,p.solution);
  assert.deepEqual(generatePractice('wired-verification:'+seed,size,difficulty,true).clues,p.clues);
  if(p.level.logic>1)assert.equal(solveByDeduction(p,p.clues,p.level.logic-1).solved,false);
 }
}
console.log('70 wired puzzles passed uniqueness, wire deductions, difficulty, determinism, and non-redundant links.');
