/** CLI de prefabs: lista, mostra um prefab e resolve (base → variante → ajuste).
 *
 *  Uso: node tools/prefabs.ts <biblioteca.json> list | show <id> | resolve <id> [--variant v] [--set k=v]
 *  Saída: 0 achou, 2 uso errado, 3 não existe. */
import {readFileSync} from 'node:fs';
import {prefabLibrarySchema,prefabProblems,resolvePrefab,prefabVariants,prefabsOfKind,findPrefab,type PrefabLibrary} from '../packages/core/prefabs.ts';

function load(file:string):PrefabLibrary{
  return prefabLibrarySchema.parse(JSON.parse(readFileSync(file,'utf8')));
}
function value(text:string):unknown{
  // "true"/"false"/número viram valor de verdade; o resto fica texto.
  if(text==='true')return true;if(text==='false')return false;
  return /^-?\d+(\.\d+)?$/.test(text)?Number(text):text;
}

export function run(args:string[]){
  const [file,...rest]=args;
  if(!file||!rest.length)return {exit:2,text:'Uso: prefabs <biblioteca.json> list | show <id> | resolve <id> [--variant v] [--set k=v]'};
  let library:PrefabLibrary;
  try{library=load(file);}catch(e){return {exit:2,text:String(e instanceof Error?e.message:e)}};
  const [command,...tail]=rest;
  if(command==='list'){
    const lines=[`${library.prefabs.length} prefab(s) · ${prefabProblems(library).length} problema(s)`];
    for(const p of library.prefabs)lines.push(`  ${p.id}  ${p.kind}  ${p.variants.length} variante(s)  ${p.title}`);
    const problems=prefabProblems(library);if(problems.length)lines.push(...problems.map(t=>'  ! '+t));
    return {exit:0,text:lines.join('\n')};
  }
  if(command==='show'){
    const id=tail[0];if(!id)return {exit:2,text:'Falta o id do prefab.'};
    try{
      const p=findPrefab(library,id);
      return {exit:0,text:[`${p.id} — ${p.title} (${p.kind})`,...prefabVariants(p).map(v=>'  variante: '+(v.id||'base')+' · '+v.title),JSON.stringify(p,null,2)].join('\n')};
    }catch(e){return {exit:3,text:String(e instanceof Error?e.message:e)}}
  }
  if(command==='resolve'){
    const id=tail[0];if(!id)return {exit:2,text:'Falta o id do prefab.'};
    let variant:string|undefined,override:Record<string,unknown>={};
    for(let i=1;i<tail.length;i++){
      if(tail[i]==='--variant'){variant=tail[i+1];i++;}
      else if(tail[i]==='--set'){const pair=tail[i+1]??'';const at=pair.indexOf('=');if(at<1)return {exit:2,text:'--set espera campo=valor'};override[pair.slice(0,at)]=value(pair.slice(at+1));i++;}
      else return {exit:2,text:'Argumento desconhecido: '+tail[i]};
    }
    try{
      const resolved=resolvePrefab(findPrefab(library,id),variant,override);
      return {exit:0,text:JSON.stringify(resolved,null,2)};
    }catch(e){return {exit:3,text:String(e instanceof Error?e.message:e)}}
  }
  if(command==='kind'){
    const kind=tail[0];if(!kind)return {exit:2,text:'Falta o tipo (prop, object, character, furniture, item).'};
    const list=prefabsOfKind(library,kind as never);
    return {exit:0,text:list.length?list.map(p=>p.id+' — '+p.title).join('\n'):'Nenhum prefab desse tipo.'};
  }
  return {exit:2,text:'Comando desconhecido: '+command};
}

const invokedDirectly=process.argv[1]?.replace(/\\/g,'/').endsWith('tools/prefabs.ts');
if(invokedDirectly){
  const out=run(process.argv.slice(2));
  console.log(out.text);
  process.exit(out.exit);
}
