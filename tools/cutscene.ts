/** CLI das cutscenes (Lote D, item D3): montar a linha do tempo em comando — fala, câmera, espera e
 *  efeito — e conferir. São as mesmas funções puras do editor do Studio (`core/cutscene.ts`): a
 *  cutscene é uma receita de evento, então roda no jogo com o mesmo executor e é pulável.
 *
 *  Uso: node tools/cutscene.ts list <ws> | show <ws> <id> | check <ws>
 *       node tools/cutscene.ts new <ws> <id>
 *       node tools/cutscene.ts add <ws> <id> fala <quem> <texto> [--entity <id>]
 *       node tools/cutscene.ts add <ws> <id> camara <entidade> [--zoom 1.5] [--ms 800]
 *       node tools/cutscene.ts add <ws> <id> espera <segundos>
 *       node tools/cutscene.ts add <ws> <id> efeito <shake|flash|fade-out|fade-in> [--ms 400] [--intensidade 0.01] [--cor #ffffff]
 *       node tools/cutscene.ts move <ws> <id> <de> <para> | remove <ws> <id> <posição>
 *       node tools/cutscene.ts skippable <ws> <id> on|off
 *  Sai: 0 feito, 1 o `check` achou problema, 2 uso errado, 3 arquivo/workspace/cutscene inválido.
 *  Toda alteração é **ensaio por padrão**: só `--apply` grava, com o validador do workspace antes. */
import {readFileSync,renameSync,writeFileSync} from 'node:fs';
import {validateWorkspace} from '../packages/core/authoring.ts';
import {addCue,cueKindOf,cueLabels,describeCue,effectCues,moveCue,newCutscene,removeCue,setSkippable,timelineOf} from '../packages/core/cutscene.ts';
import type {Cue,EffectCue} from '../packages/core/cutscene.ts';
import type {DraftRecipe} from '../packages/core/event-editor.ts';

type Ws=Omit<ReturnType<typeof validateWorkspace>,'recipes'>&{recipes:DraftRecipe[]};
export type Result={exit:number;text:string};
const msg=(e:unknown)=>String(e instanceof Error?e.message:e);
const usage='Use: cutscene list <ws> | show <ws> <id> | check <ws> | new <ws> <id> | '
  +'add <ws> <id> fala|camara|espera|efeito ... | move <ws> <id> <de> <para> | remove <ws> <id> <pos> | '
  +'skippable <ws> <id> on|off [--apply] [--json]';
