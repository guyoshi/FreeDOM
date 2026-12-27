/** Tileset pack: the manifest an AI (or a person) authors once, so the engine
 * understands every image, material transition, animation and prop by itself.
 * Portable data only: no Phaser, DOM or storage here.
 *
 * A pack is several images plus this one file. The author creates the art
 * variations, lists them here, and painting a material anywhere resolves the
 * right edge/corner variant from its eight neighbours automatically.
 */
import * as z from 'zod';
const int=z.number().int();
const id=z.string().regex(/^[a-z][a-z0-9-]{0,40}$/);

/** Neighbour bits, clockwise from north. Corners only count when both
 * neighbouring sides are present, which reduces 256 masks to 47 variants. */
export const NEIGHBOUR={n:1,ne:2,e:4,se:8,s:16,sw:32,w:64,nw:128} as const;
export function canonicalMask(mask:number):number{
  const {n,ne,e,se,s,sw,w,nw}=NEIGHBOUR;let m=mask&255;
  if(!(m&n&&m&e))m&=~ne;
  if(!(m&s&&m&e))m&=~se;
  if(!(m&s&&m&w))m&=~sw;
  if(!(m&n&&m&w))m&=~nw;
  return m;
}
/** The 47 canonical masks, sorted: variant index = position in this list. */
export const BLOB_MASKS:number[]=[...new Set(Array.from({length:256},(_,m)=>canonicalMask(m)))].sort((a,b)=>a-b);
export const blobVariant=(mask:number)=>BLOB_MASKS.indexOf(canonicalMask(mask));

export const packImageSchema=z.strictObject({
  id,src:z.string().min(1).max(3_000_000),
  columns:int.min(1).max(128),rows:int.min(1).max(256)
});
/** A paintable terrain: grass, sand, path, water, stone floor... */
export const materialSchema=z.strictObject({
  id,name:z.string().min(1).max(60),image:id,
  /** Higher priority is drawn over lower at a border (path over grass). */
  priority:int.min(0).max(100),
  /** First index of the 47 blob variants, in BLOB_MASKS order. */
  variants:int.min(0),
  /** Extra frames after the variants, cycled for animated terrain (water). */
  frames:int.min(1).max(16).default(1),fps:z.number().min(0).max(30).default(0),
  /** Whole-tile collision for this material; edges refine it per variant. */
  blocked:z.boolean().default(false),slow:z.boolean().default(false)
});
/** A transparent object placed over the ground: tree, sign, cave mouth... */
export const propDefSchema=z.strictObject({
  id,name:z.string().min(1).max(60),image:id,
  /** Rectangle in tiles inside the image. */
  x:int.min(0),y:int.min(0),w:int.min(1).max(16),h:int.min(1).max(16),
  /** Ground footprint in tiles, from the bottom-centre anchor. */
  footprint:z.strictObject({w:int.min(1).max(16),h:int.min(1).max(16)}),
  /** Drawn above characters (roof, canopy top) instead of sorted by base. */
  over:z.boolean().default(false),
  frames:int.min(1).max(16).default(1),fps:z.number().min(0).max(30).default(0)
});
export const tilesetPackSchema=z.strictObject({
  format:z.literal('freedom-tileset'),version:z.literal(1),
  id,name:z.string().min(1).max(60),tileSize:int.min(8).max(256),
  /** The scale everything is measured against. */
  character:z.strictObject({width:int.min(1),height:int.min(1)}),
  images:z.array(packImageSchema).min(1).max(64),
  materials:z.array(materialSchema).max(128).default([]),
  props:z.array(propDefSchema).max(512).default([])
});
export type TilesetPack=z.infer<typeof tilesetPackSchema>;
export type Material=z.infer<typeof materialSchema>;
export type PropDef=z.infer<typeof propDefSchema>;

/** Which tile index of a material to draw, given same-material neighbours
 * and the current time for animated terrain. */
export function materialTile(material:Material,mask:number,nowMs=0):number{
  const frame=material.frames>1&&material.fps>0?Math.floor(nowMs/1000*material.fps)%material.frames:0;
  return material.variants+frame*47+blobVariant(mask);
}
export function propFrame(prop:PropDef,nowMs=0):number{
  return prop.frames>1&&prop.fps>0?Math.floor(nowMs/1000*prop.fps)%prop.frames:0;
}
/** Cross-checks a pack: every reference exists and every variant fits. */
export function validatePack(pack:TilesetPack):string[]{
  const errors:string[]=[],images=new Map(pack.images.map(i=>[i.id,i]));
  if(images.size!==pack.images.length)errors.push('imagem duplicada');
  const seen=new Set<string>();
  for(const item of [...pack.materials,...pack.props]){
    if(seen.has(item.id))errors.push('id duplicado: '+item.id);
    seen.add(item.id);
    const image=images.get(item.image);
    if(!image){errors.push(item.id+': imagem não existe: '+item.image);continue;}
    const total=image.columns*image.rows;
    if('variants' in item&&item.variants+47*item.frames>total)
      errors.push(item.id+': variantes/quadros não cabem na imagem');
    if('x' in item&&(item.x+item.w*item.frames>image.columns||item.y+item.h>image.rows))
      errors.push(item.id+': retângulo fora da imagem');
  }
  return errors;
}
export function parsePack(value:unknown):TilesetPack{
  const pack=tilesetPackSchema.parse(value),errors=validatePack(pack);
  if(errors.length)throw Error('Tileset inválido: '+errors.join('; '));
  return pack;
}
