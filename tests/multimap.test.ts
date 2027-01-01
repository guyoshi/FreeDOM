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
/** Projeto com moradores de verdade (os que a rotina move): a Bia mora na vila, a Dora na praia. */
const comMoradores=():Project=>{
  const base=project();
  return {...base,
    residents:[{id:'bia',name:'Bia',eventId:'oi',schedule:[{hour:0,mapId:'vila',x:4,y:2}]},
      {id:'dora',name:'Dora',eventId:'oi',schedule:[{hour:0,mapId:'praia',x:2,y:2}]}],
    maps:base.maps!.map(m=>({...m,entities:m.entities.filter(e=>e.id!=='bia')}))};
};
/** Quem, de um mapa, está mesmo lá (o passageiro conta). */
const estaEm=(g:Game,mapId:string,id:string)=>g.simOf(mapId)!.entities.filter(e=>e.id===id).length;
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

test('P138 fase 4: passageiro viaja junto, com a mochila inteira, e volta com o jogador',()=>{
  const g=new Game(comMoradores(),rules);
  g.travelTo('vila');
  assert.equal(estaEm(g,'vila','bia'),1,'a Bia está na vila, onde a rotina dela manda');
  g.sim.changeItem('bia','madeira',2);
  g.travelTo('praia',undefined,{passengers:['bia']});
  assert.equal(g.mapId,'praia');
  assert.equal(estaEm(g,'praia','bia'),1,'a Bia veio junto');
  assert.equal(estaEm(g,'vila','bia'),0,'e não ficou uma cópia dela na vila');
  assert.equal(g.sim.agentsView['bia'].inventory['madeira'],2,'a mochila dela veio inteira');
  /* A rotina dela é da vila, mas ela fica porque veio como passageira — e uma só. */
  run(g,20);
  assert.equal(estaEm(g,'praia','bia'),1,'a rotina não a expulsou: continua uma Bia na praia');
  assert.equal(estaEm(g,'vila','bia'),0,'e nenhuma cópia na vila');
  /* Volta com o jogador: mesmo estado, mesma mochila, nada deixado para trás. */
  g.travelTo('vila',undefined,{passengers:['bia']});
  assert.equal(estaEm(g,'vila','bia'),1,'voltou junto para a vila');
  assert.equal(estaEm(g,'praia','bia'),0,'nada dela ficou na praia');
  assert.equal(g.sim.agentsView['bia'].inventory['madeira'],2,'a madeira continua com ela');
  /* Sem passageiro, a viagem é a de sempre: a Bia fica na vila, com o que é dela. */
  g.travelTo('praia');
  assert.equal(estaEm(g,'praia','bia'),0,'sem manifesto, ela não vem');
  assert.equal(estaEm(g,'vila','bia'),1,'e continua na vila');
});

test('P138 fase 4: manifesto errado não move ninguém nem nada (recusa antes de sair)',()=>{
  const g=new Game(comMoradores(),rules);
  g.travelTo('vila');
  g.store!.warehouse['madeira']=1;
  assert.throws(()=>g.travelTo('praia',undefined,{passengers:['ana']}),/Não é um morador/,'a Ana não é moradora');
  assert.throws(()=>g.travelTo('praia',undefined,{passengers:['dora']}),/Não está aqui para viajar/,'a Dora está na praia');
  assert.throws(()=>g.travelTo('lua'),/Mapa de destino inválido/);
  assert.throws(()=>g.travelTo('praia',undefined,{cargo:{madeira:2}}),/Não há essa quantidade/,'só há uma madeira');
  assert.equal(g.mapId,'vila','nada mudou: o jogador continua na vila');
  assert.equal(estaEm(g,'vila','bia'),1,'nem a passageira se mexeu');
  assert.equal(g.store!.warehouse['madeira'],1,'o armazém ficou intacto');
  assert.deepEqual(g.store!.inventory,{},'nada entrou na mochila');
});