const load=(path:string|undefined):{ok:true;ws:Ws}|{ok:false;exit:number;text:string}=>{
  if(!path)return {ok:false,exit:2,text:usage};
  let text:string;
  try{text=readFileSync(path,'utf8');}catch(e){return {ok:false,exit:3,text:'Não deu para ler '+path+': '+msg(e)};}
  let raw:unknown;
  try{raw=JSON.parse(text);}catch(e){return {ok:false,exit:3,text:path+' não é JSON válido: '+msg(e)};}
  const ws=raw as {project?:unknown;recipes?:unknown};
  if(!ws||typeof ws!=='object'||!ws.project)
    return {ok:false,exit:3,text:path+' não parece um workspace do motor (sem `project`).'};
  if(!Array.isArray(ws.recipes))ws.recipes=[];
  return {ok:true,ws:ws as Ws};
};
const find=(ws:Ws,id:string)=>ws.recipes.find(r=>r.id===id);
const missing=(ws:Ws,id:string)=>`Cutscene/evento inexistente: ${id} (tem: ${ws.recipes.map(r=>r.id).join(', ')||'nenhum'})`;
const dec=(n:number)=>n.toFixed(2).replace(/\.?0+$/,'').replace('.',',');
/** Grava (ou ensaia) depois que o workspace inteiro passa pelo validador. */
function commit(path:string,ws:Ws,recipes:DraftRecipe[],apply:boolean,summary:string,json:boolean):Result{
  const next={...ws,recipes};
  try{validateWorkspace(JSON.parse(JSON.stringify(next)));}
  catch(e){return {exit:3,text:'O workspace não fecharia válido: '+msg(e)};}
  if(!apply)return {exit:0,text:json?JSON.stringify({ok:true,dryRun:true,summary},null,2):`ENSAIO (nada gravado) — ${summary}\nUse --apply para gravar em ${path}`};
  const tmp=`${path}.tmp-${process.pid}`;
  writeFileSync(tmp,JSON.stringify(next,null,2)+'\n','utf8');
  renameSync(tmp,path);
  return {exit:0,text:json?JSON.stringify({ok:true,written:true,summary},null,2):`gravado: ${summary}`};
}
/** Tira um par `--flag valor` da lista de argumentos. */
function takeValue(args:string[],flag:string){
  const i=args.indexOf(flag);if(i<0)return {args};
  const rest=[...args],value=rest[i+1];rest.splice(i,2);
  return {args:rest,value};
}
const num=(value:string|undefined,fallback:number|undefined,what:string)=>{
  if(value===undefined)return fallback;
  const n=Number(value.replace(',','.'));
  if(!Number.isFinite(n))throw Error(`${what} precisa ser um número: ${value}`);
  return n;
};
/** Erro de uso (sai 2); o resto dos erros sai 3. */
class Usage extends Error{}
/** A marca montada a partir dos argumentos do comando `add`. */
function buildCue(kind:'fala'|'camara'|'espera'|'efeito',args:string[],values:Record<string,string|undefined>):Cue{
  const plain=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  if(kind==='fala'){
    const [speaker,...rest]=args,text=rest.join(' ').trim();
    if(!speaker||!text)throw new Usage('Use: cutscene add <ws> <id> fala <quem> "<texto>" [--entity <id>]');
    return {kind:'fala',speaker,text,...(values['--entity']?{entityId:values['--entity']}:{})};
  }
  if(kind==='camara'){
    const [entityId]=args;
    if(!entityId)throw new Usage('Use: cutscene add <ws> <id> camara <entidade> [--zoom 1.5] [--ms 800]');
    return {kind:'camara',entityId,zoom:num(values['--zoom'],1.5,'--zoom')!,durationMs:Math.round(num(values['--ms'],800,'--ms')!)};
  }
  if(kind==='espera'){
    const seconds=num(args[0],undefined,'os segundos');
    if(seconds===undefined)throw new Usage('Use: cutscene add <ws> <id> espera <segundos>');
    return {kind:'espera',durationMs:Math.round(seconds*1000)};
  }
  const effect=plain(args[0]??'');
  if(!effectCues.includes(effect as never))
    throw new Usage(`Use: cutscene add <ws> <id> efeito ${effectCues.join('|')} [--ms 400] [--intensidade 0.01] [--cor #ffffff]`);
  return {kind:'efeito',effect:effect as EffectCue,durationMs:Math.round(num(values['--ms'],400,'--ms')!),
    ...(values['--intensidade']?{intensity:num(values['--intensidade'],undefined,'--intensidade')!}:{}),
    ...(values['--cor']?{color:values['--cor']}:{})};
}

