import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../packages/core/game.ts';
import {propTags} from '../packages/core/tags.ts';

const rules={schemaVersion:1 as const,attributes:[],autonomy:[],objectTypes:[]};
const png='data:image/png;base64,AAAA';
const prop=(id:string,extra={})=>({id,name:id,image:'img',x:0,y:0,w:1,h:1,footprint:{w:1,h:1},over:false,solid:true,frames:1,fps:0,...extra});
const project=(tags?:string[])=>({schemaVersion:1 as const,id:'p',title:'P',settings:{language:'pt-BR' as const,resolution:{width:1280,height:720},pixelArt:true,control:'none' as const},
  packs:[{format:'freedom-tileset' as const,version:1 as const,id:'isle',name:'Ilha',tileSize:32,character:{width:32,height:32},images:[{id:'img',src:png,columns:4,rows:4}],materials:[],
    props:[prop('arvore',tags?{tags}:{}),prop('cerca')]}],
  scene:{id:'a',width:8,height:5,tileSize:32,tiles:Array(40).fill('grass'),blocked:[],entities:[{id:'ana',name:'Ana',x:1,y:1}],
    packProps:[{id:'f1',pack:'isle',prop:'arvore',x:1,y:1},{id:'t1',pack:'isle',prop:'arvore',x:4,y:2},{id:'c1',pack:'isle',prop:'cerca',x:6,y:2}]}});

test('tags are guessed from the name and can be changed or cleared',()=>{
  assert.deepEqual(propTags(prop('arvore') as never),['cortavel']);
  assert.deepEqual(propTags(prop('seixo') as never),['recolher-pedra'],'pedrinha recolhe, não minera');
  assert.deepEqual(propTags(prop('pedrinha') as never),['recolher-pedra']);
  assert.deepEqual(propTags(prop('galho') as never),['recolher-madeira'],'galho recolhe, não corta');
  assert.deepEqual(propTags(prop('cerca') as never),[]);
  assert.deepEqual(propTags(prop('arvore',{tags:[]}) as never),[]);
  assert.equal(new Game(project([]) as never,rules).map.objects?.length??0,0);
});
test('a tagged tree can be cut: it leaves the map, gives wood and stays cut after saving',()=>{
  const g=new Game(project() as never,rules);
  assert.deepEqual(g.map.objects!.map(o=>o.type),['tag-cortavel','tag-cortavel']);
  g.sim.order({kind:'interact',agentId:'ana',objectId:'tag-p-t1',interaction:'cortavel',priority:100});
  for(let i=0;i<60;i++)g.tick();
  assert.deepEqual(g.map.packProps!.map(p=>p.id),['f1','c1']);
  assert.equal(g.map.objects!.length,1);
  assert.equal(g.sim.state().agents.ana.inventory.madeira,3);
  const again=new Game(project() as never,rules,g.save());
  assert.deepEqual(again.map.packProps!.map(p=>p.id),['f1','c1']);
});

test('clicar na pedrinha solta põe pedra no inventário do jogador',()=>{
  const base=project() as never as {packs:{props:unknown[]}[];scene:{packProps:unknown[]};economy?:unknown};
  base.packs[0].props.push(prop('seixo'),prop('galho'));
  base.scene.packProps.push({id:'s1',pack:'isle',prop:'seixo',x:2,y:3},{id:'g1',pack:'isle',prop:'galho',x:3,y:3});
  base.economy={currencies:[],items:[{id:'pedra',name:'Pedra',icon:'🪨',category:'material'},
    {id:'madeira',name:'Madeira',icon:'🪵',category:'material'}],warehouse:{slots:8},inventory:{slots:8}};
  const g=new Game(base as never,rules);
  assert.equal(g.playerCollect({x:2,y:3}),true,'a pedrinha sai do chão');
  assert.equal(g.store!.inventory.pedra,1,'e vira pedra, não planta');
  assert.equal(g.playerCollect({x:2,y:3}),false,'não coleta duas vezes');
  assert.equal(g.playerCollect({x:3,y:3}),true);
  assert.equal(g.store!.inventory.madeira,1,'o galho vira madeira');
  const again=new Game(base as never,rules,g.save());
  assert.equal(again.playerCollect({x:2,y:3}),false,'continua coletada depois de salvar');
});
