import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {Game} from '../packages/core/game.ts';
const file='Projects/island-demo/island-demo.freedom.json';
const ripe=(g:Game)=>Object.values(g.fruits()).flat().filter(f=>f.ripe).length;
const all=(g:Game)=>Object.values(g.fruits()).flat().length;
test('island fruit follows the population and cannot be farmed beyond the day',{skip:!existsSync(file)},()=>{
  const d=JSON.parse(readFileSync(file,'utf8'));d.project.routine={startHour:8,dayLengthMs:240000,...d.project.routine};
  const g=new Game(d.project,d.rules,undefined,()=>0),orchard=(g as any).orchard;
  assert.equal(ripe(g),20);
  const pick=()=>{let n=0;for(const [id,f] of Object.entries(g.fruits()))if(f.some(x=>x.ripe))n+=orchard.harvest(g.map,'tag-p-'+id,true).length;return n;};
  assert.equal(pick(),20);
  let grown=0,max=0,slow=0;
  for(let i=0;i<2400;i++){const t=performance.now();g.tick();slow=Math.max(slow,performance.now()-t);max=Math.max(max,all(g));if(i%50===49)grown+=pick();}
  console.log('picked over three days',grown,'max on trees',max,'slowest tick',slow.toFixed(0));
  assert.ok(grown>0&&grown<=6*4,'six a day at most');
  assert.ok(max<=20);
  const again=new Game(d.project,d.rules,g.save(),()=>0);assert.equal(all(again),all(g));
});
