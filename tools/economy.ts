/** CLI da economia (Lote D, item D5): ler e editar oferta, preço, custo e desbloqueio em comando,
 *  com as mesmas funções puras do editor do Studio (`core/economy-screen.ts`) e o mesmo validador
 *  (`validateWorkspace` → `validateProject`).
 *
 *  Uso: node tools/economy.ts show <ws> [--json]
 *       node tools/economy.ts check <ws> [--json]
 *       node tools/economy.ts offer <ws> <item> <preço> [<quantos>]
 *       node tools/economy.ts take-offer <ws> <item>
 *       node tools/economy.ts price <ws> <item> <preço|->
 *       node tools/economy.ts cost <ws> <obra|peça|terreno> <id> <item:qtd,...>
 *       node tools/economy.ts unlock <ws> <prateleira|melhoria|rara|lua|oferta|obra> <id> <marco|->
 *  Sai: 0 feito, 1 o `check` achou problema, 2 uso errado, 3 arquivo/workspace inválido.
 *  Toda alteração é **ensaio por padrão**: só `--apply` grava, com o validador antes. */
import {readFileSync,renameSync,writeFileSync} from 'node:fs';
import {validateWorkspace} from '../packages/core/authoring.ts';
import {editEconomy,economyScreen,marcoOf,parseStacks,stacksText} from '../packages/core/economy-screen.ts';
import type {CostKind,EconomyCommand,UnlockKind} from '../packages/core/economy-screen.ts';
import type {Project} from '../packages/core/model.ts';

export type Result={exit:number;text:string};
const msg=(e:unknown)=>String(e instanceof Error?e.message:e);
const usage='Use: economy show|check <ws> [--json] | offer <ws> <item> <preço> [<quantos>] | take-offer <ws> <item> | '
  +'price <ws> <item> <preço|-> | cost <ws> <obra|peça|terreno> <id> <item:qtd,...> | '
  +'unlock <ws> <prateleira|melhoria|rara|lua|oferta|obra> <id> <marco|-> [--apply]';
class Usage extends Error{}
const load=(path:string|undefined):{ok:true;ws:Record<string,unknown>&{project:Project}}|{ok:false;exit:number;text:string}=>{
  if(!path)return {ok:false,exit:2,text:usage};
  let text:string;
  try{text=readFileSync(path,'utf8');}catch(e){return {ok:false,exit:3,text:'Não deu para ler '+path+': '+msg(e)};}
  let raw:unknown;
  try{raw=JSON.parse(text);}catch(e){return {ok:false,exit:3,text:path+' não é JSON válido: '+msg(e)};}
  const ws=raw as {project?:unknown};
  if(!ws||typeof ws!=='object'||!ws.project)return {ok:false,exit:3,text:path+' não parece um workspace do motor (sem `project`).'};
  return {ok:true,ws:ws as Record<string,unknown>&{project:Project}};
};
/** Grava (ou ensaia) depois que o workspace inteiro passa pelo validador. */
function commit(path:string,ws:Record<string,unknown>&{project:Project},project:Project,apply:boolean,summary:string,json:boolean):Result{
  const next={...ws,project};
  try{validateWorkspace(JSON.parse(JSON.stringify(next)));}
  catch(e){return {exit:3,text:'O workspace não fecharia válido: '+msg(e)};}
  if(!apply)return {exit:0,text:json?JSON.stringify({ok:true,dryRun:true,summary},null,2):`ENSAIO (nada gravado) — ${summary}\nUse --apply para gravar em ${path}`};
  const tmp=`${path}.tmp-${process.pid}`;
  writeFileSync(tmp,JSON.stringify(next,null,2)+'\n','utf8');
  renameSync(tmp,path);
  return {exit:0,text:json?JSON.stringify({ok:true,written:true,summary},null,2):`gravado: ${summary}`};
}
const int=(value:string|undefined,what:string)=>{
  const n=Number((value??'').replace(',','.'));
  if(!Number.isFinite(n)||!Number.isInteger(n)||n<0)throw new Usage(`${what} precisa ser um número inteiro: ${value??'(vazio)'}`);
  return n;
};
const plain=(text:string)=>text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const costKind=(text:string):CostKind=>{
  const t=plain(text);
  if(t==='obra')return 'obra';
  if(t==='peca')return 'peça';
  if(t==='terreno')return 'terreno';
  throw new Usage(`Tipo de custo desconhecido: ${text} (obra, peça ou terreno)`);
};
const unlockKind=(text:string):UnlockKind=>{
  const t=plain(text);
  const map:Record<string,UnlockKind>={'prateleira':'prateleira','melhoria':'melhoria','rara':'rara','lua':'lua','lua cheia':'lua','oferta':'oferta','obra':'obra'};
  const kind=map[t];
  if(!kind)throw new Usage(`Tipo de desbloqueio desconhecido: ${text} (prateleira, melhoria, rara, lua, oferta ou obra)`);
  return kind;
};

