/** CLI das missões (Lote D, item D6): ler e montar missão, passo, objetivo e recompensa em comando,
 *  com as mesmas funções puras do editor do Studio (`core/quest-screen.ts`) e o mesmo validador
 *  (`validateWorkspace` → `validateProject`).
 *
 *  Uso: node tools/quests.ts list <ws> [--json]
 *       node tools/quests.ts show <ws> <id> [--json]
 *       node tools/quests.ts check <ws> [--json]
 *       node tools/quests.ts new <ws> <id> <nome>
 *       node tools/quests.ts step <ws> <id> <passo> <nome>
 *       node tools/quests.ts goal <ws> <id> <passo> <rótulo> <medida> <quantos> [--of <x>] [--items a,b]
 *       node tools/quests.ts drop <ws> <id> <passo> <objetivo> | step-remove <ws> <id> <passo>
 *       node tools/quests.ts reward <ws> <id> [--items madeira:5] [--money coins:100] [--unlocks a,b]
 *       node tools/quests.ts giver <ws> <id> <personagem|->
 *       node tools/quests.ts from <ws> <id> <marco|-> | remove <ws> <id>
 *  Sai: 0 feito, 1 o `check` achou problema, 2 uso errado, 3 arquivo/workspace/missão inválido.
 *  Toda alteração é **ensaio por padrão**: só `--apply` grava, com o validador antes. */
import {readFileSync,renameSync,writeFileSync} from 'node:fs';
import {validateWorkspace} from '../packages/core/authoring.ts';
import {editQuests,questMarco,questScreen} from '../packages/core/quest-screen.ts';
import {goalKinds,newQuest,newStep} from '../packages/core/quests.ts';
import type {QuestCommand} from '../packages/core/quest-screen.ts';
import type {Project} from '../packages/core/model.ts';

export type Result={exit:number;text:string};
const msg=(e:unknown)=>String(e instanceof Error?e.message:e);
const usage='Use: quests list|show|check <ws> [--json] | new <ws> <id> <nome> | step <ws> <id> <passo> <nome> | '
  +'goal <ws> <id> <passo> <rótulo> <medida> <quantos> [--of x] [--items a,b] | drop <ws> <id> <passo> <objetivo> | '
  +'step-remove <ws> <id> <passo> | reward <ws> <id> [--items a:1] [--money moeda:1] [--unlocks a,b] | '
  +'giver <ws> <id> <personagem|-> | from <ws> <id> <marco|-> | remove <ws> <id> [--apply]';
