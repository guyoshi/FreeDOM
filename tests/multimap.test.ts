/** P138 (multi-mapa) — a prova de ponta a ponta, das três fases de docs/MULTIMAP.md.
 *
 *  Fixture A/B: duas ilhas, a **praia** (A) e a **vila** (B), um morador em cada, uma bancada na
 *  vila que precisa de madeira e devolve tábua, fome e energia caindo por turno, dia de 24 h em
 *  24 s. O que se mede:
 *   - fase 1 (linha de base): o relógio é um só e o save guarda um simulado por mapa;
 *   - fase 2: cada mapa marca a hora em que o seu simulado andou, e o save leva isso;
 *   - fase 3: o mapa que ninguém olha **anda** — mesmo turno a turno, mesma fome, trabalho rendendo
 *     com recurso e parando sem ele —, com custo limitado por turno e acerto do tempo na volta.
 *  Nenhum teste aqui foi enfraquecido para passar: os números são os medidos. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../packages/core/game.ts';
import {rulesSchema} from '../packages/core/rules.ts';
import type {Project,Scene} from '../packages/core/model.ts';

/** Fome e energia caem por turno: é o "mundo vivo" que precisa continuar num mapa que ninguém olha. */
const rules=rulesSchema.parse({schemaVersion:1,
  attributes:[{id:'fome',max:1000,initial:1000,perTick:-2},{id:'energia',max:1000,initial:1000,perTick:-1}],
  objectTypes:[
    {id:'cama',label:'Cama',interactions:[{id:'dormir',label:'Dormir',work:1}]},
    {id:'bancada',label:'Bancada',interactions:[{id:'lixar',label:'Lixar',work:10,givesTo:'agent',effects:[],cooldown:0,
      requires:[{item:'madeira',count:1}],gives:[{item:'tabua',count:1}]}]}],
  autonomy:[],
  needs:{energy:'energia',food:'fome',rest:{objectType:'cama',interaction:'dormir'}}});

const map=(id:string,entities:Scene['entities'],links?:Scene['links'],objects?:Scene['objects']):Scene=>
  ({id,width:8,height:5,tileSize:32,tiles:Array(40).fill('grass'),blocked:[],entities,links,objects});
/** Dia de 24 h em 24 s: cada turno vale 0,3 h, então 3,33 turnos por hora de jogo. */
const project=():Project=>({schemaVersion:1,id:'duas-ilhas',title:'Duas ilhas',routine:{startHour:8,dayLengthMs:24000},
  economy:{currencies:[{id:'coins',name:'Moedas',icon:'🪙',initial:0}],
    items:[{id:'madeira',name:'Madeira',icon:'🪵',category:'material'},{id:'tabua',name:'Tábua',icon:'🪵',category:'material'}],
    inventory:{slots:10},warehouse:{slots:10}},
  scene:map('praia',[{id:'player',name:'Eu',x:0,y:0},{id:'ana',name:'Ana',x:3,y:2}],
    [{id:'to-vila',x:7,y:0,toScene:'vila',toX:1,toY:1}]),
  maps:[map('vila',[{id:'bia',name:'Bia',x:4,y:2}],[{id:'to-praia',x:0,y:4,toScene:'praia',toX:6,toY:0}],
    [{id:'bancada-1',type:'bancada',x:1,y:1}])]});
const run=(g:Game,ticks:number)=>{for(let i=0;i<ticks;i++)g.tick();};
/** Fome de quem está no mapa, olhando ou não. */
const fome=(g:Game,mapId:string,id:string)=>g.simOf(mapId)!.agentsView[id].attributes.fome;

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
  assert.ok(g.lastTickOf('praia')!>praiaMark,'a praia, agora sem ninguém, continua marcando cada turno que anda');
  assert.ok(Math.abs(g.absHour-g.lastTickOf('vila')!)<3.34,'a vila é a que anda agora');
  /* Salvar e recarregar não perde as marcas: a distância entre marcas é o que faz o catch-up. */
  const praiaBeforeSave=g.lastTickOf('praia')!;
  const save=JSON.parse(JSON.stringify(g.save())) as {lastTicks?:Record<string,number>};
  assert.deepEqual(Object.keys(save.lastTicks??{}).sort(),['praia','vila']);
  const loaded=new Game(project(),rules,save as never);
  assert.equal(loaded.lastTickOf('praia'),praiaBeforeSave);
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

test('P138 fase 3: o mapa que ninguém olha continua andando, turno por turno',()=>{
  const g=new Game(project(),rules);
  g.travelTo('vila');                          // a vila existe a partir daqui (antes disso, nada a andar)
  assert.equal(g.sim.tickNow,0,'a vila nasce no turno 0');
  run(g,10);
  const vistos=g.sim.tickNow;
  assert.equal(vistos,10,'olhando a vila, ela anda 1 por turno');
  g.travelTo('praia');
  run(g,60);
  assert.equal(g.simOf('vila')!.tickNow,vistos+60,'sem ninguém olhar, a vila andou os mesmos 60 turnos');
  g.travelTo('vila');
  assert.equal(g.sim.tickNow,vistos+60,'e ao voltar o simulado está lá, no turno em que ficou');
});

test('P138 fase 3: o mapa inativo envelhece igual ao ativo (fome e energia), sem sobra nem falta',()=>{
  const g=new Game(project(),rules);
  g.travelTo('vila');run(g,5);g.travelTo('praia');
  const ana0=fome(g,'praia','ana'),bia0=fome(g,'vila','bia');
  run(g,60);
  const ana=ana0-fome(g,'praia','ana'),bia=bia0-fome(g,'vila','bia');
  assert.ok(ana>0,'olhando a praia, a Ana fica com fome');
  assert.equal(bia,ana,'a Bia, na vila sem ninguém, fica com a mesma fome — turno por turno');
  /* E o que passa disso: o mapa inativo não anda mais rápido do que o relógio. */
  const antes=g.simOf('vila')!.tickNow;run(g,30);
  assert.equal(g.simOf('vila')!.tickNow,antes+30,'30 turnos de jogo, 30 turnos da vila');
});

