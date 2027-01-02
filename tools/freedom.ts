#!/usr/bin/env node
/** FreeDOM Agent: a interface única de automação do motor (fase 1 do plano "FreeDOM pronta
 *  para IA"). Uma IA (ou o criador) usa o mesmo comando para descobrir se o ambiente está
 *  pronto, abrir um jogo de verdade numa sessão isolada, olhar o que a página mostra e
 *  fechá-la — com saída humana ou `--json`, e códigos de erro previsíveis.
 *
 *  Nada aqui mexe no save real do jogador: cada sessão é um Chromium com contexto novo,
 *  do zero, que morre no `agent stop`.
 */
import {spawn,spawnSync} from 'node:child_process';
import {closeSync,copyFileSync,existsSync,mkdirSync,openSync,readFileSync,statSync,writeFileSync} from 'node:fs';
import {dirname,join,relative,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {ROOT,runDoctor} from './agent/doctor.ts';
import {findChromium} from './agent/browser.ts';
import {newSessionId,newToken,projectHash,freePort,isSessionId,listInvalidSessions,listSessions,readSession,readSessionDetailed,saveSession,sessionPath,sessionLogPath,removeSession,sleep,updateSession,agentHome,type Session} from './agent/session.ts';
import {call,probe,viteResponds,CallError} from './agent/client.ts';
import {LIMITS,intInRange,numInRange,parseButton,parseEntityId,parseLineRange,parseLists,parseOutlineParts,parseQueryFields,parseSections,parseViewport,parseWaitCondition,type Checked} from './agent/limits.ts';
import {decodePng,encodePng,comparePng} from './agent/png.ts';
import {validateWorkspace,inspectWorkspace} from '../packages/core/authoring.ts';
import {parseTestScene,SCENE_OPS,evaluateChecks,checksText} from '../packages/core/test-scene.ts';
import type {SceneBuildReport} from '../packages/core/test-scene.ts';
import type {SceneWorkspaceFull} from './agent/scene-test.ts';

export const CLI_VERSION=1;
const HERE=dirname(fileURLToPath(import.meta.url));

export const EXIT={OK:0,INTERNAL:1,USAGE:2,PROJECT_NOT_FOUND:3,INVALID_PROJECT:3,NO_CHROMIUM:4,NO_SESSION:5,START_FAILED:6,NOT_YET:7,AMBIGUOUS:8,NOT_READY:9,TIMEOUT:10,NOT_FOUND:11,NO_TEST_MODE:12,REPLAY_DIFF:13,VISUAL_DIFF:14,BAD_TOKEN:15,SCENE_CHECK_FAILED:16} as const;
export type CodeName=keyof typeof EXIT;
export class CliError extends Error{
  readonly code:CodeName;
  constructor(code:CodeName,message:string){super(message);this.code=code;}
}

const HELP=`FreeDOM Agent — interface única de automação do motor

Uso: freedom <comando> [opções]        (ou: npm run freedom -- <comando>)

Diagnóstico e projeto
  doctor [--project <arquivo>] [--no-browser] [--chromium <caminho>] [--out <pasta|arquivo.json>]
      Confere Node, Vite, Playwright, Chromium, TypeScript, permissão de gravar, sessões
      mortas, o projeto (se dado) e o renderizador WebGL. Não cria sessão nem mexe em
      arquivo do criador; com --out, salva só o JSON desta conferência (ver benchmark).
  project validate <arquivo>     Valida um .freedom.json pela CLI de autoria (sem gravar nada).
  project inspect <arquivo> [--fields id,title,scene] [--lists summary|full]
      Resumo do projeto (mapa, pessoas, receitas, módulos). --fields projeta só os campos
      pedidos do relatório (caminho com ponto vale: scene.width), com a mesma recusa nomeada
      do query --fields e o desconhecido em unknownFields; a lista de módulos é quase todo o
      resumo inteiro e raramente é o que se quer. --lists segue o mesmo padrão do query.

Contexto cirúrgico para IA (offline, saída limitada)
  context <termo...> [--limit N] [--tokens N] [--fields path,responsibility]
      Arquivos, símbolos, testes, docs e relações do domínio, sem ler o repositório inteiro.
      --fields projeta só os campos pedidos de cada arquivo (path, responsibility, symbols,
      headings, tests, imports, importers, score, bytes, estimatedTokens), com o mesmo formato
      e as mesmas recusas do query --fields; campo que não existe em nenhum arquivo mostrado
      volta em unknownFields. Sem --fields a resposta é a inteira, como antes.
  code find|read|references|impact <símbolo> [--limit N]
  code read <símbolo> --lines A-B [--chars N]
  code outline <arquivo> [--fields name,line] [--parts symbols,imports,exports,headings,tests,importers]
  code index [--full]
      Símbolo/método, código só dele, referências sintáticas, impacto e índice incremental.
      --lines lê só o pedaço pedido, em linhas do arquivo (as mesmas que line/endLine do
      outline mostram), preso ao símbolo: código de fora dele não sai e _slice diz onde a
      faixa foi presa; faixa que não toca o símbolo é erro com as linhas dele. Sem --lines o
      símbolo vem inteiro, como antes. No outline, --fields escolhe os campos de cada símbolo
      do índice (name, qualified, kind, line, endLine, signature, doc, exported), com o mesmo
      formato e as mesmas recusas do query --fields; campo que não existe em nenhum símbolo
      mostrado volta em unknownFields. --parts escolhe as partes do mapa (sem ela vêm todas):
      só os símbolos costuma ser o que se quer, e a lista de imports é quase sempre a parte
      mais gorda do mapa.
  query <coleção> [id] --project <arquivo> [--progression <arquivo>] [--fields price,category]
        [--lists summary|full] [--category X] [--milestone N] [--trait X] [--requires item] [--limit N]
      item|building|resident|recipe|milestone|animal|dialogue|map|offer; sem base64/mapa gigante.
      --fields projeta só os campos pedidos (caminho com ponto e índice valem: profile.traits,
      entities.0.name); campo que não existe em nenhuma linha volta em unknownFields, id que não
      existe volta com suggestions (até 8 ids próximos) e o corte é sempre avisado em
      _cut {shown,total,truncated}. --limit vale até 200, sem corte escondido. Com --fields a
      linha traz id e os campos pedidos; a origem (origin: de onde vem o valor) só volta se
      for pedida na lista (--fields origin,price), porque repetir o mesmo caminho em cada
      linha era mais da metade de uma lista longa. Sem --fields a linha traz id, origin e data
      (as listas grandes seguem o --lists, abaixo).
      Lista grande de objetos (quadros de animação do sprite, props e curvas do mapa) e lista
      grande de primitivos vêm resumidas em _summary {length, sample} em vez de cortadas em
      silêncio; --lists full devolve a lista inteira (pode ser grande) e --lists summary é o
      padrão. Vale também no context, no code outline, no project inspect e nas referências
      da edição (edit, edit batch).
  edit <coleção> <id> --project <arquivo> --set campo=valor [--set outro=valor] [--dry-run|--apply]
  edit batch --project <arquivo> --ops <operacoes.json> [--dry-run|--apply]
  edit progression <caminho> --project <arquivo> [--progression <arquivo>] --set campo=valor [--dry-run|--apply]
  edit progression batch --project <arquivo> --ops <operacoes.json> [--dry-run|--apply]
  edit undo --project <arquivo> [--progression <arquivo>]
      Dry-run é o padrão; --apply grava atômico, valida, detecta concorrência e guarda undo.
      batch: várias entidades de uma vez, tudo ou nada, um undo só do lote inteiro.
      operacoes.json é uma lista de {"kind":"item","id":"tenda","set":{"price":700}}.
      progression: edita só o perfil (progression.json ou media/progression.json, ou
      --progression) sem abrir o JSON inteiro, ex.: edit progression itemPrices --set maca=12,
      edit progression offers.maca --set price=12, edit progression buildings.casa --set hours=6,
      edit progression milestones.list.0 --set day=3. Lote de progressão: lista de
      {"path":"offers.maca","set":{"price":12}}; lote misto base+perfil é recusado.
      undo sem --progression desfaz a edição mais recente (base ou perfil).
      As referências de cada operação (onde o id aparece no projeto) vêm resumidas quando são
      muitas (mais de 10): o tamanho e 3 exemplos, em vez de dezenas de caminhos; --lists full
      devolve a lista inteira, e --lists summary é o padrão.
  test <domínio|affected|all> [--files a,b]
      Testes seletivos por domínio ou arquivos alterados; all só quando pedido.
  benchmark [--project <arquivo>] [--repeat N] [--out <pasta|arquivo.json>]
      Mede as tarefas de referência do fluxo de IA (contexto, busca/leitura de código,
      leitura de um pedaço do código, mapa do arquivo por campos e só com os símbolos,
      validação, consulta inteira, consulta enxuta por campos e consulta de moradores, e
      edições dry-run de entidade, lote e perfil de progressão), repetindo cada uma N vezes (padrão 3) e
      devolvendo mediana de ms, bytes de saída e tokens estimados por tarefa. outputBytes
      é o JSON compacto (comparável com medições antigas); printedBytes é o que a CLI
      escreve com --json recuado, que é o tamanho lido de verdade sem --compact.
      Projeto e perfil nunca são gravados. Sem --out,
      nada é gravado; com --out <pasta>, salva benchmark-<data-hora>.json nessa pasta
      (doctor salva doctor-<data-hora>.json) e com --out <arquivo.json> salva nesse
      nome exato. Medição anterior nunca é sobrescrita: nome que já existe é recusado
      (na pasta, um sufixo novo é usado) e a resposta traz savedTo. Tarefa sem dado no
      projeto volta pulada com o motivo, nunca fingida. Inclui promptToPrototype e
      promptToPrototypeEn: o roteiro de 17 passos "pedido → protótipo jogável" (C3), com
      um pedido em português e o mesmo pedido em inglês.
  benchmark compare <antes.json> <depois.json>
      Compara duas medições salvas (só leitura, nada grava): por tarefa e nos totais,
      antes/depois/delta/delta % em ms, bytes e tokens estimados, com regressão
      (piora) destacada. Tarefa pulada ou só de um lado volta com o motivo, sem delta
      inventado; plataforma/repeat/projeto diferentes geram aviso.

Sessão de jogo (Chromium isolado, sem tocar nos saves do jogador)
  agent start --project <arquivo> [--visible] [--software] [--touch] [--viewport 1280x720] [--chromium <caminho>]
      Sobe o servidor do jogo e abre play.html com o projeto; devolve o id da sessão.
  agent status [--id <id>]       Sessões abertas e em que pé estão. Só limpa sessão com morte
      confirmada (conexão recusada); sessão lenta ou sem resposta continua listada, sem matar
      processo nenhum. Arquivo de sessão inválido aparece como inválido, também sem matar pid.
  agent inspect [--section view,world,ui,residents,inventory,tasks,relationships,visitors,construction,economy,progression,crops,animals,climate,routines,runLog] [--limit N] [--entity <id>] [--id <id>]
      O que a página mostra agora: título, tela de título, jogo carregado, canvas, contadores
      (freedomPerf), log de sessão, erros, e as seções somente leitura registradas pela página
      (view = câmera/caixa do mapa; world = quem está no mapa e onde; ui = botões, diálogos,
      recado; runLog = resumo e entradas do log). --limit corta listas compridas. --entity
      filtra cada seção para só a entidade com aquele id/item/name (--id continua sendo a sessão).
      Bloco que já veio igual em outra parte da mesma resposta sai e é dito em dedup (as
      métricas do perfil, que vêm em progression e em progressionMetrics; e o page.runLog,
      que vem inteiro na seção runLog). Pedir só uma das partes devolve tudo como antes.
  agent screenshot --out <arquivo.png> [--id <id>]
      Foto da tela inteira (HUD, menus e canvas).
  agent key <tecla> [--hold ms] [--times N] [--id <id>]
      Aperta uma tecla (--hold segura, para andar; --times repete).
  agent click (--at x,y | --world x,y | --text "Rótulo") [--button left|right|middle] [--id <id>]
      Clica num ponto da tela, num ponto do mapa (câmera/zoom aplicados pela página) ou num
      botão pelo nome (--text: primeiro o nome exato, depois um único botão que contenha o
      texto; dois candidatos saem com AMBIGUOUS, código 8, em vez de clicar no errado). Botão
      só de ícone é achado pelo nome acessível (aria-label), que a seção ui mostra em label.
  agent drag x1,y1 x2,y2 [--steps N] [--hold ms] [--id <id>]
      Arrasta com o mouse (mapa, item, câmera).
  agent wheel <dy> [--at x,y] [--id <id>]
      Roda do mouse (dy negativo aproxima o zoom).
  agent tap x,y [--id <id>]
      Toque de tela (precisa de sessão com --touch; sem isso, vira clique).
  agent wait --for ready|title|playing|dialog|no-dialog|text:<trecho>|notext:<trecho>|sel:<css>|log>=N [--timeout ms] [--id <id>]
      Espera uma condição de verdade (não um tempo fixo); estourou o tempo, sai com TIMEOUT.
  agent key <tecla> --down | --up [--id <id>]
      Segura ou solta uma tecla (para andar em modo de teste, entre um step e outro).
  agent step <N> [--id <id>]
      Avança N turnos do jogo na hora (sessão com --deterministic); devolve o hash do estado.
  agent dev <import|overrides|clear-overrides|hour|camera|travel|house> [--arg <texto|json>] [--file <arquivo>] [--id <id>]
      Ajustes de teste da cena de teste, só numa sessão em modo de teste (--deterministic): as
      mesmas funções do painel DEV. import (--file partida.json: abre a partida de teste
      descartável no lugar da partida atual), overrides (--arg '{"sky":"rain"}' força céu, calor,
      vento, maré, lua e meteoros), clear-overrides (limpa os ajustes), hour (--arg 17.5 põe o
      relógio naquela hora) e camera (--arg <morador> mira a câmera e seleciona a pessoa).
  agent replay <pasta|manifest.json>
      Repete uma gravação (sessão nova, mesma semente e modo de teste) e compara o hash do
      estado em cada checkpoint; diferença sai com REPLAY_DIFF.
  agent perf [--seconds N] [--out arq.json] [--id <id>]
      Mede FPS, tempos de quadro (média, p50, p95, p99, pior), quadros longos (>50 ms), o
      trabalho por segundo (contadores do motor), boot, canvas, pilha e renderizador. Em
      headless o desenho é por software: é referência, não medida de GPU real.
  agent visual --name <nome> --dir <pasta> [--update] [--tolerance 0.002] [--threshold 32] [--out arq.json]
      Compara a tela com a baseline <pasta>/<nome>.png. Baseline que falta é criada (e dito;
      não é aprovada escondida); --update troca de propósito. Grava .actual.png e .diff.png;
      passou da tolerância sai com VISUAL_DIFF (14) e salva um diagnóstico.
  agent diagnose [--out <pasta>] [--id <id>]
      Salva um pacote de diagnóstico: inspeção completa, medição curta, log da partida e foto.
  agent stop [--id <id>]         Fecha a sessão (todas, se não disser o id) e o servidor.
      Com --record <pasta> no start: ao fechar, gravam-se video.webm, trace.zip, events.jsonl
      e manifest.json (linha do tempo das ações, checkpoints, erros; sem áudio).

Ainda não existe (próximas fases do plano)
  agent record                    (a gravação liga no start com --record <pasta>)
  agent test <domínio>            (mesmo teste seletivo de freedom test)

Cena de teste isolada (P140: montar, simular, fotografar e descartar sem tocar no jogo real)
  scene ops                      O que a cena sabe montar: operação e pedido em português.
  scene plan  --project <jogo.freedom.json> --scene <cena.json>
      Dry-run: diz o que seria montado, o que ficaria fora do recorte e o que ainda falta.
      Não grava nada; o hash do projeto de origem é conferido antes e depois.
  scene build --project <jogo.freedom.json> --scene <cena.json>
      Monta o recorte em .local/scene-tests/<cena>/<cena>.freedom.json (fora do Git, apagável).
  scene run   --project <jogo.freedom.json> --scene <cena.json> [--seed N] [--steps N]
              [--hour 17.5,22] [--shots <pasta>] [--keep] [--no-render]
      Monta, abre no Agent (Chromium isolado, modo determinístico), dá os turnos e fotografa
      cada hora pedida, inspeciona, fecha e descarta a cena. Nada disso toca no save do jogador
      nem no projeto de origem. Com --no-render a cena roda sem navegador (a mesma lógica do
      jogo no núcleo, sem foto) e as conferências do descritor (checks) respondem passou ou
      falhou.
  scene list | scene discard <id|--scene cena.json>
      Cenas montadas agora e como apagar uma.

Opções gerais
  --json        saída em JSON (para máquinas), também nos erros
  --compact     saída JSON sem recuo nem quebra de linha (implica --json): é o que uma IA
                lê de verdade, 29% a 60% menor que a recuada. Sem --compact, a saída é a
                mesma de antes, byte a byte.
  --help        esta ajuda (ou a do comando: freedom agent --help)
Códigos de saída: 0 ok, 2 uso errado, 3 projeto, 4 sem Chromium, 5 sem sessão,
  6 a sessão não abriu, 7 ainda não existe (fase seguinte), 8 mais de uma sessão aberta,
  10 tempo esgotado (espera ou chamada sem resposta no prazo), 11 botão/texto não achado
  na tela, 12 sessão fora do modo de teste, 13 o replay divergiu do gravado, 14 a imagem
  passou da tolerância visual, 15 o arquivo de sessão não combina com o daemon (token),
  16 a cena não passou numa das conferências do descritor (checks).
`;

const FLAG_KEYS=['project','progression','out','id','viewport','chromium','at','world','text','button','hold','times','for','timeout','section','limit','entity','steps','seed','record','name','dir','tolerance','threshold','seconds','tokens','chars','lines','category','milestone','trait','requires','set','where','fields','parts','lists','files','expect-hash','ops','repeat','scene','shots','hour','enter','arg','file'];
const BOOL_KEYS=['json','help','visible','headless','software','no-browser','touch','deterministic','down','up','update','full','dry-run','apply','keep','no-render','compact'];

export type Parsed={words:string[];flags:Set<string>;values:Map<string,string>};
/* Só estas acumulam de propósito ao repetir; as demais recusam repetição em vez de
   concatenar em silêncio (--id a --id b virando "a\nb" e falhando longe da causa). */
const MULTI_KEYS=new Set(['set','where']);
const BOOL_ALIASES:Record<string,string>={headful:'visible'};
/** Parser endurecido:
 *  - valor com `=` corta só no primeiro: --set=price=700 guarda "price=700";
 *  - booleana com valor é erro de uso: --json=false não liga o JSON em silêncio;
 *  - opção não engole a flag seguinte: --project --json acusa --project sem valor
 *    (valor que começa com -- vai na forma --opcao=valor; número negativo, -5, é
 *    consumido e cai na validação de limite);
 *  - `--` encerra as opções: o resto é palavra, mesmo começando com traço;
 *  - token de um traço com letra (-x) é erro de uso, não palavra silenciosa
 *    (-h continua ajuda e número negativo continua palavra, ex.: wheel -240). */
export function parseArgs(args:string[]):Parsed{
  const flags=new Set<string>(),values=new Map<string,string>(),words:string[]=[];
  let onlyWords=false;
  for(let i=0;i<args.length;i++){
    const a=args[i];
    if(onlyWords){words.push(a);continue;}
    if(a==='--'){onlyWords=true;continue;}
    if(a==='-h'){flags.add('help');continue;}
    if(/^-[A-Za-z]/.test(a))
      throw new CliError('USAGE',`Opção desconhecida: ${a} (opções começam com --; veja freedom --help)`);
    if(!a.startsWith('--')){words.push(a);continue;}
    const eq=a.indexOf('=',2);
    const rawKey=eq===-1?a.slice(2):a.slice(2,eq);
    const inline=eq===-1?undefined:a.slice(eq+1);
    const key=BOOL_ALIASES[rawKey]??rawKey;
    if(BOOL_KEYS.includes(key)){
      if(inline!==undefined)
        throw new CliError('USAGE',`--${rawKey} é uma flag sem valor; não use --${rawKey}=${inline}. Para ligar, use só --${rawKey}; para não ligar, omita.`);
      flags.add(key);
      continue;
    }
    if(!FLAG_KEYS.includes(key))
      throw new CliError('USAGE',`Opção desconhecida: --${rawKey} (veja freedom --help)`);
    let value=inline;
    if(value===undefined){
      const next=args[i+1];
      if(next===undefined||next.startsWith('--'))
        throw new CliError('USAGE',`A opção --${key} pede um valor${next?` (o próximo item, ${next}, é outra opção)`:''}. Use --${key} <valor> ou --${key}=<valor>.`);
      value=args[++i];
    }
    if(value==='')
      throw new CliError('USAGE',`A opção --${key} pede um valor não vazio.`);
    if(values.has(key)&&!MULTI_KEYS.has(key))
      throw new CliError('USAGE',`A opção --${key} foi repetida (${JSON.stringify(values.get(key))} e ${JSON.stringify(value)}); diga uma vez só.`);
    values.set(key,values.has(key)?values.get(key)+'\n'+value:value);
  }
  return {words,flags,values};
}

/** Desembrulha uma checagem de limite: fora da faixa vira USAGE com o motivo. */
function must<T>(checked:Checked<T>):T{
  if(!checked.ok)throw new CliError('USAGE',checked.error);
  return checked.value;
}
function intOpt(p:Parsed,key:string,min:number,max:number,fallback:number):number{
  const raw=p.values.get(key);
  return raw===undefined?fallback:must(intInRange(raw,`--${key}`,min,max));
}
function numOpt(p:Parsed,key:string,min:number,max:number,fallback:number):number{
  const raw=p.values.get(key);
  return raw===undefined?fallback:must(numInRange(raw,`--${key}`,min,max));
}

const mark=(ok:boolean)=>ok?'ok  ':'FALHA';

function humanDoctor(r:Awaited<ReturnType<typeof runDoctor>>){
  return r.checks.map(c=>`[${mark(c.ok)}] ${c.label}: ${c.detail}`+(c.solution?`\n  solução: ${c.solution}`:'')).join('\n')
    +`\nResultado: ${r.ok?'tudo pronto':'algo falta'} (${r.code}) — motor ${r.engineVersion}`;
}

export function humanProject(p:Record<string,unknown>){
  const w=p as {id?:string;title?:string;profile?:string;scene?:Record<string,unknown>;recipes?:unknown[];modules?:string[]|unknown};
  const s=w.scene??{};
  return `${w.id??'?'} — ${w.title??'?'} (perfil ${w.profile??'?'})
  mapa ${String(s.width??'?')}×${String(s.height??'?')}, ${String(s.entities??'?')} pessoa(s), ${String(s.objects??'?')} objeto(s), ${String(s.regions??'?')} região(ões)
  ${w.recipes?.length??'?'} receita(s); módulos: ${Array.isArray(w.modules)?w.modules.join(', '):JSON.stringify(w.modules??'?')}`;
}

function readProject(abs:string){
  if(!existsSync(abs))throw new CliError('PROJECT_NOT_FOUND',`Projeto não encontrado: ${abs}`);
  let raw:unknown;
  try{raw=JSON.parse(readFileSync(abs,'utf8'));}
  catch(e){throw new CliError('INVALID_PROJECT',`O projeto não é JSON válido: ${e instanceof Error?e.message:String(e)}`);}
  try{return validateWorkspace(raw);}
  catch(e){throw new CliError('INVALID_PROJECT',`Projeto inválido: ${e instanceof Error?e.message:String(e)}`);}
}

async function resolveSession(id?:string):Promise<Session>{
  if(id){
    if(!isSessionId(id))
      throw new CliError('USAGE',`Id de sessão inválido: ${JSON.stringify(id)} (formato esperado: s-<base36>-<6 hex>, como o agent start devolve).`);
    const r=readSessionDetailed(id);
    if(r.kind==='ok')return r.session;
    if(r.kind==='invalid')
      throw new CliError('NO_SESSION',`O arquivo da sessão ${id} existe mas é inválido (${r.reason}) e não foi usado: nenhum pid dele é confiável. Arquivo: ${r.path}. Veja: freedom agent status`);
    throw new CliError('NO_SESSION',`Sessão não encontrada: ${id}`);
  }
  const all=listSessions();
  if(!all.length){
    const invalid=listInvalidSessions();
    throw new CliError('NO_SESSION','Nenhuma sessão aberta. Use: freedom agent start --project <arquivo>'
      +(invalid.length?` (há ${invalid.length} arquivo(s) de sessão inválido(s) em ${invalid[0].path} — veja freedom agent status)`:''));
  }
  if(all.length>1)throw new CliError('AMBIGUOUS',`Mais de uma sessão aberta (${all.map(s=>s.id).join(', ')}). Diga qual com --id.`);
  return all[0];
}

async function callSession<T>(s:Session,method:'GET'|'POST',path:string,body?:unknown,timeoutMs?:number):Promise<T>{
  let r;
  try{r=await call<T&{ok?:boolean;error?:{code?:string;message?:string}}>(s,method,path,body,timeoutMs);}
  catch(e){
    /* Causas distintas, códigos distintos: timeout não é sessão morta, conexão
       recusada é daemon ausente, prazo inválido é erro interno de quem chamou. */
    if(e instanceof CallError&&e.kind==='timeout')
      throw new CliError('TIMEOUT',`${e.message} A sessão não foi limpa nem morta; veja: freedom agent status --id ${s.id}`);
    if(e instanceof CallError&&e.kind==='refused')
      throw new CliError('NO_SESSION',`${e.message} Veja: freedom agent status`);
    if(e instanceof CallError)
      throw new CliError('INTERNAL',e.message);
    throw new CliError('INTERNAL',e instanceof Error?e.message:String(e));
  }
  if(!r.ok||r.data?.ok===false){
    const code=r.data?.error?.code;
    const known=code&&code in EXIT?code as CodeName:'INTERNAL';
    throw new CliError(known,r.data?.error?.message??`A sessão respondeu ${r.status}.`);
  }
  return r.data;
}

function logTail(id:string){
  try{return readFileSync(sessionLogPath(id),'utf8').trim().split('\n').slice(-4).join(' | ').slice(0,300);}
  catch{return '';}
}

type StopOutcome={id:string;stopped:boolean;leftovers:string[]};

/** Fecha uma sessão sem nunca matar pid não confirmado:
 *  - daemon vivo (respondeu ao /ping com o token): pede /stop e espera; se não sair,
 *    só encerra o pid que o próprio daemon declarou no /ping (e o vitePid que ele
 *    declarou, se a porta do Vite continuar respondendo depois);
 *  - daemon morto (conexão recusada): não mata pid nenhum do arquivo — o número pode
 *    ter sido reciclado para outro programa. Se a porta do Vite ainda responde como
 *    servidor do jogo, isso é dito como sobra não confirmada e o arquivo fica, para
 *    ninguém perder o rastro nem matar o processo errado;
 *  - sem resposta (timeout) ou token recusado: nada é morto nem apagado. */
async function stopSession(s:Session,waitMs?:number):Promise<StopOutcome>{
  const leftovers:string[]=[];
  const first=await probe(s);
  if(first.kind==='unknown'){
    leftovers.push(`o daemon não respondeu ao /ping (${first.message}); nada foi morto nem apagado`);
    return {id:s.id,stopped:false,leftovers};
  }
  if(first.kind==='bad-token'){
    leftovers.push(`algo escuta na porta de controle ${s.controlPort} mas recusou o token (${first.message}); nada foi morto nem apagado`);
    return {id:s.id,stopped:false,leftovers};
  }
  if(first.kind==='dead'){
    if(await viteResponds(s)){
      leftovers.push(`o daemon está morto (conexão recusada), mas a porta do Vite ${s.vitePort} ainda responde como servidor do jogo; `+
        `o pid gravado (${s.vitePid||'nenhum'}) não foi morto porque não há como confirmar que é esse processo (pode ter sido reciclado). `+
        `Confira o processo dono da porta ${s.vitePort} e feche à mão se for o Vite desta sessão; o arquivo da sessão ficou para não perder o rastro`);
      return {id:s.id,stopped:false,leftovers};
    }
    removeSession(s.id);
    return {id:s.id,stopped:true,leftovers};
  }
  /* Daemon vivo e identidade conferida pelo token. */
  const confirmedDaemonPid=first.ping.pid,confirmedVitePid=first.ping.vitePid;
  try{await call(s,'POST','/stop',undefined,5000);}catch{/* pode já estar fechando */}
  const deadline=Date.now()+(waitMs??(s.recordDir?35000:6000));
  let now=await probe(s);
  while(now.kind==='alive'&&Date.now()<deadline){
    await sleep(200);
    now=await probe(s);
  }
  if(now.kind==='alive'){
    /* Não saiu pelo /stop: encerra só o pid que o daemon declarou ser dele. */
    if(confirmedDaemonPid&&confirmedDaemonPid>0){
      try{process.kill(confirmedDaemonPid);}catch{/* já saiu */}
      const killDeadline=Date.now()+3000;
      while(now.kind==='alive'&&Date.now()<killDeadline){await sleep(200);now=await probe(s);}
    }
    if(now.kind==='alive')
      leftovers.push(`o daemon confirmado (pid ${confirmedDaemonPid??'?'}) não saiu nem depois de encerrado; o arquivo da sessão ficou`);
  }
  if(now.kind!=='alive'){
    if(await viteResponds(s)){
      if(confirmedVitePid&&confirmedVitePid>0){
        try{process.kill(confirmedVitePid);}catch{/* já saiu */}
        await sleep(500);
      }
      if(await viteResponds(s))
        leftovers.push(`a porta do Vite ${s.vitePort} continua respondendo depois do fechamento (pid confirmado pelo daemon: ${confirmedVitePid??'nenhum'}); confira se sobrou processo`);
    }
  }
  const stopped=now.kind!=='alive';
  if(stopped)removeSession(s.id);
  return {id:s.id,stopped,leftovers};
}

async function startAgent(p:Parsed){
  const project=p.values.get('project');
  if(!project)throw new CliError('USAGE','Informe o projeto: freedom agent start --project <arquivo.freedom.json>');
  /* Limites validados antes de qualquer efeito colateral (pasta, sessão, processo). */
  const viewport=must(parseViewport(p.values.get('viewport')??'1280x720'));
  const deterministic=p.flags.has('deterministic');
  const seedRaw=p.values.get('seed');
  const seed=seedRaw!==undefined
    ?must(intInRange(seedRaw,'--seed',LIMITS.seed.min,LIMITS.seed.max))
    :(deterministic?1:null);
  const abs=resolve(process.cwd(),project);
  const w=readProject(abs);
  const rel=relative(ROOT,abs).replaceAll('\\','/');
  if(!rel||rel.startsWith('..'))throw new CliError('INVALID_PROJECT','O projeto precisa ficar dentro da pasta do FreeDOM: o servidor do jogo só serve de dentro dela.');
  const chromium=findChromium(p.values.get('chromium'));
  if(!chromium)throw new CliError('NO_CHROMIUM','Nenhum Chromium encontrado. Rode: freedom doctor');
  const mode=p.flags.has('visible')?'visible':'headless';
  const software=p.flags.has('software')||mode==='headless';
  const vitePort=await freePort();
  let controlPort=await freePort();
  while(controlPort===vitePort)controlPort=await freePort();
  const id=newSessionId();
  const engineVersion=(JSON.parse(readFileSync(join(ROOT,'package.json'),'utf8')) as {version?:string}).version??'?';
  /* Fase 3: semente do sorteio, modo de teste (o tempo só anda por step) e gravação. */
  const recordArg=p.values.get('record');
  const recordDir=recordArg?resolve(process.cwd(),recordArg):undefined;
  if(recordDir){
    try{mkdirSync(recordDir,{recursive:true});}
    catch(e){throw new CliError('USAGE',`Não deu para criar a pasta da gravação (${recordDir}): ${e instanceof Error?e.message:String(e)}`);}
  }
  const pageUrl=new URL(`http://127.0.0.1:${vitePort}/play.html`);
  pageUrl.searchParams.set('projeto',rel);
  if(seed!==null)pageUrl.searchParams.set('seed',String(seed));
  if(deterministic)pageUrl.searchParams.set('teste','1');
  const session:Session={
    version:1,id,projectRel:rel,projectAbs:abs,projectHash:projectHash(readFileSync(abs,'utf8')),
    url:pageUrl.toString(),
    vitePort,controlPort,token:newToken(),mode,software,touch:p.flags.has('touch'),
    seed,deterministic,recordDir,
    viewport,startedAt:new Date().toISOString(),
    daemonPid:0,vitePid:0,engineVersion,chromium:chromium.path,
  };
  saveSession(session);
  mkdirSync(dirname(sessionLogPath(id)),{recursive:true});
  const logFd=openSync(sessionLogPath(id),'a');
  const child=spawn(process.execPath,[join(HERE,'agent','daemon.ts'),'--session',sessionPath(id)],
    {cwd:ROOT,detached:true,stdio:['ignore',logFd,logFd],windowsHide:true});
  closeSync(logFd);/* o filho já herdou o descritor; a CLI não segura o log aberto */
  child.unref();
  /* Filho que não nasce ou sai cedo falha na hora com o log, não depois de 120 s. */
  let childGone:string|undefined;
  child.once('error',e=>{childGone=`o daemon não nasceu: ${e.message}`;});
  child.once('exit',(code,signal)=>{childGone=`o daemon saiu antes de abrir (código ${code??'?'}, sinal ${signal??'nenhum'})`;});
  session.daemonPid=child.pid??0;
  updateSession(id,{daemonPid:session.daemonPid});
  /* Fecha o que subiu com identidade conferida: /stop pelo token; o filho é nosso
     (handle conhecido), então encerrar o handle não é matar pid do arquivo. */
  const abortStart=async()=>{
    const current=readSession(id)??session;
    const outcome=await stopSession(current,4000).catch(()=>undefined);
    if(child.exitCode===null&&child.signalCode===null){
      try{child.kill();}catch{/* já saiu */}
    }
    if(outcome?.stopped)removeSession(id);
    return outcome;
  };
  type Status={ok?:boolean;state?:{ready?:boolean;fatal?:string};errors?:{count:number};error?:{code?:string;message?:string}};
  const deadline=Date.now()+120000;
  while(Date.now()<deadline){
    if(childGone){
      const tail=logTail(id);
      await abortStart();
      throw new CliError('START_FAILED',`A sessão não abriu: ${childGone}.${tail?' Log: '+tail:''}`);
    }
    try{
      const r=await call<Status>(session,'GET','/status',undefined,2500);
      if(r.ok&&r.data?.ok&&r.data.state?.ready){
        const data={ok:true,action:'agent.start',
          session:{id,project:rel,url:session.url,mode,software,viewport:session.viewport,
            seed,deterministic,recordDir:recordDir??null,
            vitePort,controlPort,chromium:chromium.path,engineVersion,startedAt:session.startedAt},
          project:{id:w.project.id,title:w.project.title},state:r.data.state,errors:r.data.errors};
        return {exit:0,data,text:[
          `Sessão ${id} aberta: ${rel} (${w.project.id} — ${w.project.title})`,
          `Modo: ${mode}${software?', desenho por software':''} · tela ${session.viewport.width}x${session.viewport.height}`,
          ...(deterministic?[`Teste determinístico: semente ${seed}, o tempo só anda com: freedom agent step <N>`]:seed!==null?[`Semente ${seed}`]:[]),
          ...(recordDir?[`Gravando em: ${recordDir} (vídeo, trace, eventos e manifest ao fechar)`]:[]),
          `Página: ${session.url}`,
          `Olhe com: freedom agent inspect --id ${id} · feche com: freedom agent stop --id ${id}`,
        ].join('\n')};
      }
      if(r.ok&&r.data?.ok&&r.data.state?.fatal){
        const fatal=r.data.state.fatal;
        await abortStart();
        throw new CliError('START_FAILED',`A sessão não abriu: ${fatal}`);
      }
      if(r.status===403||r.data?.error?.code==='BAD_TOKEN'){
        await abortStart();
        throw new CliError('START_FAILED',`A sessão não abriu: a porta de controle ${controlPort} respondeu recusando o token (outro programa tomou a porta?). Tente de novo.`);
      }
    }catch(e){if(e instanceof CliError)throw e;/* daemon ainda subindo */}
    await sleep(300);
  }
  const tail=logTail(id);
  const outcome=await abortStart();
  throw new CliError('START_FAILED',`A sessão não abriu em 120 s.${tail?' Log: '+tail:''}`
    +(outcome&&!outcome.stopped?` Sobras: ${outcome.leftovers.join('; ')}`:''));
}

type Status={ok?:boolean;state?:{ready?:boolean;fatal?:string;pageResponsive?:boolean;titleScreen?:boolean;title?:string;url?:string};errors?:{count:number;last?:string[]}};

/** Estado de uma sessão sem efeito destrutivo indevido: a sonda é o /ping (não toca
 *  na página). Só morte confirmada (conexão recusada, fora da janela de abertura e
 *  sem Vite respondendo) limpa o arquivo — e mesmo assim sem matar pid do arquivo.
 *  Timeout, token recusado e Vite órfão são relatados e o arquivo fica. */
async function sessionInfo(s:Session){
  const base={id:s.id,project:s.projectRel,url:s.url,mode:s.mode,software:s.software,viewport:s.viewport,
    startedAt:s.startedAt,engineVersion:s.engineVersion};
  const found=await probe(s);
  if(found.kind==='alive'){
    let state:Status['state'],errors:Status['errors'];
    try{
      const r=await call<Status>(s,'GET','/status',undefined,5000);
      if(r.ok&&r.data?.ok){state=r.data.state;errors=r.data.errors;}
    }catch{/* daemon vivo no /ping; o detalhe da página pode falhar sem mudar isso */}
    return {session:base,running:true,health:'alive' as const,
      state:state??{ready:found.ping.ready,fatal:found.ping.fatal},errors,note:undefined as string|undefined};
  }
  if(found.kind==='bad-token')
    return {session:base,running:false,health:'bad-token' as const,state:undefined,errors:undefined,
      note:`algo escuta na porta de controle ${s.controlPort} mas recusou o token; nada foi morto nem apagado`};
  if(found.kind==='unknown')
    return {session:base,running:false,health:'unreachable' as const,state:undefined,errors:undefined,
      note:`sem resposta ao /ping (${found.message}); timeout não prova morte, nada foi morto nem apagado`};
  /* Conexão recusada: daemon morto. Dentro da janela de abertura (120 s do start)
     pode ser daemon ainda subindo; não limpa. */
  const ageMs=Date.now()-Date.parse(s.startedAt);
  if(ageMs<120000)
    return {session:base,running:false,health:'starting' as const,state:undefined,errors:undefined,
      note:'ainda dentro da janela de abertura; nada foi limpo'};
  if(await viteResponds(s))
    return {session:base,running:false,health:'orphan-vite' as const,state:undefined,errors:undefined,
      note:`daemon morto, mas a porta do Vite ${s.vitePort} ainda responde como servidor do jogo; `+
        `o pid gravado (${s.vitePid||'nenhum'}) não foi morto sem confirmação de identidade — confira o dono da porta e feche à mão se for desta sessão`};
  removeSession(s.id);
  return {session:base,running:false,health:'dead' as const,state:undefined,errors:undefined,
    note:'daemon morto confirmado (conexão recusada) e Vite sem responder; arquivo da sessão removido, nenhum pid foi morto'};
}

async function statusAgent(p:Parsed){
  const only=p.values.get('id');
  const targets=only?[await resolveSession(only)]:listSessions();
  const sessions=[];
  for(const s of targets)sessions.push(await sessionInfo(s));
  const invalidFiles=only?[]:listInvalidSessions();
  const lines=sessions.map(i=>{
    const label=i.health==='alive'?'aberta ':i.health==='dead'?'caída  ':i.health==='starting'?'abrindo':'atenção';
    return `${label} ${i.session.id} — ${i.session.project} (${i.session.mode}, ${i.session.viewport.width}x${i.session.viewport.height})`
      +(i.running?` · carregado: ${i.state?.ready?'sim':'não'} · tela de título: ${i.state?.titleScreen?'sim':'não'}`
        +(i.state?.fatal?` · erro fatal: ${i.state.fatal}`:''):'')
      +(i.note?`\n  ${i.note}`:'');
  });
  for(const f of invalidFiles)
    lines.push(`inválida ${f.file} — ${f.reason}\n  arquivo: ${f.path} (nenhum pid dele foi morto; apague à mão se for resto de sessão morta)`);
  const text=lines.length?lines.join('\n'):'Nenhuma sessão aberta.';
  return {exit:0,data:{ok:true,action:'agent.status',sessions,invalidFiles},text};
}

/** Tira da resposta do olhar da partida o bloco que já veio igual em outra parte dela: as
 *  métricas do perfil vêm em `progression.data.metrics` e na seção `progressionMetrics`
 *  (byte a byte iguais) e o resumo do log vem em `page.runLog` e na seção `runLog`. Só
 *  tira quando as duas partes vieram juntas (pedir só uma devolve tudo como antes) e
 *  devolve o que saiu, para a resposta dizer o que omitiu em vez de calar. */
export function dropRepeatedInspection(data:Record<string,unknown>):string[]{
  const saiu:string[]=[];
  const secoes=((data.inspection as {sections?:{id:string;data?:Record<string,unknown>}[]}|null)?.sections)??[];
  const dadosDe=(id:string)=>secoes.find(s=>s.id===id)?.data;
  const prog=dadosDe('progression'),met=dadosDe('progressionMetrics');
  if(prog&&met&&prog.metrics!==undefined&&JSON.stringify(prog.metrics)===JSON.stringify(met)){
    delete prog.metrics;saiu.push('progression.metrics (já vem em progressionMetrics)');
  }
  const page=data.page as Record<string,unknown>|undefined;
  if(dadosDe('runLog')&&page&&page.runLog!==undefined){
    delete page.runLog;saiu.push('page.runLog (já vem na seção runLog)');
  }
  return saiu;
}

async function inspectAgent(p:Parsed){
  /* Limites antes de resolver sessão: --limit inválido não vira "sem corte". */
  const sections=p.values.get('section')?must(parseSections(p.values.get('section'))):undefined;
  const limit=p.values.get('limit')
    ?intOpt(p,'limit',LIMITS.inspectLimit.min,LIMITS.inspectLimit.max,0):undefined;
  const entity=p.values.get('entity')?must(parseEntityId(p.values.get('entity'))):undefined;
  const s=await resolveSession(p.values.get('id'));
  const query=new URLSearchParams();
  if(sections)query.set('sections',sections.join(','));
  if(limit!==undefined)query.set('limit',String(limit));
  if(entity)query.set('entity',entity);
  const data=await callSession<Record<string,unknown>>(s,'GET','/inspect'+(query.size?'?'+query.toString():''),undefined,45000);
  /* Seção pedida que não voltou é avisada pelo nome: nome errado não parece ausência
     de dado (o conjunto válido é da página; jogo pode registrar seção própria). */
  const returned=new Set(((data.inspection as {sections?:{id:string;data?:{error?:string}}[]}|null)?.sections??[])
    .filter(x=>x.data?.error!=='seção não registrada').map(x=>x.id));
  const missingSections=(sections??[]).filter(name=>!returned.has(name));
  const page=data.page as {title?:string;url?:string;ready?:boolean;titleScreen?:boolean;loading?:boolean;
    canvases?:{w:number;h:number}[];text?:string;perf?:Record<string,number>|null;
    runLog?:{summary?:{entries?:number}}|null};
  const lines=[
    `Sessão ${s.id} — ${s.projectRel} (${s.mode}${s.software?', desenho por software':''}, ${s.viewport.width}x${s.viewport.height})`,
    `Página: "${page?.title??'?'}" ${page?.url??''}`,
    `Jogo carregado: ${page?.ready?'sim':'não'} · tela de título: ${page?.titleScreen?'sim':'não'} · carregando: ${page?.loading?'sim':'não'}`,
    `Canvas: ${(page?.canvases??[]).map(c=>`${c.w}x${c.h}`).join(', ')||'nenhum'}`,
    `Na tela: ${JSON.stringify((page?.text??'').replace(/\s+/g,' ').slice(0,120))}`,
    ((data.inspection as {sections?:{id:string}[]}|null)?.sections?.length
      ?`Seções: ${(data.inspection as {sections:{id:string}[]}).sections.map(x=>x.id).join(', ')}`
      :'Seções: (nenhuma publicada por esta página)'),
    page?.perf?`Contadores: ${Object.entries(page.perf).slice(0,8).map(([k,v])=>`${k}=${v}`).join(' ')}`:'Contadores: (não publicados nesta página)',
    `Log de sessão: ${page?.runLog?.summary?.entries??(page?.runLog?'sem resumo':'não publicado')} entrada(s)`,
    `Erros do navegador: ${Array.isArray(data.errors)?data.errors.length:0}`,
    ...(missingSections.length
      ?[`Seções pedidas que a página não publicou: ${missingSections.join(', ')} (nome errado ou seção ainda não registrada nesta tela)`]
      :[]),
    ...(entity?[(()=>{
      const foundIn=((data.inspection as {sections?:{id:string;data?:{_entity?:{found?:boolean}}}[]}|null)?.sections??[])
        .filter(x=>x.data?._entity?.found).map(x=>x.id);
      return foundIn.length
        ?`Entidade "${entity}": encontrada em ${foundIn.join(', ')} (o resto foi filtrado; conta em _entity.cut).`
        :`Entidade "${entity}": não encontrada em nenhuma seção lida (seções voltaram vazias com _entity.found=false).`;
    })()]:[]),
  ];
  /* Depois de montar as linhas (o contador de entradas do log sai daqui): tira o que veio
     repetido em outra parte da mesma resposta e diz o que tirou. */
  const dedup=dropRepeatedInspection(data);
  if(dedup.length)lines.push(`Blocos repetidos omitidos (já vêm em outra parte da resposta): ${dedup.join('; ')}`);
  return {exit:0,data:{action:'agent.inspect',...data,missingSections,...(dedup.length?{dedup}:{})},text:lines.join('\n')};
}

/** Ajustes de teste (cena de teste): importa a partida descartável, força céu/hora e mira num
 *  morador. Só passa numa sessão em modo de teste — o daemon e a página recusam o resto. */
const DEV_ACTIONS=['import','overrides','clear-overrides','hour','camera','travel','house'];
async function devAgent(words:string[],p:Parsed){
  const action=(words[0]??'').trim();
  if(!DEV_ACTIONS.includes(action))
    throw new CliError('USAGE',`Diga o ajuste: freedom agent dev <${DEV_ACTIONS.join('|')}> [--arg <texto|json>] [--file <arquivo>] [--id <id>]`);
  const file=p.values.get('file'),text=p.values.get('arg');
  let arg:unknown;
  if(action==='import'){
    if(!file)throw new CliError('USAGE','Informe a partida: freedom agent dev import --file <partida.json>');
    const abs=resolve(process.cwd(),file);
    if(!existsSync(abs))throw new CliError('NOT_FOUND',`Arquivo não encontrado: ${abs}`);
    const raw=readFileSync(abs,'utf8');
    if(raw.length>4*1024*1024)
      throw new CliError('USAGE',`Partida grande demais (${Math.round(raw.length/1024)} KB); a partida de teste é pequena.`);
    try{JSON.parse(raw);}catch{throw new CliError('USAGE',`O arquivo não é JSON legível: ${abs}`);}
    arg=raw;
  }else if(action==='overrides'){
    if(!text)throw new CliError('USAGE','Informe os ajustes em JSON: freedom agent dev overrides --arg \'{"sky":"rain"}\'');
    try{arg=JSON.parse(text);}catch{throw new CliError('USAGE','Os ajustes precisam ser JSON (ex.: {"sky":"rain"} ou {"patch":{"sky":"rain"},"duration":24}).');}
  }else if(action==='clear-overrides'){
    arg=undefined;
  }else if(action==='hour'){
    const n=Number(text);
    if(!text||!Number.isFinite(n)||n<0||n>24)throw new CliError('USAGE','A hora pede um número de 0 a 24: freedom agent dev hour --arg 17.5');
    arg=n;
  }else if(action==='travel'){
    if(!text)throw new CliError('USAGE','Diga o mapa: freedom agent dev travel --arg <id do mapa>');
    arg=text;
  }else if(action==='house'){
    if(!text)throw new CliError('USAGE','Diga a casa: freedom agent dev house --arg <id da casa> (ou {"id":"casa","inside":true})');
    try{arg=JSON.parse(text);}catch{arg={id:text,inside:true};}
  }else{
    if(!text)throw new CliError('USAGE','Diga o morador: freedom agent dev camera --arg <id do morador>');
    arg=text;
  }
  const s=await resolveSession(p.values.get('id'));
  const data=await callSession<{dev:string;result:unknown}>(s,'POST','/dev',{action,arg},45000);
  const r=(data.result??{}) as Record<string,unknown>;
  /* A página recusa o que não serve com {error, message}: isso é falha do ajuste, não sucesso. */
  if(typeof r.error==='string')
    return {exit:1,data:{ok:false,action:'agent.dev',session:s.id,dev:action,result:data.result},
      text:`O ajuste de teste "${action}" não entrou: ${String(r.message??r.error)}`};
  const said=action==='camera'?`câmera em ${String(r.person??text)} (${String(r.x??'?')},${String(r.y??'?')})`
    :action==='hour'?`hora ${String(r.hour??'?')}`
    :action==='import'?`partida importada (dia ${String(r.day??'?')}, hora ${String(r.hour??'?')})`
    :action==='travel'?`agora em ${String(r.mapId??text)} (${String(r.people??'?')} pessoa(s) no mapa)`
    :action==='house'?`casa ${String(r.house??text)} ${r.inside?'aberta por dentro':'aberta'}`
    :`céu ${String(r.weather??'?')}`;
  return {exit:0,data:{ok:true,action:'agent.dev',session:s.id,dev:action,result:data.result},
    text:`Ajuste de teste "${action}": ${said}`};
}

async function screenshotAgent(p:Parsed){
  const out=p.values.get('out');
  if(!out)throw new CliError('USAGE','Informe o arquivo: freedom agent screenshot --out <arquivo.png>');
  const abs=resolve(process.cwd(),out);
  mkdirSync(dirname(abs),{recursive:true});
  const s=await resolveSession(p.values.get('id'));
  const data=await callSession<{path:string;bytes:number}>(s,'POST','/screenshot',{out:abs},45000);
  return {exit:0,data:{action:'agent.screenshot',ok:true,session:s.id,...data},
    text:`Foto salva: ${data.path} (${Math.round(data.bytes/1024)} KB)`};
}

async function stopAgent(p:Parsed){
  const only=p.values.get('id');
  const targets=only?[await resolveSession(only)]:listSessions();
  const outcomes:StopOutcome[]=[];
  for(const s of targets)outcomes.push(await stopSession(s));
  const stopped=outcomes.filter(o=>o.stopped).map(o=>o.id);
  const leftovers=outcomes.flatMap(o=>o.leftovers.map(note=>`${o.id}: ${note}`));
  const lines:string[]=[];
  if(stopped.length)lines.push(`Sessão(ões) fechada(s): ${stopped.join(', ')}`);
  if(leftovers.length)lines.push(`Não fechou por completo:\n  ${leftovers.join('\n  ')}`);
  if(!lines.length)lines.push('Nenhuma sessão aberta.');
  return {exit:0,data:{ok:leftovers.length===0,action:'agent.stop',stopped,leftovers,outcomes},
    text:lines.join('\n')};
}

const xy=(value:string,label:string)=>{
  const m=/^(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)$/.exec(value.trim());
  if(!m)throw new CliError('USAGE',`${label} no formato x,y (ex.: 640,360).`);
  const x=must(numInRange(m[1],`${label} (x)`,LIMITS.coord.min,LIMITS.coord.max));
  const y=must(numInRange(m[2],`${label} (y)`,LIMITS.coord.min,LIMITS.coord.max));
  return {x,y};
};

/** Ações de jogador (fase 2): teclado, mouse, roda, toque e espera semântica. Tudo vai pelo
 *  daemon e acontece na página de verdade, como um jogador faria — nada de mexer no estado. */
async function keyAgent(words:string[],p:Parsed){
  const key=words[0];
  if(!key)throw new CliError('USAGE','Diga a tecla: freedom agent key ArrowRight [--hold 500] [--times 3]');
  const hold=intOpt(p,'hold',LIMITS.keyHoldMs.min,LIMITS.keyHoldMs.max,0);
  const times=intOpt(p,'times',LIMITS.keyTimes.min,LIMITS.keyTimes.max,1);
  if(p.flags.has('down')&&p.flags.has('up'))
    throw new CliError('USAGE','Use --down ou --up, não os dois.');
  const s=await resolveSession(p.values.get('id'));
  if(p.flags.has('down')||p.flags.has('up')){
    const mode=p.flags.has('down')?'down':'up';
    const r=await callSession<{key:string;hold:string}>(s,'POST','/act',{type:'key',key,hold:mode});
    return {exit:0,data:{ok:true,action:'agent.key',session:s.id,...r},
      text:mode==='down'?`Tecla ${r.key} apertada e segurada (solte com --up)`:`Tecla ${r.key} solta`};
  }
  /* Prazo do cliente derivado do pedido: segurar e repetir leva o tempo pedido. */
  const r=await callSession<{key:string;times:number;hold:number}>(s,'POST','/act',{type:'key',key,hold,times},
    hold*times+times*250+20000);
  return {exit:0,data:{ok:true,action:'agent.key',session:s.id,...r},
    text:`Tecla ${r.key}${r.times>1?' ×'+r.times:''}${r.hold?` (segurou ${r.hold} ms)`:''}`};
}

async function clickAgent(p:Parsed){
  /* Alvo e botão validados antes de resolver sessão. */
  const at=p.values.get('at'),world=p.values.get('world'),text=p.values.get('text');
  const targets=[at&&'--at',world&&'--world',text&&'--text'].filter(Boolean);
  if(targets.length>1)
    throw new CliError('USAGE',`Diga um alvo só para o clique (recebido: ${targets.join(', ')}).`);
  const button=must(parseButton(p.values.get('button')??'left'));
  const body:Record<string,unknown>={type:'click',button};
  let alvo='';
  if(at){const pt=xy(at,'--at');body.x=pt.x;body.y=pt.y;alvo=`(${pt.x},${pt.y})`;}
  else if(world){const pt=xy(world,'--world');body.world=pt;alvo=`mundo (${pt.x},${pt.y})`;}
  else if(text){body.text=text;alvo=`"${text}" (pelo nome na tela)`;}
  else throw new CliError('USAGE','Diga onde clicar: --at x,y, --world x,y ou --text "Rótulo do botão".');
  const s=await resolveSession(p.values.get('id'));
  const r=await callSession<{x?:number;y?:number;button?:string;text?:string}>(s,'POST','/act',body,30000);
  return {exit:0,data:{ok:true,action:'agent.click',session:s.id,...r},
    text:r.text?`Clique em ${alvo}`:`Clique em ${alvo} (botão ${r.button??'left'})`};
}

async function dragAgent(words:string[],p:Parsed){
  const [fromRaw,toRaw]=words;
  if(!fromRaw||!toRaw)throw new CliError('USAGE','Diga de onde para onde: freedom agent drag 100,200 300,200 [--steps 10] [--hold 80]');
  const from=xy(fromRaw,'origem'),to=xy(toRaw,'destino');
  const steps=intOpt(p,'steps',LIMITS.dragSteps.min,LIMITS.dragSteps.max,10);
  const hold=intOpt(p,'hold',LIMITS.dragHoldMs.min,LIMITS.dragHoldMs.max,80);
  const s=await resolveSession(p.values.get('id'));
  const body:Record<string,unknown>={type:'drag',from,to,steps,hold};
  const r=await callSession<{from:{x:number;y:number};to:{x:number;y:number};steps:number}>(s,'POST','/act',body,
    hold*2+20000);
  return {exit:0,data:{ok:true,action:'agent.drag',session:s.id,...r},
    text:`Arrasto de (${r.from.x},${r.from.y}) até (${r.to.x},${r.to.y}) em ${r.steps} passos`};
}

async function wheelAgent(words:string[],p:Parsed){
  if(!words[0])throw new CliError('USAGE','Diga quanto rolar: freedom agent wheel -240 [--at x,y]');
  const dy=must(numInRange(words[0],'dy da roda',LIMITS.wheelDy.min,LIMITS.wheelDy.max));
  const body:Record<string,unknown>={type:'wheel',dy};
  if(p.values.get('at')){const pt=xy(p.values.get('at')!, '--at');body.x=pt.x;body.y=pt.y;}
  const s=await resolveSession(p.values.get('id'));
  const r=await callSession<{dy:number}>(s,'POST','/act',body);
  return {exit:0,data:{ok:true,action:'agent.wheel',session:s.id,...r},text:`Roda: ${r.dy}`};
}

async function tapAgent(words:string[],p:Parsed){
  const raw=words[0];
  if(!raw)throw new CliError('USAGE','Diga onde tocar: freedom agent tap 640,360');
  const pt=xy(raw,'toque');
  const s=await resolveSession(p.values.get('id'));
  const r=await callSession<{x:number;y:number;touch:boolean}>(s,'POST','/act',{type:'tap',x:pt.x,y:pt.y});
  return {exit:0,data:{ok:true,action:'agent.tap',session:s.id,...r},
    text:`Toque em (${r.x},${r.y})${r.touch?'':' — sessão sem toque: feito com clique'}`};
}

async function waitAgent(p:Parsed){
  const condRaw=p.values.get('for');
  if(!condRaw)throw new CliError('USAGE','Diga o que esperar: --for ready|title|playing|dialog|no-dialog|text:<trecho>|notext:<trecho>|sel:<css>|log>=N');
  const cond=must(parseWaitCondition(condRaw));
  const timeout=intOpt(p,'timeout',LIMITS.waitTimeoutMs.min,LIMITS.waitTimeoutMs.max,15000);
  const s=await resolveSession(p.values.get('id'));
  /* A espera pode durar mais que o prazo normal de uma chamada: o cliente tem de esperar a
     resposta da sessão um pouco além do próprio --timeout, senão uma espera longa e legítima
     (a ilha abrindo, por exemplo) aparecia como "sessão não respondeu" em vez de TIMEOUT. */
  const r=await callSession<{for:string;met:boolean;waitedMs:number}>(s,'POST','/wait',{for:cond,timeoutMs:timeout},
    Math.min(timeout,120000)+8000);
  if(!r.met){
    let hint='';
    try{const d=await diagnoseBundle(s,join(agentHome(),'diag',`${Date.now()}-timeout`),`espera "${cond}" não aconteceu`);hint=`\n  Diagnóstico salvo em ${d.dir}`;}catch{/* melhor esforço */}
    throw new CliError('TIMEOUT',`Esperou "${cond}" por ${r.waitedMs} ms e não aconteceu.${hint}`);
  }
  return {exit:0,data:{ok:true,action:'agent.wait',session:s.id,...r},text:`Aconteceu: ${cond} (${r.waitedMs} ms)`};
}

/** Fase 4: salva um pacote de diagnóstico (inspeção completa, medição curta, log, foto). */
async function diagnoseBundle(s:Session,dir:string,reason:string){
  mkdirSync(dir,{recursive:true});
  const inspect=await callSession<Record<string,unknown>>(s,'GET','/inspect');
  let perf:Record<string,unknown>={};try{perf=await callSession<Record<string,unknown>>(s,'POST','/perf',{seconds:1});}catch{/* página ocupada */}
  let status:Record<string,unknown>={};try{status=await callSession<Record<string,unknown>>(s,'GET','/status');}catch{/* idem */}
  let runLog='';try{runLog=(await callSession<{jsonl?:string}>(s,'GET','/runlog')).jsonl??'';}catch{/* idem */}
  const screen=join(dir,'screen.png');
  let shot=true;try{await callSession(s,'POST','/screenshot',{out:screen});}catch{shot=false;}
  const bundle={at:new Date().toISOString(),reason,kind:'freedom-agent-diagnose',version:1,
    session:{id:s.id,project:s.projectRel,seed:s.seed??null,deterministic:s.deterministic===true,mode:s.mode,viewport:s.viewport},
    inspect,perf,status,runLogTail:runLog.split('\n').filter(Boolean).slice(-20),screen:shot?'screen.png':null};
  writeFileSync(join(dir,'diagnose.json'),JSON.stringify(bundle,null,2)+'\n','utf8');
  return {dir,files:shot?['diagnose.json','screen.png']:['diagnose.json']};
}

async function diagnoseAgent(p:Parsed){
  const out=p.values.get('out');
  const dir=out?resolve(process.cwd(),out):join(agentHome(),'diag',`${Date.now()}-manual`);
  const s=await resolveSession(p.values.get('id'));
  const r=await diagnoseBundle(s,dir,'diagnóstico pedido');
  return {exit:0,data:{ok:true,action:'agent.diagnose',session:s.id,...r},
    text:`Diagnóstico salvo em ${r.dir}: ${r.files.join(', ')}`};
}

/** Fase 4: mede FPS, tempos de quadro e o trabalho do motor por alguns segundos. */
async function perfAgent(p:Parsed){
  const seconds=numOpt(p,'seconds',LIMITS.perfSeconds.min,LIMITS.perfSeconds.max,3);
  const s=await resolveSession(p.values.get('id'));
  /* Prazo do cliente derivado da medição: perf de 30 s não disputa com timeout de 30 s. */
  const raw=await callSession<{bootMs:number|null;software:boolean;mode:string;viewport:{width:number;height:number};
    seconds:number;frames:number;fps:number;frameMs:{avg:number;p50:number;p95:number;p99:number;max:number};
    longFrames:number;counters:{before:Record<string,number>|null;after:Record<string,number>|null};
    canvases:number;heap:number|null;renderer:string}>(s,'POST','/perf',{seconds},seconds*1000+20000);
  const before=raw.counters?.before??{},after=raw.counters?.after??{};
  const perSecond:Record<string,number>={};
  for(const k of ['draws','repaints','signatureChars','charactersListed','worldListings','worldItems','marksListed','spritesTouched','propsScanned','groundPainted','groundWaterPainted','simCopies','treesScanned','fruitSlots','pathCalls','pathCells'])
    if(typeof after[k]==='number'&&typeof before[k]==='number')perSecond[k]=Math.round(((after[k]-before[k])/raw.seconds)*10)/10;
  const out=p.values.get('out');
  const data={ok:true,action:'agent.perf',session:s.id,project:s.projectRel,mode:raw.mode,software:raw.software,
    renderer:raw.renderer,viewport:raw.viewport,bootMs:raw.bootMs,seconds:raw.seconds,frames:raw.frames,
    fps:Math.round(raw.fps*10)/10,
    frameMs:Object.fromEntries(Object.entries(raw.frameMs).map(([k,v])=>[k,Math.round(v*100)/100])),
    longFrames:raw.longFrames,perSecond,canvases:raw.canvases,heap:raw.heap,
    note:raw.software?'Desenho por software (headless): referência, não é medida de GPU real.':'Janela visível.'};
  if(out)writeFileSync(resolve(process.cwd(),out),JSON.stringify(data,null,2)+'\n','utf8');
  return {exit:0,data,text:[
    `Desempenho em ${s.projectRel} por ${raw.seconds}s (${raw.mode}${raw.software?', desenho por software':''} · ${raw.renderer})`,
    `FPS ${Math.round(raw.fps*10)/10} · quadro média ${raw.frameMs.avg.toFixed(1)} ms · p50 ${raw.frameMs.p50.toFixed(1)} · p95 ${raw.frameMs.p95.toFixed(1)} · p99 ${raw.frameMs.p99.toFixed(1)} · pior ${raw.frameMs.max.toFixed(1)} ms`,
    `Quadros longos (>50 ms): ${raw.longFrames} de ${raw.frames} · boot ${raw.bootMs??'?'} ms · canvas ${raw.canvases} px · pilha ${raw.heap?Math.round(raw.heap/1048576)+' MB':'?'}`,
    `Trabalho por segundo: ${Object.entries(perSecond).slice(0,8).map(([k,v])=>k+'='+v).join(' ')||'(contadores não publicados)'}`,
    raw.software?'Em headless o desenho é por software: números de referência, não são benchmark de GPU real.':'',
    ...(out?[`Salvo em: ${resolve(process.cwd(),out)}`]:[]),
  ].filter(Boolean).join('\n')};
}

/** Fase 4: QA visual — foto atual contra a baseline aprovada, com tolerância explícita.
 *  Baseline que falta é criada (e dito), nunca aprovada escondida; --update troca a baseline. */
async function visualAgent(p:Parsed){
  const name=p.values.get('name'),dir=p.values.get('dir');
  if(!name||!dir)throw new CliError('USAGE','Diga o nome e a pasta: freedom agent visual --name <nome> --dir <pasta> [--update] [--tolerance 0.002] [--threshold 32]');
  /* Validação antes de criar pasta, resolver sessão e fotografar: efeito colateral
     nenhum com limite inválido. */
  const tolerance=numOpt(p,'tolerance',LIMITS.tolerance.min,LIMITS.tolerance.max,0.002);
  const threshold=intOpt(p,'threshold',LIMITS.threshold.min,LIMITS.threshold.max,32);
  const safe=name.replace(/[^A-Za-z0-9._-]+/g,'-');
  const folder=resolve(process.cwd(),dir);
  mkdirSync(folder,{recursive:true});
  const s=await resolveSession(p.values.get('id'));
  const baselinePath=join(folder,safe+'.png'),actualPath=join(folder,safe+'.actual.png'),diffPath=join(folder,safe+'.diff.png');
  await callSession<{path:string;bytes:number}>(s,'POST','/screenshot',{out:actualPath},45000);
  const update=p.flags.has('update');
  const base={ok:true as const,action:'agent.visual',name:safe,dir:folder,session:s.id,tolerance,threshold,
    baseline:baselinePath,actual:actualPath,seed:s.seed??null,deterministic:s.deterministic===true,
    renderer:s.software?'software':'gpu',viewport:s.viewport};
  const existed=existsSync(baselinePath);
  if(!existed||update){
    copyFileSync(actualPath,baselinePath);
    const data={...base,match:true,created:!existed,updated:update,baselineApproved:false};
    return {exit:0,data,text:`Baseline ${existed?'atualizada':'criada'} em ${baselinePath} — ainda não foi comparada. Confira a imagem; --update troca a baseline de propósito.`};
  }
  const cmp=comparePng(decodePng(readFileSync(baselinePath)),decodePng(readFileSync(actualPath)),threshold);
  writeFileSync(diffPath,encodePng(cmp.diff??decodePng(readFileSync(actualPath))));
  const match=cmp.sameSize&&cmp.ratio<=tolerance;
  const data={...base,match,ratio:Math.round(cmp.ratio*100000)/100000,different:cmp.different,total:cmp.total,
    sameSize:cmp.sameSize,diff:diffPath,width:cmp.width,height:cmp.height};
  const out=p.values.get('out');
  if(out)writeFileSync(resolve(process.cwd(),out),JSON.stringify(data,null,2)+'\n','utf8');
  if(!match){
    let note='';
    try{const d=await diagnoseBundle(s,join(agentHome(),'diag',`${Date.now()}-visual`),`diferença visual em ${safe}`);note=`\n  Diagnóstico salvo em ${d.dir}`;}catch{/* melhor esforço */}
    return {exit:EXIT.VISUAL_DIFF,data,text:`Diferente: ${(cmp.ratio*100).toFixed(3)}% dos pixels (${cmp.different} de ${cmp.total}) — acima da tolerância ${(tolerance*100).toFixed(3)}%.\n  baseline:  ${baselinePath}\n  atual:     ${actualPath}\n  diferença: ${diffPath}${note}`};
  }
  return {exit:0,data,text:`Igual o bastante: ${(cmp.ratio*100).toFixed(3)}% dos pixels diferem (${cmp.different} de ${cmp.total}), tolerância ${(tolerance*100).toFixed(3)}%.\n  diferença: ${diffPath}`};
}

/** Fase 3: avança o tempo do jogo em turnos explícitos (sessão com --deterministic). */
async function stepAgent(words:string[],p:Parsed){
  const ticks=words[0]===undefined?1
    :must(intInRange(words[0],'turnos do step',LIMITS.stepTicks.min,LIMITS.stepTicks.max));
  const s=await resolveSession(p.values.get('id'));
  /* Prazo do cliente derivado dos turnos, alinhado ao prazo do daemon. */
  const r=await callSession<{ticks:number;hash:string|null;checkpoint:number}>(s,'POST','/step',{ticks},30000+ticks*60);
  return {exit:0,data:{ok:true,action:'agent.step',session:s.id,...r},
    text:`Passou ${r.ticks} turno(s) · hash ${r.hash??'?'} · checkpoint ${r.checkpoint}`};
}

type ReplayManifest={version?:number;kind?:string;project?:string;seed?:number|null;deterministic?:boolean;
  viewport?:{width:number;height:number};
  actions?:{at?:number;type:string;[key:string]:unknown}[];
  checkpoints?:{after:number;hash:string|null;ticks?:number}[]};

/** Fase 3: repete uma gravação (sessão nova, mesma semente e modo de teste), ação por ação,
 *  e compara o hash do estado em cada checkpoint. Diferença vira divergência, não silêncio. */
async function replayAgent(words:string[],p:Parsed){
  const target=words[0];
  if(!target)throw new CliError('USAGE','Diga a gravação: freedom agent replay <pasta-ou-manifest.json>');
  const abs=resolve(process.cwd(),target);
  const manifestPath=abs.toLowerCase().endsWith('.json')?abs:join(abs,'manifest.json');
  if(!existsSync(manifestPath))throw new CliError('PROJECT_NOT_FOUND',`Gravação não encontrada: ${manifestPath}`);
  let m:ReplayManifest;
  try{m=JSON.parse(readFileSync(manifestPath,'utf8')) as ReplayManifest;}
  catch(e){throw new CliError('USAGE','O manifest não é JSON válido: '+String(e));}
  if(m.kind!=='freedom-agent-recording'||!Array.isArray(m.actions))
    throw new CliError('USAGE','Esse arquivo não é um manifest de gravação do agente.');
  if(!m.deterministic)
    throw new CliError('USAGE','A gravação não foi feita em modo de teste (start --deterministic): sem isso o tempo anda pelo relógio e o estado não é comparável. Grave de novo assim.');
  const values=new Map<string,string>([
    ['project',resolve(ROOT,m.project??'')],
    ['seed',String(m.seed??1)],
  ]);
  if(m.viewport?.width&&m.viewport?.height)values.set('viewport',`${m.viewport.width}x${m.viewport.height}`);
  const started=await startAgent({words:[],flags:new Set<string>(['deterministic']),values});
  const id=(started.data as {session?:{id?:string}}).session?.id??'';
  const s=readSession(id);
  if(!s)throw new CliError('START_FAILED','A sessão do replay abriu mas não foi encontrada.');
  const cps=new Map<number,{hash:string|null}>();
  for(const c of m.checkpoints??[])cps.set(c.after,{hash:c.hash??null});
  const results:{index:number;type:string;match?:boolean;recorded?:string|null;replay?:string|null}[]=[];
  let divergences=0;
  try{
    for(let i=0;i<m.actions.length;i++){
      const a=m.actions[i];
      let checked:string|null|undefined;
      if(a.type==='step'){
        const ticks=Number(a.ticks??1);
        const r=await callSession<{hash:string|null}>(s,'POST','/step',{ticks},30000+ticks*60);
        checked=r.hash??null;
      }else if(a.type==='key'){
        const body:Record<string,unknown>={type:'key',key:a.key};
        if(a.hold==='down'||a.hold==='up')body.hold=a.hold;
        else{body.times=a.times??1;body.hold=a.hold??0;}
        await callSession(s,'POST','/act',body);
      }else if(a.type==='click'){
        if(typeof a.text==='string'&&a.text)await callSession(s,'POST','/act',{type:'click',text:a.text});
        else await callSession(s,'POST','/act',{type:'click',x:a.x,y:a.y,button:a.button??'left'});
      }else if(a.type==='drag'||a.type==='wheel'||a.type==='tap'){
        await callSession(s,'POST','/act',{type:a.type,from:a.from,to:a.to,steps:a.steps,hold:a.hold,dy:a.dy,x:a.x,y:a.y});
      }else if(a.type==='wait'){
        const waitMs=Number(a.timeoutMs??15000);
        const r=await callSession<{met?:boolean}>(s,'POST','/wait',{for:a.for,timeoutMs:waitMs},waitMs+8000);
        if(r.met===false)throw new CliError('TIMEOUT',`No replay, a espera "${String(a.for)}" não aconteceu.`);
      }else{
        results.push({index:i,type:String(a.type)});
        continue;
      }
      const wants=cps.get(i+1);
      if(wants&&a.type==='step'){
        const match=(wants.hash??null)===(checked??null);
        if(!match)divergences++;
        results.push({index:i,type:'step',match,recorded:wants.hash??null,replay:checked??null});
      }else results.push({index:i,type:String(a.type)});
    }
  }finally{
    try{await stopAgent({words:[],flags:new Set<string>(),values:new Map<string,string>([['id',s.id]])});}catch{/* já fechou */}
  }
  const compared=results.filter(r=>r.match!==undefined);
  const matched=compared.filter(r=>r.match).length;
  const data={ok:divergences===0,action:'agent.replay',manifest:manifestPath,project:m.project??null,session:s.id,
    total:m.actions.length,compared:compared.length,matched,divergences,results};
  const text=[
    `Replay de ${m.actions.length} ação(ões) em ${m.project??'?'} (semente ${m.seed??1})`,
    compared.length?`Checkpoints comparados: ${compared.length} · iguais: ${matched} · diferentes: ${divergences}`
      :'Sem checkpoints para comparar (grave com --deterministic e dê passos com agent step).',
    ...compared.slice(0,8).map((r,j)=>`  #${j+1} ${r.match?'igual  ':'DIFERE '} gravado ${r.recorded??'?'} · replay ${r.replay??'?'}`),
  ].join('\n');
  return {exit:divergences===0?EXIT.OK:EXIT.REPLAY_DIFF,data,text};
}


const compact=(data:unknown)=>JSON.stringify(data,null,2);
/* --limit fora da faixa é USAGE, não grampeado em silêncio para 200. */
function limitOf(p:Parsed,fallback=20){
  return intOpt(p,'limit',LIMITS.listLimit.min,LIMITS.listLimit.max,fallback);
}
/** --lists: como a resposta trata lista grande. Sem a opção vale o padrão (resumo). */
function listsOf(p:Parsed):'summary'|'full'|undefined{
  return p.values.has('lists')?must(parseLists(p.values.get('lists'))):undefined;
}
async function knowledge(){return import('./agent/knowledge.ts');}
async function contextCommand(words:string[],p:Parsed){
  const query=words.join(' ');if(!query)throw new CliError('USAGE','Use: freedom context <termo>');
  const limit=limitOf(p);
  const tokens=p.values.get('tokens')
    ?intOpt(p,'tokens',LIMITS.tokens.min,LIMITS.tokens.max,0):0;
  const fields=p.values.has('fields')?must(parseQueryFields(p.values.get('fields'))):undefined;
  const lists=listsOf(p);
  const k=await knowledge(),index=await k.buildIndex(ROOT,{full:p.flags.has('full')});
  let data=k.contextOf(index,query,limit,{fields,lists});
  if(tokens>0){while(data.results.length>1&&k.estimateTokens(JSON.stringify(data).length)>tokens)data={...data,results:data.results.slice(0,-1)};}
  /* Linha humana: com --fields só volta o que foi pedido, então a linha usa o que houver. */
  const linha=(r:Record<string,unknown>)=>{
    if(typeof r.path!=='string')return JSON.stringify(r);
    const tok=typeof r.estimatedTokens==='number'?r.estimatedTokens:'?';
    const resp=typeof r.responsibility==='string'?r.responsibility:'';
    return `${r.path} (${tok} tok est.) ${resp}`.trim();
  };
  return {exit:0,data:{ok:true,action:'context',...data},text:data.results.map(r=>linha(r as Record<string,unknown>)).join('\n')};
}
async function codeCommand(words:string[],p:Parsed){
  const chars=intOpt(p,'chars',LIMITS.chars.min,LIMITS.chars.max,12000);
  if(p.values.get('limit'))limitOf(p);
  const [sub,...rest]=words,target=rest.join(' ');
  /* --lines (só code read) e --fields (só code outline) são conferidos antes de indexar:
     opção na sub-ação errada é erro nomeado, não opção que ninguém lê. */
  const lines=sub==='read'&&p.values.has('lines')?must(parseLineRange(p.values.get('lines'))):undefined;
  const fields=sub==='outline'&&p.values.has('fields')?must(parseQueryFields(p.values.get('fields'))):undefined;
  const parts=sub==='outline'&&p.values.has('parts')?must(parseOutlineParts(p.values.get('parts'))):undefined;
  const lists=listsOf(p);
  if(p.values.has('lines')&&sub!=='read')
    throw new CliError('USAGE','--lines só vale no code read (ex.: freedom code read Game --lines 120-160).');
  if(p.values.has('fields')&&sub!=='outline')
    throw new CliError('USAGE','--fields só vale no code outline (ex.: freedom code outline <arquivo> --fields name,line). Em consulta e contexto use o --fields deles.');
  if(p.values.has('parts')&&sub!=='outline')
    throw new CliError('USAGE','--parts só vale no code outline (ex.: freedom code outline <arquivo> --parts symbols,exports).');
  if(p.values.has('lists')&&sub!=='outline')
    throw new CliError('USAGE','--lists só vale no code outline (é a única do code com lista grande); em consulta e contexto use o --lists deles.');
  if(fields&&parts&&!parts.includes('symbols'))
    throw new CliError('USAGE','--fields projeta os símbolos do mapa: peça symbols em --parts (ex.: --parts symbols --fields name,line).');
  const k=await knowledge(),index=await k.buildIndex(ROOT,{full:p.flags.has('full')});
  if(sub==='index'){const data={ok:true,action:'code.index',files:index.files.length,reparsed:index.reparsed,reused:index.reused,removed:index.removed,builtAt:index.builtAt,...k.measureRepo(ROOT,index)};return {exit:0,data,text:`Índice: ${data.files} arquivos, ${data.reparsed} reparseados, ${data.reused} reusados, ${data.removed} removidos.`};}
  if(!sub||!target)throw new CliError('USAGE','Use: freedom code find|read|references|impact <símbolo>, code outline <arquivo> ou code index');
  try{
    const data=sub==='find'?{ok:true,action:'code.find',results:k.findSymbols(index,target)}
      :sub==='read'?{ok:true,action:'code.read',results:k.readSymbol(ROOT,index,target,chars,lines?{lines}:undefined)}
      :sub==='references'?{ok:true,action:'code.references',...k.references(ROOT,index,target,limitOf(p,60))}
      :sub==='impact'?{ok:true,action:'code.impact',...k.impact(ROOT,index,target)}
      :sub==='outline'?{ok:true,action:'code.outline',...k.outline(index,target,{fields,parts,lists})}:null;
    if(!data)throw new CliError('USAGE','Use: freedom code find|read|references|impact|outline|index');
    return {exit:0,data,text:compact(data)};
  }catch(e){if(e instanceof CliError)throw e;throw new CliError('NOT_FOUND',e instanceof Error?e.message:String(e));}
}
async function queryCommand(words:string[],p:Parsed){
  const [kind,id,extra]=words,project=p.values.get('project');
  if(!kind||!project)throw new CliError('USAGE','Use: freedom query <coleção> [id] --project <arquivo>');
  if(extra!==undefined)
    throw new CliError('USAGE',`Sobrou ${JSON.stringify(extra)} depois de ${[kind,id].filter(Boolean).join(' ')}: use freedom query <coleção> [id] --project <arquivo> (filtros vão em --category/--milestone/--trait/--requires/--where).`);
  const filters:Record<string,string>={};
  for(const key of ['category','milestone','trait','requires'])if(p.values.has(key))filters[key]=p.values.get(key)!;
  for(const pair of (p.values.get('where')||'').split('\n').filter(Boolean)){const i=pair.indexOf('=');if(i<1)throw new CliError('USAGE','--where campo=valor');filters[pair.slice(0,i)]=pair.slice(i+1);}
  const limit=limitOf(p,30);
  const fields=p.values.has('fields')?must(parseQueryFields(p.values.get('fields'))):undefined;
  const lists=listsOf(p);
  const k=await knowledge();
  try{const data={ok:true,action:'query',...k.queryProject(k.loadProject(resolve(process.cwd(),project),p.values.get('progression')?resolve(process.cwd(),p.values.get('progression')!):undefined),kind,id,filters,limit,{fields,lists})};
    return {exit:0,data,text:compact(data)};}
  catch(e){throw new CliError('INVALID_PROJECT',e instanceof Error?e.message:String(e));}
}
async function editCommand(words:string[],p:Parsed){
  const project=p.values.get('project');if(!project)throw new CliError('USAGE','Informe --project <arquivo>.');
  const k=await knowledge(),file=resolve(process.cwd(),project);
  try{
    if(words[0]==='undo'){
      const data=p.values.get('progression')?k.undoEdit(resolve(process.cwd(),p.values.get('progression')!)):k.undoLastEdit(file);
      return {exit:0,data,text:`Edição desfeita em ${data.file}.`};
    }
    const editOptions={apply:p.flags.has('apply')&&!p.flags.has('dry-run'),progressionFile:p.values.get('progression')?resolve(process.cwd(),p.values.get('progression')!):undefined,expectHash:p.values.get('expect-hash'),lists:listsOf(p)};
    if(words[0]==='progression'){
      if(words[1]==='batch'){
        const opsFile=p.values.get('ops');
        if(!opsFile)throw new CliError('USAGE','Use: freedom edit progression batch --project <arquivo> --ops <operacoes.json> [--apply]');
        let raw:unknown;try{raw=JSON.parse(readFileSync(resolve(process.cwd(),opsFile),'utf8'));}
        catch(e){throw new CliError('USAGE',`Arquivo de operações inválido (${opsFile}): ${e instanceof Error?e.message:String(e)}`);}
        const data=k.editProgressionBatch(file,k.parseProgressionBatchOps(raw),editOptions);
        return {exit:0,data,text:compact(data)};
      }
      const path=words[1],set=p.values.get('set');
      if(!path||!set)throw new CliError('USAGE','Use: freedom edit progression <caminho> --project <arquivo> --set campo=valor [--apply] (ex.: itemPrices --set maca=12, offers.maca --set price=12, buildings.casa --set hours=6, milestones.list.0 --set day=3)');
      const assignments=set.split('\n').flatMap(x=>k.parseAssignments(x));
      const data=k.editProgression(file,path,assignments,editOptions);
      return {exit:0,data,text:compact(data)};
    }
    if(words[0]==='batch'){
      const opsFile=p.values.get('ops');
      if(!opsFile)throw new CliError('USAGE','Use: freedom edit batch --project <arquivo> --ops <operacoes.json> [--apply]');
      let raw:unknown;try{raw=JSON.parse(readFileSync(resolve(process.cwd(),opsFile),'utf8'));}
      catch(e){throw new CliError('USAGE',`Arquivo de operações inválido (${opsFile}): ${e instanceof Error?e.message:String(e)}`);}
      const data=k.editBatch(file,k.parseBatchOps(raw),editOptions);
      return {exit:0,data,text:compact(data)};
    }
    const [kind,id]=words,set=p.values.get('set');
    if(!kind||!id||!set)throw new CliError('USAGE','Use: freedom edit <coleção> <id> --project <arquivo> --set campo=valor [--apply]');
    const assignments=set.split('\n').flatMap(x=>k.parseAssignments(x));
    const data=k.editProject(file,kind,id,assignments,editOptions);
    return {exit:0,data,text:compact(data)};
  }catch(e){
    if(e instanceof CliError)throw e;
    throw new CliError('INVALID_PROJECT',e instanceof Error?e.message:String(e));
  }
}
const TEST_DOMAINS:Record<string,string[]>={fishing:['fishing','fish'],construction:['construction','build'],inventory:['inventory','storage','bag'],relationships:['friendship','relationship','social','bond'],visitors:['visitor','visit'],save:['save','autosave'],performance:['perf','performance','ground-lod','benchmark'],first:['first-steps'],steps:['first-steps'],'first-steps':['first-steps'],notifications:['notification'],progression:['milestone','jornada','progression'],dialogue:['dialogue'],economy:['economy','market','storage'],climate:['weather','storm'],animals:['animal','farm'],ui:['ui','hud','screen','menu']};
async function testCommand(words:string[],p:Parsed){
  const domain=words.join('-')||'affected',k=await knowledge(),index=await k.buildIndex(ROOT);
  const all=index.files.filter(f=>f.path.startsWith('tests/')&&f.path.endsWith('.test.ts')).map(f=>f.path);
  let selected:string[]=[];
  if(domain==='all')selected=all;
  else if(domain==='affected'){
    const explicit=(p.values.get('files')||'').split(',').map(x=>x.trim()).filter(Boolean);
    let changed=explicit;
    if(!changed.length){const git=spawnSync('git',['status','--porcelain'],{cwd:ROOT,encoding:'utf8'});changed=(git.stdout||'').split('\n').map(l=>l.slice(3).trim()).filter(Boolean);}
    const changedSet=new Set(changed);
    selected=all.filter(t=>changedSet.has(t)||index.files.find(f=>f.path===t)?.imports.some(i=>changedSet.has(k.resolveImport(t,i.from)||'')));
    if(!selected.length)selected=['tests/freedom-cli.test.ts'];
  }else{
    const needles=TEST_DOMAINS[domain]||[domain];
    selected=all.filter(t=>needles.some(n=>t.toLowerCase().includes(n)||index.files.find(f=>f.path===t)?.tests.some(x=>x.name.toLowerCase().includes(n))));
  }
  if(!selected.length)throw new CliError('NOT_FOUND',`Nenhum teste para: ${domain}`);
  const started=Date.now(),run=spawnSync(process.execPath,['--test',...selected],{cwd:ROOT,encoding:'utf8',timeout:600000,maxBuffer:8*1024*1024});
  const output=(run.stdout||'')+(run.stderr||''),tail=output.trim().split('\n').slice(-30).join('\n');
  const data={ok:run.status===0,action:'test',domain,selected,durationMs:Date.now()-started,exitCode:run.status,outputTail:tail};
  return {exit:run.status===0?0:1,data,text:`${selected.length} arquivo(s) de teste em ${data.durationMs} ms — ${run.status===0?'verde':'FALHOU'}\n${tail}`};
}

/** Destino de medição (--out do doctor/benchmark): pasta vira arquivo com data-hora
 *  no nome (benchmark-2027-01-01T15-58-02-123Z.json); caminho .json é o nome exato.
 *  Nunca sobrescreve medição anterior: a gravação é exclusiva (flag wx), nome exato
 *  ocupado é recusado antes de medir e, na pasta, colisão ganha sufixo -2, -3... */
type OutTarget={kind:'file'|'dir';path:string};
function prepareOut(out:string|undefined):OutTarget|undefined{
  if(!out)return undefined;
  const abs=resolve(process.cwd(),out);
  try{
    if(/\.json$/i.test(abs)){
      if(existsSync(abs))
        throw new CliError('USAGE',`--out já existe e não será sobrescrito: ${abs}. Escolha outro nome ou uma pasta (aí o nome leva a data).`);
      mkdirSync(dirname(abs),{recursive:true});
      return {kind:'file',path:abs};
    }
    mkdirSync(abs,{recursive:true});
    return {kind:'dir',path:abs};
  }catch(e){
    if(e instanceof CliError)throw e;
    throw new CliError('USAGE',`--out não é utilizável (${abs}): ${e instanceof Error?e.message:String(e)}. Use uma pasta ou um arquivo .json novo.`);
  }
}
function saveMeasurement(target:OutTarget,prefix:string,measuredAt:string,data:Record<string,unknown>):string{
  const stamp=measuredAt.replaceAll(':','-').replace('.','-');
  for(let n=1;;n++){
    const file=target.kind==='file'?target.path:join(target.path,`${prefix}-${stamp}${n>1?'-'+n:''}.json`);
    data.savedTo=file;
    try{writeFileSync(file,JSON.stringify(data,null,2)+'\n',{encoding:'utf8',flag:'wx'});return file;}
    catch(e){
      if((e as NodeJS.ErrnoException).code==='EEXIST'){
        if(target.kind==='file')
          throw new CliError('USAGE',`--out já existe e não será sobrescrito: ${file}. Escolha outro nome ou uma pasta (aí o nome leva a data).`);
        continue;
      }
      throw new CliError('USAGE',`Não consegui salvar a medição em ${file}: ${e instanceof Error?e.message:String(e)}`);
    }
  }
}
/** Comparação de duas medições salvas de benchmark (antes/depois): só leitura,
 *  delta por tarefa e nos totais, regressão (piora) destacada. Tarefa pulada ou
 *  só de um lado volta com o motivo, nunca com delta inventado; arquivo que não
 *  é medição de benchmark (ex.: doctor) é recusado nomeando arquivo e campo. */
type BenchTask={ms:number;outputBytes:number;estimatedTokens:number;printedBytes?:number;printedEstimatedTokens?:number}|{skipped:true;reason:string};
type BenchFile={file:string;measuredAt:string;platform?:string;node?:string;repeat?:number;
  project?:string;tasks:Record<string,BenchTask>;totals:Record<string,number>};
function readBenchmarkFile(arg:string):BenchFile{
  const file=resolve(process.cwd(),arg);
  if(!existsSync(file))throw new CliError('NOT_FOUND',`Medição não encontrada: ${file}`);
  let raw:unknown;
  try{raw=JSON.parse(readFileSync(file,'utf8'));}
  catch(e){throw new CliError('USAGE',`Medição com JSON inválido (${file}): ${e instanceof Error?e.message:String(e)}`);}
  const d=raw as Record<string,unknown>;
  if(!d||typeof d!=='object'||Array.isArray(d))
    throw new CliError('USAGE',`Medição inválida (${file}): o conteúdo não é um objeto de benchmark.`);
  if(d.action!=='benchmark')
    throw new CliError('USAGE',`Arquivo não é medição de benchmark (${file}): action=${JSON.stringify(d.action??null)}, esperado "benchmark" (doctor não compara aqui).`);
  for(const field of ['measuredAt','tasks','totals'])
    if(d[field]===undefined||d[field]===null)
      throw new CliError('USAGE',`Medição sem o campo ${field} (${file}): não dá para comparar sem inventar número.`);
  if(typeof d.measuredAt!=='string'||typeof d.tasks!=='object'||Array.isArray(d.tasks)
    ||typeof d.totals!=='object'||Array.isArray(d.totals))
    throw new CliError('USAGE',`Medição com campo no formato errado (${file}): measuredAt, tasks e totals precisam vir como o benchmark grava.`);
  const tasks=d.tasks as Record<string,BenchTask>;
  for(const [name,task] of Object.entries(tasks)){
    const t=task as Record<string,unknown>;
    if(!t||typeof t!=='object')
      throw new CliError('USAGE',`Medição com tarefa ${name} inválida (${file}).`);
    if(t.skipped===true)continue;
    for(const field of ['ms','outputBytes','estimatedTokens'])
      if(typeof t[field]!=='number'||!Number.isFinite(t[field] as number))
        throw new CliError('USAGE',`Medição com tarefa ${name} sem ${field} numérico (${file}): não dá para comparar sem inventar número.`);
    for(const field of ['printedBytes','printedEstimatedTokens'])
      if(t[field]!==undefined&&(typeof t[field]!=='number'||!Number.isFinite(t[field] as number)))
        throw new CliError('USAGE',`Medição com tarefa ${name} com ${field} que não é número (${file}).`);
  }
  const totals=d.totals as Record<string,unknown>;
  for(const field of ['outputBytes','estimatedTokens'])
    if(typeof totals[field]!=='number'||!Number.isFinite(totals[field] as number))
      throw new CliError('USAGE',`Medição sem totals.${field} numérico (${file}).`);
  const project=(d.project as {file?:unknown}|undefined)?.file;
  return {file,measuredAt:d.measuredAt,platform:typeof d.platform==='string'?d.platform:undefined,
    node:typeof d.node==='string'?d.node:undefined,repeat:typeof d.repeat==='number'?d.repeat:undefined,
    project:typeof project==='string'?project:undefined,tasks,
    totals:Object.fromEntries(Object.entries(totals).filter(([,v])=>typeof v==='number')) as Record<string,number>};
}
const round1=(n:number)=>Math.round(n*10)/10;
function metricDelta(before:number,after:number){
  const delta=round1(after-before);
  return {before,after,delta,deltaPct:before===0?null:round1(delta/before*100),regression:delta>0};
}
function benchmarkCompare(words:string[],p:Parsed){
  if(words.length!==3)
    throw new CliError('USAGE','Use: freedom benchmark compare <antes.json> <depois.json> [--json]');
  for(const key of p.values.keys())
    throw new CliError('USAGE',`--${key} não vale no benchmark compare (ele só lê duas medições salvas); tire a opção.`);
  for(const flag of p.flags)
    if(flag!=='json'&&flag!=='compact')
      throw new CliError('USAGE',`--${flag} não vale no benchmark compare (ele só lê duas medições salvas); tire a opção.`);
  const before=readBenchmarkFile(words[1]),after=readBenchmarkFile(words[2]);
  const names=[...Object.keys(before.tasks),...Object.keys(after.tasks).filter(n=>!(n in before.tasks))];
  const tasks:Record<string,unknown>={},regressions:string[]=[];
  let compared=0,improved=0,worsened=0,unchanged=0;
  for(const name of names){
    const b=before.tasks[name],a=after.tasks[name];
    if(!b){tasks[name]={status:'onlyAfter'};continue;}
    if(!a){tasks[name]={status:'onlyBefore'};continue;}
    const bSkip='skipped'in b&&b.skipped,aSkip='skipped'in a&&a.skipped;
    if(bSkip||aSkip){
      tasks[name]={status:'skipped',skippedIn:bSkip&&aSkip?'both':bSkip?'before':'after',
        reason:bSkip?(b as {reason?:string}).reason??'pulada sem motivo registrado':(a as {reason?:string}).reason??'pulada sem motivo registrado'};
      continue;
    }
    const bm=b as Extract<BenchTask,{ms:number}>,am=a as Extract<BenchTask,{ms:number}>;
    const ms=metricDelta(bm.ms,am.ms),outputBytes=metricDelta(bm.outputBytes,am.outputBytes),
      estimatedTokens=metricDelta(bm.estimatedTokens,am.estimatedTokens);
    /* Tamanho impresso (com recuo) só entra na comparação quando as duas medições o têm:
       medição antiga não vira número inventado. */
    const printedBytes=bm.printedBytes!==undefined&&am.printedBytes!==undefined
      ?metricDelta(bm.printedBytes,am.printedBytes):undefined;
    const printedEstimatedTokens=bm.printedEstimatedTokens!==undefined&&am.printedEstimatedTokens!==undefined
      ?metricDelta(bm.printedEstimatedTokens,am.printedEstimatedTokens):undefined;
    const regression=ms.regression||outputBytes.regression||estimatedTokens.regression
      ||!!printedBytes?.regression||!!printedEstimatedTokens?.regression;
    tasks[name]={status:'compared',ms,outputBytes,estimatedTokens,regression,
      ...(printedBytes?{printedBytes}:{}),...(printedEstimatedTokens?{printedEstimatedTokens}:{})};
    compared++;
    if(regression){regressions.push(name);worsened++;}
    else if(ms.delta<0||outputBytes.delta<0||estimatedTokens.delta<0||(printedBytes?.delta??0)<0)improved++;
    else unchanged++;
  }
  const totalOf=(field:string)=>before.totals[field]!==undefined&&after.totals[field]!==undefined
    ?metricDelta(before.totals[field],after.totals[field]):undefined;
  const totals={outputBytes:totalOf('outputBytes'),estimatedTokens:totalOf('estimatedTokens'),
    printedBytes:totalOf('printedBytes'),printedEstimatedTokens:totalOf('printedEstimatedTokens'),
    referenceDumpBytes:totalOf('referenceDumpBytes'),
    measuredTasks:totalOf('measuredTasks'),skippedTasks:totalOf('skippedTasks')};
  const totalsRegression=!!(totals.outputBytes?.regression||totals.estimatedTokens?.regression
    ||totals.printedBytes?.regression||totals.printedEstimatedTokens?.regression);
  const warnings:string[]=[];
  const soAntes=names.filter(n=>(tasks[n] as {status?:string}).status==='onlyBefore');
  const soDepois=names.filter(n=>(tasks[n] as {status?:string}).status==='onlyAfter');
  if(soAntes.length||soDepois.length)
    warnings.push(`Lista de tarefas diferente (${soAntes.length?`só antes: ${soAntes.join(', ')}`:''}${soAntes.length&&soDepois.length?'; ':''}${soDepois.length?`só depois: ${soDepois.join(', ')}`:''}): os totais somam tarefas diferentes, compare tarefa a tarefa em vez do total.`);
  if(before.platform!==after.platform)
    warnings.push(`Plataformas diferentes (${before.platform??'?'} → ${after.platform??'?'}): ms de máquinas diferentes não se subtrai como ganho nem como perda.`);
  if(before.repeat!==after.repeat)
    warnings.push(`Repetições diferentes (--repeat ${before.repeat??'?'} → ${after.repeat??'?'}): a mediana fica mais ou menos estável, compare com cuidado.`);
  if(before.project!==after.project)
    warnings.push(`Projetos diferentes (${before.project??'?'} → ${after.project??'?'}): bytes e tarefas puladas podem mudar pelo dado, não pelo fluxo.`);
  if(before.node!==after.node)
    warnings.push(`Node diferente (${before.node??'?'} → ${after.node??'?'}).`);
  const head=(m:BenchFile)=>({file:m.file,measuredAt:m.measuredAt,platform:m.platform??null,
    node:m.node??null,repeat:m.repeat??null,project:m.project??null});
  const data={ok:true,action:'benchmark.compare',before:head(before),after:head(after),tasks,totals,
    summary:{compared,improved,worsened,unchanged,regressions,totalsRegression},
    warnings,
    note:'Delta positivo é piora (regressão destacada); percentual com base zero volta null. Token estimado da ferramenta não é fatura de modelo.'};
  const fmt=(m:{before:number;after:number;delta:number;deltaPct:number|null})=>
    `${m.before} → ${m.after} (${m.delta>0?'+':''}${m.delta}${m.deltaPct===null?'':`, ${m.deltaPct>0?'+':''}${m.deltaPct}%`})`;
  const lines=[`Benchmark ${before.measuredAt} → ${after.measuredAt}`,
    ...names.map(name=>{
      const t=tasks[name] as {status:string;ms?:ReturnType<typeof metricDelta>;outputBytes?:ReturnType<typeof metricDelta>;
        estimatedTokens?:ReturnType<typeof metricDelta>;printedBytes?:ReturnType<typeof metricDelta>;
        regression?:boolean;skippedIn?:string;reason?:string};
      if(t.status==='compared')
        return `${t.regression?'REGRESSÃO ':''}${name}: ms ${fmt(t.ms!)} · bytes ${fmt(t.outputBytes!)} · tokens est. ${fmt(t.estimatedTokens!)}`
          +(t.printedBytes?` · impressos ${fmt(t.printedBytes)}`:'');
      if(t.status==='skipped')return `${name}: pulada em ${t.skippedIn==='both'?'antes e depois':t.skippedIn==='before'?'antes':'depois'} (${t.reason}), sem delta`;
      return `${name}: só ${t.status==='onlyBefore'?'antes':'depois'}, sem delta`;
    }),
    `${totalsRegression?'REGRESSÃO ':''}totais: bytes ${fmt(totals.outputBytes!)} · tokens est. ${fmt(totals.estimatedTokens!)}`
      +(totals.printedBytes?` · impressos ${fmt(totals.printedBytes)}`:''),
    ...warnings.map(w=>'aviso: '+w),data.note];
  return {exit:0,data,text:lines.join('\n')};
}

/** Tarefas de referência do fluxo de IA, medidas do mesmo jeito em qualquer máquina:
 *  só leitura e edição dry-run (nada grava), cada uma repetida --repeat vezes com
 *  mediana de ms e tamanho da saída que uma IA receberia. Tarefa sem dado no projeto
 *  (demo sem itens, projeto sem perfil) volta pulada com o motivo. É a base repetível
 *  para comparar PC do criador e custo de modelo antes/depois: os bytes aqui são da
 *  ferramenta; token/fatura de LLM só se mede rodando o modelo (docs/AI_WORKFLOW.md). */
async function benchmarkCommand(words:string[],p:Parsed){
  if(words[0]==='compare')return benchmarkCompare(words,p);
  if(words.length)
    throw new CliError('USAGE',`Palavra desconhecida no benchmark: ${words.join(' ')}. Use benchmark [--project <arquivo>] [--repeat N] [--out <pasta|arquivo.json>] ou benchmark compare <antes.json> <depois.json>.`);
  const repeat=intOpt(p,'repeat',LIMITS.benchmarkRepeat.min,LIMITS.benchmarkRepeat.max,3);
  const out=prepareOut(p.values.get('out'));
  const k=await knowledge(),started=Date.now(),index=await k.buildIndex(ROOT,{full:p.flags.has('full')}),indexMs=Date.now()-started;
  const project=p.values.get('project')||'examples/demo/demo.freedom.json',file=resolve(process.cwd(),project);
  const loaded=k.loadProject(file);
  type Task={ms:number;outputBytes:number;printedBytes:number;estimatedTokens:number;printedEstimatedTokens:number}|{skipped:true;reason:string};
  /* outputBytes é o JSON compacto (comparável com as medições anteriores); printedBytes é o
     que a CLI escreve hoje com --json: recuado em 2 espaços, mais a quebra de linha final —
     é o tamanho que uma IA lê de verdade quando não pede --compact. */
  const timed=(fn:()=>unknown):Task=>{
    const runs:number[]=[];let bytes=0,printed=0;
    for(let i=0;i<repeat;i++){const t=performance.now(),value=fn();runs.push(performance.now()-t);
      bytes=JSON.stringify(value).length;printed=JSON.stringify(value,null,2).length+1;}
    runs.sort((a,b)=>a-b);
    return {ms:Math.round(runs[Math.floor(runs.length/2)]*10)/10,outputBytes:bytes,printedBytes:printed,
      estimatedTokens:k.estimateTokens(bytes),printedEstimatedTokens:k.estimateTokens(printed)};
  };
  const skipped=(reason:string):Task=>({skipped:true,reason});
  // Item editável na base: preço numérico e sem override do perfil (esse edita no perfil).
  const allItems=k.collections(loaded.baseProject,loaded.raw).item;
  const allResidents=k.collections(loaded.baseProject,loaded.raw).resident;
  const items=allItems
    .filter(i=>typeof i.price==='number'&&loaded.progression?.itemPrices?.[String(i.id)]===undefined);
  const profilePrice=Object.entries(loaded.progression?.itemPrices??{})[0];
  const pg=await import('../packages/core/prompt-game.ts');
  const promptRun=(text:string)=>pg.promptBrief(pg.prototypeFromPrompt(text));
  /* Ler um pedaço: o maior símbolo do repositório (no motor, a classe Game de game.ts, com
     milhares de linhas) e 40 linhas do meio dele — o caso em que ler o símbolo inteiro bate
     no teto de caracteres e o miolo fica fora de alcance. Mapa por campos: o arquivo com
     mais símbolos do repositório. */
  const maiorSimbolo=index.files.flatMap(f=>f.symbols).sort((a,b)=>(b.endLine-b.line)-(a.endLine-a.line))[0];
  const meio=maiorSimbolo?maiorSimbolo.line+Math.floor(Math.max(0,maiorSimbolo.endLine-maiorSimbolo.line)/2):0;
  const arquivoComSimbolos=index.files.slice().sort((a,b)=>b.symbols.length-a.symbols.length)[0];
  const tasks:Record<string,Task&{project?:string;request?:string}>={
    context:timed(()=>k.contextOf(index,'notificações',12)),
    codeFind:timed(()=>k.findSymbols(index,'loadProject')),
    codeRead:timed(()=>k.readSymbol(ROOT,index,'loadProject')),
    codeReadSlice:maiorSimbolo?timed(()=>k.readSymbol(ROOT,index,maiorSimbolo.qualified,12000,{lines:{from:meio,to:meio+39}}))
      :skipped('repositório sem símbolo para ler um pedaço'),
    codeOutlineFields:arquivoComSimbolos?.symbols.length?timed(()=>k.outline(index,arquivoComSimbolos.path,{fields:['name','line']}))
      :skipped('repositório sem arquivo com símbolos para o mapa por campos'),
    codeOutlineParts:arquivoComSimbolos?.symbols.length?timed(()=>k.outline(index,arquivoComSimbolos.path,{parts:['symbols'],fields:['name','line']}))
      :skipped('repositório sem arquivo com símbolos para o mapa só com os símbolos'),
    validateProject:{...timed(()=>readProject(file).project.id),project:loaded.project.id},
    queryMap:timed(()=>k.queryProject(k.loadProject(file),'map',undefined,{},3)),
    queryItem:items.length?timed(()=>k.queryProject(k.loadProject(file),'item',String(items[0].id)))
      :skipped('projeto sem item com preço editável na base'),
    queryFields:allItems.length?timed(()=>k.queryProject(k.loadProject(file),'item',undefined,{},LIMITS.listLimit.max,{fields:['price','category']}))
      :skipped('projeto sem item para a consulta enxuta por campos'),
    queryResidents:allResidents.length?timed(()=>k.queryProject(k.loadProject(file),'resident',undefined,{},LIMITS.listLimit.max))
      :skipped('projeto sem moradores para a consulta'),
    editDryRun:items.length?timed(()=>k.editProject(file,'item',String(items[0].id),[['price',(items[0].price as number)+1]]))
      :skipped('projeto sem item com preço editável na base'),
    editBatchDryRun:items.length?timed(()=>k.editBatch(file,items.slice(0,3).map(i=>({kind:'item',id:String(i.id),assignments:[['price',(i.price as number)+1]] as [string,unknown][]}))))
      :skipped('projeto sem item com preço editável na base'),
    editProgressionDryRun:profilePrice?timed(()=>k.editProgression(file,'itemPrices',[[profilePrice[0],profilePrice[1]+1]]))
      :skipped(loaded.progressionFile?'perfil sem itemPrices para editar':'projeto sem perfil de progressão'),
    promptToPrototype:{...timed(()=>promptRun(pg.PROTOTYPE_REQUEST_PT)),request:pg.PROTOTYPE_REQUEST_PT},
    promptToPrototypeEn:{...timed(()=>promptRun(pg.PROTOTYPE_REQUEST_EN)),request:pg.PROTOTYPE_REQUEST_EN},
  };
  const measured=Object.values(tasks).filter((t):t is Extract<Task,{ms:number}>=>'ms'in t);
  const projectBytes=statSync(file).size,progressionBytes=loaded.progressionFile?statSync(loaded.progressionFile).size:0;
  const data={ok:true,action:'benchmark',measuredAt:new Date().toISOString(),platform:`${process.platform}-${process.arch}`,node:process.version,repeat,
    project:{file,bytes:projectBytes,progressionFile:loaded.progressionFile??null,progressionBytes},
    repo:k.measureRepo(ROOT,index),index:{ms:indexMs,files:index.files.length,reparsed:index.reparsed,reused:index.reused},
    tasks,
    totals:{measuredTasks:measured.length,skippedTasks:Object.keys(tasks).length-measured.length,
      outputBytes:measured.reduce((s,t)=>s+t.outputBytes,0),estimatedTokens:measured.reduce((s,t)=>s+t.estimatedTokens,0),
      printedBytes:measured.reduce((s,t)=>s+t.printedBytes,0),printedEstimatedTokens:measured.reduce((s,t)=>s+t.printedEstimatedTokens,0),
      referenceDumpBytes:projectBytes+progressionBytes},
    memory:{rss:process.memoryUsage().rss,heapUsed:process.memoryUsage().heapUsed},
    note:'outputBytes/estimatedTokens são o JSON compacto da resposta (comparável com medições anteriores); '
      +'printedBytes/printedEstimatedTokens são o que a CLI escreve com --json recuado, que é o tamanho lido de verdade quando não se pede --compact. '
      +'Tokens são caracteres/4 da saída da ferramenta, não fatura de LLM; navegador/GPU não medidos neste comando. '
      +'referenceDumpBytes é o tamanho de despejar projeto+perfil inteiros no contexto, teto que o fluxo evita, não economia medida.'};
  if(out)saveMeasurement(out,'benchmark',data.measuredAt,data);
  return {exit:0,data,text:compact(data)};
}

/** Cena de teste isolada (P140): monta um recorte do projeto de origem numa pasta temporária e,
 *  com `run`, abre no Agent (Chromium isolado), simula, inspeciona, fotografa e descarta — sem
 *  tocar no projeto nem no save do jogador. Nada de runtime novo: `run` chama os mesmos comandos
 *  `agent start/step/inspect/screenshot/stop` que uma IA usaria à mão. */
async function sceneCommand(words:string[],p:Parsed){
  const st=await import('./agent/scene-test.ts');
  const sub=words[0]??'';
  if(sub==='ops')
    return {exit:0,data:{ok:true,action:'scene.ops',ops:SCENE_OPS},
      text:SCENE_OPS.map(o=>`${o.at}: ${o.intent}`).join('\n')};
  if(sub==='list'){
    const scenes=st.listScenes(ROOT);
    return {exit:0,data:{ok:true,action:'scene.list',scenes},
      text:scenes.length?scenes.map(s=>`${s.id} — ${s.bytes} bytes${s.exists?'':' (arquivo faltando)'}`).join('\n'):'Nenhuma cena montada.'};
  }
  if(sub==='discard'){
    const asked=words[1]??p.values.get('scene');
    if(!asked)throw new CliError('USAGE','Diga a cena: freedom scene discard <id> ou --scene <cena.json>');
    let sceneId=asked;
    if(/[./\\]/.test(asked)){
      const doc=st.readSceneFile(resolve(process.cwd(),asked)) as {id?:unknown};
      sceneId=typeof doc?.id==='string'?doc.id:'';
    }
    if(!/^[a-z][a-z0-9_-]*$/.test(sceneId))throw new CliError('USAGE','Id de cena inválido: '+asked);
    const r=st.discardScene(ROOT,sceneId);
    return {exit:0,data:{ok:true,action:'scene.discard',sceneId,...r},
      text:r.removed?`Cena ${sceneId} descartada (${r.dir}).`:`A cena ${sceneId} não estava montada.`};
  }
  const project=p.values.get('project'),sceneArg=p.values.get('scene');
  if(!project||!sceneArg)
    throw new CliError('USAGE','Use: freedom scene plan|build|run --project <jogo.freedom.json> --scene <cena.json> (ou scene ops|list|discard)');
  const abs=resolve(process.cwd(),project),sceneFile=resolve(process.cwd(),sceneArg);
  const raw=st.readSceneFile(sceneFile);
  const before=st.shotHash(readFileSync(abs,'utf8'));
  const w=readProject(abs);
  if(sub==='plan'){
    const {report}=st.planScene(w,raw);
    const untouched=st.shotHash(readFileSync(abs,'utf8'))===before;
    return {exit:0,data:{ok:true,action:'scene.plan',project:w.project.id,sceneFile,report,sourceUntouched:untouched},
      text:sceneText('Plano (nada foi gravado)',report,before,untouched)};
  }
  if(sub!=='build'&&sub!=='run')throw new CliError('USAGE','Use: freedom scene plan|build|run|ops|list|discard');
  if(sub==='run')return p.flags.has('no-render')
    ?sceneRunHeadless(w,raw as Record<string,unknown>,abs,before,p)
    :sceneRun(w,raw as Record<string,unknown>,abs,before,p);
  const built=st.writeScene(ROOT,w,raw);
  const untouched=st.shotHash(readFileSync(abs,'utf8'))===before;
  return {exit:0,data:{ok:true,action:'scene.build',project:w.project.id,sceneId:built.report.id,dir:built.dir,file:built.rel,bytes:built.bytes,report:built.report,sourceUntouched:untouched},
    text:sceneText(`Cena montada em ${built.rel} (${built.bytes} bytes)`,built.report,before,untouched)
      +`\nAbra com: freedom agent start --project ${built.rel} --deterministic --seed 1\nApague com: freedom scene discard ${built.report.id}`};
}

/** Roda a cena. As paradas do descritor rodam numa abertura só: a hora de cada parada é alcançada
 *  pelos turnos do jogo e, quando os turnos não bastam (relógio parado no modo de teste, ou o
 *  orçamento de turnos acabou), pela porta do relógio do painel DEV (`freedom agent dev hour`),
 *  com a nota dizendo isso. `--hour 17.5,22` continua abrindo a cena uma vez por hora pedida,
 *  já naquela hora, para quem quiser comparar horas desde o começo. */
async function sceneRun(workspace:SceneWorkspaceFull,raw:Record<string,unknown>,abs:string,before:string,p:Parsed){
  const st=await import('./agent/scene-test.ts');
  type Stop={name:string;hour?:number;shot?:boolean;select?:string;open?:string};
  const stops=(raw.stops??[]) as Stop[];
  const hoursArg=p.values.get('hour');
  /* Sem --hour: uma abertura só, com as paradas do descritor (a porta do relógio leva às horas). */
  if(!hoursArg)return sceneRunOnce(st.writeScene(ROOT,workspace,raw),raw,abs,before,p);
  const hours=hoursArg.split(',').map(x=>must(numInRange(x.trim(),'--hour',0,24)));
  const at=(hour:number|undefined)=>hour===undefined?raw:{...raw,env:{...(raw.env as object|undefined),hour}};
  if(hours.length<=1){
    const patched=at(hours[0]);
    return sceneRunOnce(st.writeScene(ROOT,workspace,patched),patched,abs,before,p);
  }
  const parts:string[]=[],data:unknown[]=[];
  let failed=false;
  for(const hour of hours){
    const own=stops.find(s=>s.hour===hour);
    const label=own?.name??`hora-${String(hour).replace('.','_')}`;
    /* A parada daquela hora leva junto o que o descritor pediu para ela: câmera na pessoa e casa aberta. */
    const patched={...at(hour),id:`${String(raw.id)}--${label.replace(/[^a-z0-9_-]+/gi,'-').toLowerCase()}`,
      stops:[{name:label,shot:true,...(own?.select?{select:own.select}:{}),...(own?.open?{open:own.open}:{})}]};
    const r=await sceneRunOnce(st.writeScene(ROOT,workspace,patched),patched,abs,before,p);
    parts.push(`— ${label} (hora ${hour}) —\n${r.text}`);
    data.push(r.data);
    /* Conferência que falha não interrompe as outras horas: a cena segue e o resultado sai no fim. */
    if(r.exit===EXIT.SCENE_CHECK_FAILED)failed=true;
    else if(r.exit!==0)return {exit:r.exit,data:{ok:false,action:'scene.run',hour,results:data},text:parts.join('\n')};
  }
  return {exit:failed?EXIT.SCENE_CHECK_FAILED:0,
    data:{ok:true,action:'scene.run',hours,checksPassed:!failed,results:data,sourceUntouched:st.shotHash(readFileSync(abs,'utf8'))===before},
    text:`Cena ${String(raw.id)} em ${hours.length} horas\n${parts.join('\n')}`};
}

/** Roda a cena sem tela: a mesma lógica do jogo (a classe Game do núcleo) fora do navegador, sem
 *  foto, para conferir regra e caminho depressa. Não grava nada no disco (a cena é montada e
 *  jogada fora na memória) e as conferências do descritor respondem passou/falhou — uma que
 *  falhe sai com código 16. */
async function sceneRunHeadless(workspace:SceneWorkspaceFull,raw:Record<string,unknown>,abs:string,before:string,p:Parsed){
  const st=await import('./agent/scene-test.ts');
  const hl=await import('../packages/core/scene-headless.ts');
  const spec=parseTestScene(raw);
  const steps=intOpt(p,'steps',0,LIMITS.stepTicks.max*20,spec.sim?.steps??0);
  const seed=intOpt(p,'seed',LIMITS.seed.min,LIMITS.seed.max,spec.sim?.seed??1);
  const built=st.planScene(workspace,raw);
  const run=hl.runTestSceneHeadless(built.workspace as never,spec,{steps,seed,save:built.save});
  const checks=evaluateChecks(spec.checks??[],hl.headlessFacts(run,spec));
  const failed=checks.some(c=>c.ok===false);
  const after=st.shotHash(readFileSync(abs,'utf8'));
  const data={ok:true,action:'scene.run',mode:'sem-tela',sceneId:spec.id,seed,steps:run.steps,
    report:built.report,day:run.day,hour:run.hour,weather:run.weather,sky:run.sky,season:run.season,people:run.people,state:run.state,
    maps:run.maps,
    checks,checksPassed:checks.every(c=>c.ok===true),notes:run.notes,sourceUntouched:after===before};
  const text=[sceneText(`Cena ${spec.id} rodou sem tela (semente ${seed}, ${run.steps} turno(s))`,built.report,before,after===before),
    `  hora ${run.hour.toFixed(2)} · dia ${run.day} · clima ${run.sky??run.weather??'?'}${run.season?` · estação ${run.season}`:''}`,
    ...(run.maps.length>1?[`  mapas: ${run.maps.map(m=>`${m.id}${m.active?' (na tela)':''} — turno ${m.tick??'?'} · ${m.people} pessoa(s)`).join(' · ')}`]:[]),
    ...run.people.map(x=>`  ${x.id}: (${x.x},${x.y})${x.doing?` — ${x.doing}`:''}`),
    ...bagLines(run.state),
    ...run.notes.map(n=>'  nota: '+n),
    ...(checks.length?['  conferências:',...checksText(checks)]:[])
  ].join('\n');
  return {exit:failed?EXIT.SCENE_CHECK_FAILED:0,data,text};
}

/** Uma abertura da cena: monta, abre no Agent, avança turnos, inspeciona, fotografa, fecha e
 *  descarta — devolvendo o relatório compacto com o que foi montado e medido. */
async function sceneRunOnce(built:{dir:string;file:string;rel:string;bytes:number;report:SceneBuildReport;save?:unknown},raw:unknown,abs:string,before:string,p:Parsed){
  const st=await import('./agent/scene-test.ts');
  const spec=parseTestScene(raw);
  const seed=intOpt(p,'seed',LIMITS.seed.min,LIMITS.seed.max,spec.sim?.seed??1);
  const keep=p.flags.has('keep');
  const shotsArg=p.values.get('shots');
  const shotsDir=shotsArg?resolve(process.cwd(),shotsArg):join(built.dir,'fotos');
  const step=(args:string[])=>run([...args,'--json']);
  const started=await step(['agent','start','--project',built.rel,'--deterministic','--seed',String(seed)]);
  const sessionId=(started.data as {session?:{id?:string}}|undefined)?.session?.id;
  if(started.exit!==0||!sessionId)
    return {exit:started.exit||EXIT.START_FAILED,data:{ok:false,action:'scene.run',sceneId:built.report.id,stage:'agent.start',detail:started.data},
      text:`A cena montou, mas a sessão não abriu:\n${started.text}`};
  const stops:{name:string;hour:number|null;reachedHour:number|null;shot:string|null;select:string|null;open?:string;opened?:boolean;hourJumped?:boolean}[]=[];
  /* As paradas que chegaram na hora pela porta do relógio (painel DEV), para o relatório dizer. */
  const jumpedStops:string[]=[];
  let inspect:unknown=null,stepsUsed=0,now:number|null=null,perTick:number|null=null;
  const hourOf=async():Promise<number|null>=>{
    for(let tries=0;tries<4;tries++){
      const r=await step(['agent','inspect','--section','world','--id',sessionId]);
      const secs=(r.data as {inspection?:{sections?:{id:string;data?:{hour?:number}}[]}}|undefined)?.inspection?.sections??[];
      const h=secs.find(s=>s.id==='world')?.data?.hour;
      if(typeof h==='number')return h;
      await sleep(600);
    }
    return null;
  };
  const advance=async(ticks:number)=>{
    if(ticks<=0)return;
    await step(['agent','step',String(ticks),'--id',sessionId]);
    stepsUsed+=ticks;
  };
  let enteredFromTitle=false,dismissedPopup=false,importedSave:string|null=null,saveError:string|null=null,climateError:string|null=null;
  const preNotes:string[]=[];
  try{
    await step(['agent','wait','--for','playing','--id',sessionId,'--timeout','120000']);
    /* Muitos jogos abrem na tela de título: a cena entra pelo mesmo caminho de um jogador,
       clicando nos rótulos de "novo jogo" (--enter "Novo jogo,Começar" troca os rótulos). */
    const atTitle=async()=>{
      const r=await step(['agent','inspect','--id',sessionId]);
      return !!(r.data as {page?:{titleScreen?:boolean}}|undefined)?.page?.titleScreen;
    };
    if(await atTitle()){
      const labels=(p.values.get('enter')??'Novo jogo,Começar').split(',').map(x=>x.trim()).filter(Boolean);
      for(let i=0;i<labels.length;i++){
        if(i>0)await step(['agent','wait','--for','text:'+labels[i],'--id',sessionId,'--timeout','20000']);
        await step(['agent','click','--text',labels[i],'--id',sessionId]);
      }
      await step(['agent','wait','--for','playing','--id',sessionId,'--timeout','120000']);
      enteredFromTitle=!(await atTitle());
    }
    /* Um diálogo aberto (dialog[open]) cobre a cena: fecha pelo botão dele ou por Esc, como um
       jogador faria, e diz que fez isso. Destaque de novidade (gh-discovery) NÃO é popup: é a dica
       num botão do HUD (o "Moradores"), e clicar nele abriria uma janela por cima da foto. */
    for(let tries=0;tries<3;tries++){
      const r=await step(['agent','inspect','--section','ui','--limit','30','--id',sessionId]);
      const secs=(r.data as {inspection?:{sections?:{id:string;data?:{dialogs?:{speaker?:string;line?:string;actions?:string[]}[]}}[]}}|undefined)?.inspection?.sections??[];
      const d=(secs.find(s=>s.id==='ui')?.data?.dialogs??[])[0];
      if(!d)break;
      const label=(d.actions??[])[0];
      const c=label?await step(['agent','click','--text',label,'--id',sessionId]):await step(['agent','key','Escape','--id',sessionId]);
      if(c.exit!==0)break;
      dismissedPopup=true;
    }
    /* O cartão de descoberta (`.gh-discovery`) cobre o mapa — sai no meio da foto se não fechar. Fecha
       pelo botão dele ("Continuar"), como um jogador faria, até não sobrar nenhum. */
    const dismissDiscoveries=async():Promise<boolean>=>{
      let closed=false;
      for(let tries=0;tries<8;tries++){
        const r=await step(['agent','inspect','--section','ui','--limit','2','--id',sessionId]);
        const secs=(r.data as {inspection?:{sections?:{id:string;data?:{discovery?:string|null}}[]}}|undefined)?.inspection?.sections??[];
        if(!secs.find(s=>s.id==='ui')?.data?.discovery)break;
        const c=await step(['agent','click','--text','Continuar','--id',sessionId]);
        if(c.exit!==0)break;
        closed=true;
        await sleep(700);
      }
      return closed;
    };
    /* A partida de teste (casa mobiliada, dona, mochila) não mora no projeto: entra pelo mesmo
       caminho de "importar partida" do painel DEV, antes de andar, fotografar e conferir. */
    if(built.save){
      const saveFile=join(built.dir,'partida.json');
      writeFileSync(saveFile,JSON.stringify(built.save,null,2),'utf8');
      const r=await step(['agent','dev','import','--file',saveFile,'--id',sessionId]);
      if(r.exit===0)importedSave=saveFile;
      else saveError=(r.text||'').split('\n').find(x=>x.trim())||'a partida de teste não entrou';
    }
    /* Clima e estação pedidos pela cena: o jogo aplica pelos mesmos ajustes do painel DEV. */
    const climate=(raw as {env?:{climate?:Record<string,unknown>}}).env?.climate;
    if(climate&&Object.keys(climate).length){
      const r=await step(['agent','dev','overrides','--arg',JSON.stringify(climate),'--id',sessionId]);
      if(r.exit!==0)climateError=(r.text||'').split('\n').find(x=>x.trim())||'o clima pedido não entrou';
    }
    /* P138: cena de dois mapas — vai ao segundo e volta, como quem joga, para que ele continue
       andando sozinho durante os turnos (o mesmo que a cena sem tela faz). */
    if(spec.second){
      const first=spec.map.id??('cena-'+spec.id),other=spec.second.map.id??('cena-'+spec.second.id);
      const go=await step(['agent','dev','travel','--arg',other,'--id',sessionId]);
      const back=go.exit===0?await step(['agent','dev','travel','--arg',first,'--id',sessionId]):go;
      const bad=go.exit!==0?go:back.exit!==0?back:null;
      if(bad)preNotes.push(`não deu para ir ao segundo mapa "${other}" e voltar: ${(bad.text||'').split('\n').find(x=>x.trim())||'motivo não dito'}`);
      else preNotes.push(`passou por "${other}" e voltou para "${first}" antes dos turnos: o segundo mapa fica sozinho, como no jogo`);
    }
    const budget=intOpt(p,'steps',0,LIMITS.stepTicks.max*20,spec.sim?.steps??0);
    const chunk=Math.min(10,Math.max(1,budget||10));
    const h0=await hourOf();
    await advance(chunk);
    const h1=await hourOf();
    if(h0!==null&&h1!==null){const d=((h1-h0)%24+24)%24;if(d>0)perTick=d/chunk;}
    now=h1;
    for(const stop of spec.stops??[]){
      let reached=now,guard=0;
      while(stop.hour!==undefined&&reached!==null&&guard++<80){
        const gap=reached<stop.hour?stop.hour-reached:24-(reached-stop.hour);
        if(gap<=0.07)break;
        if(budget&&stepsUsed>=budget)break;
        const ticks=perTick?Math.max(1,Math.min(400,Math.ceil(gap/perTick))):10;
        await advance(budget?Math.min(ticks,Math.max(0,budget-stepsUsed)):ticks);
        reached=await hourOf();
      }
      /* A porta do relógio (P140): quando os turnos não alcançam a hora da parada — o relógio do
         modo de teste está parado, ou o orçamento de turnos acabou — o painel DEV adianta a hora,
         pelo mesmo caminho de `freedom agent dev hour`, e alguns turnos deixam o mundo reagir
         (quem dorme, quem acende o lampião). Dito no relatório: o mundo não viveu as horas do meio. */
      const settle=10;
      let jumped=false;
      if(stop.hour!==undefined&&reached!==null&&((reached<stop.hour?stop.hour-reached:24-(reached-stop.hour))>0.07)){
        const jump=await step(['agent','dev','hour','--arg',String(stop.hour),'--id',sessionId]);
        if(jump.exit===0){
          jumped=true;
          if(settle>0)await advance(settle);
          reached=await hourOf();
        }else preNotes.push(`a hora da parada \"${stop.name}\" não foi adiantada: ${(jump.text||'').split('\\n')[0]||'motivo não dito'}`);
      }
      /* Turnos próprios da parada (stops[].steps): o mundo anda mais um pouco antes da foto. */
      if(stop.steps)await advance(stop.steps);
      /* A foto de uma parada pode pedir a câmera e a seleção numa pessoa (só com tela). */
      let selected:boolean|null=null;
      if(stop.select){
        const cam=await step(['agent','dev','camera','--arg',stop.select,'--id',sessionId]);
        selected=cam.exit===0;
        if(!selected)preNotes.push(`a câmera não foi para "${stop.select}" na parada "${stop.name}": ${(cam.text||'').split('\n')[0]||'motivo não dito'}`);
      }
      /* A foto de uma parada pode abrir uma casa da cena e sair por dentro, com os móveis (só com
         tela): é o mesmo caminho de clicar na casa e "Entrar", pela porta de teste do jogo. */
      let opened:boolean|null=null;
      if(stop.open){
        const r=await step(['agent','dev','house','--arg',JSON.stringify({id:stop.open,inside:true}),'--id',sessionId]);
        const res=(r.data as {result?:{error?:string;message?:string}}|undefined)?.result;
        opened=r.exit===0&&!res?.error;
        if(!opened)preNotes.push(`não deu para abrir a casa "${stop.open}" na parada "${stop.name}": ${res?.message??((r.text||'').split('\n').find(x=>x.trim())||'motivo não dito')}`);
        else{
          const seen=await step(['agent','wait','--for','sel:.gh-house-picture','--id',sessionId,'--timeout','20000']);
          if(seen.exit!==0){opened=false;preNotes.push(`a casa "${stop.open}" abriu, mas o cômodo com os móveis não apareceu na parada "${stop.name}"`);}
          /* A janela entra com animação e a arte do cômodo chega em seguida: a foto espera acomodar e
             as peças carregarem, senão saem as peças cinzas de reserva no lugar dos móveis. */
          else await sleep(6000);
        }
      }
      let shot:string|null=null;
      if(stop.shot){
        if(await dismissDiscoveries())dismissedPopup=true;
        mkdirSync(shotsDir,{recursive:true});
        const file=join(shotsDir,stop.name.replace(/[^A-Za-z0-9._-]+/g,'-')+'.png');
        const r=await step(['agent','screenshot','--out',file,'--id',sessionId]);
        shot=r.exit===0?file:null;
      }
      /* Fecha a casa aberta para a foto (o botão "Sair" do cômodo), antes da próxima parada. */
      if(opened)await step(['agent','click','--text','Sair','--id',sessionId]);
      stops.push({name:stop.name,hour:stop.hour??null,reachedHour:reached,shot,select:stop.select??null,
        ...(stop.open?{open:stop.open,opened:opened===true}:{}),...(jumped?{hourJumped:true}:{})});
      if(jumped)jumpedStops.push(`${stop.name} (${String(stop.hour)})`);
      now=reached;
    }
    if(budget>stepsUsed&&!(spec.stops??[]).some(s=>s.hour!==undefined))await advance(budget-stepsUsed);
    /* A inspeção final também não pode sair com o cartão de descoberta por cima: a conferência `in-game` lê a tela. */
    if(await dismissDiscoveries())dismissedPopup=true;
    const final=await step(['agent','inspect','--section','world,climate,view,ui,inventory,maps,residents','--limit','24','--id',sessionId]);
    inspect=(final.data as {inspection?:unknown}|undefined)?.inspection??null;
  }finally{
    await step(['agent','stop','--id',sessionId]);
  }
  const discarded=keep?false:st.discardScene(ROOT,built.report.id).removed;
  const after=st.shotHash(readFileSync(abs,'utf8'));
  /* Um centésimo de folga: a hora lida é arredondada a duas casas (23,05 contra 23 não é atraso). */
  const stalled=stops.some(s=>s.hour!==null&&s.reachedHour!==null&&Math.abs((s.reachedHour-s.hour+24)%24)>0.07);
  const notes:string[]=[
    ...preNotes,
    ...(jumpedStops.length?[`a hora de ${jumpedStops.join(', ')} foi adiantada pelo painel DEV (porta do relógio): o mundo não viveu as horas do meio`]:[]),
    ...(stalled?['a hora não andou ao passo que a cena rodou e não deu para adiantar pelo painel DEV: para outra hora, rode com --hour <hora> (a cena é montada já naquela hora)']:[]),
    ...(climateError?[`o clima pedido não entrou: ${climateError}`]:[])
  ];
  /* As conferências leem o que a inspeção viu no fim (pessoas, hora, clima, tela) — sem inventar. */
  const sec=(id:string)=>{
    const list=(inspect as {sections?:{id:string;data?:unknown}[]}|null)?.sections??[];
    return list.find(x=>x.id===id)?.data as Record<string,unknown>|undefined;
  };
  const world=sec('world'),cl=sec('climate'),view=sec('view'),inv=sec('inventory');
  const num=(v:unknown)=>typeof v==='number'?v:null;
  const bag=(inv?.store as {inventory?:Record<string,number>}|null|undefined)?.inventory??null;
  /* A mochila de cada pessoa da cena (seção `residents`): é o que `item-in-bag` com `who` lê. */
  const residents=(sec('residents') as unknown as {id:string;inventory?:Record<string,number>}[]|undefined)??[];
  const bags=Array.isArray(residents)&&residents.length
    ?Object.fromEntries(residents.map(r=>[r.id,r.inventory??{}])):null;
  const sky=typeof cl?.weather==='string'?(cl.weather==='clear'&&cl.cloudy===true?'cloudy':cl.weather):null;
  const season=typeof cl?.season==='string'?cl.season:null;
  /* P138: cada mapa como a inspeção o viu — o da tela e os que andaram sozinhos. */
  const maps=((sec('maps') as unknown as {maps?:unknown}|unknown[]|undefined));
  const mapList=(Array.isArray(maps)?maps:((maps as {maps?:unknown}|undefined)?.maps as unknown[]|undefined)??[]) as
    {id:string;active:boolean;tick:number|null;people:number;behind?:number}[];
  const checks=evaluateChecks(spec.checks??[],{
    start:Object.fromEntries((spec.people??[]).map(x=>[x.id,{x:x.x,y:x.y}])),
    hour:num(world?.hour)??num(cl?.hour),
    weather:typeof cl?.weather==='string'?cl.weather:null,
    sky,season,
    atTitle:typeof view?.titleScreen==='boolean'?view.titleScreen:null,
    selected:typeof view?.selected==='string'?view.selected:null,
    people:(world?.people as {id:string;x:number;y:number;doing?:string|null}[]|undefined)??[],
    bag,bags,
    ...(mapList.length?{maps:mapList.map(m=>({id:m.id,active:m.active!==false,tick:m.tick??null,people:m.people??0}))}:{})
  });
  const failed=checks.some(c=>c.ok===false);
  const data={ok:true,action:'scene.run',project:built.report.id,sceneId:built.report.id,seed,built:built.rel,bytes:built.bytes,
    report:built.report,steps:stepsUsed,stops,inspect,enteredFromTitle,dismissedPopup,saved:keep?built.dir:null,discarded,
    importedSave,saveError,bag,sky,season,maps:mapList,
    sourceUntouched:after===before,checks,checksPassed:checks.every(c=>c.ok===true),notes};
  return {exit:failed?EXIT.SCENE_CHECK_FAILED:0,
    data,text:sceneText(`Cena ${built.report.id} rodou com a semente ${seed}`,built.report,before,after===before)
    +`\nTurnos: ${stepsUsed}${enteredFromTitle?' · entrou pelo botão de novo jogo da tela de título':''}${dismissedPopup?' · fechou um diálogo que cobria a cena':''}`
    +(built.save?`\nPartida de teste: ${importedSave?'importada no jogo':saveError?`NÃO entrou — ${saveError}`:'pedida'}`:'')
    +(cl?`\nClima: ${sky??'?'}${season?` · estação ${season}`:''}`:'')
    +(mapList.length>1?`\nMapas: ${mapList.map(m=>`${m.id}${m.active?' (na tela)':''} — turno ${m.tick??'?'} · ${m.people} pessoa(s)${m.behind?` · devendo ${m.behind} turno(s)`:''}`).join(' · ')}`:'')
    +bagLines({inventory:inv}).map(l=>'\n'+l).join('')
    +stops.map(s=>`\n  ${s.name}: hora ${s.reachedHour===null?'?':s.reachedHour.toFixed(2)}${s.hour!==null?` (alvo ${s.hour})`:''}${s.hourJumped?' · hora adiantada pelo painel DEV':''}${s.select?` · câmera em ${s.select}`:''}${s.open?` · casa ${s.open} ${s.opened?'aberta por dentro':'NÃO abriu'}`:''}${s.shot?` · foto ${s.shot}`:''}`).join('')
    +(checks.length?`\n  conferências:\n${checksText(checks).join('\n')}`:'')
    +notes.map(n=>'\n  nota: '+n).join('')
    +(keep?`\nCena guardada em ${built.dir} (apague com: freedom scene discard ${built.report.id})`:'\nCena descartada.')};
}

/** O que ficou na mochila e no armazém depois de rodar, em linhas curtas (nada quando vazios). */
function bagLines(state:{inventory?:unknown}):string[]{
  const store=(state.inventory as {store?:{inventory?:Record<string,number>;warehouse?:Record<string,number>}|null}|undefined)?.store;
  const line=(label:string,bag:Record<string,number>|undefined)=>{
    const parts=Object.entries(bag??{}).filter(([,n])=>n>0).map(([item,n])=>`${item}×${n}`);
    return parts.length?`  ${label}: ${parts.join(', ')}`:'';
  };
  return [line('mochila',store?.inventory),line('armazém',store?.warehouse)].filter(Boolean);
}

/** Relatório curto da cena: o que foi montado, o que ficou fora, o que falta e se o projeto de
 *  origem continua igual. Nunca despeja o projeto. */
function sceneText(title:string,report:SceneBuildReport,hash:string,untouched:boolean){
  return [title,
    `  cena "${report.id}" · mapa ${report.map.id} ${report.map.width}×${report.map.height} · chão ${report.map.ground}${report.map.water?' · com água':''}`
    +` · ${report.counts.buildings} construção(ões) · ${report.counts.props} cenário(s) · ${report.counts.objects} objeto(s)`
    +` · ${report.counts.people} pessoa(s) · ${report.counts.blocked} célula(s) bloqueada(s)${report.counts.lightPoints?` · ${report.counts.lightPoints} luz(es)`:''}`
    +(report.hour!==null?` · hora ${report.hour}`:'')
    +(report.maps.length>1?` · ${report.maps.length} mapas: ${report.maps.join(', ')}`:''),
    ...(report.save?[`  partida de teste: ${report.save.house?`casa ${report.save.house}${report.save.owner?` (dono ${report.save.owner})`:''} · ${report.save.furniture} móvel(is) dentro`:'sem casa'} · ${report.save.inventory} item(ns) na mochila`]:[]),
    ...report.changes.map(c=>'  + '+c),
    ...report.dropped.map(c=>'  − '+c),
    ...report.notes.map(c=>'  nota: '+c),
    ...report.missing.map(c=>'  falta: '+c),
    `  projeto de origem intacto: ${untouched?'sim':'NÃO'} (hash ${hash})`,
  ].join('\n');
}

async function doctorCommand(p:Parsed){
  const out=prepareOut(p.values.get('out'));
  const project=p.values.get('project');
  const relProject=project?relative(ROOT,resolve(process.cwd(),project)).replaceAll('\\','/'):undefined;
  const report=await runDoctor({project:relProject,browser:!p.flags.has('no-browser'),chromium:p.values.get('chromium')});
  const exit=report.ok?EXIT.OK:report.code==='NO_CHROMIUM'?EXIT.NO_CHROMIUM:report.code==='INVALID_PROJECT'?EXIT.INVALID_PROJECT:EXIT.NOT_READY;
  const data:Record<string,unknown>={action:'doctor',measuredAt:new Date().toISOString(),...report};
  const savedTo=out?saveMeasurement(out,'doctor',data.measuredAt as string,data):undefined;
  return {exit,data,text:humanDoctor(report)+(savedTo?`\nSalvo em: ${savedTo} (medição anterior não é sobrescrita)`:'')};
}

async function projectCommand(words:string[],p:Parsed){
  const sub=words[0],file=words[1];
  if(!sub||!file||!['validate','inspect'].includes(sub))
    throw new CliError('USAGE','Use: freedom project validate <arquivo> ou freedom project inspect <arquivo>');
  const abs=resolve(process.cwd(),file);
  if(sub==='validate'){
    if(p.values.has('fields'))
      throw new CliError('USAGE','--fields só vale no project inspect (ex.: freedom project inspect <arquivo> --fields id,title,scene).');
    if(p.values.has('lists'))
      throw new CliError('USAGE','--lists só vale no project inspect (o validate não traz lista grande).');
    const w=readProject(abs);
    const data={ok:true,action:'project.validate',project:{id:w.project.id,title:w.project.title,profile:w.modules.profile,
      scenes:1+(w.project.maps?.length??0),recipes:w.recipes.length,modules:w.modules}};
    return {exit:0,data,text:`Projeto válido: ${w.project.id} — ${w.project.title}`};
  }
  const fields=p.values.has('fields')?must(parseQueryFields(p.values.get('fields'))):undefined;
  const lists=listsOf(p);
  if(!existsSync(abs))throw new CliError('PROJECT_NOT_FOUND',`Projeto não encontrado: ${abs}`);
  const report=inspectWorkspace(JSON.parse(readFileSync(abs,'utf8'))) as Record<string,unknown>;
  if(!fields)return {exit:0,data:{ok:true,action:'project.inspect',report},text:humanProject(report)};
  /* Com --fields o relatório vem só com os campos pedidos (o dos módulos é 89% do resumo
     inteiro e quase nunca é o que se quer); campo que não existe volta em unknownFields. */
  const k=await knowledge();
  const {value,unknownFields}=k.projectFields(report,fields,lists);
  const data={ok:true,action:'project.inspect',report:value,...(unknownFields.length?{unknownFields}:{})};
  return {exit:0,data,text:compact(data)};
}

/** Roda um comando do CLI e devolve código de saída, dados (JSON) e texto humano.
 *  Exportado para os testes chamarem direto, sem abrir processo. */
export async function run(argv:string[]):Promise<{exit:number;data:unknown;text:string}>{
  let json=false,compactOut=false;
  try{
    const p=parseArgs(argv);
    /* `--compact` é a resposta JSON sem recuo nem quebra de linha (o que uma IA lê de
       verdade): implica `--json`. Sem ele, a saída é byte a byte a de sempre. */
    compactOut=p.flags.has('compact');
    json=p.flags.has('json')||compactOut;
    const [cmd,...words]=p.words;
    const done=(r:{exit:number;data:unknown;text:string})=>({...r,text:json?JSON.stringify(r.data,null,compactOut?0:2):r.text});
    if(!cmd||cmd==='help'||p.flags.has('help'))
      return done({exit:0,
        data:{ok:true,action:'help',version:CLI_VERSION,phases:{done:[0,1,2,3,4,5,6,7,8,9,10,12],optional:[11],pending:['comparação de tokens/fatura com modelo real (conta do criador, tarefas de docs/AI_WORKFLOW.md)'],ready:['doctor','context','code','query','edit','edit batch','edit progression','test','benchmark','benchmark compare','project validate','project inspect','agent start','agent inspect','agent screenshot','agent stop'],later:['MCP opcional (fase 11)','cenários visuais do jogo no repositório do jogo']}},
        text:HELP.trim()});
    if(cmd==='doctor')return done(await doctorCommand(p));
    if(cmd==='context')return done(await contextCommand(words,p));
    if(cmd==='code')return done(await codeCommand(words,p));
    if(cmd==='query')return done(await queryCommand(words,p));
    if(cmd==='edit')return done(await editCommand(words,p));
    if(cmd==='test')return done(await testCommand(words,p));
    if(cmd==='benchmark')return done(await benchmarkCommand(words,p));
    if(cmd==='project')return done(await projectCommand(words,p));
    if(cmd==='scene')return done(await sceneCommand(words,p));
    if(cmd!=='agent')throw new CliError('USAGE',`Comando desconhecido: ${cmd} (veja freedom --help)`);
    const sub=words[0]??'';
    if(sub==='record')
      throw new CliError('NOT_YET','A gravação liga no start: freedom agent start --project <arq> --record <pasta> (vídeo, trace, eventos e manifest ao fechar).');
    if(sub==='test')
      return done(await testCommand(words.slice(1),p));
    if(sub==='step')return done(await stepAgent(words.slice(1),p));
    if(sub==='dev')return done(await devAgent(words.slice(1),p));
    if(sub==='replay')return done(await replayAgent(words.slice(1),p));
    if(sub==='perf')return done(await perfAgent(p));
    if(sub==='visual')return done(await visualAgent(p));
    if(sub==='diagnose')return done(await diagnoseAgent(p));
    if(sub==='start')return done(await startAgent(p));
    if(sub==='status')return done(await statusAgent(p));
    if(sub==='inspect')return done(await inspectAgent(p));
    if(sub==='screenshot')return done(await screenshotAgent(p));
    if(sub==='key')return done(await keyAgent(words.slice(1),p));
    if(sub==='click')return done(await clickAgent(p));
    if(sub==='drag')return done(await dragAgent(words.slice(1),p));
    if(sub==='wheel')return done(await wheelAgent(words.slice(1),p));
    if(sub==='tap')return done(await tapAgent(words.slice(1),p));
    if(sub==='wait')return done(await waitAgent(p));
    if(sub==='stop')return done(await stopAgent(p));
    throw new CliError('USAGE','Use: freedom agent start|status|inspect|screenshot|stop (veja freedom --help)');
  }catch(e){
    const err=e instanceof CliError?e:new CliError('INTERNAL',e instanceof Error?e.message:String(e));
    const data={ok:false,error:{code:err.code,message:err.message}};
    return {exit:EXIT[err.code],data,text:json?JSON.stringify(data,null,compactOut?0:2):`erro (${err.code}): ${err.message}`};
  }
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  void run(process.argv.slice(2)).then(r=>{
    process.stdout.write(r.text.endsWith('\n')?r.text:r.text+'\n');
    process.exitCode=r.exit;
  });
}



