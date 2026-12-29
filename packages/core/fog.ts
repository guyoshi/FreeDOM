/** Fog over part of a map: nobody crosses it until enough newcomers have joined the
 *  community, then it lifts for good. Data and pure rules; the view only draws it. */
import * as z from 'zod';
export const fogSchema=z.strictObject({
  /** Map the fog covers; absent: the starting map. */
  map:z.string().min(1).optional(),
  /** Rectangle under fog, in tiles. */
  x:z.number().int().min(0),y:z.number().int().min(0),
  w:z.number().int().min(1),h:z.number().int().min(1),
  /** Newcomers who must have joined for the fog to lift (1 = the second resident). */
  joined:z.number().int().min(1).default(1),
  /** Said once, by the first resident, on first coming near the fog. */
  warn:z.string().min(1).max(300).default('Essa névoa é forte demais. Não dá pra passar por aqui.'),
  /** Said by the first resident while the fog lifts. */
  reveal:z.string().min(1).max(300).default('A névoa se dissipou! Agora dá pra explorar mais!')});
export type Fog=z.infer<typeof fogSchema>;
/** What the save remembers about the fog. */
export const fogStateSchema=z.strictObject({warned:z.boolean().optional(),revealed:z.boolean().optional()});
export type FogState=z.infer<typeof fogStateSchema>;
export const inFog=(fog:Fog,p:{x:number;y:number})=>p.x>=fog.x&&p.y>=fog.y&&p.x<fog.x+fog.w&&p.y<fog.y+fog.h;
/** Cells under fog, as solid ground for collision and pathfinding. */
export function fogCells(fog:Fog,width:number,height:number){
  const cells:{x:number;y:number}[]=[];
  for(let y=fog.y;y<Math.min(height,fog.y+fog.h);y++)for(let x=fog.x;x<Math.min(width,fog.x+fog.w);x++)cells.push({x,y});
  return cells;
}
