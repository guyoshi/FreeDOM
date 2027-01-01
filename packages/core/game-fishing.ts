/** Pesca do `Game`: onde os peixes estão hoje num mapa, os cardumes raros da hora, o envio de um
 *  morador para a margem mais perto de uma água e a margem alcançável a partir de uma célula.
 *
 *  Vive aqui, e não dentro da classe, só para o bloco de regras (`game.ts`) ficar menor. Cada
 *  função recebe o jogo (`g`) e alcança o estado interno dele de propósito; as portas tipadas
 *  continuam na classe (`game.fishingSpots()` chama `fishingSpots(game, mapId)`). */
import {areaAt,biting,hotspots,isWater,shores} from './fishing.ts';
import {findPath} from './pathfinding.ts';
import {pickCells} from './renewal.ts';
import {key} from './model.ts';
import type {Point} from './model.ts';
import {Random} from './random.ts';

/** O próprio `Game` (a classe é o estado; aqui só se lê e escreve nele). */
type FishingHost=any;

/** Where the fish are today on a map. */
export function fishingSpots(g:FishingHost,mapId:string=g.mapId):Point[]{
  const count=g.rules.fishingSpots?.count;if(!count)return [];
  const cacheKey=mapId+':'+g.day;
  if(g.spotsOf?.key!==cacheKey){const map=g.allMaps().find((m:any)=>m.id===mapId);g.spotsOf={key:cacheKey,spots:map?hotspots(map,g.day,count):[]};}
  return g.spotsOf.spots;
}
/** The rare shoals of the moment. Drawn from the day and the hour alone, so they are the same after loading a save. */
export function shoals(g:FishingHost,mapId:string=g.mapId):Point[]{return shoalsAt(g,mapId)?.spots??[];}
export function shoalsAt(g:FishingHost,mapId:string):{key:string;spots:Point[];rare:Set<string>}|undefined{
  const spots=g.rules.fishingSpots,rules=spots?.shoals;if(!spots||!rules)return;
  const sky=g.project.settings?.sky?.weather,weather=sky?g.weather:undefined,hour=g.hour;
  const now={month:g.date?.month,...(weather?{weather}:{})},part=Math.floor(hour/rules.hours);
  // A quarter of an hour is fine enough for the hours a fish keeps.
  const cacheKey=[mapId,g.day,Math.floor(hour*4),weather].join(':');
  if(g.shoalsOf?.key!==cacheKey){
    const map=g.allMaps().find((m:any)=>m.id===mapId),seed=g.project.id+':cardume:'+mapId+':'+g.day+':'+part;
    const rare=new Set((g.project.economy?.items??[]).filter((i:any)=>i.rarity&&rules.rarities.includes(i.rarity)).map((i:any)=>i.id));
    const good=!map?[]:fishingSpots(g,mapId).filter((p:any)=>{
      const water=map.materials?.[p.y*map.width+p.x];
      return biting(spots.species,water,hour,{area:areaAt(g.rules.waters,mapId,p,water),...now})!.some((s:any)=>rare.has(s.item));
    });
    const random=new Random(g.day*7919+part,seed),count=random.nextUint32()%100>=(rules.chance??100)?0:rules.min+random.nextUint32()%(rules.max-rules.min+1);
    g.shoalsOf={key:cacheKey,rare,spots:pickCells(seed,good.map((_:any,i:number)=>i),Math.min(count,good.length)).map((i:number)=>good[i])};
  }
  return g.shoalsOf;
}
/** Sends a character to the shore closest to a water cell, to fish there. */
export function fish(g:FishingHost,id:string,cell:Point){
  // A click beside the marker means the marker.
  cell=fishingSpots(g).find((p:any)=>Math.abs(p.x-cell.x)<=1&&Math.abs(p.y-cell.y)<=1)??cell;
  shoreFor(g,id,cell);
  g.addTask(id,{kind:'fish',action:'pescar',at:{x:cell.x,y:cell.y},area:{x:cell.x,y:cell.y,w:1,h:1},total:1});
}
export function shoreFor(g:FishingHost,id:string,cell:Point){
  const map=g.map;if(!isWater(map,cell))throw Error('Ali não tem água.');
  const me=g.actorCell(id),collision=g.walls(map);
  const taken=new Set(g.sim.entities.filter((e:any)=>e.id!==id).map(key));
  const spot=shores(map,cell,me,(p:any)=>collision.passable(p)&&!taken.has(key(p)),(p:any)=>collision.deck(p.x,p.y))
    .find((s:any)=>findPath(me,(p:any)=>p.x===s.stand.x&&p.y===s.stand.y,map.width,map.height,new Set(),(a:any,b:any)=>collision.canStep(a,b))!==null);
  if(!spot)throw Error('Não há margem alcançável para pescar ali.');
  return spot;
}
