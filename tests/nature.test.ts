import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Game,type GameEvent} from '../packages/core/game.ts';
import {natureSchema,newNature,natureDawn,natureRain,cellKey,hasNest,type Piece} from '../packages/core/nature.ts';
const rules=natureSchema.parse({pack:'n',nests:{trees:['i:arvore'],percent:3},hives:{trees:['i:arvore'],count:2,picks:3,respawnDays:3},anthills:{count:3,on:'i:grama',smallDays:7,bigDays:5,respawnDays:2}});
const ground={hiveSpots:()=>[0,1,2,3].map(i=>({x:i*30,y:5,tree:'t'+i})),antCells:()=>Array.from({length:8},(_,i)=>({x:i*20,y:40}))};

test('hives fill again every morning and leave after too many harvests; anthills grow, age and wash away',()=>{
  const state=newNature();let list:Piece[]=natureDawn('s',rules,state,[],1,ground);
  assert.equal(list.filter(p=>p.prop==='colmeia-mel').length,2);
  assert.equal(list.filter(p=>p.prop==='formiga-p').length,3);
  const hive=list.find(p=>p.prop==='colmeia-mel')!,k=cellKey(hive);let day=1;
  while(list.some(p=>cellKey(p)===k)&&day<12){hive.prop='x';list=list.map(p=>cellKey(p)===k?{...p,prop:'colmeia-colhida'}:p);state.picks[k]=(state.picks[k]??0)+1;list=natureDawn('s',rules,state,list,++day,ground);}
  assert.ok(day>=4&&day<=8,'gone after '+day);
  const fed=list.find(p=>p.prop==='formiga-p')!;
  list=list.map(p=>p===fed?{...p,prop:'formiga-p-alimentado'}:p);
  list=natureDawn('s',rules,state,list,++day,ground);
  assert.equal(list.find(p=>p.id===fed.id)!.prop,'formiga-g-iscas');
  list=natureRain(rules,state,list,day);
  assert.equal(list.find(p=>p.id===fed.id)!.prop,'formiga-p','big goes back to small');
});

const file=JSON.parse(readFileSync('Projects/island-demo/island-demo.freedom.json','utf8'));
test('on the island a resident harvests honey, feeds and destroys anthills and takes the eggs',()=>{
  const g=new Game(file.project,file.rules,undefined,()=>0.99),who=g.characters().find(c=>!c.hidden)!.id,events:GameEvent[]=[];
  const step=(n:number,until:()=>boolean=()=>false)=>{for(let i=0;i<n&&!until();i++)events.push(...g.tick());};
  step(2);
  const props=()=>(g.map.packProps??[]).filter(p=>p.pack==='natureza-extra');
  const count=(name:string)=>props().filter(p=>p.prop===name).length,bag=()=>g.sim.state().agents[who].inventory;
  assert.equal(count('colmeia-mel'),6);assert.equal(count('formiga-p'),15);
  const use=(prop:string,action:string)=>{
    for(const p of props().filter(p=>p.prop===prop)){
      const o=g.objectAt({x:p.x,y:p.y});if(!o)continue;
      try{g.sim.order({kind:'interact',agentId:who,objectId:o,interaction:action,priority:100});}catch{continue;}
      const failed=events.length;step(1500,()=>!props().some(q=>q.id===p.id&&q.prop===prop));
      if(!events.slice(failed).some(e=>e.type==='order.failed'))return p;
    }
    assert.fail('could not '+action+' on '+prop+' '+JSON.stringify(events.filter(e=>e.type==='order.failed').slice(-3)));
  };
  use('colmeia-mel','colher-mel');
  assert.equal(bag().mel,1);assert.ok(events.some(e=>e.type==='nature.sting'));assert.equal(count('colmeia-colhida'),1);
  g.changeItem(who,'acucar',1);use('formiga-p','alimentar');
  assert.equal(count('formiga-p-alimentado'),1);assert.equal(bag().acucar??0,0);
  use('formiga-p','destruir');
  assert.equal(bag().isca,1);assert.ok(events.some(e=>e.type==='nature.ants'));
});

test('felling a tree drops its nest or its hive, and the bees chase whoever cut it',()=>{
  const g=new Game(file.project,file.rules,undefined,()=>0.99),who=g.characters().find(c=>!c.hidden)!.id,events:GameEvent[]=[];
  g.tick();g.tick();g.changeItem(who,'machado',1);
  const here=(prop:string)=>(g.map.packProps??[]).filter(p=>p.pack==='natureza-extra'&&p.prop===prop);
  const fell=(tree:{id:string;x:number;y:number})=>{
    const object=g.objectAt(tree);if(object!=='tag-p-'+tree.id)return false;
    const cut=g.actionsAt(object).find(a=>/cortavel/.test((a as {id:string}).id)) as {id:string}|undefined;if(!cut)return false;
    try{g.sim.order({kind:'interact',agentId:who,objectId:object,interaction:cut.id,priority:100});}catch{return false;}
    for(let i=0;i<2000&&(g.map.packProps??[]).some(p=>p.id===tree.id&&p.prop==='arvore');i++)events.push(...g.tick());
    return !(g.map.packProps??[]).some(p=>p.id===tree.id&&p.prop==='arvore');
  };
  const trees=(g.map.packProps??[]).filter(p=>p.pack==='ilha'&&p.prop==='arvore');
  const hives=here('colmeia-mel');
  assert.ok(hives.some(h=>{const tree=trees.find(t=>t.x===h.x-1&&t.y===h.y-1);return !!tree&&fell(tree);}),'no hive tree could be felled');
  for(let i=0;i<50;i++)events.push(...g.tick());
  assert.equal(here('colmeia-caida').length,1);assert.ok(events.some(e=>e.type==='nature.swarm'));
  const nested=trees.filter(t=>hasNest(file.project.id,t.id,3));
  assert.ok(nested.some(fell),'no nest tree could be felled');
  for(let i=0;i<20;i++)events.push(...g.tick());
  assert.equal(here('ninho-cheio').length,1);
});

test('a frightened resident runs faster for a while',()=>{
  const g=new Game(file.project,file.rules),who=g.characters().find(c=>!c.hidden)!.id,usual=g.sim.boost(who);
  g.sim.scare(who,3);assert.ok(g.sim.boost(who)>usual*1.5);assert.ok(g.characters().find(c=>c.id===who)!.stepMs!>=300);
  for(let i=0;i<4;i++)g.tick();
  assert.ok(g.sim.boost(who)<usual*1.5);
});