class Usage extends Error{}
/** Alvo que não existe: sai 3, como nos outros comandos; uso errado sai 2. */
class Missing extends Error{}
type Ws=Record<string,unknown>&{project:Project};
const load=(path:string|undefined):{ok:true;ws:Ws}|{ok:false;exit:number;text:string}=>{
  if(!path)return {ok:false,exit:2,text:usage};
  let text:string;
  try{text=readFileSync(path,'utf8');}catch(e){return {ok:false,exit:3,text:'Não deu para ler '+path+': '+msg(e)};}
  let raw:unknown;
  try{raw=JSON.parse(text);}catch(e){return {ok:false,exit:3,text:path+' não é JSON válido: '+msg(e)};}
  const ws=raw as {project?:unknown};
  if(!ws||typeof ws!=='object'||!ws.project)return {ok:false,exit:3,text:path+' não parece um workspace do motor (sem `project`).'};
  return {ok:true,ws:ws as Ws};
};
/** Grava (ou ensaia) depois que o workspace inteiro passa pelo validador. */
function commit(path:string,ws:Ws,project:Project,apply:boolean,summary:string,json:boolean):Result{
  const next={...ws,project};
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
const pairs=(text:string|undefined,what:string)=>{
  if(text===undefined)return undefined;
  const out:Record<string,number>={};
  for(const part of text.split(',').map(x=>x.trim()).filter(Boolean)){
    const [key,count='1']=part.split(':');
    const name=(key??'').trim().toLowerCase().replace(/\s+/g,'-'),n=Number(count);
    if(!name||!Number.isFinite(n)||n<1)throw new Usage(`${what} vão como nome:quantos (recebi ${part})`);
    out[name]=Math.trunc(n);
  }
  return Object.keys(out).length?out:undefined;
};
const list=(text:string|undefined)=>text===undefined?undefined:text.split(',').map(x=>x.trim()).filter(Boolean);

export function run(argv:string[]):Result{
  let args=[...argv];
  const values:Record<string,string|undefined>={};
  for(const flag of ['--items','--money','--unlocks','--of']){
    const taken=takeValue(args,flag);args=taken.args;
    if(taken.value!==undefined)values[flag]=taken.value;
  }
  const apply=args.includes('--apply'),json=args.includes('--json');
  const [command,path,...more]=args.filter(a=>!a.startsWith('--'));
  const loaded=load(path);
  if(!loaded.ok)return loaded;
  const {ws}=loaded;
  if(!command)return {exit:2,text:usage};
  const screen=()=>questScreen(ws.project);
  const edit=(...commands:QuestCommand[])=>editQuests(ws.project,commands);
  const findQuest=(questId:string)=>{
    const quest=screen().quests.find(q=>q.id===questId);
    if(!quest)throw new Missing(`Missão inexistente: ${questId} (tem: ${screen().quests.map(q=>q.id).join(', ')||'nenhuma'})`);
    return quest;
  };
  try{
    if(command==='list'){
      const s=screen();
      if(json)return {exit:0,text:JSON.stringify(s.quests.map(q=>({id:q.id,name:q.name,steps:q.steps.length,reward:q.reward,from:q.from,problems:q.problems})),null,2)};
      if(!s.quests.length)return {exit:0,text:'Nenhuma missão ainda — crie uma com: quests new <ws> <id> <nome>'};
      return {exit:0,text:s.quests.map(q=>`${q.id}: ${q.name} — ${q.steps.length} passo(s), ${q.reward}${q.from!==undefined?', '+q.marco:''}`).join('\n')};
    }
    if(command==='show'){
      const questId=more[0];if(!questId)return {exit:2,text:'Use: quests show <ws> <id> [--json]'};
      const q=findQuest(questId);
      if(json)return {exit:0,text:JSON.stringify(q,null,2)};
      const lines=[`${q.name} (${q.id}) — ${q.steps.length} passo(s) · recompensa: ${q.reward} · abre em ${q.marco}${q.giver?` · dada por ${q.giver}`:''}`];
      q.steps.forEach((step,i)=>{
        lines.push(`${i+1}. ${step.name} (${step.id})${step.hint?` — ${step.hint}`:''}`);
        for(const goal of step.goals)lines.push('   • '+goal);
      });
      if(q.problems.length)lines.push('O que não fecha:','- '+q.problems.join('\n- '));
      return {exit:0,text:lines.join('\n')};
    }
    if(command==='check'){
      const s=screen(),problems=[...s.problems];
      try{validateWorkspace(JSON.parse(JSON.stringify(ws)));}
      catch(e){problems.unshift('workspace inválido: '+msg(e));}
      if(json)return {exit:problems.length?1:0,text:JSON.stringify({ok:!problems.length,quests:s.quests.length,problems},null,2)};
      if(problems.length)return {exit:1,text:'Missões com problema:\n- '+problems.join('\n- ')};
      return {exit:0,text:`${s.quests.length} missão(ões) conferida(s): ${s.quests.map(q=>q.id).join(', ')||'nenhuma'} — tudo fecha.`};
    }
    if(command==='new'){
      const [questId,...nameParts]=more,name=nameParts.join(' ').trim();
      if(!questId||!name)throw new Usage('Use: quests new <ws> <id> <nome>');
      if(screen().quests.some(q=>q.id===questId))return {exit:3,text:'Já existe: '+questId};
      return commit(path!,ws,edit({type:'quest.put',quest:newQuest(questId,name)}),apply,`missão nova: ${questId} — ${name} (um passo de exemplo)`,json);
    }
    if(command==='step'){
      const [questId,stepId,...nameParts]=more,name=nameParts.join(' ').trim();
      if(!questId||!stepId||!name)throw new Usage('Use: quests step <ws> <id> <passo> <nome>');
      findQuest(questId);
      return commit(path!,ws,edit({type:'step.put',quest:questId,step:newStep(stepId,name)}),apply,`${questId}: passo ${stepId} — ${name}`,json);
    }
    if(command==='goal'){
      const [questId,stepId,label,kindText,countText]=more;
      if(!questId||!stepId||!label||!kindText||countText===undefined)
        throw new Usage(`Use: quests goal <ws> <id> <passo> <rótulo> <medida> <quantos> [--of x] [--items a,b] (medidas: ${goalKinds.join(', ')})`);
      if(!goalKinds.includes(kindText as never))throw new Usage(`Medida desconhecida: ${kindText} (${goalKinds.join(', ')})`);
      const count=Number(countText);
      if(!Number.isInteger(count)||count<1)throw new Usage(`Quantos precisa ser um número inteiro: ${countText}`);
      const items=list(values['--items']);
      const goal={label,kind:kindText as typeof goalKinds[number],count,
        ...(values['--of']?{of:values['--of']}:{}),...(items?.length?{items}:{})};
      findQuest(questId);
      return commit(path!,ws,edit({type:'goal.put',quest:questId,step:stepId,goal}),apply,
        `${questId} › ${stepId}: objetivo “${label}” (${count} ${kindText}${values['--of']?` de ${values['--of']}`:''})`,json);
    }
    if(command==='drop'){
      const [questId,stepId,atText]=more;
      if(!questId||!stepId||atText===undefined)throw new Usage('Use: quests drop <ws> <id> <passo> <objetivo>');
      const at=Number(atText);
      if(!Number.isInteger(at)||at<1)throw new Usage('O objetivo é pelo número (1, 2, 3…)');
      findQuest(questId);
      return commit(path!,ws,edit({type:'goal.remove',quest:questId,step:stepId,at:at-1}),apply,`${questId} › ${stepId}: saiu o objetivo ${at}`,json);
    }
    if(command==='step-remove'){
      const [questId,stepId]=more;
      if(!questId||!stepId)throw new Usage('Use: quests step-remove <ws> <id> <passo>');
      findQuest(questId);
      return commit(path!,ws,edit({type:'step.remove',quest:questId,step:stepId}),apply,`${questId}: saiu o passo ${stepId}`,json);
    }
    if(command==='reward'){
      const [questId]=more;
      if(!questId)throw new Usage('Use: quests reward <ws> <id> [--items madeira:5] [--money coins:100] [--unlocks a,b]');
      const items=pairs(values['--items'],'os itens'),money=pairs(values['--money'],'as moedas'),unlocks=list(values['--unlocks']);
      if(!items&&!money&&!unlocks?.length)
        throw new Usage('Diga o que a missão dá: --items madeira:5, --money coins:100 ou --unlocks offer:bolo');
      const reward={...(items?{items}:{}),...(money?{money}:{}),...(unlocks?.length?{unlocks}:{})};
      findQuest(questId);
      const next=edit({type:'reward.set',quest:questId,reward});
      const said=questScreen(next).quests.find(q=>q.id===questId)?.reward??'sem recompensa';
      return commit(path!,ws,next,apply,`${questId}: recompensa ${said}`,json);
    }
    if(command==='giver'){
      const [questId,who]=more;
      if(!questId||who===undefined)throw new Usage('Use: quests giver <ws> <id> <personagem|->');
      findQuest(questId);
      const giver=/^(-|ninguem|ninguém)$/i.test(who)?null:who;
      return commit(path!,ws,edit({type:'quest.text',id:questId,giver}),apply,giver?`${questId}: dada por ${giver}`:`${questId}: sem quem dê`,json);
    }
    if(command==='from'){
      const [questId,value]=more;
      if(!questId||value===undefined)throw new Usage('Use: quests from <ws> <id> <marco|->');
      const none=/^(-|sempre)$/i.test(value),from=none?null:Number(value);
      if(from!==null&&(!Number.isInteger(from)||from<1))throw new Usage(`O marco precisa ser um número inteiro: ${value}`);
      findQuest(questId);
      const next=edit({type:'quest.text',id:questId,from});
      return commit(path!,ws,next,apply,`${questId}: abre em ${questMarco(next,from??undefined)}`,json);
    }
    if(command==='remove'){
      const [questId]=more;
      if(!questId)throw new Usage('Use: quests remove <ws> <id> [--apply]');
      findQuest(questId);
      return commit(path!,ws,edit({type:'quest.remove',id:questId}),apply,`${questId} saiu`,json);
    }
    return {exit:2,text:`Comando desconhecido: ${command}\n${usage}`};
  }catch(e){return {exit:e instanceof Usage?2:3,text:msg(e)};}
}

const invokedDirectly=process.argv[1]?.replace(/\\/g,'/').endsWith('tools/quests.ts');
if(invokedDirectly){
  const result=run(process.argv.slice(2));
  console.log(result.text);
  process.exit(result.exit);
}
