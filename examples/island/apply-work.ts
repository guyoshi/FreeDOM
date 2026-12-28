/** Configure the approved island mining and strawberry trial without replacing authored maps. */
import {readFileSync,writeFileSync,copyFileSync,renameSync,mkdirSync,unlinkSync,constants} from 'node:fs';
import {resolve,dirname,basename,join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {validateWorkspace} from '../../packages/core/authoring.ts';
import {parsePack} from '../../packages/core/tileset-pack.ts';
import type {Economy} from '../../packages/core/storage.ts';
import {rulesSchema,interactionSchema} from '../../packages/core/rules.ts';
import {collisionOf} from '../../packages/core/collision.ts';
import {key} from '../../packages/core/model.ts';
import type {Workspace} from '../../packages/core/authoring.ts';
import {addIslandCultivation,GROWTH_TICKS} from './apply-cultivation.ts';
const art=JSON.parse(readFileSync(fileURLToPath(new URL('./work-art/art.json',import.meta.url)),'utf8'));
const stable=(v:unknown):unknown=>Array.isArray(v)?v.map(stable):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).sort(([a],[b])=>a.localeCompare(b)).map(([k,x])=>[k,stable(x)])):v;
const equal=(a:unknown,b:unknown)=>JSON.stringify(stable(a))===JSON.stringify(stable(b));
export function addIslandWork(input:unknown):Workspace{
  let w=validateWorkspace(structuredClone(input));
  if(!w.project.packs?.some(p=>p.id==='cultivo-inicial'))w=addIslandCultivation(w);
  const p=w.project,e=p.economy!,pack=parsePack(art.pack);
  p.packs??=[];
  const old=p.packs.find(x=>x.id===pack.id);
  if(old&&!equal(old,pack))throw Error('Pacote de trabalho já personalizado.');
  if(!old)p.packs.push(pack);
  const soil='solo-cultivavel',restore={item:soil,stage:1},wet={pack:pack.id,prop:'semente-plantada',objectType:'horta-semente',advanceOn:'regar',advanceOnWeather:['rain','storm'] as ('rain'|'storm')[],waitTicks:GROWTH_TICKS,waitingProp:'solo-regado',batchAction:'regar',removeOn:'remover',restorePlot:restore};
  const items:Economy['items']=[
    {id:'pedra',name:'Pedra',icon:'🪨',category:'material',image:art.icons.pedra},
    {id:'cristal-azul',name:'Cristal azul',icon:'💎',category:'material',image:art.icons['cristal-azul']},
    {id:'morango',name:'Morango',icon:'🍓',category:'crop',image:art.icons.morango},
    {id:'semente-morango',name:'Semente de morango',icon:'🌱',category:'seed',image:art.icons['semente-morango'],placement:{requiresPlot:restore,stages:[wet,
      {pack:pack.id,prop:'morangueiro-jovem',objectType:'horta-muda',advanceOn:'regar',advanceOnWeather:['rain','storm'],waitTicks:GROWTH_TICKS,batchAction:'regar',removeOn:'remover',restorePlot:restore},
      {pack:pack.id,prop:'morangueiro-maduro',objectType:'horta-fruta',removeOn:'colher',playerAction:'colher',restorePlot:restore}]}},
    {id:soil,name:'Solo cultivável',icon:'🌱',category:'other',placement:{stages:[
      {pack:pack.id,prop:'solo-pendente',objectType:'horta-preparo',advanceOn:'preparar',waitTicks:0},
      {pack:pack.id,prop:'solo-preparado'}]}}
  ];
  for(const item of items){
    const existing=e.items.find(x=>x.id===item.id);
    if(!existing)e.items.push(item);
    else{
      if(existing.placement&&item.placement&&!equal(existing.placement,item.placement)){
        const migrated=structuredClone(existing.placement);
        for(const s of migrated.stages)if(s.advanceOn==='regar')s.advanceOnWeather??=['rain','storm'];
        if(!equal(migrated,item.placement))throw Error('Item já personalizado: '+item.id);
      }
      // Retain authored prices, categories and other economy fields. Approved item art is installed.
      if(item.image)existing.image=item.image;
      if(item.placement)existing.placement=item.placement;
    }
  }
  e.inventory.start??={};e.inventory.start['semente-morango']??=10;
  e.inventory.slots=Math.max(e.inventory.slots,Object.values(e.inventory.start).filter(n=>n>0).length);
  const materials=['grass','ts-base-0',...p.packs.flatMap(q=>q.materials.filter(m=>/^(grama|grass)(-alta|-tall)?$/.test(m.id)).map(m=>q.id+':'+m.id))];
  const prep={item:soil,label:'Preparar solo',materials:[...new Set(materials)]};
  if(e.groundPreparation&&!equal(e.groundPreparation,prep))throw Error('Preparo de solo já personalizado.');
  e.groundPreparation=prep;
  const waterArt=JSON.parse(readFileSync(fileURLToPath(new URL('./cultivation/art.json',import.meta.url)),'utf8')).work;
  const act=(v:unknown)=>interactionSchema.parse(v);
  const water=act({id:'regar',label:'Regar',work:6,skill:'plantar',workVisual:{...waterArt,image:art.tools.water.image}});
  const remove=act({id:'remover',label:'Remover planta',work:2});
  const mine=(rare:boolean)=>act({id:'mineravel',label:'Minerar',work:14,skill:'minerar',gives:[{item:'pedra',count:10},...(rare?[{item:'cristal-azul',count:1}]:[])],givesTo:'agent',removes:true,workVisual:{...art.tools.mine,motion:'strike'}});
  const types=[
    {id:'tag-rocha-comum',label:'Rocha comum',interactions:[mine(false)]},
    {id:'tag-rocha-rara',label:'Rocha com cristal azul',interactions:[mine(true)]},
    {id:'horta-preparo',label:'Solo a preparar',interactions:[act({id:'preparar',label:'Preparar solo',work:4,skill:'plantar',workVisual:{...art.tools.hoe,motion:'strike'}})]},
    {id:'horta-semente',label:'Semente de morango',interactions:[water,remove]},
    {id:'horta-muda',label:'Morangueiro jovem',interactions:[water,remove]},
    {id:'horta-fruta',label:'Morangueiro maduro',interactions:[act({id:'colher',label:'Colher',work:3,skill:'colher',gives:[{item:'morango',count:3}],givesTo:'agent'})]}
  ];
  for(const type of types){
    const previous=w.rules.objectTypes.find(t=>t.id===type.id);
    if(previous&&!equal(previous,type))throw Error('Tipo de trabalho já personalizado: '+type.id);
    if(!previous)w.rules.objectTypes.push(type);
  }
  if(!w.rules.objectTypes.some(t=>t.id==='tag-mineravel'))w.rules.objectTypes.push({id:'tag-mineravel',label:'Minerável',interactions:[mine(false)]});
  // Reuse authored rock locations. Add a few test deposits only if a map lacks them.
  for(const map of [p.scene,...p.maps??[]]){
    for(const prop of map.packProps??[]){
      if(prop.pack===pack.id)continue;
      const d=p.packs.find(q=>q.id===prop.pack)?.props.find(q=>q.id===prop.prop);
      if(d&&['pedra','rochas','rocha','pedra-v2','rochas-v2'].includes(d.id)){prop.pack=pack.id;prop.prop='rocha-comum';}
    }
  }
  const map=p.scene;map.packProps??=[];
  const ground=(x:number,y:number)=>materials.includes(map.overlays?.[y*map.width+x]||map.materials?.[y*map.width+x]||map.tiles[y*map.width+x]);
  const add=(prop:string,id:string)=>{
    if(map.packProps!.some(o=>o.id===id))return;
    const c=collisionOf(p,map,map.objects??[]),taken=new Set([...map.entities,...map.packProps!,...map.objects??[],...map.links??[]].map(key));
    const cells=[];for(let y=1;y<map.height-1;y++)for(let x=1;x<map.width-1;x++)if(ground(x,y)&&c.mask(x,y)===0&&!taken.has(key({x,y})))cells.push({x,y});
    const origin=map.entities[0]??{x:map.width/2,y:map.height/2};
    cells.sort((a,b)=>Math.abs(a.x-origin.x)+Math.abs(a.y-origin.y)-Math.abs(b.x-origin.x)-Math.abs(b.y-origin.y));
    const at=cells.find(x=>Math.abs(x.x-origin.x)+Math.abs(x.y-origin.y)>=3)??cells[0];
    if(at)map.packProps!.push({id,pack:pack.id,prop,...at});
  };
  if(!map.packProps.some(x=>x.pack===pack.id&&x.prop==='rocha-comum')){add('rocha-comum','teste-rocha-1');add('rocha-comum','teste-rocha-2');}
  if(!map.packProps.some(x=>x.pack===pack.id&&x.prop==='rocha-rara'))add('rocha-rara','teste-rocha-rara');
  w.rules=rulesSchema.parse(w.rules);
  return validateWorkspace(w);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  try{
    const path=process.argv[2];if(!path)throw Error('Selecione seu arquivo .freedom.json.');
    const input=JSON.parse(readFileSync(path,'utf8')),updated=addIslandWork(input);
    if(process.argv[3]!=='--write')console.log('Prévia validada: mineração, 10 sementes de morango, solo, rega e colheita. Nenhum arquivo alterado.');
    else if(equal(input,updated))console.log('Mineração e plantação já configuradas.');
    else{
      const backups=join(dirname(path),'backups');mkdirSync(backups,{recursive:true});
      const stamp=new Date().toISOString().replace(/[:.]/g,'-'),backup=join(backups,basename(path)+'.antes-trabalho-'+stamp+'.json'),temp=join(backups,basename(path)+'.trabalho-'+stamp+'.tmp');
      copyFileSync(path,backup,constants.COPYFILE_EXCL);
      try{writeFileSync(temp,JSON.stringify(updated,null,2)+'\n',{flag:'wx'});renameSync(temp,path);}
      catch(error){try{unlinkSync(temp);}catch{}throw error;}
      console.log('Trabalho configurado. Backup: '+backup);
    }
  }catch(error){console.error(error instanceof Error?error.message:String(error));process.exitCode=1;}
}
