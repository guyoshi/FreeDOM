import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Game} from '../packages/core/game.ts';

test('arbustos: cada espécie está no mapa, dá o próprio item e não some ao colher',()=>{
  const d=JSON.parse(readFileSync(new URL('../Projects/island-demo/island-demo.freedom.json',import.meta.url),'utf8'));
  const game=new Game(d.project,d.rules,undefined,()=>.5),map=game.map;
  for(const [kind,item] of [['mirtilo','berry'],['framboesa','framboesa'],['amora','amora'],['groselha','groselha']]){
    const bush=map.packProps!.find(p=>p.prop===kind+'-maduro');assert.ok(bush,kind);
    assert.ok(map.objects!.some(o=>o.id==='tag-p-'+bush!.id&&o.type==='tag-'+kind),kind);
    assert.ok(d.rules.objectTypes.find((t:any)=>t.id==='tag-'+kind).interactions[0].gives[0].item===item);
    assert.ok(d.project.settings.regrow.some((r:any)=>r.ready==='natureza:'+kind+'-maduro'));
    assert.equal(game.recovery(bush!.id),0);
  }
});

const load=()=>JSON.parse(readFileSync(new URL('../Projects/island-demo/island-demo.freedom.json',import.meta.url),'utf8'));
test('arbustos: colher deixa o arbusto; arrancar tira e dá a muda',()=>{
  const d=load(),game=new Game(d.project,d.rules,undefined,()=>.5);
  const bush=game.map.packProps!.find(p=>p.id.startsWith('moita-mirtilo'))!,id='tag-p-'+bush.id;
  const who=game.characters()[0].id;
  const run=(interaction:string)=>{
    game.sim.place(who,{x:bush.x,y:bush.y+1});game.sim.order({kind:'interact',agentId:who,objectId:id,interaction,priority:9});
    for(let i=0;i<60;i++)game.tick();
  };
  run('harvest');
  assert.ok(game.sim.agentState(who)!.inventory.berry>=2);
  assert.ok(game.map.packProps!.some(p=>p.id===bush.id));
  assert.ok(game.recovery(bush.id)>0);
  for(let i=0;i<1300;i++)game.tick();
  // Arrancar pede a enxada.
  const a=game.sim.agentState(who)!;game.sim.setAgent(who,{...a,inventory:{...a.inventory,enxada:1}});
  run('arrancar');
  assert.equal(game.sim.agentState(who)!.inventory['muda-mirtilo'],1);
  assert.ok(!game.map.packProps!.some(p=>p.id===bush.id));
});

test('arbustos: a muda replantada nasce pequena e cresce sozinha',()=>{
  const d=load(),game=new Game(d.project,d.rules,undefined,()=>.5);
  (game as any).store.inventory['muda-mirtilo']=1;
  let id:string|undefined;
  for(let y=148;y<170&&!id;y++)for(let x=80;x<100&&!id;x++)try{id=String(game.placeItem('muda-mirtilo',{x,y}));}catch{/* ocupado */}
  assert.ok(id);
  const look=()=>game.map.packProps!.find(p=>p.pack==='natureza'&&p.id===id)?.prop;
  const seen=[look()];
  for(let i=0;i<16000;i++){game.tick();if(look()!==seen.at(-1))seen.push(look());}
  assert.deepEqual(seen,['mirtilo-muda','mirtilo-crescendo-1','mirtilo-crescendo-2','mirtilo-maduro']);
});

test('arbustos: abaixo do mínimo nascem brotos, que crescem até dar fruta',()=>{
  const d=load(),game=new Game(d.project,d.rules,undefined,()=>.5) as any;
  const all=game.map.packProps.filter((p:any)=>p.prop==='amora-maduro');
  game.changesOf().removed.push(...all.map((p:any)=>'tag-p-'+p.id));game.remap();
  const count=(prop:string)=>game.map.packProps.filter((p:any)=>p.prop===prop).length;
  assert.equal(count('amora-maduro'),0);
  const dawn=()=>{game.changes.day++;game.renew();};
  dawn();assert.equal(count('amora-muda'),2);
  dawn();assert.equal(count('amora-crescendo-1'),2);
  dawn();assert.equal(count('amora-crescendo-2'),2);
  dawn();assert.equal(count('amora-maduro'),2);
  for(let i=0;i<10;i++)dawn();
  assert.equal(count('amora-maduro'),7);
});
