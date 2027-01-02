import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame} from './fixtures/island-game.ts';
import {Game} from '../packages/core/game.ts';
import {biting,waterRare} from '../packages/core/fishing.ts';

test('a water may have a rare state, stable for the same day and hour',()=>{
  const full={id:'lago',rare:{chance:100,hours:1}};
  assert.equal(waterRare(full,3,10,'x'),true);
  assert.equal(waterRare(full,3,10,'x'),true,'same day and hour, same answer');
  assert.equal(waterRare({id:'lago'},3,10,'x'),false,'no rare state: never');
  const half={id:'lago',rare:{chance:50,hours:2}};
  let on=0;for(let d=1;d<=200;d++)if(waterRare(half,d,0,'seed'))on++;
  assert.ok(on>60&&on<140,'about half the stretches: '+on);
});

test('a fish marked rare only bites while its water is in its rare state',()=>{
  const table=[{item:'comum',weight:1},{item:'raro',weight:1,rare:true as const}];
  const at=(rare:boolean)=>biting(table,undefined,12,{area:'lago',rare})!.map(s=>s.item).join('');
  assert.equal(at(false),'comum');
  assert.equal(at(true),'comumraro');
});

test('the rare state brings the rare catch at once, then rarer and rarer',()=>{
  const w=newGame('blank','Lago',16,8);
  w.project.scene.entities=w.project.scene.entities.filter(e=>e.id!=='npc-2');
  const materials=Array<string>(16*8).fill('ilha:areia');
  for(let y=0;y<8;y++)for(let x=12;x<16;x++)materials[y*16+x]='ilha:agua';
  w.project.scene.materials=materials;
  w.project.scene.blocked=materials.flatMap((m,i)=>m==='ilha:agua'?[{x:i%16,y:Math.floor(i/16)}]:[]);
  const map=w.project.scene.id;
  w.rules.waters=[{id:'lago',name:'Lago',map,x:12,y:0,w:4,h:8,rare:{name:'Lago dourado',chance:100,hours:1,guarantee:3,decay:50}}] as any;
  w.rules.fishing=[{item:'peixe',weight:10},{item:'raro',weight:1,areas:['lago'],rare:true}] as any;
  const g=new Game(w.project,w.rules) as any,cell={x:13,y:3};
  const weight=(completed:number)=>{const l=g.sim.water({input:{kind:'fish',waterX:cell.x,waterY:cell.y},completed}).species;
    const s=l.find((x:any)=>x.item==='raro');return s?s.weight:0;};
  for(const n of [0,1,2])assert.ok(weight(n)>=99999,'guaranteed on cast '+n);
  assert.ok(weight(3)<weight(2),'after the guarantee it gets rarer');
  assert.ok(weight(4)<=weight(3),'and rarer still');
  assert.equal(weight(0)>0,true);
});
