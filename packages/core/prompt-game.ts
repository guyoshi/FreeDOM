/** C3 — do pedido ao protótipo: o roteiro de 17 passos que transforma um pedido em português ou
 *  inglês num jogo jogável, com o que o motor já tem (ficha de jogo + molde de gênero).
 *
 *  Não há modelo de linguagem aqui: o pedido é lido por um vocabulário pequeno (PT e EN) que
 *  reconhece molde, tema, itens, coisas e regras de vida. O que o vocabulário não alcança vira
 *  **lacuna** no relatório, nunca promessa. Cada passo mede o seu tempo; o benchmark usa este
 *  mesmo caminho para medir "do pedido ao protótipo jogável".
 *
 *  Roteiro (missão, Fase 8): pedido → intenção → capacidades → lacunas → módulos → molde → ficha →
 *  ficha conferida → mapa → pessoas → coisas → eventos → interface → arte → simulação →
 *  validação → relatório. */
import {defaultModuleSelection,validateWorkspace} from './authoring.ts';
import type {Workspace} from './authoring.ts';
import {capabilityCatalogue,findCapabilities} from './capabilities.ts';
import {Game} from './game.ts';
import {genres} from './genres.ts';
import type {GenreId} from './genres.ts';
import {parseSpec,specWorkspace,specSummary,type GameSpec} from './game-spec.ts';
import {moduleGate} from './module-gate.ts';

/** Os dois pedidos do benchmark (um em cada idioma): o mesmo jogo, escrito de duas formas. */
export const PROTOTYPE_REQUEST_PT='Faça uma ilha onde o jogador procura uma chave para abrir o portão e pegar o tesouro';
export const PROTOTYPE_REQUEST_EN='Make a game where the player finds a key to open the gate and grab the treasure';

export type PromptLanguage='pt'|'en';
export type PromptStepStatus='done'|'reused'|'skipped'|'gap';
export type PromptStep={n:number;id:string;title:string;status:PromptStepStatus;ms:number;detail:string};
export type PromptReport={
  request:{text:string;language:PromptLanguage};
  steps:PromptStep[];
  gaps:string[];
  spec:GameSpec;
  summary:ReturnType<typeof specSummary>;
  workspace:Workspace;
  totalMs:number;
};

/** Conceitos que o vocabulário reconhece (palavras já sem acento e em minúscula). */
const CONCEPTS:{id:string;words:string[]}[]=[
  {id:'chave',words:['chave','chaves','key','keys']},
  {id:'portao',words:['portao','portoes','gate','gates']},
  {id:'tesouro',words:['tesouro','treasure','treasures']},
  {id:'bau',words:['bau','baus','chest','chests','caixa','caixas','box']},
  {id:'colonia',words:['colonia','colony','fazenda','farm','vila','village','moradores','morador','villagers','villager']},
  {id:'aventura',words:['aventura','aventuras','adventure','adventures']},
  {id:'gruta',words:['gruta','caverna','cave','cavern','dungeon','masmorra']},
  {id:'ilha',words:['ilha','ilhas','island','islands']}
];
/** O que o pedido pode citar e o motor não faz: vira lacuna no relatório, nunca promessa. */
const UNSUPPORTED:{id:string;words:string[]}[]=[
  {id:'combate',words:['combate','combat','luta','lutar','fight','inimigo','inimigos','enemy','enemies','arma','armas','weapon','weapons','boss','chefe']},
  {id:'3d',words:['3d']},
  {id:'multijogador',words:['multiplayer','multijogador','online']},
  {id:'corrida',words:['corrida','racing','race']}
];
const PT_WORDS=new Set(['uma','um','para','com','que','nao','onde','jogador','faca','faz','jogo','quero','seu','sua','tem','o','as','os','de','do','da','e','em','no','na']);
const EN_WORDS=new Set(['an','the','with','and','where','player','make','that','of','to','for','in','is','game','want','create','build','find','finds','grab']);
/** Palavra forte do molde vale 2 (sozinha já escolhe); as outras valem 1 e precisam de companhia. */
const GENRE_HINTS:Record<GenreId,{strong:string[];words:string[]}>={
  colonia:{strong:['colonia','colony','fazenda','farm'],
    words:['vila','village','moradores','morador','villagers','villager','colher','colhem','colheita','harvest','plantar','plantam','plant','comida','food','sobrevivencia','survival','cozinhar','cozinham','cook','cooking']},
  aventura:{strong:['aventura','aventuras','adventure','adventures'],
    words:['enigma','puzzle','gruta','caverna','cave','dungeon','masmorra','chave','key','keys','portao','gate','gates','tesouro','treasure','bau','chest']}
};
const ICONS:Record<string,string>={chave:'🔓',tesouro:'🏆',premio:'🎁'};

/** Minúscula e sem acento: é assim que o vocabulário compara. */
const normalize=(text:string)=>text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const wordsOf=(text:string)=>normalize(text).split(/[^a-z0-9]+/).filter(Boolean);
const round=(n:number)=>Math.round(n*10)/10;
const now=()=>performance.now();

