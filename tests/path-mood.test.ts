import {test} from 'node:test';
import assert from 'node:assert/strict';
import {stepMood} from '../packages/core/mood.ts';
import {newGame,ILHA_PACK} from './fixtures/island-game.ts';
import {Game} from '../packages/core/game.ts';
import {withTagRules} from '../packages/core/tags.ts';
import {newHouse,HOUSE_PATH} from '../packages/core/houses.ts';

const PNG='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const routine={wake:6,sleep:22,rain:'home' as const,woken:'sleepy' as const,periods:[{from:6,activities:[{label:'Passeando',at:[],stay:5}]}]};

test('a paved path from the door lifts the mood, positive only',()=>{
  const base={day:1,hour:9,asleep:false,free:true,talent:false,wet:false,storm:false,sheltered:true,byFire:false,rain:-50};
  const paved=stepMood({}, {...base,path:25});
  assert.equal(paved.shift,25);assert.ok(paved.causes.includes('path'));
  const bare=stepMood({}, {...base,path:0});
  assert.equal(bare.shift,0);assert.ok(!bare.causes.includes('path'));
});

/** Uma casa com dono e, quando pedido, um caminho de 6 células saindo da porta. */
function village(paved:boolean){
  const w=newGame('blank','Caminho',48,32),p=w.project;
  p.scene.entities=[{id:'player',name:'Jogador',x:0,y:30},{id:'a',name:'Ana',x:6,y:6,model:'ana'}];
  p.scene.objects=[{id:'banco-1',type:'tag-banco',x:10,y:6}];
  p.characters=[{id:'ana',name:'Ana',speed:4,scale:1,profile:{about:'Gosta da casa.',traits:['Caseira'],favorite:'maca',liked:[],disliked:'maca'}}] as never;
  p.settings={...p.settings,control:'none'} as typeof p.settings;
  p.routine={startHour:9,dayLengthMs:24*60000};
  p.daily={places:{},routines:{ana:routine}} as never;
  p.economy={currencies:[{id:'coins',name:'Moedas',icon:'🪙',initial:100}],
    items:[{id:'maca',name:'Maçã',icon:'🍎',category:'other'}],
    inventory:{slots:15,start:{}},warehouse:{slots:50,start:{}},
    buildings:[{id:'casa',name:'Casa',icon:'🏠',category:'casas',w:6,h:5,cost:[],hours:1,builders:1,pack:'ilha',prop:ILHA_PACK.props[0].id,house:true}]} as never;
  const rules=withTagRules({schemaVersion:1,
    attributes:[{id:'energy',max:100000,initial:100000,perTick:-1},{id:'food',max:100000,initial:100000,perTick:-1}],
    objectTypes:[{id:'tag-banco',label:'Banco',interactions:[{id:'descansar',label:'Descansar',work:1,requires:[],gives:[],effects:[],cooldown:0}]}],
    autonomy:[],needs:{energy:'energy',food:'food',rest:{objectType:'tag-banco',interaction:'descansar',beds:{'tag-banco':-150}}}});
  const house={x:2,y:2},door={x:house.x+HOUSE_PATH[0].x,y:house.y+HOUSE_PATH[0].y};
  if(paved){
    const cells=Array<string>(p.scene.width*p.scene.height).fill('');
    for(let i=0;i<6;i++)cells[door.y*p.scene.width+door.x+i]='ilha:caminho';
    p.scene.overlays=cells;
  }
  const first=new Game(p,rules),save=first.save();
  save.builds=[...(save.builds??[]),{id:'casa-1',building:'casa',mapId:p.scene.id,x:house.x,y:house.y,progress:1,total:1,paid:true,done:true}];
  save.houses={unlocked:[],stock:{},homes:{'casa-1':{...newHouse(),owner:'a'}}};
  return new Game(p,rules,save);
}

test('the resident of a house with a paved path from the door is in a better mood',()=>{
  const bare=village(false),paved=village(true);
  for(let i=0;i<8;i++){bare.tick();paved.tick();}
  assert.ok(!bare.sim.condition('a')!.why.includes('path'),'sem caminho, nenhuma causa de caminho');
  assert.ok(paved.sim.condition('a')!.why.includes('path'),'o caminho calçado aparece nas causas do humor');
  assert.equal(paved.sim.condition('a')!.mood-bare.sim.condition('a')!.mood,.025,'+25 de humor (0 a 1 na leitura)');
});

test('one loose slab by the door is not a paved path',()=>{
  const w=newGame('blank','Caminho',48,32),p=w.project;
  p.scene.entities=[{id:'player',name:'Jogador',x:0,y:30},{id:'a',name:'Ana',x:6,y:6,model:'ana'}];
  p.scene.objects=[{id:'banco-1',type:'tag-banco',x:10,y:6}];
  p.characters=[{id:'ana',name:'Ana',speed:4,scale:1,profile:{about:'Gosta da casa.',traits:['Caseira'],favorite:'maca',liked:[],disliked:'maca'}}] as never;
  p.settings={...p.settings,control:'none'} as typeof p.settings;
  p.routine={startHour:9,dayLengthMs:24*60000};
  p.daily={places:{},routines:{ana:routine}} as never;
  p.economy={currencies:[{id:'coins',name:'Moedas',icon:'🪙',initial:100}],
    items:[{id:'maca',name:'Maçã',icon:'🍎',category:'other'}],
    inventory:{slots:15,start:{}},warehouse:{slots:50,start:{}},
    buildings:[{id:'casa',name:'Casa',icon:'🏠',category:'casas',w:6,h:5,cost:[],hours:1,builders:1,pack:'ilha',prop:ILHA_PACK.props[0].id,house:true}]} as never;
  const rules=withTagRules({schemaVersion:1,
    attributes:[{id:'energy',max:100000,initial:100000,perTick:-1},{id:'food',max:100000,initial:100000,perTick:-1}],
    objectTypes:[{id:'tag-banco',label:'Banco',interactions:[{id:'descansar',label:'Descansar',work:1,requires:[],gives:[],effects:[],cooldown:0}]}],
    autonomy:[],needs:{energy:'energy',food:'food',rest:{objectType:'tag-banco',interaction:'descansar',beds:{'tag-banco':-150}}}});
  const house={x:2,y:2},door={x:house.x+HOUSE_PATH[0].x,y:house.y+HOUSE_PATH[0].y};
  const cells=Array<string>(p.scene.width*p.scene.height).fill('');
  cells[door.y*p.scene.width+door.x]='ilha:caminho';
  p.scene.overlays=cells;
  const first=new Game(p,rules),save=first.save();
  save.builds=[...(save.builds??[]),{id:'casa-1',building:'casa',mapId:p.scene.id,x:house.x,y:house.y,progress:1,total:1,paid:true,done:true}];
  save.houses={unlocked:[],stock:{},homes:{'casa-1':{...newHouse(),owner:'a'}}};
  const g=new Game(p,rules,save);
  for(let i=0;i<8;i++)g.tick();
  assert.ok(!g.sim.condition('a')!.why.includes('path'),'uma laje sozinha não é caminho');
});
