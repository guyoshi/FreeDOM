/** Install the island's first cultivation prototype into a creator's workspace.
 * No game-specific defaults are added to the engine/new projects. */
import {readFileSync,writeFileSync,copyFileSync,renameSync,mkdirSync,unlinkSync,constants} from 'node:fs';
import {resolve,dirname,basename,join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {validateWorkspace} from '../../packages/core/authoring.ts';
import {validatePlacements} from '../../packages/core/placements.ts';
import {parsePack} from '../../packages/core/tileset-pack.ts';
import type {Economy} from '../../packages/core/storage.ts';
import {rulesSchema} from '../../packages/core/rules.ts';
import type {Workspace} from '../../packages/core/authoring.ts';
const art=JSON.parse(readFileSync(fileURLToPath(new URL('./cultivation/art.json',import.meta.url)),'utf8'));
const stable=(v:unknown):unknown=>Array.isArray(v)?v.map(stable):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).sort(([a],[b])=>a.localeCompare(b)).map(([k,x])=>[k,stable(x)])):v;
const equal=(a:unknown,b:unknown)=>JSON.stringify(stable(a))===JSON.stringify(stable(b));
const species=[{id:'macieira',name:'Macieira'},{id:'pinheiro',name:'Pinheiro'},{id:'coqueiro',name:'Coqueiro'}];
export const GROWTH_TICKS=34;
export function addIslandCultivation(input:unknown):Workspace{
  const w=validateWorkspace(structuredClone(input)),p=w.project;
  p.packs??=[];
  const pack=parsePack(art.pack);
  const old=p.packs.find(x=>x.id===pack.id);
  if(old&&!equal(old,pack))throw Error('Já existe um pacote de cultivo diferente. Nenhum arquivo alterado.');
  if(!old)p.packs.push(pack);
  const economy=p.economy??={currencies:[{id:'moeda',name:'Moedas',icon:'🪙',initial:0}],items:[],inventory:{slots:24,start:{}},warehouse:{slots:48}};
  economy.inventory.start??={};
  if(!p.economy)p.economy=economy;
  const water={id:'regar',label:'Regar',work:6,skill:'plantar',requires:[],gives:[],effects:[],cooldown:0,workVisual:art.work};
  const seedType={id:'cultivo-semente',label:'Semente plantada',interactions:[water,{id:'remover',label:'Remover semente',work:2,requires:[],gives:[],effects:[],cooldown:0}]};
  const youngType={id:'cultivo-jovem',label:'Árvore jovem',interactions:[water,{id:'remover',label:'Remover muda',work:3,requires:[],gives:[],effects:[],cooldown:0}]};
  for(const type of [seedType,youngType]){
    const existing=w.rules.objectTypes.find(t=>t.id===type.id);
    if(existing&&!equal(existing,type))throw Error('Tipo de cultivo já personalizado: '+type.id);
    if(!existing)w.rules.objectTypes.push(type);
  }
  for(const s of species){
    // Use the already imported, approved adult tree in the creator's tileset whenever present.
    const found=p.packs.filter(q=>q.id!==pack.id).flatMap(q=>q.props.filter(x=>x.id===s.id||x.id===s.id+'-v2').map(x=>({pack:q,prop:x})))[0];
    if(found)found.prop.name=s.name;
    const def:Economy['items'][number]={id:'semente-'+s.id,name:'Semente de '+s.name.toLowerCase(),icon:'🌰',image:art.icons[s.id],category:'seed',placement:{stages:[
      {pack:pack.id,prop:'semente-'+s.id,objectType:seedType.id,advanceOn:'regar',advanceOnWeather:['rain','storm'],waitTicks:GROWTH_TICKS,removeOn:'remover'},
      {pack:pack.id,prop:'jovem-'+s.id,objectType:youngType.id,advanceOn:'regar',autoAdvance:true,waitTicks:GROWTH_TICKS,removeOn:'remover'},
      {pack:found?.pack.id??pack.id,prop:found?.prop.id??s.id}
    ]}};
    const existing=economy.items.find(i=>i.id===def.id);
    if(existing&&!equal(existing,def)){
      const migrated=structuredClone(existing);
      if(migrated.placement?.stages.length===3){migrated.placement.stages[0].advanceOnWeather??=['rain','storm'];migrated.placement.stages[1].autoAdvance??=true;}
      if(!equal(migrated,def))throw Error('Item já personalizado: '+def.id);
      existing.placement=migrated.placement;
    }
    if(!existing)economy.items.push(def);
    if(economy.inventory.start[def.id]===undefined)economy.inventory.start[def.id]=1;
  }
  // The earlier unnamed broadleaf is a generic tree, not identified botanically.
  for(const q of p.packs)for(const d of q.props)if(d.id==='arvore'&&d.name==='Árvore')d.name='Carvalho (copa larga)';
  economy.inventory.slots=Math.max(economy.inventory.slots,Object.values(economy.inventory.start).filter(n=>n>0).length);
  p.economy=economy;
  w.rules=rulesSchema.parse(w.rules);
  validatePlacements(p,w.rules);
  return validateWorkspace(w);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  try{
    const path=process.argv[2];if(!path)throw Error('Selecione seu arquivo .freedom.json.');
    const input=JSON.parse(readFileSync(path,'utf8')),updated=addIslandCultivation(input);
    if(process.argv[3]!=='--write')console.log('Prévia validada: 1 semente de macieira, 1 de pinheiro, 1 de coqueiro; regar uma vez ou esperar chuva; muda cresce automaticamente; nenhum arquivo alterado.');
    else if(equal(input,updated))console.log('O cultivo já está configurado.');
    else{
      const backups=join(dirname(path),'backups');mkdirSync(backups,{recursive:true});
      const stamp=new Date().toISOString().replace(/[:.]/g,'-'),backup=join(backups,basename(path)+'.antes-cultivo-'+stamp+'.json'),temp=join(backups,basename(path)+'.cultivo-'+stamp+'.tmp');
      copyFileSync(path,backup,constants.COPYFILE_EXCL);
      try{writeFileSync(temp,JSON.stringify(updated,null,2)+'\n',{flag:'wx'});renameSync(temp,path);}
      catch(error){try{unlinkSync(temp);}catch{}throw error;}
      console.log('Cultivo configurado. Backup: '+backup);
    }
  }catch(error){console.error(error instanceof Error?error.message:String(error));process.exitCode=1;}
}
