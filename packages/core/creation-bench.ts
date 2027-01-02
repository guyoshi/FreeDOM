/** Lote F, item F3 — benchmark de criação: tarefas **originais** e **repetíveis**, cada uma
 *  medida por tarefa. Não é o benchmark do agente (`freedom benchmark`, que mede o custo de
 *  contexto e leitura): aqui a pergunta é outra — *quanto custa fabricar um jogo do começo ao
 *  fim, sem escrever código novo?*
 *
 *  Cada tarefa é uma função pura do motor: roda duas vezes, o resultado tem de dar a mesma
 *  impressão digital (`hash`), e a medição que sai é a do meio das rodadas. As colunas são as
 *  que a missão §20 pede, em palavras do jogo:
 *   - `ms` — tempo até o resultado (o protótipo, a ficha, o dia simulado);
 *   - `outputBytes` — tamanho do que a tarefa fabricou;
 *   - `newCode` — linhas de código novo que ela exigiu (zero: tudo é dado e reuso);
 *   - `reuse` — peças do motor que ela reaproveitou;
 *   - `errors` — problemas que o resultado apresentou (o validador cobra, não a leitura);
 *   - `ok` — o resultado fecha (passou no validador do motor).
 *
 *  Só o tempo varia de máquina para máquina; o resto é comparável byte a byte. */
import {PROTOTYPE_REQUEST_EN,PROTOTYPE_REQUEST_PT,prototypeFromPrompt} from './prompt-game.ts';
import {exampleSpec,specWorkspace} from './game-spec.ts';
import {genreWorkspace} from './genres.ts';
import {validateWorkspace} from './authoring.ts';
import {runSimulation} from './sim-runner.ts';
import {uiOf} from './ui.ts';
import {fitUi} from './ui-fit.ts';
import {auditAssets} from './asset-audit.ts';
import {digest} from './digest.ts';
import type {Workspace} from './authoring.ts';

export type CreationRun={output:unknown;reuse:string[]};
export type CreationTask={id:string;title:string;about:string;run:()=>CreationRun};

export type CreationResult={
  id:string;title:string;about:string;
  ms:number;outputBytes:number;newCode:number;reuse:string[];
  errors:number;ok:boolean;stable:boolean;hash:string;
  note?:string;
};

export type CreationBench={
  measuredAt:string;platform:string;node:string;repeat:number;
  results:CreationResult[];totals:{ms:number;outputBytes:number;tasks:number;ok:number;reused:number};
};

const bytes=(value:unknown)=>{const text=JSON.stringify(value)??'';return new TextEncoder().encode(text).length;};
const now=()=>performance.now();
/** Mediana: o número que não se deixa levar por uma rodada lenta da máquina. */
const median=(values:number[])=>{const s=[...values].sort((a,b)=>a-b);return s[Math.floor(s.length/2)];};

/** A prova do resultado: revalida o jogo e conta o que denunciar. */
function problems(workspace:Workspace){
  try{validateWorkspace(JSON.parse(JSON.stringify(workspace)));return 0;}
  catch{return 1;}
}

/** O jogo pequeno que serve de base a mais de uma tarefa. */
const colonia=()=>genreWorkspace('colonia','Colônia');

export function creationTasks():CreationTask[]{
  return [
    {id:'pedido-pt',title:'Pedido em português vira protótipo jogável',
      about:'Um pedido escrito como o criador falaria ("uma ilha com chave, portão e tesouro") e os 17 passos do roteiro até o jogo que valida.',
      run(){const r=prototypeFromPrompt(PROTOTYPE_REQUEST_PT);
        return {output:r.workspace,reuse:['core/prompt-game.ts','core/game-spec.ts','core/genres.ts','core/authoring.ts']};}},
    {id:'pedido-en',title:'O mesmo pedido em inglês',
      about:'O mesmo jogo pedido em inglês: sai o mesmo mapa de coisas, receitas e itens que o pedido em português (só o texto do nome muda, e por isso o hash difere).',
      run(){const r=prototypeFromPrompt(PROTOTYPE_REQUEST_EN);
        return {output:r.workspace,reuse:['core/prompt-game.ts','core/game-spec.ts','core/genres.ts','core/authoring.ts']};}},
    {id:'ficha-jogo',title:'Ficha de jogo vira jogo válido',
      about:'A ficha em JSON (C2) conferida pelo schema estrito e convertida em jogo que o validador aceita.',
      run(){return {output:specWorkspace(exampleSpec()),reuse:['core/game-spec.ts','core/authoring.ts']};}},
    {id:'molde-colonia',title:'Molde de colônia vira jogo jogável',
      about:'O template de gênero (C1) com moradores famintos, fogueira, bancada e cesta — nasce pronto e validado.',
      run(){return {output:colonia(),reuse:['core/genres.ts','core/authoring.ts']};}},
    {id:'molde-aventura',title:'Molde de aventura vira jogo jogável',
      about:'O template de gênero (C1) da gruta de duas câmaras: bilhete, chave, portão trancado e tesouro.',
      run(){return {output:genreWorkspace('aventura','Aventura'),reuse:['core/genres.ts','core/authoring.ts']};}},
    {id:'ajuste-dado',title:'Mudar uma regra do jogo só no dado',
      about:'Ajustar o cansaço dos moradores copiando o jogo e mexendo num número: zero linha de código novo, e o jogo continua válido.',
      run(){const copy=JSON.parse(JSON.stringify(colonia())) as Workspace;
        copy.rules.attributes[0].perTick=-2;
        validateWorkspace(copy);
        return {output:copy,reuse:['core/genres.ts (dado)','core/authoring.ts (valida)']};}},
    {id:'simular-sete-dias',title:'Sete dias de jogo sem tela',
      about:'O jogo simulado no Node, sem desenhar: sete dias de colônia com semente fixa e o dia encurtado a 10 s (a regra do mundo não muda, só o relógio), guardando o hash do estado e o placar do mundo.',
      run(){const w=colonia();
        const r=runSimulation({project:w.project,rules:w.rules},{days:7,seed:1,dayLengthMs:10000});
        const s=r.run;
        /* Só o que é do mundo entra no resultado: `ms` fica de fora, senão a tarefa nunca seria
           repetível (o tempo de parede muda de rodada para rodada). */
        return {output:{hash:r.hash,days:s.days,ticks:s.ticks,day:s.day,people:s.people,tasks:s.tasks,
          builds:s.builds,crops:s.crops,coins:s.coins,items:s.items,weather:s.weather,season:s.season},
          reuse:['core/sim-runner.ts','core/game.ts','core/rng.ts']};}},
    {id:'conferir-telas',title:'Conferir se as telas cabem',
      about:'Cada tela do jogo medida em 1280×720, 1920×1080 e 2560×1440 antes de rodar: sobra, corte ou sobreposição viram problema.',
      run(){const w=colonia(),ui=uiOf(w.project);
        const fits=fitUi(ui,{bars:Math.max(1,w.rules.attributes.length),borderWidth:ui.theme.borderWidth});
        return {output:fits,reuse:['core/ui-fit.ts','core/ui.ts']};}},
    {id:'auditar-assets',title:'Auditar as imagens e peças do jogo',
      about:'Imagem duplicada, peça sem uso e referência quebrada: o relatório de assets do jogo que acabou de nascer.',
      run(){const w=colonia();
        return {output:auditAssets(w.project),reuse:['core/asset-audit.ts']};}}
  ];
}

