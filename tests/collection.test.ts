import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../packages/core/game.ts';
import {collectionNumber,discoverIn,itemGroup,natureCatalog,natureKey} from '../packages/core/collection.ts';
import {KEY_ACTIONS} from '../packages/core/key-bindings.ts';

const rules={schemaVersion:1 as const,attributes:[],autonomy:[],objectTypes:[]};
const png='data:image/png;base64,AAAA';
const prop=(id:string,extra={})=>({id,name:id,image:'img',x:0,y:0,w:1,h:1,footprint:{w:1,h:1},over:false,solid:true,frames:1,fps:0,...extra});
const project=()=>({schemaVersion:1 as const,id:'p',title:'P',
  settings:{language:'pt-BR' as const,resolution:{width:1280,height:720},pixelArt:true,control:'none' as const},
  economy:{currencies:[{id:'coins',name:'Moedas',icon:'🪙',initial:0}],
    items:[
      {id:'madeira',name:'Madeira',icon:'🪵',category:'material' as const},
      {id:'pedra',name:'Pedra',icon:'🪨',category:'material' as const},
      {id:'planta',name:'Planta',icon:'🌿',category:'crop' as const},
      {id:'morango',name:'Morango',icon:'🍓',category:'crop' as const,description:'Doce e vermelho.'}],
    inventory:{slots:10,start:{morango:2}},warehouse:{slots:10}},
  packs:[{format:'freedom-tileset' as const,version:1 as const,id:'isle',name:'Ilha',tileSize:32,character:{width:32,height:32},
    images:[{id:'img',src:png,columns:4,rows:4}],materials:[],
    props:[prop('arvore'),prop('jovem-arvore'),prop('flor-azul'),prop('cogumelo'),prop('concha'),prop('cerca')]}],
  scene:{id:'a',width:8,height:5,tileSize:32,tiles:Array(40).fill('grass'),blocked:[],entities:[{id:'ana',name:'Ana',x:1,y:1}],
    packProps:[{id:'t1',pack:'isle',prop:'arvore',x:4,y:2},{id:'f1',pack:'isle',prop:'flor-azul',x:6,y:2}]}});

test('minerals leave plain materials, and young variants share one nature entry',()=>{
  assert.equal(itemGroup({id:'pedra',name:'Pedra',category:'material'}),'minerals');
  assert.equal(itemGroup({id:'madeira',name:'Madeira',category:'material'}),'material');
  assert.equal(natureKey('isle','jovem-arvore'),natureKey('isle','arvore'));
  const catalog=natureCatalog(project().packs as never);
  assert.deepEqual(catalog.map(c=>c.def.id).sort(),['arvore','cogumelo','concha','flor-azul']);
  assert.equal(KEY_ACTIONS.find(a=>a.id==='collection')?.key,'key:KeyB');
});

test('first find keeps its day and later finds only add to the count',()=>{
  const state={};
  assert.equal(discoverIn(state,'item:pedra',3,2),true);
  assert.equal(discoverIn(state,'item:pedra',9),false);
  assert.deepEqual(state,{'item:pedra':{count:3,day:3}});
});

test('nature is discovered by the finished interaction, not by seeing or ordering',()=>{
  const g=new Game(project() as never,rules);
  const entry=(key:string)=>g.collectionBook().find(e=>e.key===key)!;
  assert.equal(entry('item:morango').known,true,'what starts in hand is already found');
  assert.equal(entry('nature:isle:arvore').known,false);
  assert.equal(entry('nature:isle:flor-azul').known,false);
  g.sim.order({kind:'interact',agentId:'ana',objectId:'tag-p-t1',interaction:'cortavel',priority:100});
  assert.equal(entry('nature:isle:arvore').known,false,'ordering alone discovers nothing');
  for(let i=0;i<60;i++)g.tick();
  assert.equal(entry('nature:isle:arvore').known,true);
  assert.equal(entry('item:madeira').known,true);
  assert.equal(entry('nature:isle:flor-azul').known,false,'the untouched flower stays a silhouette');
  const again=new Game(project() as never,rules,g.save());
  assert.equal(again.collectionBook().find(e=>e.key==='nature:isle:arvore')?.known,true,'discoveries survive the save');
});

test('entries are numbered by catalog order and shown alphabetically',()=>{
  const g=new Game(project() as never,rules);
  const items=g.collectionBook().filter(e=>e.tab==='items');
  assert.deepEqual(items.map(e=>e.name),['???','Morango','???','???'],'unknown names masked at the source, order kept');
  assert.deepEqual(items.map(e=>collectionNumber(e.number)),['001','004','002','003']);
  const nature=g.collectionBook().filter(e=>e.tab==='nature');
  assert.equal(new Set(nature.map(e=>e.number)).size,nature.length);
});

test('recipes unlock only once made, however the project or an old save marked them',()=>{
  const potRules={schemaVersion:1 as const,attributes:[],autonomy:[],
    objectTypes:[{id:'fire',label:'Fire',interactions:[]}],
    pot:{max:3,stations:{fire:['fire']},allKnown:true,groups:[],extras:[],improvised:[],improvisedWork:30,
      recipes:[{id:'cook-soup',label:'Soup',item:'morango',place:'fire',needs:[{item:'planta',count:1}],work:10,known:true as const},
               {id:'cook-stew',label:'Stew',item:'pedra',place:'fire',needs:[{item:'planta',count:1}],work:10}]}};
  const fresh=new Game(project() as never,potRules as never);
  assert.equal(fresh.knows('cook-soup'),false,'known/allKnown in the project does not unlock');
  assert.equal(fresh.collectionBook().find(e=>e.key==='recipe:cook-soup')?.known,false);
  // A hint learnt from a letter, gift or shop is not making the dish.
  assert.equal(fresh.learnRecipe('cook-soup'),true);
  assert.equal(fresh.knows('cook-soup'),false,'a learnt hint does not unlock');
  assert.equal(fresh.collectionBook().find(e=>e.key==='recipe:cook-soup')?.known,false);
  // Old save: a recipe seeded as found and a learnt hint, but no dish made, relocks;
  // a recipe with a made dish recorded stays unlocked.
  const save={...fresh.save(),progress:{xp:0,done:{'receita:cook-soup':1,'prato:cook-stew':2}},
    collection:{'recipe:cook-soup':{count:1,day:1},'recipe:cook-stew':{count:2,day:1}}};
  const old=new Game(project() as never,potRules as never,save as never);
  assert.equal(old.knows('cook-soup'),false);
  assert.equal(old.collectionBook().find(e=>e.key==='recipe:cook-soup')?.known,false,'old seeded find relocks');
  assert.equal(old.knows('cook-stew'),true,'a made dish stays unlocked');
  assert.equal(old.collectionBook().find(e=>e.key==='recipe:cook-stew')?.known,true);
  assert.equal(old.save().collection?.['recipe:cook-soup'],undefined,'relocked recipe leaves the save');
});

test('collection item and recipe texts come from the one item description',()=>{
  const g=new Game(project() as never,rules);
  const book=g.collectionBook();
  assert.equal(book.find(e=>e.key==='item:morango')?.description,'Doce e vermelho.');
  assert.equal(book.find(e=>e.key==='item:madeira')?.description,'Algo ainda por descobrir.','unknown description masked');
  assert.ok(book.filter(e=>e.tab==='items').every(e=>e.description.length>10));
  assert.ok(book.find(e=>e.key==='item:morango')?.source);
});
