import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newGame,ILHA_PACK} from './fixtures/island-game.ts';
import {Game} from '../packages/core/game.ts';
import {projectSchema} from '../packages/core/model.ts';

/** Tiny playable island with the same art-pack triggers as the full game. */
function make(){
  const w=newGame('blank','Litter test',20,14),p=w.project;
  p.scene.entities.forEach(e=>delete e.behavior);
  // A separate real tileset pack makes the refuse props collectable.
  const source=structuredClone(ILHA_PACK);
  const a=source.props[0];
  const detritos={...source,id:'detritos',name:'Detritos',materials:[],props:['casca','embalagem','espinha','papel'].map(id=>({...a,id,name:id,category:'lixo'}))};
  p.packs!.push(detritos);
  p.settings!.houses={items:[]};
  const image=source.props[0].id;
  p.economy={currencies:[{id:'coins',name:'Moedas',icon:'🪙',initial:0}],
    items:[{id:'adubo',name:'Adubo',icon:'🌿',category:'material',price:1}],
    inventory:{slots:15},warehouse:{slots:50},
    buildings:[{id:'lixeira',name:'Lixeira',icon:'🗑️',category:'estruturas',w:1,h:1,max:10,cost:[],hours:0.1,builders:1,pack:'ilha',prop:image},
      {id:'reciclagem',name:'Reciclagem',icon:'♻️',category:'producao',w:3,h:2,max:1,cost:[],hours:0.1,builders:1,pack:'ilha',prop:image,
        recycle:{hours:0.25,items:[{item:'saco-lixo',gives:[{item:'adubo',count:1}]}]}}]};
  const report=projectSchema.safeParse(p);
  if(!report.success)throw Error('Fixture inválido: '+JSON.stringify(report.error.issues.map(i=>({path:i.path,message:i.message}))));
  return w;
}

test('eating without a nearby bin leaves collectible litter that survives save/load',()=>{
  const w=make(),g=new Game(w.project,w.rules),id='npc-1';
  g.sim.changeItem(id,'berry',1);
  g.sim.eat(id,'berry',[{attribute:'food',delta:100}]);
  g.tick();
  const found=g.map.packProps?.filter(p=>p.id.startsWith('trash-'))??[];
  assert.equal(found.length,1);
  assert.equal(found[0].pack,'detritos');
  assert.equal(found[0].prop,'casca');
  const reload=new Game(w.project,w.rules,g.save());
  assert.equal(reload.map.packProps?.filter(p=>p.id.startsWith('trash-')).length,1);
  assert.equal(reload.actionsAt('tag-p-'+found[0].id).some(x=>x.id==='recolher'),true);
});

test('one storm drops extra persistent rubbish on beach sand, never twice per interval',()=>{
  const w=make(),p=w.project;
  p.scene.materials=Array(p.scene.width*p.scene.height).fill('ilha:areia');
  p.settings!.sky={dayNight:true,weather:{periodHours:3,day:{rain:0,storm:100},night:{rain:0,storm:100}}};
  const g=new Game(p,w.rules);
  g.tick();
  const count=()=>g.map.packProps?.filter(p=>p.id.startsWith('trash-storm-')).length??0;
  assert.equal(count(),3);
  for(let n=0;n<10;n++)g.tick();
  assert.equal(count(),3);
});