test('P138 fase 3: trabalho rende no mapa inativo, e não inventa nada quando falta recurso',()=>{
  /* Com madeira: a Bia lixa na bancada enquanto o jogador está na praia. */
  const com=new Game(project(),rules);
  com.travelTo('vila');
  com.sim.changeItem('bia','madeira',2);
  for(let i=0;i<2;i++)com.sim.order({kind:'interact',agentId:'bia',objectId:'bancada-1',interaction:'lixar',priority:50});
  com.travelTo('praia');
  run(com,420);
  const bia=com.simOf('vila')!.agentsView['bia'];
  assert.equal(bia.inventory['tabua'],2,'duas tábuas, feitas com a vila fora da tela');
  assert.equal(bia.inventory['madeira']??0,0,'a madeira foi consumida, não copiada');
  /* Sem madeira: a bancada não produz nada, e a ordem fecha por falta de material. */
  const sem=new Game(project(),rules);
  sem.travelTo('vila');
  sem.sim.order({kind:'interact',agentId:'bia',objectId:'bancada-1',interaction:'lixar',priority:50});
  sem.travelTo('praia');
  run(sem,240);
  const semBia=sem.simOf('vila')!.agentsView['bia'];
  assert.equal(semBia.inventory['tabua']??0,0,'sem madeira não sai tábua nenhuma');
  assert.equal(sem.simOf('vila')!.ordersView.filter(o=>o.status==='active'||o.status==='queued').length,0,
    'a ordem não fica presa: fecha por falta de material');
});

test('P138 fase 5: a inspeção mostra todos os mapas, com estado, turno e dívida — e olhar não constrói nada',()=>{
  const g=new Game(project(),rules);
  g.travelTo('vila');run(g,10);g.travelTo('praia');run(g,20);
  const maps=g.inspectState().maps;
  assert.deepEqual(maps.map(m=>m.id),['praia','vila'],'todos os mapas, na ordem do projeto');
  const [praia,vila]=maps;
  assert.equal(praia.state,'active','o mapa na tela é o ativo');
  assert.equal(vila.state,'idle','o outro está vivo, sem ninguém');
  assert.ok(vila.tick!>0,'o mapa inativo mostra em que turno está');
  assert.ok(vila.behind<=1,'com um mapa inativo só, nada fica devendo');
  assert.equal(vila.objects,1,'a bancada da vila entra na contagem de objetos');
  assert.equal(vila.people,1,'a Bia entra na contagem de gente');
  assert.equal(praia.people,2,'o jogador e a Ana, na praia');
  assert.equal(praia.behind,0,'quem está na tela não deve nada ao relógio');
  /* Um mapa nunca pisado aparece como tal — e olhar para ele não o constrói. */
  const novo=new Game(project(),rules);
  const antes=novo.inspectState().maps.find(m=>m.id==='vila')!;
  assert.equal(antes.state,'unvisited');
  assert.equal(antes.tick,null);
  assert.equal(novo.simOf('vila'),undefined,'olhar não constrói o mapa');
});

test('P138 fase 3: o custo por turno tem teto — mais mapas, mais trabalho, nunca sem limite',()=>{
  /** N mapas totais (o primeiro é o do jogador), um morador em cada, todos já pisados. */
  const many=(n:number)=>{
    const base=project();
    const maps=[...Array(n-1)].map((_,i)=>map('m'+i,[{id:'b'+i,name:'B'+i,x:2,y:2}],[{id:'to-praia',x:0,y:4,toScene:'praia',toX:6,toY:0}]));
    const scene={...base.scene,links:[{id:'to-m0',x:7,y:0,toScene:'m0',toX:1,toY:1}]};
    const g=new Game({...base,scene,maps},rules);
    for(const m of maps)g.travelTo(m.id);
    g.travelTo('praia');
    return g;
  };
  const time=(n:number,ticks:number)=>{
    const g=many(n);const t0=performance.now();run(g,ticks);return {ms:(performance.now()-t0)/ticks,g};
  };
  /* Medido, não prometido: o custo de um turno cresce com o trabalho efectivo (mapas que andam),
     fica limitado a 8 mapas inativos por turno, e não explode com o número de mapas. */
  const um=time(2,300),oito=time(9,300),doze=time(13,300);
  assert.ok(oito.ms<Math.max(1,um.ms*30),`8 mapas inativos: ${(oito.ms).toFixed(3)} ms/turno`);
  assert.ok(doze.ms<Math.max(1,um.ms*30),`12 mapas inativos: ${(doze.ms).toFixed(3)} ms/turno`);
  /* Com 12 mapas (4 a mais que o teto de 8), quem ficou de fora deve turnos e paga ao ser visitado. */
  const g=doze.g;
  const atraso=g.simOf('m11')!.tickNow;
  assert.ok(atraso<300,'com 12 mapas inativos, nem todos andam todos os turnos');
  g.travelTo('m11');run(g,60);
  assert.ok(g.sim.tickNow>atraso+60,'ao chegar, o mapa paga o que devia, alguns turnos por turno');
  console.log(`P138 custo por turno (300 turnos): 2 mapas ${um.ms.toFixed(3)} ms, 9 mapas ${oito.ms.toFixed(3)} ms, 13 mapas ${doze.ms.toFixed(3)} ms; m11 devia ${300-atraso} turnos e pagou em 60`);
});