export function run(argv:string[]):Result{
  const apply=argv.includes('--apply'),json=argv.includes('--json');
  const [command,path,...more]=argv.filter(a=>!a.startsWith('--'));
  const loaded=load(path);
  if(!loaded.ok)return loaded;
  const {ws}=loaded;
  if(!command)return {exit:2,text:usage};
  const screen=()=>economyScreen(ws.project);
  try{
    if(command==='show'){
      const s=screen(),max=12;
      if(json)return {exit:0,text:JSON.stringify(s,null,2)};
      const lines=[`Economia — moeda da loja: ${s.currency||'—'}`,
        `Moedas (${s.currencies.length}): `+s.currencies.map(c=>`${c.name} (${c.id}) começa com ${c.initial}`).join('; '),
        `Ofertas da loja (${s.offers.length}): `+(s.offers.slice(0,max).map(o=>`${o.name} — ${o.price} × ${o.count}`).join('; ')||'nenhuma')+(s.offers.length>max?' …':''),
        `Preços (${s.prices.length}): `+(s.prices.slice(0,max).map(p=>`${p.what} ${p.name} — ${p.price}${p.note?' ('+p.note+')':''}`).join('; ')||'nenhum')+(s.prices.length>max?' …':''),
        `Custos (${s.costs.length}): `+(s.costs.slice(0,max).map(c=>`${c.what} ${c.name} — ${stacksText(c.items)}`).join('; ')||'nenhum')+(s.costs.length>max?' …':''),
        `Desbloqueios por marco (${s.unlocks.filter(u=>u.from!==undefined).length}): `+(s.unlocks.filter(u=>u.from!==undefined).slice(0,max).map(u=>`${u.what} ${u.name} — ${u.marco}`).join('; ')||'nenhum')];
      if(s.problems.length)lines.push(`O que não fecha (${s.problems.length}):`,'- '+s.problems.join('\n- '));
      return {exit:0,text:lines.join('\n')};
    }
    if(command==='check'){
      const s=screen(),problems=[...s.problems];
      try{validateWorkspace(JSON.parse(JSON.stringify(ws)));}
      catch(e){problems.unshift('workspace inválido: '+msg(e));}
      if(json)return {exit:problems.length?1:0,text:JSON.stringify({ok:!problems.length,problems,offers:s.offers.length,prices:s.prices.length,costs:s.costs.length,unlocks:s.unlocks.length},null,2)};
      if(problems.length)return {exit:1,text:'Economia com problema:\n- '+problems.join('\n- ')};
      return {exit:0,text:`Economia conferida: ${s.offers.length} oferta(s), ${s.prices.length} preço(s), ${s.costs.length} custo(s), ${s.unlocks.length} desbloqueio(s) — tudo fecha.`};
    }
    if(command==='offer'){
      const [item,priceText,countText]=more;
      if(!item||priceText===undefined)throw new Usage('Use: economy offer <ws> <item> <preço> [<quantos>]');
      const count=countText===undefined?(screen().offers.find(o=>o.item===item)?.count??1):Math.max(1,int(countText,'Quantos'));
      const next=editEconomy(ws.project,[{type:'offer.put',item,price:int(priceText,'O preço'),count}]);
      return commit(path!,ws,next,apply,`oferta ${item}: preço ${priceText}, ${count} por compra`,json);
    }
    if(command==='take-offer'){
      const [item]=more;if(!item)throw new Usage('Use: economy take-offer <ws> <item>');
      if(!screen().offers.some(o=>o.item===item))return {exit:3,text:'Oferta inexistente: '+item};
      return commit(path!,ws,editEconomy(ws.project,[{type:'offer.remove',item}]),apply,`oferta ${item} saiu da loja`,json);
    }
    if(command==='price'){
      const [item,priceText]=more;if(!item||priceText===undefined)throw new Usage('Use: economy price <ws> <item> <preço|->');
      const none=/^(-|nenhum|nenhuma|sem)$/i.test(priceText);
      const next=editEconomy(ws.project,[{type:'item.price',item,price:none?null:int(priceText,'O preço')}]);
      return commit(path!,ws,next,apply,none?`${item}: sem preço`:`${item}: preço ${priceText}`,json);
    }
    if(command==='cost'){
      const [what,id,text]=more;if(!what||!id||text===undefined)throw new Usage('Use: economy cost <ws> <obra|peça|terreno> <id> <item:qtd,...>');
      const items=parseStacks(text);if(!items.length)throw new Usage('Os materiais vão como item:quantos, separados por vírgula');
      return commit(path!,ws,editEconomy(ws.project,[{type:'cost.set',what:costKind(what),id,items}]),apply,
        `custo de ${id}: ${stacksText(items)}`,json);
    }
    if(command==='unlock'){
      const [what,id,value]=more;if(!what||!id||value===undefined)throw new Usage('Use: economy unlock <ws> <prateleira|melhoria|rara|lua|oferta|obra> <id> <marco|->');
      const kind=unlockKind(what),none=/^(-|sempre|sempre-livre)$/i.test(value);
      const from=none?null:int(value,'O marco');
      const next=editEconomy(ws.project,[{type:'unlock.set',what:kind,id,from}]);
      return commit(path!,ws,next,apply,`${what} ${id} abre em ${marcoOf(next,from??undefined)}`,json);
    }
    return {exit:2,text:`Comando desconhecido: ${command}\n${usage}`};
  }catch(e){return {exit:e instanceof Usage?2:3,text:msg(e)};}
}

const invokedDirectly=process.argv[1]?.replace(/\\/g,'/').endsWith('tools/economy.ts');
if(invokedDirectly){
  const result=run(process.argv.slice(2));
  console.log(result.text);
  process.exit(result.exit);
}
