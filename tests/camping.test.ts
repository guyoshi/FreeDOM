import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {newGame,ILHA_PACK} from './fixtures/island-game.ts';
import {Game} from '../packages/core/game.ts';
import {withTagRules} from '../packages/core/tags.ts';
import {newHouse} from '../packages/core/houses.ts';
import {campChance} from '../packages/core/camping.ts';

const PNG='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const routine={wake:6,sleep:22,rain:'home' as const,woken:'sleepy' as const,periods:[{from:6,activities:[{label:'Passeando',at:[],stay:5}]}]};
function make(opts:{startHour?:number;storm?:boolean;startShelter?:boolean;houseOwner?:string}={}){
  const w=newGame('blank','Acampamento',48,32),p=w.project;
  p.scene.entities=[{id:'player',name:'Jogador',x:0,y:30},{id:'a',name:'Ana',x:6,y:6,model:'ana'},{id:'b',name:'Bia',x:7,y:6,model:'bia'}];
  p.scene.objects=[{id:'banco-1',type:'tag-banco',x:10,y:6}];
  p.characters=[
    {id:'ana',name:'Ana',speed:4,scale:1,profile:{about:'Adora dormir fora.',traits:['Aventureira','Alegre'],favorite:'maca',liked:[],disliked:'maca',camp:1}},
    {id:'bia',name:'Bia',speed:4,scale:1,profile:{about:'Adora a própria cama.',traits:['Caseira','Calma'],favorite:'maca',liked:[],disliked:'maca'}}] as never;
  p.settings={...p.settings,control:'none',
    ...(opts.startShelter?{start:{shelter:{building:'tenda',x:2,y:10}}}:{}),
    ...(opts.storm?{sky:{dayNight:true,weather:{periodHours:12,day:{rain:0,storm:100},night:{rain:0,storm:100}}}}:{})} as typeof p.settings;
  p.routine={startHour:opts.startHour??19,dayLengthMs:24*60000};
  p.daily={places:{},routines:{ana:routine,bia:routine},routineRange:20,camping:{far:14,lead:3},
    bonds:{'ana>bia':'desafeto','bia>ana':'desafeto'}} as never;
  p.economy={currencies:[{id:'coins',name:'Moedas',icon:'🪙',initial:100}],
    items:[{id:'tenda-item',name:'Tenda',icon:'⛺',category:'other'},{id:'maca',name:'Maçã',icon:'🍎',category:'other'}],
    inventory:{slots:15,start:{}},warehouse:{slots:50,start:{}},
    buildings:[
      {id:'tenda',name:'Tenda',icon:'⛺',category:'estruturas',w:2,h:2,cost:[],hours:1,builders:1,pack:'ilha',prop:ILHA_PACK.props[0].id,
        shelter:{inside:PNG,comfort:0,item:'tenda-item'}},
      {id:'casa',name:'Casa',icon:'🏠',category:'casas',w:6,h:5,cost:[],hours:1,builders:1,pack:'ilha',prop:ILHA_PACK.props[0].id,house:true}]} as never;
  const rules=withTagRules({schemaVersion:1,
    attributes:[{id:'energy',max:100000,initial:100000,perTick:-1},{id:'food',max:100000,initial:100000,perTick:-1}],
    objectTypes:[{id:'tag-banco',label:'Banco',interactions:[{id:'descansar',label:'Descansar',work:1,requires:[],gives:[],effects:[],cooldown:0}]}],
    autonomy:[],needs:{energy:'energy',food:'food',rest:{objectType:'tag-banco',interaction:'descansar',beds:{'tag-banco':-150}}}});
  const first=new Game(p,rules),save=first.save();
  if(opts.houseOwner!==undefined){
    save.builds=[...(save.builds??[]),{id:'casa-1',building:'casa',mapId:p.scene.id,x:2,y:2,progress:1,total:1,paid:true,done:true}];
    save.houses={unlocked:[],stock:{},homes:{...(save.houses?.homes??{}),'casa-1':{...newHouse(),...(opts.houseOwner?{owner:opts.houseOwner}:{})}}};
  }
  return {w,rules,g:new Game(p,rules,save),save};
}
const run=(g:Game,n:number)=>{for(let i=0;i<n;i++)g.tick();};
const bag=(g:Game,id:string)=>g.sim.agentState(id)?.inventory['tenda-item']??0;
const campTent=(g:Game)=>g.shelterList().find(s=>s.id.startsWith('acampamento-'));

test('who camps comes from the sheet: adventurers more, others never',()=>{
  const profile=(traits:string[],extra:object={})=>({about:'x',traits,favorite:'maca',liked:[],disliked:'maca',...extra});
  assert.equal(campChance(profile(['Caseira','Calma'])),0);
  assert.equal(campChance(undefined),0);
  assert.ok(campChance(profile(['Aventureira']))>campChance(profile(['Curioso'])));
  assert.ok(campChance(profile(['Curioso']))>0);
  assert.equal(campChance(profile(['Caseira'],{camp:.3})),.3,'explicit chance wins');
  assert.equal(campChance(profile(['Aventureira'],{camp:0})),0);
});

test('the starting tent belongs to the starting character, and packs into their bag when they get a house',()=>{
  const {g}=make({startShelter:true,houseOwner:''});
  assert.equal(g.shelterList().find(s=>s.id==='abrigo-inicial')?.owner,'a');
  g.houseAct('casa-1',{type:'owner',owner:'a'});
  assert.equal(g.shelterList().length,0,'tent no longer standing');
  assert.equal(bag(g,'a'),1,'tent in the bag');
  const fx=g.takeTentFx();
  assert.equal(fx.length,1);assert.equal(fx[0].kind,'pack');assert.equal(fx[0].owner,'a');
  assert.deepEqual(g.housed(),['a']);
});

