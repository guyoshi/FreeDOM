import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame} from './fixtures/island-game.ts';
import {Game} from '../packages/core/game.ts';
import {newStore,economySchema} from '../packages/core/storage.ts';
import {defaultPlayerPrefs,loadPlayerPrefs} from '../packages/core/player-prefs.ts';
import {
  autosaveAllowed,bottleLabel,bottleNext,devItems,devMoney,encounterOptions,
  liveOverrides,overrideHoursLeft,parsePartida,patchOverrides,
  resolveEncounterPair,ticksForHours,
} from '../packages/core/dev-mode.ts';
import {readFileSync} from 'node:fs';

const economy=economySchema.parse({
  currencies:[
    {id:'coins',name:'Moedas',icon:'🪙',initial:500},
    {id:'shells',name:'Conchas',icon:'🐚',initial:40}],
  items:[{id:'maca',name:'Maçã',icon:'🍎',category:'other'}],
  inventory:{slots:9},warehouse:{slots:9}});

function make(){
  const w=newGame('blank','DEV',16,10);
  w.project.economy=economy as never;
  w.project.settings={...w.project.settings,control:'none',
    sky:{dayNight:true,weather:{periodHours:12,
      day:{rain:0,storm:0},night:{rain:0,storm:0},wind:{}}}} as typeof w.project.settings;
  w.project.routine={startHour:10,dayLengthMs:24*60000};
  return {w,g:new Game(w.project,w.rules)};
}

test('new game starts 0 money and 0 shells, whatever initial says',()=>{
  const store=newStore(economy);
  assert.equal(store.money.coins,0);
  assert.equal(store.money.shells,0);
  const {g}=make();
  assert.equal(g.store!.money.coins,0);
  assert.equal(g.store!.money.shells,0);
});

test('an old save keeps its money and shells',()=>{
  const {w,g}=make();
  g.devMoney('coins','set',777);
  g.devMoney('shells','set',33);
  const again=new Game(w.project,w.rules,JSON.parse(JSON.stringify(g.save())));
  assert.equal(again.store!.money.coins,777);
  assert.equal(again.store!.money.shells,33);
});

test('DEV money adds and sets, clamped at zero',()=>{
  const {g}=make();
  assert.equal(g.devMoney('coins','add',250),250);
  assert.equal(g.devMoney('coins','add',-999),0);
  assert.equal(g.devMoney('shells','set',12),12);
  assert.throws(()=>g.devMoney('nada','set',1),/desconhecida/);
  const money={coins:5};assert.equal(devMoney(money,'coins','add',3),8);assert.equal(money.coins,8);
});

test('DEV gives items and registers the collection',()=>{
  const {g}=make();
  assert.equal(g.devGiveItem('maca',3),3);
  assert.equal(g.store!.inventory.maca,3);
  assert.equal(g.devGiveItem('maca',-3),0);
  assert.equal(g.store!.inventory.maca,undefined);
  const counts={maca:2};assert.equal(devItems(counts,'maca',-5),0);assert.deepEqual(counts,{});
  assert.throws(()=>g.devGiveItem('nada',1),/desconhecido/);
});

test('Modo DEV preference: off by default, outside the save, reset turns it off',()=>{
  assert.equal(defaultPlayerPrefs().devMode,false);
  const storage={getItem:(key:string)=>key==='freedom:player:v1'
    ?JSON.stringify({devMode:true}):null};
  assert.equal(loadPlayerPrefs(storage as never).devMode,true);
  const bad={getItem:()=>'{"devMode":"sim"}'};
  assert.equal(loadPlayerPrefs(bad as never).devMode,false);
});

test('autosave pauses in DEV unless explicitly allowed',()=>{
  assert.equal(autosaveAllowed(false,false),true);
  assert.equal(autosaveAllowed(true,false),false);
  assert.equal(autosaveAllowed(true,true),true);
});