/** Idioma do pedido: português ou inglês, pelas palavras mais comuns de cada um. */
export function promptLanguage(text:string):PromptLanguage{
  let pt=0,en=0;
  for(const t of wordsOf(text)){if(PT_WORDS.has(t))pt++;if(EN_WORDS.has(t))en++;}
  return en>pt?'en':'pt';
}
/** Os conceitos do pedido, na ordem do vocabulário. */
export function promptConcepts(text:string):string[]{
  const set=new Set(wordsOf(text));
  return CONCEPTS.filter(c=>c.words.some(w=>set.has(w))).map(c=>c.id);
}
/** O molde de gênero que mais combina com o pedido (ou nenhum: aí o jogo nasce no mapa limpo). */
export function promptGenre(text:string):GenreId|undefined{
  const set=new Set(wordsOf(text));let best:GenreId|undefined,score=0;
  for(const g of genres){
    const h=GENRE_HINTS[g.id],n=h.strong.filter(w=>set.has(w)).length*2+h.words.filter(w=>set.has(w)).length;
    if(n>score){score=n;best=g.id;}
  }
  return score>=2?best:undefined;
}
/** As lacunas: o que o pedido cita e o motor não faz hoje. */
export function promptGaps(text:string):string[]{
  const set=new Set(wordsOf(text));
  return UNSUPPORTED.filter(u=>u.words.some(w=>set.has(w))).map(u=>`${u.id}: o motor não tem ${u.id} — o pedido citou e ficou de fora`);
}

/** A ficha que sai do pedido: nome, tema, molde e regras de vida; itens e coisas só quando o
 *  molde não os cobre (com molde, declarar `things` trocaria o mapa de coisas inteiro — regra C2). */
function buildSpec(text:string):GameSpec{
  const concepts=promptConcepts(text),genre=promptGenre(text),t=normalize(text);
  const theme=concepts.includes('ilha')?'Ilha':concepts.includes('gruta')?'Gruta':undefined;
  const genreTitle=genre?genres.find(g=>g.id===genre)!.title:undefined;
  const quoted=text.match(/"([^"]{2,60})"/)?.[1]?.trim();
  const name=quoted??(genreTitle?(theme?`${theme}: ${genreTitle}`:`${genreTitle} Nova`):(theme??'Protótipo'));
  const raw:Record<string,unknown>={schemaVersion:1,name,about:text.replace(/\s+/g,' ').trim().slice(0,200),...(genre?{genre}:{})};
  const life:Record<string,boolean>={};
  if(/sem fome|no hunger|without hunger|hunger off/.test(t))life.hunger=false;
  if(/sem sono|no sleep|without sleep|sleep off/.test(t))life.sleep=false;
  if(/sem vontade|no free will|parados|quietos/.test(t))life.selfWilled=false;
  if(Object.keys(life).length)raw.life=life;
  if(!genre){
    const people:{name:string;player?:boolean;says?:string;roams?:number}[]=[{name:'Você',player:true}];
    if(/\bguia\b|\bguide\b|\bajudante\b|\bhelper\b/.test(t))
      people.push({name:'Guia',says:'Olhe em volta: o que o jogo pede está no mapa.',roams:2});
    raw.people=people;
    if(['chave','portao','tesouro','bau'].some(c=>concepts.includes(c))){
      const items:{id:string;name:string;icon:string}[]=[];
      const things:{id:string;name:string;actions:{name:string;work?:number;gives?:{item:string;count?:number};needs?:{item:string;count?:number};says?:string}[]}[]=[];
      if(concepts.includes('chave')){
        items.push({id:'chave',name:'Chave',icon:ICONS.chave});
        things.push({id:'bau-chave',name:'Baú velho',actions:[{name:'Abrir',work:3,gives:{item:'chave'},says:'Dentro do baú, uma chave.'}]});
      }
      if(concepts.includes('portao'))
        things.push({id:'portao',name:'Portão',actions:[{name:'Abrir com a chave',work:4,...(concepts.includes('chave')?{needs:{item:'chave'}}:{}),says:'A passagem se abre!'}]});
      if(concepts.includes('tesouro')){
        items.push({id:'tesouro',name:'Tesouro',icon:ICONS.tesouro});
        things.push({id:'bau-tesouro',name:'Baú do fundo',actions:[{name:'Abrir',work:3,gives:{item:'tesouro'},says:'Você achou o tesouro!'}]});
      }else if(concepts.includes('bau')&&!concepts.includes('chave')){
        items.push({id:'premio',name:'Prêmio',icon:ICONS.premio});
        things.push({id:'bau',name:'Baú',actions:[{name:'Abrir',work:3,gives:{item:'premio'},says:'Um prêmio no baú.'}]});
      }
      if(items.length)raw.items=items;
      if(things.length)raw.things=things;
    }
  }
  return parseSpec(raw);
}

