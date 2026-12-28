/** Install the island's reusable two-stage woodcutting recipe. */
import {readFileSync,writeFileSync,copyFileSync,renameSync,mkdirSync,unlinkSync,constants} from 'node:fs';
import {resolve,dirname,basename,join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {validateWorkspace} from '../../packages/core/authoring.ts';
import type {Workspace} from '../../packages/core/authoring.ts';
import {parsePack} from '../../packages/core/tileset-pack.ts';
import {rulesSchema,interactionSchema} from '../../packages/core/rules.ts';
import {withTagRules} from '../../packages/core/tags.ts';
import {addIslandWork} from './apply-work.ts';
const art=JSON.parse(readFileSync(fileURLToPath(new URL('./wood-art/art.json',import.meta.url)),'utf8'));
const stable=(v:unknown):unknown=>Array.isArray(v)?v.map(stable):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).sort(([a],[b])=>a.localeCompare(b)).map(([k,x])=>[k,stable(x)])):v;
const equal=(a:unknown,b:unknown)=>JSON.stringify(stable(a))===JSON.stringify(stable(b));
export const TREE_WOOD=8,STUMP_WOOD=2;
export function addIslandWoodcutting(input:unknown):Workspace{
  let w=validateWorkspace(structuredClone(input));
  if(!w.project.economy||!w.project.packs?.some(p=>p.id==='trabalho-ilha'))w=addIslandWork(w);
  const p=w.project,e=p.economy!,pack=parsePack(art.pack);
  p.packs??=[];const old=p.packs.find(q=>q.id===pack.id);
  if(old&&!equal(old,pack))throw Error('Pacote de corte já personalizado.');
  if(!old)p.packs.push(pack);
  const baseWood=e.items.find(i=>i.id==='madeira');
  if(baseWood){baseWood.image=art.wood;}
  else e.items.push({id:'madeira',name:'Madeira',category:'material',icon:'🪵',image:art.wood});
  const visual={image:art.axe,particles:art.chips,motion:'strike',reaction:'shake'};
  const tree=interactionSchema.parse({id:'cortavel',label:'Cortar',work:16,skill:'cortar',gives:[{item:'madeira',count:TREE_WOOD}],givesTo:'agent',removes:true,workVisual:visual,
    replacement:{pack:pack.id,prop:'toco-cortado',followUp:'cortavel',delayTicks:2,animation:'fall'}});
  const stump=interactionSchema.parse({id:'cortavel',label:'Cortar toco',work:6,skill:'cortar',gives:[{item:'madeira',count:STUMP_WOOD}],givesTo:'agent',removes:true,workVisual:visual});
  // Retain unrelated interactions, including multi-tag props (cut + collect).
  const tagDefaults=withTagRules(w.rules).objectTypes.filter(t=>/^tag-cortavel(?:-|$)/.test(t.id));
  for(const type of [...tagDefaults,{id:'tag-toco-cortavel',label:'Toco de árvore',interactions:[stump]}]){
    const action=type.id==='tag-toco-cortavel'?stump:tree;
    const exist=w.rules.objectTypes.find(t=>t.id===type.id);
    if(exist){const index=exist.interactions.findIndex(a=>a.id==='cortavel');if(index<0)exist.interactions.push(action);else exist.interactions[index]=action;}
    else w.rules.objectTypes.push({...type,interactions:type.interactions.map(a=>a.id==='cortavel'?action:a)});
  }
  // Existing decorative stumps are also usable but award only the smaller amount.
  for(const q of p.packs)for(const d of q.props)if(/^toco(?:-|$)/.test(d.id)&&(!d.interactionType||d.interactionType==='tag-cortavel'||d.interactionType==='tag-toco-cortavel'))d.interactionType='tag-toco-cortavel';
  w.rules=rulesSchema.parse(w.rules);return validateWorkspace(w);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  try{
    const path=process.argv[2];if(!path)throw Error('Selecione seu arquivo .freedom.json.');
    const input=JSON.parse(readFileSync(path,'utf8')),updated=addIslandWoodcutting(input);
    if(process.argv[3]!=='--write')console.log('Prévia validada: corte, queda, toco e madeira no inventário do NPC. Nenhum arquivo alterado.');
    else if(equal(input,updated))console.log('Corte de árvores já configurado.');
    else{
      const backups=join(dirname(path),'backups');mkdirSync(backups,{recursive:true});
      const stamp=new Date().toISOString().replace(/[:.]/g,'-'),backup=join(backups,basename(path)+'.antes-corte-'+stamp+'.json'),temp=join(backups,basename(path)+'.corte-'+stamp+'.tmp');
      copyFileSync(path,backup,constants.COPYFILE_EXCL);
      try{writeFileSync(temp,JSON.stringify(updated,null,2)+'\n',{flag:'wx'});renameSync(temp,path);}
      catch(error){try{unlinkSync(temp);}catch{}throw error;}
      console.log('Corte de árvores configurado. Backup: '+backup);
    }
  }catch(error){console.error(error instanceof Error?error.message:String(error));process.exitCode=1;}
}
