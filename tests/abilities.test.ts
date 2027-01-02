import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {newTraining} from '../packages/core/training.ts';
import {pendingChoices,chooseAbility,abilityMods,chosenAbilities} from '../packages/core/abilities.ts';
import '../packages/core/game.ts'; // daily and game reference each other; game first, as in daily.test
import {DailyLife} from '../packages/core/daily.ts';

const trained=(points:number,practice:number)=>{
  const t=newTraining();t.spent.lenhador=points;t.done.lenhador=practice;return t;
};
test('level 2 offers the two branches, level 4 evolution or the other basic',()=>{
  const t=trained(250,20); // level 2
  let pending=pendingChoices(t).filter(p=>p.trade==='lenhador');
  assert.equal(pending.length,1);assert.equal(pending[0].level,2);
  assert.deepEqual(pending[0].options.map(o=>o.id),['trabalho-de-lenhador','trabalhador-nato']);
  assert.ok(chooseAbility(t,'lenhador',2,'trabalhador-nato'));
  assert.equal(abilityMods(t).queue,1);
  t.spent.lenhador=700;t.done.lenhador=150; // level 4
  pending=pendingChoices(t).filter(p=>p.trade==='lenhador');
  assert.equal(pending[0].level,4);
  // Evolution of the chosen branch, or the basic not chosen at level 2.
  assert.deepEqual(pending[0].options.map(o=>o.id),['fila-organizada','trabalho-de-lenhador']);
  assert.ok(chooseAbility(t,'lenhador',4,'trabalho-de-lenhador'));
  assert.deepEqual(chosenAbilities(t).map(a=>a.id),['trabalhador-nato','trabalho-de-lenhador']);
});
test('a confirmed choice is permanent, with no redistribution',()=>{
  const t=trained(700,150); // jumped straight to level 4: decides in order
  assert.equal(pendingChoices(t).find(p=>p.trade==='lenhador')!.level,2);
  assert.ok(!chooseAbility(t,'lenhador',4,'fila-organizada'),'level 4 waits for level 2');
  assert.ok(chooseAbility(t,'lenhador',2,'trabalho-de-lenhador'));
  assert.ok(!chooseAbility(t,'lenhador',2,'trabalhador-nato'),'never refills a decided level');
  assert.ok(chooseAbility(t,'lenhador',4,'lenhador-experiente'));
  assert.ok(!chooseAbility(t,'lenhador',4,'trabalhador-nato'));
  assert.equal(pendingChoices(t).filter(p=>p.trade==='lenhador').length,0);
});
test('old saves above level 2 get retroactive choices once',()=>{
  const t=trained(1000,300); // level 5, no abilities field at all
  assert.equal(t.abilities,undefined);
  assert.equal(pendingChoices(t).filter(p=>p.trade==='lenhador').length,1);
  chooseAbility(t,'lenhador',2,'trabalhador-nato');
  const again=JSON.parse(JSON.stringify(t));
  assert.equal(pendingChoices(again).find(p=>p.trade==='lenhador')!.level,4);
});
test('relationship points stay internal: sheet shows label and hearts only',()=>{
  const hud=readFileSync(new URL('../packages/runtime-phaser/game-hud.ts',import.meta.url),'utf8');
  // D7: a frase com o número (5 corações) é modelo no catálogo do motor; o HUD pede por chave.
  const strings=readFileSync(new URL('../packages/core/strings.ts',import.meta.url),'utf8');
  assert.match(hud,/tf\('hud\.relacao'/,'the sheet asks the catalogue for the hearts phrase');
  assert.match(strings,/'hud\.relacao':'[^']*de 5 corações'/);
  assert.doesNotMatch(hud,/friendPoints|points.*corações|corações.*points/);
});
test('routine places beyond the base radius are not chosen',()=>{
  const routine={wake:6,sleep:22,rain:'stay' as const,woken:'upset' as const,
    periods:[{from:6,activities:[{label:'No rio',at:['rio'],stay:5}]}]};
  const cell={x:2,y:2};
  const life=new DailyLife({places:{rio:{ground:'agua'}},routines:{a:routine},routineRange:10});
  const world={hour:9,day:1,weather:'clear',map:{width:80,height:20},occupied:new Set<string>(),
    collision:{passable:()=>true,canStep:()=>true},
    actors:[{id:'a',who:'a',cell,speed:2,free:true,ordered:false,base:{x:2,y:2}}],
    spots:()=>[{x:60,y:2}],bond:()=>'conhecido',
    move:(_id:string,to:{x:number;y:number})=>{cell.x=to.x;cell.y=to.y;return true;},
    face(){},sleeping(){},woke(){},cheer(){}} as never;
  for(let i=0;i<300;i++)life.tick(world);
  assert.ok(Math.max(Math.abs(cell.x-2),Math.abs(cell.y-2))<=10,'stays near base: '+cell.x+','+cell.y);
});
test('a routine place inside the radius is still chosen',()=>{
  const routine={wake:6,sleep:22,rain:'stay' as const,woken:'upset' as const,
    periods:[{from:6,activities:[{label:'No rio',at:['rio'],stay:5}]}]};
  const cell={x:2,y:2};
  const life=new DailyLife({places:{rio:{ground:'agua'}},routines:{a:routine},routineRange:10});
  const world={hour:9,day:1,weather:'clear',map:{width:80,height:20},occupied:new Set<string>(),
    collision:{passable:()=>true,canStep:()=>true},
    actors:[{id:'a',who:'a',cell,speed:2,free:true,ordered:false,base:{x:2,y:2}}],
    spots:()=>[{x:8,y:2}],bond:()=>'conhecido',
    move:(_id:string,to:{x:number;y:number})=>{cell.x=to.x;cell.y=to.y;return true;},
    face(){},sleeping(){},woke(){},cheer(){}} as never;
  for(let i=0;i<300;i++)life.tick(world);
  assert.ok(cell.x>=7,'went to the river inside the radius: '+cell.x);
});