test('overrides share one duration and expire together',()=>{
  const start=patchOverrides({}, {sky:'rain'}, 100, 2);
  assert.equal(start.expiresAbsHour,102);
  const more=patchOverrides(start,{heat:true},100.5);
  assert.equal(more.expiresAbsHour,102,'one shared expiry');
  assert.equal(liveOverrides(more,4,5.9).sky,'rain');
  assert.deepEqual(liveOverrides(more,4,6),{});
  assert.equal(overrideHoursLeft(more,4,5),1);
  const forever=patchOverrides({}, {moon:true}, 0, null);
  assert.equal(liveOverrides(forever,9999,0).moon,true);
  const cleared=patchOverrides(more,{sky:undefined},100);
  assert.equal(cleared.sky,undefined);
  assert.equal(cleared.heat,true);
});

test('overrides drive the central getters',()=>{
  const {g}=make();
  g.devSetHour(22);
  g.devSetOverrides({sky:'storm',heat:true,tide:0,moon:true,
    meteors:true,rainbow:true,wind:2},null);
  assert.equal(g.weather,'storm');
  assert.equal(g.heatwave,true);
  assert.equal(g.tide,0);
  assert.equal(g.fullMoon,true);
  assert.equal(g.meteorShower,true);
  assert.equal(g.devRainbow,true);
  assert.equal(g.windAt(0,0)!.speed>0,true);
  g.devSetOverrides({sky:'cloudy'},undefined);
  assert.equal(g.weather,'clear');
  assert.equal(g.cloudy,true);
  g.devClearOverrides();
  assert.equal(g.devRainbow,undefined);
  assert.equal(g.heatwave,false);
});

test('falling stars only at night, DEV override included',()=>{
  const {g}=make();
  g.devSetOverrides({meteors:true},null);
  g.devSetHour(12);
  assert.equal(g.meteorShower,false,'no shower at noon, even forced');
  g.devSetHour(18);
  assert.equal(g.meteorShower,false,'not before dusk either');
  g.devSetHour(22);
  assert.equal(g.meteorShower,true,'the forced shower waits for the night');
  g.devSetHour(3);
  assert.equal(g.meteorShower,true,'still night before dawn');
  g.devSetHour(8);
  assert.equal(g.meteorShower,false,'gone by morning');
});

test('fog preview lifts the fog without opening it for real',()=>{
  const {w,g}=make();
  void w;
  const before=g.fogClosed().length;
  g.devSetOverrides({fogPreview:true},null);
  assert.equal(g.fogClosed().length,0);
  g.devClearOverrides();
  assert.equal(g.fogClosed().length,before,'real fog state untouched');
});

test('frozen clock stops the hour, not the residents',()=>{
  const {g}=make();
  const hour=g.hour;
  g.devFreezeClock(true);
  for(let i=0;i<50;i++)g.tick();
  assert.equal(g.hour,hour);
  g.devFreezeClock(false);
  for(let i=0;i<50;i++)g.tick();
  assert.notEqual(g.hour,hour);
});

test('time presets and simulated advance math',()=>{
  assert.equal(ticksForHours(1,24*60000,300),200);
  assert.equal(ticksForHours(24,24*60000,300),4800);
  const {g}=make();
  g.devSetHour(6);
  assert.equal(g.hour,6);
  g.devSetHour(0);
  assert.equal(g.hour,0);
});

test('restore snapshot: save, change, rebuild returns the old state',()=>{
  const {w,g}=make();
  g.devMoney('coins','set',10);
  const snapshot=JSON.stringify(g.save());
  g.devMoney('coins','set',9999);
  g.devGiveItem('maca',5);
  const restored=new Game(w.project,w.rules,parsePartida(snapshot) as never);
  assert.equal(restored.store!.money.coins,10);
  assert.equal(restored.store!.inventory.maca,undefined);
});

test('import validation refuses junk before touching the partida',()=>{
  assert.throws(()=>parsePartida('não é json'),/não é JSON/);
  assert.throws(()=>parsePartida('{"schemaVersion":2}'),/não parece/);
  assert.throws(()=>parsePartida('[]'),/objeto/);
  const {g}=make();
  const ok=parsePartida(JSON.stringify(g.save()));
  assert.equal(ok.schemaVersion,1);
});

