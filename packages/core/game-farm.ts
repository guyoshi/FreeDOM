/** Animais da fazenda do `Game`: as espécies do projeto, a criação e a remoção de um animal, o
 *  lugar livre perto de quem compra, a coleta do produto, as células de portão que contam como
 *  parede e o passo de cada bicho que anda sozinho pelo mapa (docs/ANIMALS.md).
 *
 *  Vive aqui, e não dentro da classe, só para o bloco de regras (`game.ts`) ficar menor. Cada
 *  função recebe o jogo (`g`) e alcança o estado interno dele de propósito; as portas tipadas
 *  continuam na classe (`game.farmAnimals()` chama `farmAnimals(game, mapId)`). */
import {farmChances,farmSpecies,rollFarmIdentity} from './farm-animals.ts';
import type {FarmAnimal,FarmSpecies} from './farm-animals.ts';
import {accepts} from './storage.ts';
import {key,validPoint} from './model.ts';
import type {Point} from './model.ts';
import {TICK_MS} from './game.ts';

/** O próprio `Game` (a classe é o estado; aqui só se lê e escreve nele). */
type FarmHost=any;

/** A espécie do projeto a que um animal da fazenda pertence. */
export function farmSpeciesOf(g:FarmHost,id:string):FarmSpecies|undefined{
  return farmSpecies(g.project.settings?.farmAnimals).find((s:any)=>s.id===id);
}
/** Os animais da fazenda de um mapa, com a espécie resolvida e cópias do estado (para as telas). */
export function farmAnimals(g:FarmHost,mapId:string=g.mapId):(FarmAnimal&{home:{x:number;y:number};target:{x:number;y:number}|undefined;speciesDef:FarmSpecies})[]{
  return g.farm.filter((a:any)=>a.mapId===mapId).map((a:any)=>({...a,home:{...a.home},target:a.target?{...a.target}:undefined,speciesDef:farmSpeciesOf(g,a.species)!}));
}
/** Creates one animal; approved acquisition rules call this. Identity rolls once. */
export function addFarmAnimal(g:FarmHost,speciesId:string,at:Point,mapId:string=g.mapId,random:()=>number=Math.random):FarmAnimal{
  const species=farmSpeciesOf(g,speciesId),map=g.allMaps().find((m:any)=>m.id===mapId);
  if(!species)throw Error('Espécie de fazenda desconhecida: '+speciesId);
  if(!map||!validPoint(at,map.width,map.height))throw Error('Lugar inválido para o animal.');
  if(!farmCanStand(g,species,mapId,at.x+.5,at.y+.5))throw Error('O animal não cabe nesse lugar.');
  let n=g.farm.length+1,id='farm-'+speciesId+'-'+n;
  while(g.farm.some((a:any)=>a.id===id))id='farm-'+speciesId+'-'+(++n);
  const cfg=g.project.settings?.farmAnimals;
  const animal:FarmAnimal={id,mapId,species:speciesId,x:at.x+.5,y:at.y+.5,home:{...at},facing:'down',action:'idle',wait:0,
    ...rollFarmIdentity(species,random,farmChances(cfg)),seed:Math.floor(random()*2147483647),configVersion:cfg?.version??1,
    ...(species.product?{readyDay:g.day+species.product.everyDays}:{})};
  g.farm.push(animal);return structuredClone(animal);
}
export function removeFarmAnimal(g:FarmHost,id:string){
  const before=g.farm.length;g.farm=g.farm.filter((a:any)=>a.id!==id);return g.farm.length<before;
}
/** A free spot near the player for a new farm animal (the rare-colour purchase). */
export function animalSpot(g:FarmHost,def:FarmSpecies){
  const here=g.position;
  for(let r=1;r<=8;r++)for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){
    if(Math.max(Math.abs(dx),Math.abs(dy))!==r)continue;
    const at={x:here.x+dx,y:here.y+dy};
    if(at.x<0||at.y<0||at.x>=g.map.width||at.y>=g.map.height)continue;
    if(farmCanStand(g,def,g.mapId,at.x+.5,at.y+.5))return at;
  }
  return undefined;
}
/** Collects configured product; rarity never changes amount/interval. */
export function collectFarmAnimal(g:FarmHost,id:string):{item:string;count:number}|undefined{
  const animal=g.farm.find((a:any)=>a.id===id),product=animal&&farmSpeciesOf(g,animal.species)?.product;
  if(!animal||!product||animal.readyDay===undefined||g.day<animal.readyDay)return undefined;
  if(!g.store)throw Error('Este jogo não tem inventário.');
  if(!g.project.economy?.items.some((i:any)=>i.id===product.item))throw Error('Produto do animal ausente do catálogo: '+product.item);
  const side=accepts(g.store.inventory,g.inventorySlots(),product.item)?g.store.inventory
    :accepts(g.store.warehouse,g.warehouseSlots(),product.item)?g.store.warehouse:undefined;
  if(!side)throw Error('Inventário e armazém cheios.');
  side[product.item]=(side[product.item]??0)+product.count;
  animal.readyDay=g.day+product.everyDays;
  return {item:product.item,count:product.count};
}
export function farmGateCells(g:FarmHost,mapId:string){
  const items=new Map<string,any>((g.project.economy?.items??[]).map((i:any)=>[i.id,i] as [string,any]));
  return new Set(g.planted.filter((p:any)=>p.mapId===mapId&&items.get(p.item)?.piece?.shape==='gate').map(key));
}
export function farmCanStand(g:FarmHost,species:FarmSpecies,mapId:string,x:number,y:number,selfId?:string){
  const raw=g.allMaps().find((m:any)=>m.id===mapId);if(!raw)return false;
  const map=g.changed(raw),cell={x:Math.floor(x),y:Math.floor(y)};
  if(!validPoint(cell,map.width,map.height)||farmGateCells(g,mapId).has(key(cell)))return false;
  const walls=g.walls(map),material=map.materials?.[cell.y*map.width+cell.x]??'';
  const water=material.endsWith(':agua')||material.endsWith(':rio');
  if(water&&!species.swims)return false;
  if(!water&&!walls.passable(cell))return false;
  if(species.radius>.34)for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]] as const){
    const near={x:cell.x+dx,y:cell.y+dy};
    if(farmGateCells(g,mapId).has(key(near)))return false;
    if(validPoint(near,map.width,map.height)&&!walls.passable(near)&&!(species.swims&&/:(agua|rio)$/.test(map.materials?.[near.y*map.width+near.x]??'')))return false;
  }
  if(g.farm.some((a:any)=>a.id!==selfId&&a.mapId===mapId&&Math.hypot(a.x-x,a.y-y)<species.radius+.25))return false;
  if(mapId===g.mapId&&g.sim.entities.some((e:any)=>Math.hypot(e.x+.5-x,e.y+.8-y)<species.radius+.3))return false;
  return true;
}
export function farmTick(g:FarmHost){
  const night=g.hour>=22||g.hour<5;
  for(const animal of g.farm){
    const species=farmSpeciesOf(g,animal.species);if(!species)continue;
    if(night&&animal.action!=='walk'){animal.action='rest';animal.target=undefined;continue;}
    if(animal.wait>0){animal.wait--;continue;}
    if(animal.action!=='walk'||!animal.target){
      const roll=((animal.seed^Math.imul(Math.floor(animal.x*10)+1,2654435761)^Math.imul(Math.floor(animal.y*10)+1,40503)^Math.imul(g.day,97))>>>0)/4294967296;
      if(roll<.45){animal.action=roll<.18?'rest':'act';animal.wait=8+Math.floor(roll*40);continue;}
      let placed=false;
      for(let tries=0;tries<12&&!placed;tries++){
        const a=((animal.seed+tries*7919+g.runTick*104729)>>>0)/4294967296*Math.PI*2;
        const dist=1+(((animal.seed>>3)+tries*31+g.runTick)%100)/100*Math.max(1,species.range-1);
        const tx=animal.home.x+.5+Math.cos(a)*dist,ty=animal.home.y+.5+Math.sin(a)*dist;
        if(farmCanStand(g,species,animal.mapId,tx,ty,animal.id)){animal.target={x:tx,y:ty};animal.action='walk';placed=true;}
      }
      if(!placed){animal.action='idle';animal.wait=10;}
      continue;
    }
    const dx=animal.target.x-animal.x,dy=animal.target.y-animal.y,dist=Math.hypot(dx,dy),step=species.speed*(TICK_MS/1000);
    animal.facing=Math.abs(dx)>Math.abs(dy)?(dx<0?'left':'right'):(dy<0?'up':'down');
    if(dist<=step){animal.x=animal.target.x;animal.y=animal.target.y;animal.target=undefined;animal.action='act';animal.wait=6;continue;}
    const nx=animal.x+dx/dist*step,ny=animal.y+dy/dist*step;
    if(!farmCanStand(g,species,animal.mapId,nx,ny,animal.id)){animal.target=undefined;animal.action='idle';animal.wait=8;continue;}
    animal.x=nx;animal.y=ny;
  }
}
