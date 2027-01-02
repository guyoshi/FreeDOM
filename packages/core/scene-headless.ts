/** Cena de teste sem tela (P140): roda a mesma lógica do jogo — a classe Game do núcleo, a que o
 *  navegador também usa — sem abrir Chromium, e devolve o que a cena mostrou (mundo, tarefas,
 *  mochila, obras, colheita e clima). Serve para conferir regra e caminho depressa, sem foto; a
 *  cena com tela continua sendo `freedom scene run`. Nada aqui desenha, salva nem copia o projeto
 *  de origem para lugar nenhum: o Game já trabalha numa cópia. */
import {Game} from './game.ts';
import {seededRandom} from './rng.ts';
import type {Project} from './model.ts';
import type {Rules} from './rules.ts';
import type {CheckFacts,TestScene} from './test-scene.ts';
import type {GameSave} from './game.ts';

export type HeadlessSceneRun={
  steps:number;seed:number;
  hour:number;day:number;weather:string|null;
  /** O céu como se vê (o clima, ou "cloudy" quando está nublado e sem chuva). */
  sky:string|null;
  /** A estação do ano em vigor (`null` quando o jogo não tem calendário). */
  season:string|null;
  /** Sem tela não existe tela de título para sair: a cena já começa no jogo. */
  atTitle:false;
  people:{id:string;x:number;y:number;doing:string|null;bag:Record<string,number>}[];
  /** O que ver além do mundo: mochila e armazém, tarefas, obras, colheita, animais e progressão. */
  state:Pick<ReturnType<Game['inspectState']>,'inventory'|'tasks'|'construction'|'crops'|'animals'|'progression'>;
  /** P138: cada mapa do recorte como ficou (o da tela e os que andaram sozinhos). */
  maps:{id:string;active:boolean;tick:number|null;people:number;behind:number}[];
  notes:string[];
};

/** Roda a cena sem tela: os mesmos turnos do jogo de verdade, com a semente da cena. Sem pessoas
 *  o jogo não abre (é a mesma regra do jogo: alguém precisa estar no mapa) — o erro diz isso. */
export function runTestSceneHeadless(workspace:{project:Project;rules?:Rules},spec:TestScene,opts:{steps?:number;seed?:number;save?:GameSave}={}):HeadlessSceneRun{
  if(!workspace.rules)throw Error('A cena sem tela precisa das regras do projeto (workspace.rules).');
  const seed=opts.seed??spec.sim?.seed??1;
  const steps=opts.steps??spec.sim?.steps??0;
  const game=new Game(workspace.project,workspace.rules,opts.save,seededRandom(seed));
  /* O clima e a estação que a cena pede entram pelos ajustes do próprio jogo, antes de andar. */
  const climate=spec.env?.climate;
  if(climate){
    const patch:Record<string,unknown>={};
    if(climate.sky)patch.sky=climate.sky;
    if(climate.season)patch.season=climate.season;
    if(climate.heat!==undefined)patch.heat=climate.heat;
    if(climate.moon!==undefined)patch.moon=climate.moon;
    if(climate.tide!==undefined)patch.tide=climate.tide;
    if(Object.keys(patch).length)game.devSetOverrides(patch as never,null);
  }
  const notes:string[]=[];
  /* P138: uma cena de dois mapas existe para provar que o mapa que ninguém olha continua andando.
     O jogador vai lá e volta, como faria no jogo, e o segundo mapa fica sozinho o resto do tempo —
     dito nas notas, para ninguém achar que a cena começou com dois simulados por mágica. */
  if(spec.second){
    const first=spec.map.id??('cena-'+spec.id),other=spec.second.map.id??('cena-'+spec.second.id);
    try{
      game.travelTo(other);game.travelTo(first);
      notes.push(`passou por "${other}" e voltou para "${first}" antes dos turnos: o segundo mapa fica sozinho, como no jogo`);
    }catch(e){notes.push(`não deu para ir ao segundo mapa "${other}": ${e instanceof Error?e.message:String(e)}`);}
  }
  for(let i=0;i<steps;i++)game.tick();
  /* P140 — porta do relógio: uma parada pode pedir outra hora (`stops[].hour`) e turnos próprios
     (`stops[].steps`). Os turnos do descritor já correram; aqui a hora que ainda não chegou é
     adiantada pelo painel DEV (`devSetHour`, o mesmo `freedom agent dev hour` da cena com tela) e
     alguns turnos deixam o mundo reagir. Dito nas notas: o mundo não viveu as horas do meio. */
  for(const stop of spec.stops??[]){
    if(stop.hour!==undefined){
      const gap=Math.abs((((stop.hour-game.hour)%24)+36)%24-12);
      if(gap>0.05){
        game.devSetHour(stop.hour);
        for(let i=0;i<5;i++)game.tick();
        notes.push(`a parada \"${stop.name}\" chegou na hora ${stop.hour} pelo painel DEV (porta do relógio): o mundo não viveu as horas do meio`);
      }
    }
    for(let i=0;i<(stop.steps??0);i++)game.tick();
  }
  const state=game.inspectState();
  const people=game.characters().map(c=>({id:c.id,x:+(c.x??0).toFixed(2),y:+(c.y??0).toFixed(2),doing:game.activityOf(c.id)??null,
    bag:{...(state.residents.find(r=>r.id===c.id)?.inventory??{})}}));
  if(!steps)notes.push('a cena foi medida como abriu: o descritor não pedia turnos (sim.steps)');
  if(spec.stops?.some(s=>s.open))notes.push('a parada pede abrir a casa por dentro: isso só acontece na cena com tela');
  const maps=state.maps.map(m=>({id:m.id,active:m.active,tick:m.tick,people:m.people,behind:m.behind}));
  /* Um mapa do recorte que ninguém visitou não tem simulado: diz isso em vez de fingir turno zero. */
  for(const m of maps)if(m.tick===null)notes.push(`o mapa "${m.id}" ficou sem simulado: ninguém entrou nele`);
  return {
    steps,seed,hour:+game.hour.toFixed(2),day:game.day,weather:game.weather??null,atTitle:false,people,maps,
    sky:game.weather==='clear'&&game.cloudy?'cloudy':game.weather??null,
    season:state.climate.season,
    state:{inventory:state.inventory,tasks:state.tasks,construction:state.construction,crops:state.crops,animals:state.animals,progression:state.progression},
    notes
  };
}

/** O que a cena sem tela mostrou, no formato que as conferências leem — as mesmas perguntas e as
 *  mesmas respostas da cena com tela. */
export function headlessFacts(run:HeadlessSceneRun,spec:TestScene):CheckFacts{
  return {
    start:Object.fromEntries((spec.people??[]).map(p=>[p.id,{x:p.x,y:p.y}])),
    hour:run.hour,weather:run.weather,sky:run.sky,season:run.season,atTitle:run.atTitle,people:run.people,
    maps:run.maps,
    bag:run.state.inventory.store?.inventory??null,
    bags:Object.fromEntries(run.people.map(p=>[p.id,p.bag]))
  };
}