export function run(argv:string[]):Result{
  let args=[...argv];
  const values:Record<string,string|undefined>={};
  for(const flag of ['--zoom','--ms','--intensidade','--cor','--entity']){
    const taken=takeValue(args,flag);args=taken.args;
    if(taken.value!==undefined)values[flag]=taken.value;
  }
  const apply=args.includes('--apply'),json=args.includes('--json');
  const [path,command,...more]=args.filter(a=>!a.startsWith('--'));
  const loaded=load(path);
  if(!loaded.ok)return loaded;
  const {ws}=loaded;
  if(!command)return {exit:2,text:usage};
  try{
    if(command==='list'){
      const found=ws.recipes.map(r=>({recipe:r,timeline:timelineOf(r)})).filter(x=>x.timeline.rows.length>0);
      if(json)return {exit:0,text:JSON.stringify(found.map(x=>({id:x.recipe.id,skippable:x.recipe.skippable===true,cues:x.timeline.rows.length,seconds:x.timeline.seconds})),null,2)};
      if(!found.length)return {exit:0,text:'Nenhuma cutscene ainda — crie uma com: cutscene new <ws> <id>'};
      return {exit:0,text:found.map(x=>`${x.recipe.id}: ${x.timeline.rows.length} marca(s), ≈ ${dec(x.timeline.seconds)} s${x.recipe.skippable===true?', pulável':', não pulável'}`).join('\n')};
    }
    if(command==='show'){
      const id=more[0];if(!id)return {exit:2,text:'Use: cutscene show <ws> <id> [--json]'};
      const recipe=find(ws,id);if(!recipe)return {exit:3,text:missing(ws,id)};
      const timeline=timelineOf(recipe);
      if(json)return {exit:0,text:JSON.stringify({id:recipe.id,skippable:recipe.skippable===true,seconds:timeline.seconds,others:timeline.others,rows:timeline.rows},null,2)};
      const head=`${recipe.id} — ${timeline.rows.length} marca(s), ≈ ${dec(timeline.seconds)} s${recipe.skippable===true?', pulável':', não pulável'}`;
      if(!timeline.rows.length)return {exit:0,text:`${head}\n(sem marcas ainda: use cutscene add …)`};
      const lines=timeline.rows.map(r=>`${r.position}. [${cueLabels[r.cue.kind]}] ${r.text}`);
      return {exit:0,text:[head,...lines].join('\n')+(timeline.others?`\n(outros passos na receita, fora da linha do tempo: ${timeline.others})`:'')};
    }
    if(command==='check'){
      const problems:string[]=[];
      try{validateWorkspace(JSON.parse(JSON.stringify(ws)));}
      catch(e){problems.push('workspace inválido: '+msg(e));}
      const withCues=ws.recipes.filter(r=>timelineOf(r).rows.length>0);
      for(const r of withCues)if(r.skippable!==true)problems.push(`${r.id}: tem marcas mas não é pulável (use: cutscene skippable … on)`);
      for(const r of ws.recipes)if(r.skippable===true&&!withCues.includes(r))problems.push(`${r.id}: é pulável mas não tem nenhuma marca`);
      if(json)return {exit:problems.length?1:0,text:JSON.stringify({ok:!problems.length,cutscenes:withCues.map(r=>r.id),problems},null,2)};
      if(problems.length)return {exit:1,text:'Cutscenes com problema:\n- '+problems.join('\n- ')};
      return {exit:0,text:`${withCues.length} cutscene(s) conferida(s): ${withCues.map(r=>r.id).join(', ')||'nenhuma'}`};
    }
    if(command==='new'){
      const id=more[0];if(!id)return {exit:2,text:'Use: cutscene new <ws> <id> [--apply]'};
      if(find(ws,id))return {exit:3,text:'Já existe: '+id};
      return commit(path!,ws,[...ws.recipes,newCutscene(id)],apply,`cutscene nova: ${id} (barras de cinema ligadas, pulável, sem marcas)`,json);
    }
    if(command==='add'){
      const [id,kindText,...cueArgs]=more;
      if(!id||!kindText)return {exit:2,text:'Use: cutscene add <ws> <id> fala|camara|espera|efeito ...'};
      const kind=cueKindOf(kindText);
      if(!kind)return {exit:2,text:`Tipo de marca desconhecido: ${kindText}\n${usage}`};
      const recipe=find(ws,id);if(!recipe)return {exit:3,text:missing(ws,id)};
      const recipes=structuredClone(ws.recipes),target=recipes.find(r=>r.id===id)!;
      const cue=addCue(target,buildCue(kind,cueArgs,values));
      return commit(path!,ws,recipes,apply,`${id}: entrou [${cueLabels[kind]}] ${describeCue(cue)}`,json);
    }
    if(command==='move'||command==='remove'){
      const [id,a,b]=more;
      if(!id||a===undefined||(command==='move'&&b===undefined))
        return {exit:2,text:`Use: cutscene ${command} <ws> <id> ${command==='move'?'<de> <para>':'<posição>'}`};
      const recipe=find(ws,id);if(!recipe)return {exit:3,text:missing(ws,id)};
      const from=Number(a),to=Number(b);
      if(!Number.isInteger(from)||(command==='move'&&!Number.isInteger(to)))return {exit:2,text:'As posições são números inteiros'};
      const recipes=structuredClone(ws.recipes),target=recipes.find(r=>r.id===id)!;
      if(command==='move'){
        moveCue(target,from,to);
        return commit(path!,ws,recipes,apply,`${id}: marca ${from} → ${to}`,json);
      }
      const gone=removeCue(target,from);
      return commit(path!,ws,recipes,apply,`${id}: saiu [${cueLabels[gone.kind]}] ${describeCue(gone)}`,json);
    }
    if(command==='skippable'){
      const [id,value]=more;
      if(!id||!value)return {exit:2,text:'Use: cutscene skippable <ws> <id> on|off [--apply]'};
      const recipe=find(ws,id);if(!recipe)return {exit:3,text:missing(ws,id)};
      const on=/^(on|sim|true|1)$/i.test(value),off=/^(off|nao|não|false|0)$/i.test(value);
      if(!on&&!off)return {exit:2,text:`Use on ou off (recebi ${value})`};
      const recipes=structuredClone(ws.recipes);
      setSkippable(recipes.find(r=>r.id===id)!,on);
      return commit(path!,ws,recipes,apply,`${id}: ${on?'pulável (o jogador pode apertar Pular)':'não pulável'}`,json);
    }
    return {exit:2,text:`Comando desconhecido: ${command}\n${usage}`};
  }catch(e){return {exit:e instanceof Usage?2:3,text:msg(e)};}
}

const invokedDirectly=process.argv[1]?.replace(/\\/g,'/').endsWith('tools/cutscene.ts');
if(invokedDirectly){
  const result=run(process.argv.slice(2));
  console.log(result.text);
  process.exit(result.exit);
}

