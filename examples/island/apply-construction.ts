/** Add the warehouse construction (blueprint, art and first materials) to an existing project file. */
import {readFileSync,writeFileSync,copyFileSync,mkdirSync,constants} from 'node:fs';
import {resolve,dirname,basename,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {validateWorkspace} from '../../packages/core/authoring.ts';
import {parsePack} from '../../packages/core/tileset-pack.ts';
import {constructionPack,warehouseBuilding,upgradeConstructionArt} from '../../packages/core/construction-art.ts';
import type {Workspace} from '../../packages/core/authoring.ts';
export function addConstruction(input:unknown):Workspace{
  const w=validateWorkspace(structuredClone(input)),p=w.project,e=p.economy;
  if(!e)throw Error('O projeto não tem economia configurada.');
  p.packs??=[];if(!p.packs.some(q=>q.id===constructionPack.id))p.packs.push(parsePack(constructionPack));
  // Projects set up before the roof became walk-behind keep the old two-row footprint.
  const art=p.packs.find(q=>q.id===constructionPack.id)?.props.find(d=>d.id===warehouseBuilding.prop);
  if(art)art.footprint={w:3,h:1};
  e.buildings??=[];
  if(!e.buildings.some(b=>b.id===warehouseBuilding.id)){
    e.buildings.push(structuredClone(warehouseBuilding));
    e.inventory.start??={};
    // Enough to give a builder what the first warehouse needs.
    for(const c of warehouseBuilding.cost){
      if(!e.items.some(i=>i.id===c.item))e.items.push(c.item==='madeira'?{id:'madeira',name:'Madeira',icon:'🪵',category:'material'}:{id:'pedra',name:'Pedra',icon:'🪨',category:'material'});
      e.inventory.start[c.item]??=c.count;
    }
    e.inventory.slots=Math.max(e.inventory.slots,Object.values(e.inventory.start).filter(n=>n>0).length);
  }
  // The warehouse stores things, it does not produce them.
  const stored=e.buildings.find(b=>b.id===warehouseBuilding.id);if(stored&&(stored.category==='producao'||stored.category==='estruturas'))stored.category='casas';
  upgradeConstructionArt(p);
  return validateWorkspace(w);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  try{
    const path=process.argv[2];if(!path)throw Error('Selecione seu arquivo .freedom.json.');
    const updated=addConstruction(JSON.parse(readFileSync(path,'utf8')));
    if(process.argv[3]!=='--write')console.log('Prévia validada: armazém 3×2. Nenhum arquivo alterado.');
    else{
      const backups=join(dirname(path),'backups');mkdirSync(backups,{recursive:true});
      const backup=join(backups,basename(path)+'.antes-construcao-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json');
      copyFileSync(path,backup,constants.COPYFILE_EXCL);
      writeFileSync(path,JSON.stringify(updated,null,2)+'\n');console.log('Construção configurada. Backup: '+backup);
    }
  }catch(error){console.error(error instanceof Error?error.message:String(error));process.exitCode=1;}
}