test('an adventurer with a tent camps far away, sleeps there even with a house, packs in the morning and returns',()=>{
  const {g,w,rules}=make({houseOwner:'a'});
  g.changeItem('a','tenda-item',1);
  run(g,900); // 19h -> past bedtime
  const tent=campTent(g);
  assert.ok(tent,'tent pitched: '+JSON.stringify(g.shelterList()));
  assert.equal(tent.owner,'a');
  assert.ok(Math.abs(g.characters().find(c=>c.id==='a')!.x-5)>=14,'far from the village');
  assert.equal(bag(g,'a'),0,'tent left the bag');
  const a=g.characters().find(c=>c.id==='a')!;
  assert.equal(a.inside,tent.id);
  assert.match(a.label,/Dormindo na tenda/);
  assert.ok(g.takeTentFx().some(f=>f.kind==='pitch'&&f.owner==='a'),'pitch animation queued');
  // The night survives a reload.
  const again=new Game(w.project,rules,g.save());
  assert.equal(campTent(again)?.owner,'a');
  run(again,2600); // through the morning and the walk back
  assert.equal(campTent(again),undefined,'packed in the morning');
  assert.equal(bag(again,'a'),1,'tent back in the bag');
  const back=again.characters().find(c=>c.id==='a')!;
  assert.ok(Math.max(Math.abs(back.x-5),Math.abs(back.y-5))<=20,'back around the village: '+back.x+','+back.y);
});

test('without a tent in the bag, and without the adventurer trait, nobody camps',()=>{
  const noTent=make({houseOwner:'a'}).g;
  run(noTent,900);
  assert.equal(campTent(noTent),undefined);
  assert.match(noTent.characters().find(c=>c.id==='a')!.label,/Dormindo/);
  const {g}=make({houseOwner:'b'});
  g.changeItem('b','tenda-item',1);
  run(g,900);
  assert.equal(campTent(g),undefined,'Bia is no adventurer');
  assert.equal(bag(g,'b'),1);
});

test('a storm and a player order both outrank the camp',()=>{
  const storm=make({houseOwner:'a',storm:true}).g;
  storm.changeItem('a','tenda-item',1);
  run(storm,900);
  assert.equal(campTent(storm),undefined,'no camping in a storm');
  assert.equal(bag(storm,'a'),1);
  const {g}=make({houseOwner:'a'});
  g.changeItem('a','tenda-item',1);
  run(g,900);
  assert.ok(campTent(g));
  g.direct('a',{x:6,y:6});
  run(g,30);
  assert.equal(campTent(g),undefined,'order packs the tent');
  assert.equal(bag(g,'a'),1);
});

test('an old save: ownerless starting tent finds its owner, a housed owner packs it, a camp tent is adopted',()=>{
  const {w,rules,save}=make({startShelter:true,houseOwner:'a'});
  // As saves from before: no owner on the tent, no camps in the daily state.
  delete save.houses!.homes['abrigo-inicial'];
  save.dailyState={produced:{},market:{},meetings:[]} as never;
  const g=new Game(w.project,rules,save);
  assert.equal(g.shelterList().length,0,'packed on load, house already hers');
  assert.equal(bag(g,'a'),1);
  // A camp tent standing with no camp remembered is packed in the morning.
  const m=make({houseOwner:'a',startHour:8});
  m.save.builds=[...(m.save.builds??[]),{id:'acampamento-a',building:'tenda',mapId:w.project.scene.id,x:34,y:10,progress:1,total:1,paid:true,done:true}];
  m.save.houses!.homes['acampamento-a']={...newHouse(),owner:'a'};
  m.save.hour=8;
  const adopted=new Game(m.w.project,m.rules,m.save);
  run(adopted,60);
  assert.equal(campTent(adopted),undefined);
  assert.equal(bag(adopted,'a'),1);
});

test('interiors are pure black with a transient name and no permanent text under it',()=>{
  const css=readFileSync(new URL('../packages/runtime-phaser/game-hud.css',import.meta.url),'utf8');
  const hud=readFileSync(new URL('../packages/runtime-phaser/game-hud.ts',import.meta.url),'utf8');
  const room=readFileSync(new URL('../packages/runtime-phaser/house-window.ts',import.meta.url),'utf8');
  assert.match(css,/\.gh-layer\.interior\{background:#000\}/);
  assert.match(css,/\.gh \.gh-window\.gh-window\.gh-interiorwin\{background:transparent;border:0;border-radius:0;box-shadow:none;backdrop-filter:none/);
  assert.match(css,/@keyframes gh-interior-name\{0%\{opacity:0\}12%\{opacity:1\}75%\{opacity:1\}100%\{opacity:0\}\}/);
  assert.match(css,/\.gh:not\(\.gh-motion\) \.gh-interiorwin \.gh-title\{animation:none\}/,'reduced motion: no fade');
  // D7: a frase com o nome ("Tenda de Ana") é modelo no catálogo do motor, preenchido com marcador.
  const strings=readFileSync(new URL('../packages/core/strings.ts',import.meta.url),'utf8');
  assert.match(hud,/tf\('hud\.abrigo_de',\{nome:s\.name,dono:s\.owner\}\)/,'"Tenda de X" at the top');
  assert.match(strings,/'hud\.abrigo_de':'\{nome\} de \{dono\}'/);
  assert.doesNotMatch(hud,/Abrigo de /,'no permanent text under the tent');
  assert.match(room,/tf\('casa\.casa_de',\{nome:owner\.name\}\)/,'"Casa de X" at the top');
  assert.match(strings,/'casa\.casa_de':'Casa de \{nome\}'/);
  assert.match(room,/gh-interiorwin/);
});