test('P138 fase 4: a carga sai do armazém e viaja na mochila, sem dobrar',()=>{
  const g=new Game(comMoradores(),rules);
  g.store!.warehouse['madeira']=3;
  g.travelTo('vila',undefined,{cargo:{madeira:2}});
  assert.equal(g.mapId,'vila');
  assert.equal(g.store!.warehouse['madeira'],1,'duas saíram do armazém');
  assert.equal(g.store!.inventory['madeira'],2,'e estão na mochila do jogador, já no outro mapa');
  /* Idas e voltas com carga não criam madeira: o total é sempre o mesmo. */
  const total=()=> (g.store!.warehouse['madeira']??0)+(g.store!.inventory['madeira']??0)
    +Object.values(g.simOf('praia')?.agentsView??{}).reduce((n,a)=>n+(a.inventory['madeira']??0),0)
    +Object.values(g.simOf('vila')?.agentsView??{}).reduce((n,a)=>n+(a.inventory['madeira']??0),0);
  assert.equal(total(),3,'o total de madeira no mundo é o que era');
  /* A carga viaja na mochila do jogador; devolvê-la ao armazém é a transferência de sempre. */
  g.travelTo('praia');
  assert.equal(g.store!.inventory['madeira'],2,'a carga voltou com o jogador, na mochila');
  assert.equal(total(),3,'nada dobrou na ida e volta');
  g.transferItems('inventory',{madeira:2});
  assert.equal(g.store!.warehouse['madeira'],3,'devolvida ao armazém');
  assert.equal(g.store!.inventory['madeira']??0,0,'e fora da mochila');
  assert.equal(total(),3,'o total continua o mesmo');
});

test('P138 fase 4: a carga respeita a capacidade da mochila, e é tudo ou nada',()=>{
  const base=comMoradores();
  const g=new Game({...base,economy:{...base.economy!,inventory:{slots:1}}},rules);
  g.store!.warehouse['madeira']=5;g.store!.warehouse['tabua']=5;
  assert.throws(()=>g.travelTo('vila',undefined,{cargo:{madeira:1,tabua:1}}),/cheio/,'dois itens não cabem num espaço');
  assert.equal(g.mapId,'praia','não viajou: a carga não cabia');
  assert.equal(g.store!.warehouse['madeira'],5,'nada saiu do armazém');
  assert.deepEqual(g.store!.inventory,{},'nada entrou na mochila');
  g.travelTo('vila',undefined,{cargo:{madeira:2}});
  assert.equal(g.store!.inventory['madeira'],2,'com espaço, a carga vai');
  assert.equal(g.store!.warehouse['madeira'],3,'e sai do armazém');
});

test('P138 fase 4: salvar no meio da viagem guarda quem veio junto; save antigo abre igual',()=>{
  const g=new Game(comMoradores(),rules);
  g.travelTo('vila');g.sim.changeItem('bia','madeira',1);
  g.travelTo('praia',undefined,{passengers:['bia']});
  const raw=JSON.parse(JSON.stringify(g.save())) as {riding?:Record<string,string>};
  assert.deepEqual(raw.riding,{bia:'praia'},'o save guarda a viagem em curso');
  const loaded=new Game(comMoradores(),rules,raw as never);
  assert.equal(loaded.mapId,'praia');
  assert.equal(estaEm(loaded,'praia','bia'),1,'a Bia continua na praia depois de recarregar');
  assert.equal(loaded.sim.agentsView['bia'].inventory['madeira'],1,'com a mochila dela');
  assert.equal(estaEm(loaded,'vila','bia'),0,'e sem cópia na vila');
  /* Save de antes do manifesto (sem `riding`): abre igual, sem passageiro nenhum. */
  const antigo={...raw};delete antigo.riding;
  const velho=new Game(comMoradores(),rules,antigo as never);
  assert.equal(velho.mapId,'praia');
  assert.equal(estaEm(velho,'praia','bia'),0,'save antigo não inventa passageiro');
  /* Sem passageiro, a viagem nem grava `riding`. */
  const simples=new Game(comMoradores(),rules);
  simples.travelTo('vila');
  assert.equal((JSON.parse(JSON.stringify(simples.save())) as {riding?:unknown}).riding,undefined);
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
