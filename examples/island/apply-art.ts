/** Applies the approved island art to a saved project, without replacing the map or gameplay data. */
import {readFileSync,writeFileSync,copyFileSync,renameSync,unlinkSync,constants} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {validateProject} from '../../packages/core/model.ts';
import {validateWorkspace} from '../../packages/core/authoring.ts';
import type {Project} from '../../packages/core/model.ts';
const sourcePath=fileURLToPath(new URL('./project.json',import.meta.url));
const equal=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
const renameLabel=(s:string)=>s.replace(/\bLina\b/g,'Lino');
function renameDialogue(value:unknown){
  if(Array.isArray(value)){for(const item of value)renameDialogue(item);}
  else if(value&&typeof value==='object')for(const [key,item] of Object.entries(value)){
    if(typeof item==='string'&&['speaker','name','text','label','line'].includes(key))(value as Record<string,unknown>)[key]=renameLabel(item);
    else if(typeof item==='object')renameDialogue(item);
  }
}
export function mergeIslandArt(input:unknown,source:Project):unknown{
  const result=structuredClone(input) as {project?:Project;recipes?:unknown;schemaVersion?:number};
  const project=result.project??result as unknown as Project;
  validateProject(project);validateProject(source);
  const targetPack=project.packs?.find(p=>p.id==='ilha'),art=source.packs?.find(p=>p.id==='ilha');
  if(!targetPack||!art)throw Error('O projeto precisa do pacote Ilha (ilha). Nenhum arquivo foi alterado.');
  for(const [oldId,newId] of [['lina','lina'],['noah','noah'],['mira','mira']]){
    const target=project.characters?.find(c=>c.id===oldId||(oldId==='lina'&&c.id==='lino'));
    const fresh=source.characters?.find(c=>c.id===newId);
    if(!target||!fresh?.sprite||!fresh.portrait)throw Error('Personagem ausente: '+oldId+'. Nenhum arquivo foi alterado.');
    target.sprite=structuredClone(fresh.sprite);target.portrait=fresh.portrait;
    if(oldId==='lina')target.name='Lino';
  }
  for(const scene of [project.scene,...project.maps??[]])for(const entity of scene.entities){
    if(['lina','lino'].includes(entity.id)||['lina','lino'].includes(entity.model??'')){
      if(entity.name==='Lina')entity.name='Lino';
    }
  }
  for(const id of ['terreno-v2','decoracao-v2']){
    const page=art.images.find(i=>i.id===id);if(!page)throw Error('Página de arte ausente: '+id);
    const existing=targetPack.images.find(i=>i.id===id);
    if(existing&&!equal(existing,page))throw Error('Já existe uma página diferente com ID '+id+'. Faça uma cópia antes de resolver o conflito.');
    if(!existing)targetPack.images.push(structuredClone(page));
  }
  for(const id of ['grama','caminho','grama-alta']){
    const material=art.materials.find(m=>m.id===id);if(!material)throw Error('Material ausente: '+id);
    const existing=targetPack.materials.find(m=>m.id===id);
    if(existing){existing.image=material.image;existing.variants=material.variants;existing.frames=material.frames;existing.fps=material.fps;}
    else targetPack.materials.push(structuredClone(material));
  }
  for(const prop of art.props.filter(p=>p.image==='decoracao-v2')){
    let copy=structuredClone(prop),existing=targetPack.props.find(p=>p.id===copy.id);
    if(existing&&!equal(existing,copy)){
      copy.id=prop.id+'-v2';existing=targetPack.props.find(p=>p.id===copy.id);
      if(existing&&!equal(existing,copy))throw Error('Conflito de objeto: '+copy.id);
    }
    if(!existing)targetPack.props.push(copy);
  }
  renameDialogue(result.recipes);
  validateProject(project);
  if(result.project&&result.schemaVersion===1)validateWorkspace(result);
  return result;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  try{
    const path=process.argv[2];if(!path)throw Error('Selecione seu arquivo .freedom.json.');
    const input=JSON.parse(readFileSync(path,'utf8')),source=JSON.parse(readFileSync(sourcePath,'utf8')) as Project;
    const updated=mergeIslandArt(input,source);
    if(process.argv[3]!=='--write'){console.log('Prévia validada. Nenhum arquivo alterado.');}
    else if(equal(input,updated)){console.log('O projeto já está atualizado.');}
    else{
      const stamp=new Date().toISOString().replace(/[:.]/g,'-'),backup=path+'.backup-'+stamp+'.json',temp=path+'.art-update-'+stamp+'.tmp';
      copyFileSync(path,backup,constants.COPYFILE_EXCL);
      try{writeFileSync(temp,JSON.stringify(updated,null,2)+'\n',{flag:'wx'});renameSync(temp,path);}
      catch(error){try{unlinkSync(temp);}catch{}throw error;}
      console.log('Arte atualizada. Mapas, tarefas e eventos preservados. Backup: '+backup);
    }
  }catch(error){console.error(error instanceof Error?error.message:String(error));process.exitCode=1;}
}
