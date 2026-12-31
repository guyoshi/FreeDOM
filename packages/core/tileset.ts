/** Tileset pages: one PNG per page, per-tile properties and 4x4 autotile blocks. Portable data only. */
import * as z from 'zod';
const int=z.number().int();
export const tilePropsSchema=z.strictObject({
  /** 4x4 collision grid, bit = row*4+column. */
  mask:int.min(0).max(65535).optional(),
  /** Blocked passage by side: 1 north, 2 east, 4 south, 8 west. */
  edges:int.min(0).max(15).optional(),
  /** Always drawn above characters. */
  over:z.boolean().optional(),
  tag:z.enum(['slow']).optional(),
  /** What the art can be used for (see tags.ts). */
  tags:z.array(z.enum(['cortavel','mineravel','coletavel','recolher-pedra','recolher-madeira'])).max(8).optional()
});
export const tilesetSchema=z.strictObject({
  id:z.string().regex(/^[a-z][a-z0-9]{0,30}$/),name:z.string().min(1).max(60),
  image:z.string().max(3_000_000).regex(/^data:image\/(png|webp);base64,[A-Za-z0-9+/=]+$/),
  tileSize:int.min(8).max(256),columns:int.min(1).max(128),rows:int.min(1).max(256),
  tiles:z.record(z.string().regex(/^\d+$/),tilePropsSchema).default({}),
  autotiles:z.array(z.strictObject({name:z.string().min(1).max(40),index:int.min(0)})).max(64).default([])
});
export type TileProps=z.infer<typeof tilePropsSchema>;
export type Tileset=z.infer<typeof tilesetSchema>;
export const tileRef=(tileset:string,index:number)=>`ts-${tileset}-${index}`;
export function parseRef(ref:string):{tileset:string;index:number}|null{
  const m=/^ts-([a-z][a-z0-9]*)-(\d+)$/.exec(ref);return m?{tileset:m[1],index:Number(m[2])}:null;
}
/** An autotile is a 4x4 block ordered by neighbour bits: north 1, east 2, south 4, west 8. */
export const autotileIndex=(first:number,columns:number,bits:number)=>first+Math.floor(bits/4)*columns+bits%4;
export function autotileMembers(first:number,columns:number){return Array.from({length:16},(_,b)=>autotileIndex(first,columns,b));}
