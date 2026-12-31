/** Waterfall: a cliff prop whose art already carries the falling water.
 * The engine adds what a still sheet cannot: foam rings and mist at the
 * pool below the face, and the roar fading with camera distance.
 * No height in the motor: the wall is art, the footprint blocks passage. */
import {footprintCells,propDrawBounds} from './tileset-pack.ts';
import type {PropDef} from './tileset-pack.ts';

/** Cells the wall blocks: the whole footprint, so nobody walks behind it. */
export const waterfallCells=(def:PropDef,x:number,y:number)=>footprintCells(def,x,y);
/** Centre of the pool at the foot of the face, in cells. */
export function waterfallBase(def:PropDef,x:number,y:number){
  const b=propDrawBounds(def,x,y);
  return {x:b.left+b.w/2,y:b.bottom+.35,w:b.w};
}
/** Roar level 0..1 by camera distance in cells: full at the pool, gone at 14. */
export const waterfallLevel=(distance:number)=>Math.max(0,Math.min(1,1-distance/14));
/** What is wrong with a waterfall prop definition, in plain words.
 * Empty means the art sheet can drop in and foam, mist and sound turn on. */
export function waterfallProblems(def:PropDef):string[]{
  const out:string[]=[];
  if(def.effect!=='waterfall')out.push('falta effect:"waterfall" no prop');
  if(def.frames!==4)out.push('a folha precisa de 4 quadros horizontais (só a água muda)');
  if(!(def.fps>0))out.push('fps precisa ser maior que zero para a água cair');
  if(def.collision!=='full')out.push('collision precisa ser "full": o paredão bloqueia inteiro');
  if(def.footprint.w!==def.w||def.footprint.h!==def.h)
    out.push('footprint precisa cobrir a arte inteira (mesmo w e h)');
  if(def.ground)out.push('cachoeira não é ground: ela fica de pé');
  return out;
}
