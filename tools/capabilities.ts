/** Consulta o catálogo de capacidades do motor: o que já existe, o que está pela metade e o que
 *  falta. Serve à IA antes de programar e a qualquer pessoa que queira saber o que o motor faz.
 *
 *    npm run capabilities                          lista por domínio e estado
 *    npm run capabilities -- find "pescar"         procura por intenção
 *    npm run capabilities -- show economy          detalhe de uma capacidade
 *    npm run capabilities -- --json                os mesmos dados em objeto
 *    filtros: --domain mundo --state partial --limit 10
 *
 *  Sai 0 quando acha, 2 em uso errado, 3 quando o id ou a intenção não existe.
 */
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {capabilityCatalogue,capabilityDomains,capabilityStates,findCapabilities,type Capability,type CapabilityState} from '../packages/core/capabilities.ts';

export type CliResult = {exit:number; data:unknown; text:string};
const labels:Record<CapabilityState,string> = {integrated:'integrada',partial:'parcial',planned:'planejada'};
const shortState:Record<CapabilityState,string> = {integrated:'pronta',partial:'parcial',planned:'falta'};

export const USAGE=`capacidades do motor FreeDOM

  [--json] [--domain fundacao|gameplay|mundo|apresentacao] [--state integrated|partial|planned] [--limit N]
  find <intenção>        procura por intenção: "pescar", "câmera", "salvar partida"
  show <id>              detalhe: arquivos, testes, ações, doc, do que depende

sai 0 quando acha, 2 em uso errado, 3 quando não existe.`;

function parse(argv:string[]):{flags:Record<string,string|true>;words:string[]}{
  const flags:Record<string,string|true>={};const words:string[]=[];
  for(let i=0;i<argv.length;i++){
    const a=argv[i];
    if(a.startsWith('--')){const next=argv[i+1];if(next!==undefined&&!next.startsWith('--')){flags[a.slice(2)]=next;i++;}else flags[a.slice(2)]=true;}
    else words.push(a);
  }
  return {flags,words};
}
const pad=(text:string,width:number)=>text.length>=width?text:text+' '.repeat(width-text.length);
const list=(items:string[]|undefined)=>items?.length?items.join(', '):'nenhum';

function filters(flags:Record<string,string|true>,all:Capability[]):Capability[]{
  let out=all;
  if(typeof flags.domain==='string')out=out.filter(c=>c.domain===flags.domain);
  if(typeof flags.state==='string')out=out.filter(c=>c.state===flags.state);
  if(typeof flags.limit==='string'&&Number.isInteger(Number(flags.limit))&&Number(flags.limit)>0)out=out.slice(0,Number(flags.limit));
  return out;
}

export function run(argv:string[]):CliResult{
  const {flags,words}=parse(argv);
  const json=flags.json===true;
  const all=capabilityCatalogue();
  const done=(data:Record<string,unknown>,lines:string[],exit=0):CliResult=>({exit,data,text:json?JSON.stringify({ok:exit===0,...data}):lines.join('\n')});
  const fail=(exit:number,message:string):CliResult=>({exit,data:{error:message},text:json?JSON.stringify({ok:false,error:message}):message});
  if(flags.help===true)return {exit:0,data:{usage:USAGE},text:USAGE};
  const command=words[0];
  if(!command){
    const rows=filters(flags,all);
    const count=(s:CapabilityState)=>all.filter(c=>c.state===s).length;
    const head=`${all.length} capacidades · ${count('integrated')} prontas · ${count('partial')} parciais · ${count('planned')} por fazer`;
    const lines=[head,...rows.map(c=>`  ${pad(c.id,14)} ${pad(shortState[c.state],8)} ${pad(c.domain,13)} ${c.title}`),
      'consulta: find <intenção> · show <id> · [--domain] [--state] [--json]'];
    return done({total:all.length,counts:{integrated:count('integrated'),partial:count('partial'),planned:count('planned')},capabilities:rows},lines);
  }
  if(command==='find'){
    const query=words.slice(1).join(' ');
    if(!query)return fail(2,'falta a intenção: capabilities find <texto>');
    const rows=filters(flags,findCapabilities(query,all));
    if(!rows.length)return fail(3,`nenhuma capacidade responde a "${query}"`);
    return done({query,capabilities:rows},[`"${query}" · ${rows.length} capacidade(s)`,
      ...rows.map(c=>`  ${pad(c.id,14)} ${pad(shortState[c.state],8)} ${c.title} — ${c.summary}`),
      ...rows.filter(c=>c.state==='planned').map(c=>`  (${c.id} ainda não existe: ${c.note??'capacitação futura'})`)]);
  }
  if(command==='show'){
    const id=words[1];
    if(!id)return fail(2,'falta o id: capabilities show <id>');
    const found=all.find(c=>c.id===id);
    if(!found)return fail(3,`capacidade desconhecida "${id}"`);
    const lines=[`${found.id} · ${found.title}`,
      `estado: ${labels[found.state]}${found.state==='integrated'?' (código + teste)':''}`,
      `domínio: ${found.domain}`,
      `faz: ${found.summary}`,
      `intenções: ${list(found.intents)}`,
      `arquivos: ${list(found.files)}`,
      `testes: ${list(found.tests)}`,
      `ações de evento: ${list(found.actions)}`,
      `depende de: ${list(found.dependsOn)}`,
      ...(found.modules?[`módulos: ${list(found.modules)}`]:[]),
      ...(found.doc?[`doc: ${found.doc}`]:[]),
      ...(found.example?[`exemplo: ${found.example}`]:[]),
      ...(found.note?[`nota: ${found.note}`]:[])];
    return done({capability:found},lines);
  }
  return fail(2,`comando desconhecido "${command}"\n\n${USAGE}`);
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const result=run(process.argv.slice(2));
  if(result.text)console.log(result.text);
  if(result.exit)process.exitCode=result.exit;
}