/** Erros que cada tarefa cobra do próprio resultado (o que não é validação de jogo). */
function errorsIn(id:string,output:unknown):number{
  if(id==='conferir-telas')return (output as {problems:unknown[]}[]).reduce((n,f)=>n+f.problems.length,0);
  if(id==='auditar-assets')return (output as {broken:unknown[]}).broken.length;
  if(id==='simular-sete-dias')return 0;
  return problems(output as Workspace);
}

/** Roda as tarefas: `repeat` rodadas por tarefa (a mediana do tempo vira o número), e o hash de
 *  cada rodada tem de bater — tarefa que muda de resultado entre rodadas não é repetível. */
export function runCreationBench(options:{repeat?:number;ids?:string[]}={}):CreationBench{
  const repeat=Math.max(2,Math.min(20,Math.round(options.repeat??3)));
  const chosen=creationTasks().filter(t=>!options.ids?.length||options.ids.includes(t.id));
  const results:CreationResult[]=chosen.map(task=>{
    const times:number[]=[];const hashes:string[]=[];
    let output:unknown=undefined,errors=0,note:string|undefined,reuse:string[]=[];
    for(let i=0;i<repeat;i++){
      const start=now();
      try{
        const r=task.run();
        output=r.output;reuse=r.reuse;
        errors=errorsIn(task.id,r.output);
        hashes.push(digest(r.output));
      }catch(e){
        errors=Math.max(1,errors);note=String(e instanceof Error?e.message:e).slice(0,160);
        hashes.push('erro');
      }
      times.push(now()-start);
    }
    return {id:task.id,title:task.title,about:task.about,ms:Math.round(median(times)),
      outputBytes:output===undefined?0:bytes(output),newCode:0,reuse,
      errors,ok:errors===0&&!note,stable:hashes.every(h=>h===hashes[0]),
      hash:hashes[hashes.length-1]??'',...(note?{note}:{})};
  });
  const totals=results.reduce((t,r)=>({ms:t.ms+r.ms,outputBytes:t.outputBytes+r.outputBytes,tasks:t.tasks+1,
    ok:t.ok+(r.ok?1:0),reused:t.reused+r.reuse.length}),{ms:0,outputBytes:0,tasks:0,ok:0,reused:0});
  return {measuredAt:new Date().toISOString(),platform:`${process.platform}-${process.arch}`,
    node:process.version,repeat,results,totals};
}

/** O relatório em linhas, para ler no terminal. */
export function benchLines(bench:CreationBench):string[]{
  const kb=(n:number)=>n<1024?`${n} B`:`${(n/1024).toFixed(1)} KB`;
  const lines=[
    `Benchmark de criação — ${bench.results.length} tarefa(s), mediana de ${bench.repeat} rodada(s), ${bench.platform} / Node ${bench.node}`,
    ''
  ];
  for(const r of bench.results){
    lines.push(`${r.ok?'ok   ':'FALHA'} ${r.title}`);
    lines.push(`      ${r.ms} ms · ${kb(r.outputBytes)} de saída · código novo ${r.newCode} linha(s) · `
      +`${r.reuse.length} peça(s) reaproveitada(s) · ${r.errors} erro(s) · repetível: ${r.stable?'sim':'NÃO'} · ${r.hash}`
      +(r.note?` · ${r.note}`:''));
  }
  const t=bench.totals;
  lines.push('',`Total: ${t.tasks} tarefa(s), ${t.ok} fechando, ${t.ms} ms somados, ${kb(t.outputBytes)} de saída, `
    +`${t.reused} peça(s) reaproveitada(s), 0 linha de código novo.`);
  return lines;
}
