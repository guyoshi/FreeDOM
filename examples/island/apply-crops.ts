/** Six island crops, configured using the existing plot, watering and harvest engine. */
import {readFileSync,writeFileSync,copyFileSync,renameSync,mkdirSync,unlinkSync,constants,existsSync} from 'node:fs';
import {resolve,dirname,basename,join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {validateWorkspace} from '../../packages/core/authoring.ts';
import type {Workspace} from '../../packages/core/authoring.ts';
import type {Economy} from '../../packages/core/storage.ts';
import {parsePack} from '../../packages/core/tileset-pack.ts';
import {interactionSchema,rulesSchema} from '../../packages/core/rules.ts';
const source=fileURLToPath(new URL('./crop-art/',import.meta.url));
const art=JSON.parse(readFileSync(join(source,'art.json'),'utf8'));
type Crop={seedId:string;itemId:string;name:string;slug:string;yieldCount:number;files:string[]};
const manifest=JSON.parse(readFileSync(join(source,'manifest.json'),'utf8')) as {crops:Crop[];tools:string[];atlas:string};
export const CROPS=manifest.crops;
const stable=(v:unknown):unknown=>Array.isArray(v)?v.map(stable):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).sort(([a],[b])=>a.localeCompare(b)).map(([k,x])=>[k,stable(x)])):v;
const equal=(a:unknown,b:unknown)=>JSON.stringify(stable(a))===JSON.stringify(stable(b));
export function addIslandCrops(input:unknown):Workspace{
  const w=validateWorkspace(structuredClone(input)),p=w.project,e=p.economy;
  if(!e)throw Error('Este projeto não tem inventário.');
  // Use the existing strawberry plot and watering stages, not a second farming engine.
  const existing=e.items.find(i=>i.id==='semente-morango')?.placement;
  if(!e.groundPreparation||!existing?.requiresPlot||existing.stages.length<3)throw Error('Instale primeiro o sistema da horta (configurar-trabalho-ilha.bat).');
  for(const s of existing.stages)if(s.advanceOn==='regar')s.advanceOnWeather??=['rain','storm'];
  const pack=parsePack(art.pack);p.packs??=[];
  const prior=p.packs.find(q=>q.id===pack.id);if(prior&&!equal(prior,pack))throw Error('Pacote de horta já personalizado.');if(!prior)p.packs.push(pack);
  e.inventory.start??={};
  const upsert=(item:Economy['items'][number])=>{
    const old=e.items.find(i=>i.id===item.id);
    if(!old){e.items.push(item);return;}
    if(old.placement&&item.placement&&!equal(old.placement,item.placement)){
      const migrated=structuredClone(old.placement);
      for(const s of migrated.stages)if(s.advanceOn==='regar')s.advanceOnWeather??=['rain','storm'];
      if(!equal(migrated,item.placement))throw Error('Cultivo já personalizado: '+item.id);
    }
    // Preserve IDs, names, prices, food effects and all other authored economy data.
    old.image=item.image;if(item.placement)old.placement=item.placement;
  };
  upsert({id:'foice',name:'Foice',icon:'🌾',category:'tool',image:art.icons.foice});
  e.inventory.start.foice??=1;w.rules.tools={...w.rules.tools,'colher-trigo':'foice'};
  for(const crop of CROPS){
    const wheat=crop.itemId==='wheat',action=wheat?'colher-trigo':'colher',typeId='horta-'+crop.slug,icon=({wheat:'🌾',carrot:'🥕',potato:'🥔',tomato:'🍅',lettuce:'🥬',corn:'🌽'} as Record<string,string>)[crop.itemId]??'🌱';
    const harvest=interactionSchema.parse({id:action,label:wheat?'Colher com foice':'Colher',work:wheat?5:3,skill:'colher',gives:[{item:crop.itemId,count:crop.yieldCount}],givesTo:'agent',...(wheat?{workVisual:{image:art.sickle,motion:'strike'}}:{})});
    const type={id:typeId,label:crop.name+' pronto para colher',interactions:[harvest]};
    const before=w.rules.objectTypes.find(t=>t.id===typeId);if(before&&!equal(before,type))throw Error('Tipo de colheita já personalizado: '+typeId);if(!before)w.rules.objectTypes.push(type);
    const young=existing.stages[1];const {waitingProp:_,...youngRules}=young;
    upsert({id:crop.itemId,name:crop.name,icon,category:'crop',image:art.icons[crop.itemId]});
    // If the island's autonomous food policy is installed, late-added crops use it as well.
    if(w.rules.freeBagFood){
      const attr=w.rules.attributes.find(a=>a.id===(w.rules.needs?.food??'food')),points:Record<string,number>={carrot:1100,tomato:900,lettuce:650,corn:1000};
      const item=e.items.find(i=>i.id===crop.itemId)!;
      if(attr&&points[crop.itemId])item.eat??=[{attribute:attr.id,delta:Math.max(1,Math.round(attr.max*points[crop.itemId]/6000))}];
      if(['wheat','potato'].includes(crop.itemId))delete item.eat;
    }
    upsert({id:crop.seedId,name:crop.itemId==='potato'?'Batata-semente':'Semente de '+crop.name.toLowerCase(),icon:'🌱',category:'seed',image:art.icons[crop.seedId],placement:{requiresPlot:{...existing.requiresPlot},stages:[
      structuredClone(existing.stages[0]),
      {...youngRules,pack:pack.id,prop:crop.slug+'-broto'},
      {pack:pack.id,prop:crop.slug+'-maduro',objectType:typeId,removeOn:action,...(wheat?{}:{playerAction:action}),restorePlot:{...existing.requiresPlot}}
    ]}});
    e.inventory.start[crop.seedId]??=5;
  }
  e.inventory.slots=Math.max(e.inventory.slots,Object.values(e.inventory.start).filter(n=>n>0).length);
  w.rules=rulesSchema.parse(w.rules);return validateWorkspace(w);
}
/** Export named source sprites into the creator's project. Do not overwrite edited art. */
export function installCropFiles(projectDir:string){
  const dest=join(projectDir,'assets','horta'),files=[...manifest.crops.flatMap(c=>c.files),...manifest.tools,manifest.atlas,'manifest.json'];
  for(const f of files){const target=join(dest,f);if(existsSync(target)&&!readFileSync(target).equals(readFileSync(join(source,f))))throw Error('Arte já personalizada: '+target);}
  for(const f of files){const target=join(dest,f);mkdirSync(dirname(target),{recursive:true});if(!existsSync(target))copyFileSync(join(source,f),target,constants.COPYFILE_EXCL);}
  return dest;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  try{
    const path=process.argv[2];if(!path)throw Error('Selecione seu arquivo .freedom.json.');
    const input=JSON.parse(readFileSync(path,'utf8')),updated=addIslandCrops(input);
    if(process.argv[3]!=='--write')console.log('Prévia validada: 6 cultivos, duas regas, colheita e foice. Nenhum arquivo alterado.');
    else if(equal(input,updated)){const dest=installCropFiles(dirname(path));console.log('Horta já configurada: '+dest);}
    else{
      const backups=join(dirname(path),'backups');mkdirSync(backups,{recursive:true});
      const stamp=new Date().toISOString().replace(/[:.]/g,'-'),backup=join(backups,basename(path)+'.antes-horta-'+stamp+'.json'),temp=join(backups,basename(path)+'.horta-'+stamp+'.tmp');
      copyFileSync(path,backup,constants.COPYFILE_EXCL);
      const dest=installCropFiles(dirname(path));
      try{writeFileSync(temp,JSON.stringify(updated,null,2)+'\n',{flag:'wx'});renameSync(temp,path);}
      catch(error){try{unlinkSync(temp);}catch{}throw error;}
      console.log('Horta configurada: '+dest+' | Backup: '+backup);
    }
  }catch(error){console.error(error instanceof Error?error.message:String(error));process.exitCode=1;}
}
