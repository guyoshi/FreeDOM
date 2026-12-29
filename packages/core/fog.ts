/** Fog over parts of a map: nobody crosses it until enough newcomers have joined the
 *  community, then each part lifts for good. Data and pure rules; the view only draws it. */
import * as z from 'zod';
const point=z.strictObject({x:z.number(),y:z.number()}),line=z.string().min(1).max(300);
export const fogAreaSchema=z.strictObject({
  id:z.string().min(1).max(60),
  /** Map the fog covers; absent: the starting map. */
  map:z.string().min(1).optional(),
  /** Outline of the closed part, in tiles. A cell is under fog when its centre is inside. */
  area:z.array(point).min(3).max(400),
  /** Newcomers who must have joined for the fog to lift (1 = the second resident). */
  joined:z.number().int().min(1).default(1),
  /** Where the camera goes while it lifts, from the first point to the last. */
  look:z.array(point).min(1).max(8).optional(),
  /** Said once, by whoever first comes near the fog. */
  warn:line.default('Essa névoa é forte demais. Não dá pra passar por aqui.'),
  /** Said while the fog lifts, by someone who already lived there. */
  reveal:line.default('A névoa se dissipou! Agora dá pra explorar mais!'),
  /** What a given character says instead, by the id of its model. */
  says:z.record(z.string(),z.strictObject({warn:line.optional(),reveal:line.optional()})).optional()});
export const fogSchema=z.array(fogAreaSchema).min(1).max(16).refine(list=>new Set(list.map(a=>a.id)).size===list.length,'Cada névoa precisa de um id próprio.');
export type FogArea=z.infer<typeof fogAreaSchema>;
/** What the save remembers: ids of the areas already warned about and opened, and who spoke when one opened. */
export const fogStateSchema=z.strictObject({warned:z.array(z.string()).optional(),revealed:z.array(z.string()).optional(),spoke:z.array(z.string()).optional()});
export type FogState=z.infer<typeof fogStateSchema>;
export type FogGrid={w:number;h:number;/** 1 where there is fog. */ cells:Uint8Array};
const grids=new WeakMap<FogArea,FogGrid>();
/** The cells of an area, one byte each. The same outline is worked out once. */
export function fogGrid(fog:FogArea,w:number,h:number):FogGrid{
  const kept=grids.get(fog);if(kept?.w===w&&kept.h===h)return kept;
  const cells=new Uint8Array(w*h),p=fog.area;
  for(let y=0;y<h;y++){
    // Where the outline crosses the middle of this row; between each pair of crossings it is inside.
    const at=y+.5,cuts:number[]=[];
    for(let i=0,j=p.length-1;i<p.length;j=i++)if(p[i].y>at!==p[j].y>at)cuts.push(p[i].x+(at-p[i].y)*(p[j].x-p[i].x)/(p[j].y-p[i].y));
    cuts.sort((a,b)=>a-b);
    for(let i=0;i+1<cuts.length;i+=2)for(let x=Math.max(0,Math.ceil(cuts[i]-.5));x<Math.min(w,cuts[i+1]-.5);x++)cells[y*w+x]=1;
  }
  const grid={w,h,cells};grids.set(fog,grid);return grid;
}
export const inFog=(grid:FogGrid,x:number,y:number)=>x>=0&&y>=0&&x<grid.w&&y<grid.h&&grid.cells[y*grid.w+x]===1;
/** Closer than `reach` tiles to the fog, or in it. */
export function nearFog(grid:FogGrid,x:number,y:number,reach:number){
  for(let dy=-reach;dy<=reach;dy++)for(let dx=-reach;dx<=reach;dx++)if(inFog(grid,x+dx,y+dy))return true;
  return false;
}
