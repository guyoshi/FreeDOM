/** P138 (multi-mapa) — linha de base, fase 1.
 *
 *  Mede o que o motor já faz com dois mapas e registra a lacuna que o multi-mapa fecha: o relógio
 *  já é **um só** para todos os mapas (dia e hora do jogo, e o save guarda um simulado por mapa),
 *  mas só o **mapa ativo** anda: o simulado do outro mapa fica parado no último turno, sem avanço
 *  em passos resumidos e sem catch-up na volta.
 *
 *  Quando o P138 existir (fases 2 e 3 de docs/MULTIMAP.md), o segundo teste vira o contrário: o
 *  mapa inativo anda e, ao voltar, o tempo é acertado. Nada aqui foi enfraquecido para passar. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../packages/core/game.ts';
import {rulesSchema} from '../packages/core/rules.ts';
import type {Project,Scene} from '../packages/core/model.ts';

/** Fome e energia caem por turno: é o "mundo vivo" que precisa continuar num mapa que ninguém olha. */
const rules=rulesSchema.parse({schemaVersion:1,
  attributes:[{id:'fome',max:1000,initial:1000,perTick:-2},{id:'energia',max:1000,initial:1000,perTick:-1}],
  objectTypes:[{id:'cama',label:'Cama',interactions:[{id:'dormir',label:'Dormir',work:1}]}],autonomy:[],
  needs:{energy:'energia',food:'fome',rest:{objectType:'cama',interaction:'dormir'}}});

const map=(id:string,entities:Scene['entities'],links?:Scene['links']):Scene=>
  ({id,width:8,height:5,tileSize:32,tiles:Array(40).fill('grass'),blocked:[],entities,links});
/** Dia de 24 h em 24 s: cada turno vale 0,3 h, então 3,33 turnos por hora de jogo. */
const project=():Project=>({schemaVersion:1,id:'duas-ilhas',title:'Duas ilhas',routine:{startHour:8,dayLengthMs:24000},
  scene:map('praia',[{id:'player',name:'Eu',x:0,y:0},{id:'ana',name:'Ana',x:3,y:2}],
    [{id:'to-vila',x:7,y:0,toScene:'vila',toX:1,toY:1}]),
  maps:[map('vila',[{id:'bia',name:'Bia',x:4,y:2}],[{id:'to-praia',x:0,y:4,toScene:'praia',toX:6,toY:0}])]});
const run=(g:Game,ticks:number)=>{for(let i=0;i<ticks;i++)g.tick();};

test('P138: o relógio é um só para todos os mapas, e o save guarda um simulado por mapa',()=>{
  const g=new Game(project(),rules);
  const h0=g.hour;
  run(g,20);
  const h1=g.hour;
  assert.ok(h1>h0,'a hora anda no mapa ativo');
  g.travelTo('vila');
  assert.equal(g.mapId,'vila');
  assert.equal(g.hour,h1,'viajar não zera nem troca o relógio');
  run(g,10);
  assert.ok(g.hour>h1,'o relógio segue o mesmo depois de viajar');
  const save=JSON.parse(JSON.stringify(g.save())) as {sims:Record<string,unknown>;mapId:string};
  assert.equal(save.mapId,'vila','o save guarda em que mapa o jogador está');
  assert.deepEqual(Object.keys(save.sims).sort(),['praia','vila'],'um simulado por mapa no save');
  const loaded=new Game(project(),rules,save as never);
  assert.equal(loaded.mapId,'vila');
  assert.ok(Math.abs(loaded.hour-g.hour)<1e-9,'salvar e recarregar guarda o relógio');
});

