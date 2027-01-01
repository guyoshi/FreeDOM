import test from 'node:test';
import assert from 'node:assert/strict';
import {actHouse as act,buyHouseItem as buy,houseCatalog,houseRulesSchema,modelFile,dropHouse,noHouses,newHouse,placeProblem,solidDecor,housesSchema,readHouses,houseBounds,roomAt,passagesOf,LEVELS,DOOR_IN,houseOnSale} from '../packages/core/houses.ts';
import type {Wallet,Houses,HouseAction} from '../packages/core/houses.ts';

const priced=houseCatalog({prices:{'door:arco':40,'item:vaso':10,'item:bau':30,'paint:wall:listras':30,'paint:floor:taco':30},materials:{'wall:pedra':{item:'pedra',count:8}},
  upgrades:[{coins:150,uses:{item:'madeira',count:20}}],stock:{bau:1}});
const actHouse=(h:Houses,id:string,a:HouseAction,w:Wallet)=>act(h,id,a,w,priced);
const buyHouseItem=(h:Houses,item:string,w:Wallet)=>buy(h,item,w,priced);

const wallet=(coins=1000,materials:Record<string,number>={madeira:50,pedra:50}):Wallet&{left:()=>number}=>({
  coins:()=>coins,pay:n=>{coins-=n;},material:i=>materials[i]??0,spend:(i,n)=>{materials[i]-=n;},left:()=>coins});