test('encontro: dois moradores distintos, nunca o mesmo nos dois lados',()=>{
  assert.deepEqual(resolveEncounterPair(['ana','bruno','cida'],'',''),
    {a:'ana',b:'bruno',ready:true});
  assert.deepEqual(resolveEncounterPair(['ana','bruno'],'bruno','ana'),
    {a:'bruno',b:'ana',ready:true});
  // mesmo morador nos dois lados cai para outro, nunca encontro consigo
  assert.deepEqual(resolveEncounterPair(['ana','bruno'],'ana','ana'),
    {a:'ana',b:'bruno',ready:true});
  // escolha velha (morador que saiu) resolve para quem existe
  assert.deepEqual(resolveEncounterPair(['ana','bruno'],'fantasma','bruno'),
    {a:'ana',b:'bruno',ready:true});
  // menos de 2 moradores: não está pronto, botão fica desabilitado
  assert.equal(resolveEncounterPair(['ana'],'ana','').ready,false);
  assert.equal(resolveEncounterPair([],'','').ready,false);
  const people=[{id:'ana'},{id:'bruno'},{id:'cida'}];
  assert.deepEqual(encounterOptions(people,'ana').map(p=>p.id),['bruno','cida']);
  assert.deepEqual(encounterOptions(people,'bruno').map(p=>p.id),['ana','cida']);
});

test('garrafa: acesa aguardando, colocada no sucesso, normal no erro',()=>{
  assert.equal(bottleLabel('idle'),'Garrafa na praia');
  assert.equal(bottleNext('idle','ask'),'awaiting');
  assert.equal(bottleLabel('awaiting'),'Garrafa na praia');
  assert.equal(bottleNext('awaiting','confirmed'),'placed');
  assert.equal(bottleLabel('placed'),'Garrafa colocada ✓');
  assert.equal(bottleNext('awaiting','error'),'idle');
  // cancelar volta ao que o botão mostrava antes de pedir
  assert.equal(bottleNext('awaiting','cancelled','placed'),'placed');
  assert.equal(bottleNext('awaiting','cancelled','idle'),'idle');
  // pedir de novo depois de colocada volta a aguardar confirmação
  assert.equal(bottleNext('placed','ask'),'awaiting');
  // evento fora de hora não muda o estado
  assert.equal(bottleNext('idle','confirmed'),'idle');
  assert.equal(bottleNext('placed','error'),'placed');
});

test('painel DEV: rolagem preservada, encontro visível, campos com cor fixa',()=>{
  const panel=readFileSync(new URL('../packages/runtime-phaser/dev-panel.ts',import.meta.url),'utf8');
  const css=readFileSync(new URL('../packages/runtime-phaser/dev-panel.css',import.meta.url),'utf8');
  // redesenho captura e restaura a rolagem do corpo e das listas internas
  assert.match(panel,/scrolls\.set\(key,\[node\.scrollTop,node\.scrollLeft\]\)/);
  assert.match(panel,/node\.scrollTop=saved\[0\]/);
  assert.match(panel,/\.gh-dev-body,\.gh-dev-list,\.gh-dev-log/);
  // encontro escolhe na própria seção, sem depender da aba Moradores
  assert.match(panel,/'Morador 1'/);assert.match(panel,/'Morador 2'/);
  assert.match(panel,/encounterOptions\(v\.residents/);
  assert.match(panel,/go\.disabled=!pair\.ready/);
  assert.doesNotMatch(panel,/escolhidos na aba Moradores/);
  // garrafa acende aguardando e o sucesso volta como status do rodapé
  assert.match(panel,/bottle==='awaiting'/);
  assert.match(panel,/onDone:\(\)=>\{bottle=bottleNext\(bottle,'confirmed'\)/);
  // seletor, número e busca fixam texto escuro em fundo claro
  for(const field of ['gh-dev-select','gh-dev-num','gh-dev-search'])
    assert.match(css,new RegExp('\\.'+field+'\\{color:var\\(--gk-ink'));
  assert.match(css,/\.gh-dev-select option\{color:#2b2250;background:#fff\}/);
});