test('P138 fase 2: cada mapa guarda a hora em que o seu simulado andou, e o save leva isso',()=>{
  const g=new Game(project(),rules);
  assert.equal(g.lastTickOf('praia'),g.absHour,'o mapa inicial já nasce marcado: nada devido');
  assert.equal(g.lastTickOf('vila'),undefined,'a vila ainda não foi pisada');
  run(g,20);
  const praiaMark=g.lastTickOf('praia')!;
  assert.ok(g.absHour>praiaMark,'o mapa ativo segue o relógio');
  g.travelTo('vila');
  assert.equal(g.lastTickOf('vila'),g.absHour,'ao entrar, a vila entra marcada no mesmo relógio');
  run(g,30);
  assert.equal(g.lastTickOf('praia'),praiaMark,'a praia ficou para trás, marcada na hora em que parou');
  assert.ok(Math.abs(g.absHour-g.lastTickOf('vila')!)<3.34,'a vila é a que anda agora');
  /* Salvar e recarregar não perde as marcas: a distância entre marcas é o que um dia fará o catch-up. */
  const save=JSON.parse(JSON.stringify(g.save())) as {lastTicks?:Record<string,number>};
  assert.deepEqual(Object.keys(save.lastTicks??{}).sort(),['praia','vila']);
  const loaded=new Game(project(),rules,save as never);
  assert.equal(loaded.lastTickOf('praia'),praiaMark);
  assert.equal(loaded.lastTickOf('vila'),g.lastTickOf('vila'));
  /* Save antigo, sem marcas: abre igual e conta tudo como pisado agora (nada devido, nada atrasado). */
  const old={...save};delete old.lastTicks;
  const oldGame=new Game(project(),rules,old as never);
  assert.equal(oldGame.hour,g.hour);
  assert.equal(oldGame.mapId,'vila');
  assert.equal(oldGame.lastTickOf('praia'),oldGame.absHour,'save antigo abre sem dívida para o outrora inativo');
});

test('P138 fase 2: um objeto (e o jogador) existe em um mapa só, e viajar não duplica nada',()=>{
  const g=new Game(project(),rules);
  const ids=(m:string)=>{const sims=JSON.parse(JSON.stringify(g.save())).sims as Record<string,{world:{entities:{id:string}[]}}>;return sims[m]?sims[m].world.entities.map(e=>e.id):[];};
  run(g,20);
  assert.deepEqual(ids('praia').filter((id,i,a)=>a.indexOf(id)!==i),[],'sem id repetido na praia');
  assert.deepEqual(ids('vila'),[],'a vila intocada não tem entidade viva');
  g.travelTo('vila');
  run(g,20);
  assert.equal(ids('vila').includes('player'),true,'o jogador está na vila');
  assert.equal(ids('vila').includes('bia'),true,'a moradora da vila está lá');
  assert.equal(ids('vila').includes('ana'),false,'a moradora da praia não aparece na vila');
  assert.equal(ids('praia').includes('player'),false,'o jogador saiu da praia');
  assert.equal(ids('praia').includes('bia'),false,'a moradora da vila não aparece na praia');
  g.travelTo('praia');run(g,10);g.travelTo('vila');run(g,10);
  for(const m of ['praia','vila']){
    const list=ids(m);
    assert.deepEqual(list.filter((id,i,a)=>a.indexOf(id)!==i),[],'ida e volta não repete id em '+m);
  }
  assert.equal(ids('vila').filter(id=>id==='player').length,1,'o jogador continua um só');
});

test('P138 linha de base: o mapa inativo fica parado (a lacuna que o multi-mapa fecha)',()=>{
  const g=new Game(project(),rules);
  assert.equal(g.mapId,'praia');
  run(g,60);                                   // a praia (ativa) anda; a vila ninguém olha
  g.travelTo('vila');
  assert.equal(g.sim.tickNow,0,'o simulado da vila nunca andou enquanto o jogador estava na praia');
  run(g,60);
  assert.equal(g.sim.tickNow,60,'na vila ativa, o simulado anda normalmente');
  g.travelTo('praia');
  run(g,60);
  g.travelTo('vila');
  assert.equal(g.sim.tickNow,60,
    'de novo parada quando o jogador saiu: hoje não há avanço do mapa inativo nem catch-up na volta');
});