test('a model is bought once and then serves every house',()=>{
  const h=noHouses(),w=wallet();
  actHouse(h,'a',{type:'choose',part:'door',id:'arco'},w);actHouse(h,'b',{type:'choose',part:'door',id:'arco'},w);
  assert.equal(w.left(),960);assert.equal(h.homes.b.door,'arco');
});
test('without money or material nothing changes',()=>{
  const h=noHouses();
  assert.throws(()=>actHouse(h,'a',{type:'choose',part:'wall',id:'pedra'},wallet(0,{})),/Faltam 8 de pedra/);
  assert.deepEqual(h.homes,{});
});
test('the door stays free and some furniture needs the wall',()=>{
  const house=newHouse();
  assert.equal(placeProblem(house,'vaso',3,3),'A porta precisa ficar livre.');
  assert.equal(placeProblem(house,'vaso',2,1),'Aqui é a casa.');
  assert.equal(placeProblem(house,'vaso',0,0),'');
  assert.equal(placeProblem(house,'fogao',7,9),'Tem que encostar na parede.');
  assert.equal(placeProblem(house,'fogao',7,8),'');
  assert.equal(placeProblem(house,'quadro',7,7),'');
  assert.equal(placeProblem(house,'quadro',7,6),'');
  assert.equal(placeProblem(house,'quadro',7,8),'Só na parede.');
  assert.equal(placeProblem(house,'bau',DOOR_IN.x,DOOR_IN.y),'A passagem precisa ficar livre.');
  assert.equal(placeProblem(house,'bau',10,9),'A passagem precisa ficar livre.');
  assert.equal(placeProblem(house,'bau',0,8),'Fora do cômodo.');
});
test('each level has a limit of yard items and a removed one is kept',()=>{
  const h=noHouses(),w=wallet();
  assert.throws(()=>actHouse(h,'a',{type:'place',item:'vaso',x:0,y:0},w),/Compre na Loja/);
  for(let n=0;n<6;n++)buyHouseItem(h,'vaso',w);
  for(let y=0;y<5;y++)actHouse(h,'a',{type:'place',item:'vaso',x:0,y},w);
  assert.throws(()=>actHouse(h,'a',{type:'place',item:'vaso',x:5,y:0},w),/Limite/);
  assert.equal(solidDecor(h.homes.a).length,5);
  actHouse(h,'a',{type:'remove',inside:false,x:0,y:0},w);assert.equal(h.stock.vaso,2);
  actHouse(h,'a',{type:'upgrade'},w);assert.equal(h.homes.a.level,2);
  assert.deepEqual(housesSchema.parse(structuredClone(h)),h);
});
test('a resident has only one house',()=>{
  const h=noHouses(),w=wallet();
  actHouse(h,'a',{type:'owner',owner:'lina'},w);
  actHouse(h,'b',{type:'owner',owner:'lina'},w);
  assert.equal(h.homes.a.owner,undefined);assert.equal(h.homes.b.owner,'lina');
});
test('a demolished house gives its things back and frees the resident',()=>{
  const h=noHouses(priced.stock),w=wallet();
  actHouse(h,'a',{type:'owner',owner:'lina'},w);actHouse(h,'a',{type:'place',item:'bau',x:7,y:9},w);
  dropHouse(h,'a');assert.equal(h.stock.bau,1);assert.deepEqual(h.homes,{});
  actHouse(h,'b',{type:'owner',owner:'lina'},w);
});
test('a game that sets no prices charges nothing',()=>{
  const h=noHouses(),broke:Wallet={coins:()=>0,pay(){throw Error('cobrou');},material:()=>0,spend(){throw Error('gastou');}};
  act(h,'a',{type:'choose',part:'wall',id:'pedra'},broke);act(h,'a',{type:'color',part:'wallColor',id:'roxo'},broke);
  buy(h,'vaso',broke);act(h,'a',{type:'upgrade'},broke);
  assert.equal(h.homes.a.level,2);assert.equal(h.stock.vaso,1);
});
test('each level opens one room in its fixed place, all joined to the front door',()=>{
  assert.equal(LEVELS.length,6);
  LEVELS.forEach((level,n)=>{
    assert.equal(level.rooms.length,n+2);
    const reached=new Set([roomAt(n+1,DOOR_IN)]),open=passagesOf(n+1);
    for(let i=0;i<open.length;i++)for(const p of open)if(p.rooms.some(r=>reached.has(r)))p.rooms.forEach(r=>reached.add(r));
    assert.deepEqual([...reached].sort(),[...level.rooms].sort());
  });
  assert.deepEqual(houseBounds(1),{x:5,y:6,w:9,h:6});assert.deepEqual(houseBounds(6),{x:0,y:0,w:19,h:12});
});
test('a new house comes with furniture that can be moved and leaves with the house',()=>{
  const h=noHouses(),w=wallet();
  actHouse(h,'a',{type:'remove',inside:true,x:5,y:8},w);assert.equal(h.stock.cama_simples,1);
  assert.equal(h.homes.a.furniture.length,4);
  dropHouse(h,'a');assert.deepEqual(Object.values(h.stock).filter(n=>n>0),[]);
});
test('a house saved with a single room keeps its things in the main one',()=>{
  const old={level:2,wall:'pedra',roof:'palha',door:'simples',window:'quadrada',yard:'terra',wallColor:'azul',roofColor:'amarelo',doorColor:'vermelho',windowColor:'creme',decor:[],
    furniture:[{item:'cama_simples',x:0,y:1},{item:'quadro',x:1,y:0},{item:'bau',x:7,y:2}]};
  const houses=readHouses({unlocked:[],stock:{},homes:{a:old}}),a=houses.homes.a;
  assert.equal(a.level,3);assert.equal(a.wall,'pedra');
  assert.deepEqual(a.furniture.slice(0,2),[{item:'cama_simples',x:5,y:8},{item:'quadro',x:6,y:7}]);
  assert.deepEqual(houses.stock,{bau:1});
  assert.equal(a.furniture.filter(s=>s.item==='chuveiro').length,1);
  assert.deepEqual(readHouses(houses),houses);
});
test('furniture is moved, turned and stored; walls and floors are painted by cell or by room',()=>{
  const h=noHouses({cadeira:1,tapete:2}),w=wallet(),act=(a:HouseAction)=>actHouse(h,'a',a,w);
  act({type:'place',item:'cadeira',x:7,y:9});const house=h.homes.a,i=house.furniture.length-1;
  act({type:'turn',index:i});assert.equal(house.furniture[i].dir,1);
  act({type:'move',index:i,x:7,y:10});assert.equal(house.furniture[i].y,10);
  assert.throws(()=>act({type:'move',index:i,x:5,y:8}),/Já tem algo/);
  act({type:'store',index:i});assert.equal(h.stock.cadeira,1);
  act({type:'place',item:'tapete',x:7,y:9});act({type:'place',item:'tapete',x:8,y:9});assert.equal(h.stock.tapete,0);
  assert.throws(()=>act({type:'paint',surface:'wall',material:'listras',x:6,y:6}),/textura/);
  act({type:'buyPaint',surface:'wall',material:'listras'});act({type:'buyPaint',surface:'wall',material:'listras'});act({type:'buyPaint',surface:'floor',material:'taco'});
  assert.equal(w.left(),940);
  act({type:'paint',surface:'wall',material:'listras',x:6,y:6});assert.deepEqual(house.walls,{'6,7':'listras'});
  act({type:'paint',surface:'floor',material:'taco',x:6,y:9,all:true});assert.equal(Object.keys(house.floors!).length,24);
  assert.throws(()=>act({type:'paint',surface:'floor',material:'taco',x:0,y:9}),/chão/);
  act({type:'trim'});assert.equal(house.trim,false);
  assert.deepEqual(housesSchema.parse(structuredClone(h)),h);
});
test('a game adds its own furniture and changes the basic one without touching the engine',()=>{
  const catalog=houseCatalog({items:[{id:'sofa_teste',name:'Sofá',w:2,h:1,place:'floor',groups:['Sala'],price:50,turns:4},{id:'vaso',name:'Vasinho',w:1,h:1,place:'yard',price:3}]});
  const sofa=catalog.items.find(i=>i.id==='sofa_teste')!,pots=catalog.items.filter(i=>i.id==='vaso');
  assert.deepEqual([sofa.price,sofa.solid,sofa.needsArt],[50,true,true]);
  assert.deepEqual(pots.map(i=>[i.name,i.price,i.needsArt]),[['Vasinho',3,undefined]]);
  const h=noHouses({}),w=wallet(100);
  buy(h,'sofa_teste',w,catalog);act(h,'a',{type:'place',item:'sofa_teste',x:7,y:9},w,catalog);
  assert.ok(h.homes.a.furniture.some(s=>s.item==='sofa_teste'));
  // Without the game's list the engine does not know the item, and taking it out of the list breaks nothing.
  assert.equal(placeProblem(h.homes.a,'sofa_teste',7,9),'Item desconhecido.');
  act(h,'a',{type:'remove',inside:true,x:7,y:9},w,houseCatalog());
  assert.throws(()=>houseRulesSchema.parse({items:[sofa,sofa].map(({id,name,w,h,place})=>({id,name,w,h,place}))}));
});
test('a game adds its own wall papers and floors; without prices they are free',()=>{
  const rules=houseRulesSchema.parse({paints:{wall:[{id:'papel_teste',name:'Papel',price:80},{id:'tijolo',name:'Tijolinho',price:5}]}}),catalog=houseCatalog(rules);
  assert.deepEqual(catalog.paints.wall.filter(p=>['papel_teste','tijolo'].includes(p.id)).map(p=>[p.name,p.file,p.needsArt]),[['Tijolinho','parede_interna_tijolo',undefined],['Papel','parede_interna_papel_teste',true]]);
  assert.deepEqual([catalog.paintPrice('wall','papel_teste'),catalog.paintPrice('wall','tijolo'),catalog.paintPrice('floor','taco')],[80,5,0]);
  const h=noHouses(),w=wallet(100),paint={type:'paint',surface:'wall',material:'papel_teste',x:6,y:6} as const;
  assert.throws(()=>act(h,'a',paint,w,catalog),/Compre a textura/);
  act(h,'a',{type:'buyPaint',surface:'wall',material:'papel_teste'},w,catalog);act(h,'a',paint,w,catalog);
  assert.equal(w.left(),20);assert.deepEqual(h.homes.a.walls,{'6,7':'papel_teste'});
  assert.throws(()=>act(noHouses(),'a',paint,w,houseCatalog()),/desconhecida/);
});
test('a game adds its own outside models; a new one waits for its art and is bought or built like the basic ones',()=>{
  const rules=houseRulesSchema.parse({models:{wall:[{id:'tijolo',name:'Tijolo'}],door:[{id:'vidro',name:'Com vidro',price:40},{id:'arco',name:'Arco grande'}]},
    materials:{'wall:tijolo':{item:'pedra',count:3}}}),catalog=houseCatalog(rules),h=noHouses(),w=wallet();
  assert.deepEqual(catalog.choices.door.map(c=>[c.id,c.name,!!c.needsArt]),[['simples','Simples',false],['arco','Arco grande',false],['vidro','Com vidro',true]]);
  assert.equal(modelFile('door','vidro'),'porta_vidro');
  act(h,'a',{type:'choose',part:'door',id:'vidro'},w,catalog);act(h,'b',{type:'choose',part:'door',id:'vidro'},w,catalog);
  act(h,'a',{type:'choose',part:'wall',id:'tijolo'},w,catalog);
  assert.equal(w.left(),960);assert.equal(w.material('pedra'),47);assert.equal(h.homes.a.wall,'tijolo');
  assert.throws(()=>act(h,'a',{type:'choose',part:'wall',id:'tijolo'},w,houseCatalog()),/desconhecida/);
  assert.throws(()=>houseRulesSchema.parse({models:{wall:[{id:'x',name:'X'},{id:'x',name:'Y'}]}}),/repetido/);
});
test('facade extras toggle on and off and keep the house valid',()=>{
  const h=noHouses(),w=wallet();
  actHouse(h,'a',{type:'extra',id:'chamine'},w);
  assert.deepEqual(h.homes.a.extras,['chamine']);
  actHouse(h,'a',{type:'extra',id:'toldo'},w);
  assert.deepEqual(h.homes.a.extras,['chamine','toldo']);
  actHouse(h,'a',{type:'extra',id:'chamine'},w);
  assert.deepEqual(h.homes.a.extras,['toldo']);
  assert.throws(()=>actHouse(h,'a',{type:'extra',id:'torre'},w),/desconhecida/);
  housesSchema.parse(h);
});
test('shop rarity: comum every day, medio some days, raro one day a week, lendario never unless always',()=>{
  assert.ok(houseOnSale('x','comum',undefined,1));
  assert.ok(houseOnSale('x',undefined,undefined,1));
  assert.ok(!houseOnSale('x','lendario',undefined,1));
  assert.ok(houseOnSale('x','lendario',true,1));
  const med=Array.from({length:10},(_,n)=>houseOnSale('mesa','medio',undefined,n+1));
  assert.ok(med.some(Boolean)&&med.some(v=>!v),'medio comes and goes');
  assert.equal(houseOnSale('mesa','medio',undefined,5),houseOnSale('mesa','medio',undefined,5),'same day, same answer');
  for(const week of [0,1,2]){
    const days=Array.from({length:7},(_,n)=>week*7+n+1),on=days.filter(d=>houseOnSale('sofa','raro',undefined,d));
    assert.equal(on.length,1,'raro once in week '+week);
  }
  houseRulesSchema.parse({items:[{id:'x',name:'X',w:1,h:1,place:'floor',rarity:'raro',always:true}]});
});
