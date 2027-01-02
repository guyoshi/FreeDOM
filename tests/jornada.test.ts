import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Game} from '../packages/core/game.ts';
import {advance,milestonesSchema,newMilestones} from '../packages/core/milestones.ts';

const rules={schemaVersion:1 as const,attributes:[],autonomy:[],objectTypes:[]};
const project=(list:unknown[])=>({schemaVersion:1 as const,id:'p',title:'P',
  settings:{language:'pt-BR' as const,resolution:{width:1280,height:720},pixelArt:true,control:'none' as const,
    milestones:{list,offers:{pedra:3},when:{pedra:{seasons:['inverno'],night:true}}}},
  economy:{currencies:[{id:'coins',name:'Moedas',icon:'🪙',initial:0}],
    items:[{id:'madeira',name:'Madeira',icon:'🪵',category:'material' as const},
      {id:'pedra',name:'Pedra secreta',icon:'🪨',category:'material' as const}],
    inventory:{slots:10,start:{madeira:1}},warehouse:{slots:10},
    shop:{title:'Loja',currency:'coins',offers:[{item:'pedra',name:'Pedra',price:5,count:1}]}},
  scene:{id:'a',width:8,height:5,tileSize:32,tiles:Array(40).fill('grass'),blocked:[],entities:[{id:'ana',name:'Ana',x:1,y:1}]}});

test('Jornada: future beyond the next milestone is secret at the source',()=>{
  const g=new Game(project([{name:'Começo',image:'art/start.svg'},{name:'Próximo visível',image:'art/next.svg',required:[{kind:'stock',items:['madeira'],label:'Madeira',count:5}]},
    {name:'Segredo absoluto',icon:'🦄',image:'art/secret.svg',day:99,required:[{kind:'stock',items:['pedra'],label:'Meta secreta',count:1}],grants:{pedra:1}}]) as never,rules);
  const view=g.milestoneView()!,json=JSON.stringify(view);
  assert.match(json,/Próximo visível/);
  for(const leak of ['Segredo absoluto','Meta secreta','🦄','art/secret.svg','99'])assert.ok(!json.includes(leak),leak);
  assert.equal(view.list[0].image,'art/start.svg');
  assert.equal(view.list[1].image,'art/next.svg');
  assert.equal(view.list[2].secret,true);
  assert.equal(view.list.length,3);
});

test('Jornada: old save collection is seen, new discovery is new until seen',()=>{
  const p=project([{name:'Começo'}]);
  const fresh=new Game(p as never,rules);
  const save=JSON.parse(JSON.stringify(fresh.save()));
  save.collection={'item:madeira':{count:1,day:1}};
  const old=new Game(p as never,rules,save);
  assert.equal(old.journeyView().collection.newCount,0,'no retroactive dot');
  const book=old.collectionBook();
  assert.equal(book.find(e=>e.key==='item:pedra')?.name,'???','unknown name masked in core');
  assert.equal(book.find(e=>e.key==='item:madeira')?.source,'Coleta, fabricação ou exploração');
  old.seenCollection();
  assert.equal(old.journeyView().collection.newCount,0);
});

test('Jornada: alternatives — any choose combination advances, required still gates',()=>{
  const rules2=milestonesSchema.parse({list:[{name:'A'},{name:'B',day:2,
    required:[{kind:'built',of:'bench',label:'bench',count:1}],choose:2,
    optional:[{kind:'tally',of:'harvest',label:'harvest',count:5},{kind:'species',label:'species',count:3},{kind:'dishes',label:'dishes',count:2}]}]});
  const counts:Record<string,number>={bench:1,harvest:5,species:0,dishes:2};
  const s=newMilestones();
  assert.deepEqual(advance(rules2,s,g=>counts[g.label]??0,1),[],'day gates');
  assert.deepEqual(advance(rules2,s,g=>counts[g.label]??0,2),['B'],'harvest+dishes, no fishing');
  const s2=newMilestones();counts.bench=0;
  assert.deepEqual(advance(rules2,s2,g=>counts[g.label]??0,9),[],'required gates');
});

test('Jornada: one window, three tabs, B opens Coleções',()=>{
  const hud=readFileSync(new URL('../packages/runtime-phaser/game-hud.ts',import.meta.url),'utf8');
  const strings=readFileSync(new URL('../packages/core/strings.ts',import.meta.url),'utf8');
  assert.match(hud,/tx\('hud\.jornada_da_ilha_colecoes_b'\)/,'o botão da Jornada pede o texto ao catálogo do motor (D7)');
  assert.match(strings,/Jornada da Ilha/);
  for(const tab of ['jornada:','descobertas','colecoes'])assert.ok(hud.includes(tab),tab);
  assert.ok(!hud.includes("open('marcos')")&&!hud.includes("open('collection')"));
});

 test('Jornada: authored artwork paths are local project media, with emoji fallback',()=>{
  assert.equal(milestonesSchema.parse({list:[{name:'A',icon:'🌱',image:'art/marks/a.svg'}]}).list[0].image,'art/marks/a.svg');
  for(const image of ['../outside.svg','https://example.com/a.svg','/media/a.svg','art/../a.svg','anything.js'])assert.equal(milestonesSchema.safeParse({list:[{name:'A',image}]}).success,false,image);
  const hud=readFileSync(new URL('../packages/runtime-phaser/game-hud.ts',import.meta.url),'utf8');
  assert.ok(hud.includes('!s.secret&&s.image')&&hud.includes('mediaUrl(s.image)')&&hud.includes("addEventListener('error'"));
});
