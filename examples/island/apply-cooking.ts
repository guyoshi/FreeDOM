/** Island cooking: a placeable campfire, the recipe book and the first recipe. */
import {addIslandTerrain} from './apply-terrain.ts';
import {readFileSync,writeFileSync,copyFileSync,renameSync,mkdirSync,unlinkSync,constants} from 'node:fs';
import {resolve,dirname,basename,join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {validateWorkspace} from '../../packages/core/authoring.ts';
import type {Workspace} from '../../packages/core/authoring.ts';
import {rulesSchema} from '../../packages/core/rules.ts';
import type {Economy} from '../../packages/core/storage.ts';
import {fishItems} from '../../packages/core/fish-sprite.ts';
const art=JSON.parse(readFileSync(fileURLToPath(new URL('./cook-art/art.json',import.meta.url)),'utf8'));
type Item=Economy['items'][number];
const ITEMS:Item[]=[
  {id:'fogueira',name:'Fogueira',icon:'🔥',category:'other',placement:{stages:[{pack:'ilha',prop:'fogueira',objectType:'campfire'}]}},
  {id:'maca',name:'Maçã',icon:'🍎',category:'crop'},
  {id:'wheat',name:'Trigo',icon:'🌾',category:'crop'},
  {id:'berry',name:'Frutinhas',icon:'🫐',category:'crop'},
  {id:'torta-de-maca',name:'Torta de maçã',icon:'🥧',category:'crafted'},
  {id:'comida-queimada',name:'Comida queimada',icon:'♨️',category:'other'},
  {id:'madeira',name:'Madeira',icon:'🪵',category:'material'},
  {id:'pedra',name:'Pedra',icon:'🪨',category:'material'},
  {...fishItems[0]}
];
/** How much hunger each food restores; items not listed cannot be eaten. */
const FOOD:Record<string,number>={'torta-de-maca':700,bread:300,jam:200,maca:150,carrot:100,berry:80,morango:80,'comida-queimada':40};
/** The same thing under two ids: the first gives way to the second, which the game itself yields. */
export const DUPLICATES:Record<string,string>={wood:'madeira',stone:'pedra',fish:'peixe'};
/** A new recipe is one more line here: it shows up in the recipe book by itself. */
export const RECIPES=[{
  id:'receita-torta-de-maca',label:'Torta de maçã',recipe:true,work:20,skill:'cooking',
  requires:[{item:'maca',count:1},{item:'wheat',count:1},{item:'berry',count:1}],
  gives:[{item:'torta-de-maca',count:1}],givesTo:'agent' as const,
  /** Percent chance of burning at cooking level 0. */
  burn:30,burnt:'comida-queimada',
  workVisual:{motion:'stir' as const,image:art.spoon,particles:art.steam}
}];
const START={maca:5,wheat:5,berry:6};
/** The campfire is built from the Construir menu, paid in materials; it is not carried in the bag. */
export function makeCampfireBuildable(economy:NonNullable<Workspace['project']['economy']>){
  const fire=economy.items.find(i=>i.id==='fogueira');if(!fire)return;
  fire.piece??={group:'fogueira',shape:'single',cost:[{item:'madeira',count:4},{item:'pedra',count:3}]};
  delete economy.inventory.start?.fogueira;
}
export function addIslandCooking(input:unknown):Workspace{
  const w=validateWorkspace(structuredClone(input)),e=w.project.economy;
  if(!e)throw Error('Este projeto não tem inventário.');
  for(const item of ITEMS)if(!e.items.some(i=>i.id===item.id))e.items.push(structuredClone(item));
  for(const item of e.items)if(FOOD[item.id])item.eat??=[{attribute:'food',delta:FOOD[item.id]}];
  e.inventory.start??={};
  for(const [old,now] of Object.entries(DUPLICATES)){
    const gone=e.items.find(i=>i.id===old),kept=e.items.find(i=>i.id===now)!;
    (e.aliases??={})[old]=now;
    if(!gone)continue;
    kept.price??=gone.price;
    for(const start of [e.inventory.start,e.warehouse.start??{}])if(start[old]){start[now]=(start[now]??0)+start[old];delete start[old];}
    e.items=e.items.filter(i=>i!==gone);
  }
  for(const [id,count] of Object.entries(START))e.inventory.start[id]??=count;
  e.inventory.slots=Math.max(e.inventory.slots,Object.values(e.inventory.start).filter(n=>n>0).length);
  makeCampfireBuildable(e);
  addIslandTerrain(e,w.project.packs);
  let fire=w.rules.objectTypes.find(t=>t.id==='campfire');
  if(!fire){fire={id:'campfire',label:'Fogueira',interactions:[]};w.rules.objectTypes.push(fire);}
  // The old one-button "cook" gives way to the recipe book.
  fire.interactions=fire.interactions.filter(i=>i.id!=='cook');
  for(const recipe of RECIPES)if(!fire.interactions.some(i=>i.id===recipe.id))fire.interactions.push(structuredClone(recipe) as never);
  w.rules.recipeSlots??=30;
  w.rules=rulesSchema.parse(w.rules);return validateWorkspace(w);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  try{
    const path=process.argv[2];if(!path)throw Error('Selecione seu arquivo .freedom.json.');
    const input=JSON.parse(readFileSync(path,'utf8')),updated=addIslandCooking(input);
    if(process.argv[3]!=='--write')console.log('Prévia validada: cozinha configurada. Nenhum arquivo alterado.');
    else if(JSON.stringify(input)===JSON.stringify(updated))console.log('Cozinha já configurada.');
    else{
      const backups=join(dirname(path),'backups');mkdirSync(backups,{recursive:true});
      const stamp=new Date().toISOString().replace(/[:.]/g,'-'),backup=join(backups,basename(path)+'.antes-cozinha-'+stamp+'.json'),temp=join(backups,basename(path)+'.cozinha-'+stamp+'.tmp');
      copyFileSync(path,backup,constants.COPYFILE_EXCL);
      try{writeFileSync(temp,JSON.stringify(updated,null,2)+'\n',{flag:'wx'});renameSync(temp,path);}
      catch(error){try{unlinkSync(temp);}catch{}throw error;}
      console.log('Cozinha configurada. Backup: '+backup);
    }
  }catch(error){console.error(error instanceof Error?error.message:String(error));process.exitCode=1;}
}
