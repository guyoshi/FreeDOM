/** Install the approved fish artwork in a local project, without changing catches or stock. */
import {readFileSync,writeFileSync,copyFileSync,renameSync,mkdirSync,unlinkSync,constants,existsSync} from 'node:fs';
import {resolve,dirname,basename,join} from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {validateWorkspace} from '../../packages/core/authoring.ts';
import type {Workspace} from '../../packages/core/authoring.ts';
import {fishItems,fishArt} from '../../packages/core/fish-sprite.ts';
export function addIslandFishArt(input:unknown):Workspace{
  const w=validateWorkspace(structuredClone(input)),e=w.project.economy;
  if(!e)throw Error('Este projeto não tem inventário.');
  // Old `fish` references keep working. Preserve IDs, quantities, prices and other rules.
  for(const item of e.items){const art=fishArt(item.id);if(!art)continue;item.image=art.image;if(/^peixe$/i.test(item.name))item.name=art.name;}
  for(const art of fishItems)if(!e.items.some(i=>i.id===art.id))e.items.push(structuredClone(art));
  return validateWorkspace(w);
}
/** Copy individual PNGs to the creator's project. Never overwrite distinct authored files. */
export function installFishFiles(projectDir:string){
  const source=fileURLToPath(new URL('./fish-art/',import.meta.url)),dest=join(projectDir,'assets','peixes');
  const manifest=JSON.parse(readFileSync(join(source,'manifest.json'),'utf8')) as {file:string}[];
  const names=[...manifest.map(x=>x.file),'manifest.json'];
  for(const name of names){const target=join(dest,name);if(existsSync(target)&&!readFileSync(target).equals(readFileSync(join(source,name))))throw Error('Arte já personalizada: '+target);}
  mkdirSync(dest,{recursive:true});
  for(const name of names){const target=join(dest,name);if(!existsSync(target))copyFileSync(join(source,name),target,constants.COPYFILE_EXCL);}
  return dest;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  try{
    const path=process.argv[2];if(!path)throw Error('Selecione seu arquivo .freedom.json.');
    const input=JSON.parse(readFileSync(path,'utf8')),updated=addIslandFishArt(input);
    if(process.argv[3]!=='--write')console.log('Prévia validada: seis espécies de peixe, sem alterar o sistema de pesca ou inventário inicial.');
    else if(JSON.stringify(input)===JSON.stringify(updated)){const dest=installFishFiles(dirname(path));console.log('Sprites de peixes já configurados: '+dest);}
    else{
      const backups=join(dirname(path),'backups');mkdirSync(backups,{recursive:true});
      const stamp=new Date().toISOString().replace(/[:.]/g,'-'),backup=join(backups,basename(path)+'.antes-peixes-'+stamp+'.json'),temp=join(backups,basename(path)+'.peixes-'+stamp+'.tmp');
      copyFileSync(path,backup,constants.COPYFILE_EXCL);
      const dest=installFishFiles(dirname(path));
      try{writeFileSync(temp,JSON.stringify(updated,null,2)+'\n',{flag:'wx'});renameSync(temp,path);}
      catch(error){try{unlinkSync(temp);}catch{}throw error;}
      console.log('Peixes configurados: '+dest+' | Backup: '+backup);
    }
  }catch(error){console.error(error instanceof Error?error.message:String(error));process.exitCode=1;}
}