/** A ficha que sai do pedido (sem montar o jogo): serve para conferir ou guardar. */
export function specFromPrompt(text:string):GameSpec{return buildSpec(text);}

/** O jogo que sai do pedido, com os 17 passos medidos. Determinístico: o mesmo pedido dá o mesmo
 *  jogo, e nada aqui toca em disco. */
export function prototypeFromPrompt(text:string):PromptReport{
  const t0=now();
  const steps:PromptStep[]=[],gaps:string[]=[];
  const mark=(id:string,title:string,status:PromptStepStatus,detail:string,ms:number)=>
    steps.push({n:steps.length+1,id,title,status,ms:round(Math.max(0,ms)),detail});
  let t=now();
  const language=promptLanguage(text),count=wordsOf(text).length;
  mark('pedido','Ler o pedido (idioma e palavras)',count?'done':'gap',`idioma ${language}, ${count} palavras`,now()-t);
  t=now();
  const concepts=promptConcepts(text),genre=promptGenre(text);
  mark('intencao','Tirar a intenção',concepts.length?'done':'gap',`molde ${genre??'nenhum'}; conceitos: ${concepts.join(', ')||'nenhum'}`,now()-t);
  t=now();
  const caps=new Map<string,unknown>();
  for(const c of concepts)for(const cap of findCapabilities(c))caps.set(cap.id,cap);
  mark('capacidades','Consultar o catálogo de capacidades','done',`${caps.size} de ${capabilityCatalogue().length} capacidades casam com o pedido${caps.size?': '+[...caps.keys()].join(', '):''}`,now()-t);
  t=now();
  gaps.push(...promptGaps(text));
  mark('lacunas','Anotar o que o motor não faz',gaps.length?'gap':'done',gaps.length?gaps.join(' · '):'nada pedido está fora do motor',now()-t);
  t=now();
  const gate=moduleGate(defaultModuleSelection());
  mark('modulos','Escolher os módulos do projeto','done',`${gate.on.length} ligados, ${gate.off.length} fora (perfil 2D padrão)`,now()-t);
  t=now();
  mark('molde','Escolher o molde de gênero',genre?'done':'skipped',genre?`molde ${genre}`:'nenhum molde serve: mapa limpo de grama',now()-t);
  t=now();
  const spec=buildSpec(text);
  mark('ficha','Escrever a ficha do jogo','done',`ficha "${spec.name}": ${(spec.things??[]).length} coisas, ${(spec.items??[]).length} itens, ${(spec.people??[]).length} pessoas declaradas`,now()-t);
  t=now();
  const checked=parseSpec(spec);
  mark('ficha-conferida','Conferir a ficha no schema','done','o schema estrito aceitou a ficha',now()-t);
  t=now();
  const w=specWorkspace(checked);
  mark('mapa','Montar o mapa e o chão','done',`mapa ${w.project.scene.width}x${w.project.scene.height}, ${w.project.scene.tiles.length} casas`,now()-t);
  t=now();
  const sum=specSummary(w);
  mark('pessoas','Conferir quem existe','done',`jogador ${sum.player?.name??'—'}; pessoas: ${sum.people.join(', ')}`,now()-t);
  t=now();
  mark('coisas','Conferir as coisas e ações','done',sum.things.length?`coisas: ${sum.things.join(', ')}`:'nada no mapa além do chão',now()-t);
  t=now();
  mark('eventos','Conferir falas e receitas','done',`${w.recipes.length} receitas: ${w.recipes.map(r=>r.id).join(', ')||'—'}`,now()-t);
  t=now();
  mark('interface','Interface do jogo','reused','HUD padrão do motor: nenhuma tela nova precisou de código',now()-t);
  t=now();
  mark('arte','Arte do protótipo','reused','tileset base do motor: nenhuma arte nova precisou nascer',now()-t);
  t=now();
  const g=new Game(w.project,w.rules);
  for(let i=0;i<60;i++)g.tick();
  const at=g.position;
  mark('simulacao','Rodar o jogo uns turnos','done',`60 turnos sem erro; jogador em (${at.x},${at.y})`,now()-t);
  t=now();
  validateWorkspace(JSON.parse(JSON.stringify(w)));
  mark('validacao','Validar o projeto (validador único)','done','o validador aceitou o projeto (ida e volta em JSON)',now()-t);
  t=now();
  mark('relatorio','Fechar o relatório','done',`${steps.length+1} passos, ${gaps.length} lacuna(s)`,now()-t);
  return {request:{text,language},steps,gaps,spec:checked,summary:sum,workspace:w,totalMs:round(now()-t0)};
}

/** O relatório sem o projeto inteiro: é o que o benchmark mede e imprime (bytes de saída). */
export function promptBrief(report:PromptReport){
  return {language:report.request.language,name:report.spec.name,genre:report.spec.genre??null,
    steps:report.steps.map(s=>`${s.id}:${s.ms}ms`),gaps:report.gaps,summary:report.summary,totalMs:report.totalMs};
}
