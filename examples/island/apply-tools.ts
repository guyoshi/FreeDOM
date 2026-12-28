/** Island tools: what a resident must carry in its bag for each kind of work. */
import {readFileSync,writeFileSync,copyFileSync,renameSync,mkdirSync,unlinkSync,constants} from 'node:fs';
import {resolve,dirname,basename,join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {validateWorkspace} from '../../packages/core/authoring.ts';
import type {Workspace} from '../../packages/core/authoring.ts';
import {rulesSchema} from '../../packages/core/rules.ts';
import type {Economy} from '../../packages/core/storage.ts';
const art=(path:string)=>JSON.parse(readFileSync(fileURLToPath(new URL(path,import.meta.url)),'utf8'));
const work=art('./work-art/art.json'),wood=art('./wood-art/art.json');
export const ISLAND_TOOLS:Economy['items']=[
  {id:'machado',name:'Machado',icon:'🪓',category:'tool',image:wood.axe},
  {id:'picareta',name:'Picareta',icon:'⛏️',category:'tool',image:work.tools.mine.image},
  {id:'enxada',name:'Enxada',icon:'🌾',category:'tool',image:work.tools.hoe.image},
  {id:'regador',name:'Regador',icon:'🚿',category:'tool',image:work.tools.water.image},
  {id:'vara-de-pesca',name:'Vara de pesca',icon:'🎣',category:'tool'}
];
/** Interaction id to tool. A new kind of work that needs a tool gets a line here. */
export const ISLAND_TOOL_USE={cortavel:'machado',mineravel:'picareta',preparar:'enxada',regar:'regador',pescar:'vara-de-pesca'};
export function addIslandTools(input:unknown):Workspace{
  const w=validateWorkspace(structuredClone(input)),e=w.project.economy;
  if(!e)throw Error('Este projeto não tem inventário.');
  e.inventory.start??={};
  for(const tool of ISLAND_TOOLS){
    if(!e.items.some(i=>i.id===tool.id))e.items.push(tool);
    e.inventory.start[tool.id]??=1;
  }
  e.inventory.slots=Math.max(e.inventory.slots,Object.values(e.inventory.start).filter(n=>n>0).length);
  w.rules.tools={...ISLAND_TOOL_USE,...w.rules.tools};
  w.rules=rulesSchema.parse(w.rules);return validateWorkspace(w);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  try{
    const path=process.argv[2];if(!path)throw Error('Selecione seu arquivo .freedom.json.');
    const input=JSON.parse(readFileSync(path,'utf8')),updated=addIslandTools(input);
    if(process.argv[3]!=='--write')console.log('Prévia validada: ferramentas no inventário e exigidas no trabalho. Nenhum arquivo alterado.');
    else if(JSON.stringify(input)===JSON.stringify(updated))console.log('Ferramentas já configuradas.');
    else{
      const backups=join(dirname(path),'backups');mkdirSync(backups,{recursive:true});
      const stamp=new Date().toISOString().replace(/[:.]/g,'-'),backup=join(backups,basename(path)+'.antes-ferramentas-'+stamp+'.json'),temp=join(backups,basename(path)+'.ferramentas-'+stamp+'.tmp');
      copyFileSync(path,backup,constants.COPYFILE_EXCL);
      try{writeFileSync(temp,JSON.stringify(updated,null,2)+'\n',{flag:'wx'});renameSync(temp,path);}
      catch(error){try{unlinkSync(temp);}catch{}throw error;}
      console.log('Ferramentas configuradas. Backup: '+backup);
    }
  }catch(error){console.error(error instanceof Error?error.message:String(error));process.exitCode=1;}
}
