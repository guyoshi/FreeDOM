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
  blocked:z.boolean().default(false),slow:z.boolean().default(false),void:z.boolean().default(false),
  /** Only crossable at low tide (a mangrove passage, a ford): the sea covers it when the tide comes in
   * and nobody can cross. The tide comes from the game clock; absent, the cell never closes. */
  tide:z.enum(['low']).optional(),
  /** Fresh water (river): no sea foam, and it melts softly into the sea. */
  fresh:z.boolean().optional(),
  /** Ground material this one grows on (tall grass on grass): shows under its edges. */
  on:id.optional(),
  /** Laid over the ground (path, tall grass): has its own layer, so erasing it keeps the ground. */
  overlay:z.boolean().optional(),
  /** A crossing built over water (bridge): tile `variants` runs east-west, the next one north-south. */
  deck:z.boolean().optional(),
  /** A larger piece of texture, `size` by `size` tiles from tile `index`, repeated where the ground is drawn as a
   * shape instead of repeating one tile, so the pattern shows less. */
  spread:z.strictObject({index:int.min(0),size:z.union([z.literal(2),z.literal(4),z.literal(8)])}).optional(),
  /** Soft feathered transition into neighbours (terrain). Walls/fixed elements: false, hard edge. */
  soft:z.boolean().default(true),
  /** How far its edge feathers into its neighbours, in multiples of the usual reach (1..3). Absent: 1.
   *  Swamp soils use a wider blend so mud, moss and needles melt into each other (Fase E). */
  blend:z.number().min(1).max(3).optional(),
  /** How strongly this ground darkens when wet (Fase E, visual only): 0/absent keeps it as it was. */
  wet:z.number().min(0).max(2).optional(),
  /** Small stones scattered over this ground, 0..1 chance per cell (Fase E). Absent: none. */
  pebbles:z.number().min(0).max(1).optional(),
  /** Heat cracks this ground shows after a dry spell, 0..1 chance per cell (Fase E). Absent: none. */
  cracks:z.number().min(0).max(1).optional(),
  /** Category for palette filters (terreno, agua, caminho...). Required when the AI authors a pack. */
  category:z.string().min(1).max(40).optional()
});
/** A transparent object placed over the ground: tree, sign, cave mouth... */
export const propDefSchema=z.strictObject({
  id,name:z.string().min(1).max(60),image:id,/** One short line for the collection book. */ description:z.string().min(1).max(160).optional(),
  /** Rectangle in tiles inside the image. */
  x:int.min(0),y:int.min(0),w:int.min(1).max(16),h:int.min(1).max(16),
  /** Drawn this many times its tile size, growing from the base; footprint and reach stay the same. */
  scale:z.number().min(.5).max(3).optional(),
  /** Ground footprint in tiles, from the bottom-centre anchor. */
  footprint:z.strictObject({w:int.min(1).max(16),h:int.min(1).max(16)}),
  /** Part of the art, in tiles from its top left corner, that can be walked on over water (a pier). */
  walk:z.strictObject({x:int.min(0).max(16),y:int.min(0).max(16),w:int.min(1).max(16),h:int.min(1).max(16)}).optional(),
  /** Living detail drawn by the engine over the art: flames and smoke. */
  /** 'fire': flames, smoke and night light. 'waterfall': mist and foam spray at the base, and the
   * falling-water loop heard near it; the falling water itself is the prop's own frames. */
  effect:z.enum(['fire','waterfall']).optional(),/** Light it gives at night: radius in cells. */ glow:z.number().positive().max(16).optional(),
  /** Colour of that light; warm lamp light when left out. */ glowColor:z.string().regex(/^#[0-9a-f]{6}$/i).optional(),
  /** A turning beam of light at night (a lighthouse, docs/WEATHER.md): radius in cells, turn time and
   *  colour. It is only painted where it falls on water or beach, and never inside or under the fog. */
  beam:z.strictObject({radius:z.number().min(3).max(20).optional(),periodMs:z.number().int().min(2000).max(60000).optional(),color:z.string().regex(/^#[0-9a-f]{6}$/i).optional()}).optional(),
  /** Drawn above characters (roof, canopy top) instead of sorted by base. */
  over:z.boolean().default(false),
  /** Flat on the floor (flowers): painted with the brush, always walked over. */
  ground:z.boolean().optional(),
  /** The footprint blocks movement. */
  solid:z.boolean().optional(),
  /** Collision defined on the object, inherited by every map: base = lower half of the footprint (walk behind), full = whole footprint, none = walk over. Map masks override per cell. */
  collision:z.enum(['base','full','none','pass']).optional(),
  /** Manual 4x4 mask over the footprint cell; overrides the mode shape. */
  mask:int.min(0).max(65535).optional(),
  frames:int.min(1).max(16).default(1),fps:z.number().min(0).max(30).default(0),
  /** What it can be used for (see tags.ts). Absent: guessed from the name. */
  tags:z.array(z.enum(['cortavel','mineravel','coletavel','recolher-pedra','recolher-madeira'])).max(8).optional(),
  /** Leans in the breeze and is pushed about by whoever walks through it (tall grass). */
  /** `true` is tall grass; a number from 0 to 1 is how much a bush gives way. */
  sway:z.union([z.boolean(),z.number().min(0).max(1)]).optional(),
  /** Stands on water and rides the waves (boats). */
  float:z.boolean().optional(),
  /** Explicit reusable work type; overrides tag guessing. */
  interactionType:id.refine(v=>v.startsWith('tag-'),'Expected a tagged interaction type').optional(),
  /** Independently regrowing harvest on the canopy. Positions are normalized within the sprite. */
  fruit:z.strictObject({item:id,green:z.string().startsWith('data:image/png;base64,').max(200000),ripe:z.string().startsWith('data:image/png;base64,').max(200000),
    size:z.number().min(.05).max(1),growTicks:int.min(1).max(100000),ripenTicks:int.min(1).max(100000),
    slots:z.array(z.strictObject({x:z.number().min(0).max(1),y:z.number().min(0).max(1),delay:int.min(0).max(100000)})).min(1).max(32)}).optional(),
  /** Alternate same-pack art shown in the dark (a lantern that lights up). */
  night:id.optional(),
  /** Alternate same-pack art used while working on this prop. */
  workingProp:id.optional(),
  /** Category for palette filters (arvore, pedra, casa...). Required when the AI authors a pack. */
  category:z.string().min(1).max(40).optional()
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
/** Neighbour mask. Outside the map counts as the same material, so terrain runs
 * off the edge without a border. `joins` marks neighbours that draw their own
 * edge on top of this cell, so it continues under them. */
export function neighbourMask(cells:readonly string[],width:number,height:number,x:number,y:number,joins:(other:string,own:string)=>boolean=()=>false):number{
  const own=cells[y*width+x];let mask=0;
  const dirs=[[1,0,-1],[2,1,-1],[4,1,0],[8,1,1],[16,0,1],[32,-1,1],[64,-1,0],[128,-1,-1]] as const;
  for(const [bit,dx,dy] of dirs){const nx=x+dx,ny=y+dy;if(nx<0||ny<0||nx>=width||ny>=height||cells[ny*width+nx]===own||joins(cells[ny*width+nx],own))mask|=bit;}
  return mask;
}
/** What shows through the transparent edges of a cell, per quadrant
 * (NW, NE, SE, SW): the neighbour that actually touches that corner.
 * `ground` maps a material to the one it grows on. '' means nothing. */
export function underlay(cells:readonly string[],width:number,height:number,x:number,y:number,ground:(ref:string)=>string):string[]{
  const own=cells[y*width+x];
  if(ground(own)!==own)return Array(4).fill(ground(own));
  return ([[-1,-1],[1,-1],[1,1],[-1,1]] as const).map(([dx,dy])=>{
    for(const [ox,oy] of [[0,dy],[dx,0],[dx,dy]]){
      const nx=x+ox,ny=y+oy;if(nx<0||ny<0||nx>=width||ny>=height)continue;
      const other=cells[ny*width+nx];if(other&&ground(other)!==own)return ground(other);
    }
    return '';
  });
}
/** Path-like materials: explicit flag, else anything that grows on another or is a path. */
export const isOverlay=(m:Material)=>m.overlay??(m.on!==undefined||/(caminho|path|grama-alta|tall|cobertura|overlay)/.test(m.id));
/** Moves overlay materials painted on the ground layer (older maps) to their own
 * layer, putting the ground they cover back underneath. */
export function splitLayers(map:{width:number;height:number;materials?:string[];overlays?:string[]},packs:readonly TilesetPack[]){
  const size=map.width*map.height,old=map.materials??Array<string>(size).fill('');
  const find=(ref:string)=>{const [pid,mid]=ref.split(':');const pack=packs.find(p=>p.id===pid);const def=pack?.materials.find(m=>m.id===mid);return pack&&def?{pack,def}:undefined;};
  const over=(ref:string)=>{const f=find(ref);return !!f&&isOverlay(f.def);};
  const overlays=map.overlays??Array<string>(size).fill('');
  const materials=old.map((ref,i)=>{
    if(!over(ref))return ref;
    overlays[i]||=ref;
    const x=i%map.width,y=Math.floor(i/map.width);
    for(const [dx,dy] of [[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[1,-1],[1,1],[-1,1]]){
      const nx=x+dx,ny=y+dy,other=nx>=0&&ny>=0&&nx<map.width&&ny<map.height?old[ny*map.width+nx]:'';
      if(other&&!over(other))return other;
    }
    const {pack,def}=find(ref)!;const ground=def.on??pack.materials.find(m=>!isOverlay(m))?.id;
    return ground?pack.id+':'+ground:'';
  });
  map.materials=materials;map.overlays=overlays;
}
/** How an object sits in the world. */
export type PropPlace='chao'|'pe'|'acima';
export const propPlace=(def:PropDef):PropPlace=>def.ground?'chao':def.over?'acima':'pe';
/** Centre art over the footprint, including even-width art with an odd-width trunk.
 * The bottom edge, collision footprint and depth share the same world anchor. */
export function propBounds(def:PropDef,x:number,y:number){
  const center=x-Math.floor(def.footprint.w/2)+def.footprint.w/2;
  return {left:center-def.w/2,top:y-def.h+1,bottom:y+1};
}
/** Where the art is drawn, in tiles: propBounds grown by the prop's scale around its bottom centre. */
export function propDrawBounds(def:PropDef,x:number,y:number){
  const b=propBounds(def,x,y),s=def.scale??1,w=def.w*s,h=def.h*s;
  return {left:b.left+(def.w-w)/2,top:b.bottom-h,bottom:b.bottom,w,h};
}
/** Cells blocked by a solid object standing at (x,y): footprint from its base. */
export function footprintCells(def:PropDef,x:number,y:number):{x:number;y:number}[]{
  const mode=def.collision??(def.ground||def.solid===false?'none':'base');
  if(mode==='none'||def.ground&&mode!=='pass')return [];
  const out:{x:number;y:number}[]=[];
  for(let dy=0;dy<def.footprint.h;dy++)for(let dx=0;dx<def.footprint.w;dx++)out.push({x:x-Math.floor(def.footprint.w/2)+dx,y:y-dy});
  return out;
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
    if('on' in item&&item.on&&!pack.materials.some(m=>m.id===item.on))errors.push(item.id+': material de base não existe: '+item.on);
    if('spread' in item&&item.spread&&(item.spread.index%image.columns+item.spread.size>image.columns||Math.floor(item.spread.index/image.columns)+item.spread.size>image.rows))errors.push(item.id+': a textura grande passa da imagem.');
    if('variants' in item&&item.variants+('deck' in item&&item.deck?2:47*item.frames)>total)
      errors.push(item.id+': variantes/quadros não cabem na imagem');
    if('x' in item&&(item.x+item.w*item.frames>image.columns||item.y+item.h>image.rows))
      errors.push(item.id+': retângulo fora da imagem');
  }
  for(const p of pack.props)if(p.workingProp&&!pack.props.some(x=>x.id===p.workingProp))errors.push(p.id+': arte de trabalho ausente');
  return errors;
}
export function parsePack(value:unknown):TilesetPack{
  const pack=tilesetPackSchema.parse(value),errors=validatePack(pack);
  if(errors.length)throw Error('Tileset inválido: '+errors.join('; '));
  return pack;
}
/** Puts the chosen image files (by file name) inside a tileset.json, so the pack travels with the project. */
export function packFromFiles(manifest:unknown,files:ReadonlyMap<string,string>):TilesetPack{
  const copy=structuredClone(manifest) as {images?:{src?:unknown}[]};
  for(const image of copy?.images??[]){
    const name=String(image.src??'');if(name.startsWith('data:'))continue;
    const data=files.get(name.split(/[\\/]/).pop()!.toLowerCase());
    if(!data)throw Error('Falta a imagem "'+name+'". Selecione o tileset.json junto com todos os PNG.');
    image.src=data;
  }
  return parsePack(copy);
}
/** What the importer tells the creator, so a wrong classification is noticed at once. */
export function describePack(pack:TilesetPack):string{
  const over=pack.materials.filter(isOverlay).length,decor=pack.props.filter(p=>p.ground).length,solid=pack.props.filter(p=>!p.ground&&p.solid).length;
  return `${pack.materials.length-over} de chão, ${over} de caminhos, ${decor} enfeites, ${pack.props.length-decor} objetos (${solid} sólidos)`;
}
