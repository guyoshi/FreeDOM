/** Character models: one definition of look and speed, reused by every instance on the maps. No renderer imports. */
import * as z from 'zod';
import {behaviorSchema} from './behavior-schema.ts';
import {PURSE_PROFILES} from './pockets.ts';
import {entryModes,motionFromLabel,motionLabels,motionOf,motions,playOrder,restFrame,startAt} from './animation-state.ts';
import type {Entry,Motion} from './animation-state.ts';
export {defaultEntry,entryMode,entryModes,motionFromLabel,motionLabels,motionOf,motions,playOrder,restFrame,startAt} from './animation-state.ts';
export type {Entry,EntryMode,Motion} from './animation-state.ts';
const int=z.number().int();
const id=z.string().regex(/^[a-z][a-z0-9_-]*$/).max(100);
const unit=z.number().min(0).max(1);
export const directions=['down','left','right','up'] as const;
export type Facing=typeof directions[number];
/** O nome de cada lado como o criador lê (o mesmo no Studio e na CLI). */
export const directionLabels={down:'Baixo',left:'Esquerda',right:'Direita',up:'Cima'} as const;
/** Aceita o nome interno (down) ou o rótulo (Baixo), sem acento e em minúscula. */
export function directionFromLabel(text:string):Facing|undefined{
  const want=text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
  return directions.find(d=>d===want||directionLabels[d].normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()===want);
}
export const clipSchema=z.strictObject({id:z.string().regex(new RegExp('^('+motions.join('|')+')-('+directions.join('|')+')$')),frames:z.array(int.min(0)).min(1).max(64),fps:z.number().min(1).max(60)});
const picture=z.string().regex(/^data:image\/(png|webp);base64,[A-Za-z0-9+/=]+$/).max(2_800_000);
export const spriteSchema=z.strictObject({
  image:picture,
  /** Same size and layout as `image`; replaced sheets drop it. */
  normal:picture.optional(),
  width:int.min(1).max(8192),height:int.min(1).max(8192),
  frames:z.array(z.strictObject({x:int.min(0),y:int.min(0),w:int.min(1).max(1024),h:int.min(1).max(1024)})).min(1).max(1024),
  /** Where the feet are inside a frame (0..1). */
  anchor:z.strictObject({x:unit,y:unit}),
  animations:z.array(clipSchema).max(64),
  /** Em que quadro cada estado começa ao ser entrado; o que falta segue o padrão (parado e andando: descanso). */
  entry:z.partialRecord(z.enum(motions),z.enum(entryModes)).optional()
});
/** Sound of the letters while a line is written; synthesised, no files. */
export const voices=['none','soft','blip','retro','type'] as const;
export const speedSchema=z.number().min(1).max(10);
export const characterSchema=z.strictObject({id,name:z.string().min(1).max(100),
  /** Tiles per second. */ speed:speedSchema,
  /** 1 keeps the pixels of the sheet at the same size as the map's. */ scale:z.number().min(0.25).max(8),
  sprite:spriteSchema.optional(),
  /** Dialogue: photo beside the line (and other faces), own letter sound and name colour. */
  portrait:picture.optional(),
  expressions:z.array(z.strictObject({id,image:picture})).max(12).optional(),
  voice:z.enum(voices).optional(),
  nameColor:z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  /** How instances move when the map does not say otherwise. */
  behavior:behaviorSchema.optional(),
  /** Who this character is. Dialogue is written from it, so no two are alike. */
  profile:z.strictObject({about:z.string().min(1).max(600),traits:z.array(z.string().min(1).max(30)).min(1).max(4),
    favorite:id,liked:z.array(id).max(12),disliked:z.union([id,z.array(id).max(8)]),
    /** -2 hates it, 2 loves it, by topic of daily.topics. */ interests:z.record(id,z.number().int().min(-2).max(2)).optional(),
    sociable:z.number().int().min(1).max(5).optional(),/** Weather this one likes, from the resident sheets. */ climate:z.enum(['frio','calor','chuva','ameno']).optional(),temper:z.number().int().min(1).max(5).optional(),
    /** Chance (0 to 1) of camping out on a given night with a tent in the bag; absent, the traits decide (camping.ts). */ camp:z.number().min(0).max(1).optional(),
    /** How this one deals with its own money; left out, the character settles it (most are balanced). */ purse:z.enum(PURSE_PROFILES).optional()}).optional()});
export type Character=z.infer<typeof characterSchema>;
export type Sprite=z.infer<typeof spriteSchema>;
export type Clip=z.infer<typeof clipSchema>;
/** Simulation ticks per second in the game runtime (one tick every 300 ms). */
export const TICKS_PER_SECOND=1000/300;
export function validateCharacter(c:Character){
  const s=c.sprite;if(!s)return;
  if(s.frames.some(f=>f.x+f.w>s.width||f.y+f.h>s.height))throw Error('Quadro fora da imagem: '+c.id);
  if(new Set(s.animations.map(a=>a.id)).size!==s.animations.length)throw Error('Animação duplicada: '+c.id);
  if(s.animations.some(a=>a.frames.some(i=>i>=s.frames.length)))throw Error('Quadro inexistente nas animações: '+c.id);
}
export const layouts={
  rpgmaker:{label:'RPG Maker (3×4)',columns:3,rows:4},
  lpc:{label:'LPC (caminhada 9×4 ou folha completa)',columns:9,rows:4},
  grid4:{label:'4×4 (baixo, esquerda, direita, cima)',columns:4,rows:4},
  custom:{label:'Outra grade (baixo, esquerda, direita, cima)',columns:4,rows:4}
} as const;
export type Layout=keyof typeof layouts;
const range=(from:number,n:number)=>Array.from({length:n},(_,i)=>from+i);
/** Cuts a sheet in a regular grid and names the usual walk and idle animations. */
export function slice(layout:Layout,image:string,width:number,height:number,columns?:number,rows?:number):Sprite{
  const preset=layouts[layout];
  // The universal LPC sheet is 13 columns wide and keeps the walk cycle in rows 9-12.
  const universal=layout==='lpc'&&width%13===0&&height%(width/13)===0&&height/(width/13)>=21;
  const cols=universal?13:layout==='custom'?columns??preset.columns:preset.columns;
  const lines=universal?height/(width/13):layout==='custom'?rows??preset.rows:preset.rows;
  if(!Number.isInteger(cols)||!Number.isInteger(lines)||cols<1||lines<1||cols*lines>1024)throw Error('Grade inválida (até 1024 quadros).');
  if(width%cols||height%lines)throw Error(`A imagem de ${width}×${height} não divide em ${cols}×${lines} quadros.`);
  const w=width/cols,h=height/lines,frames=[];
  for(let y=0;y<lines;y++)for(let x=0;x<cols;x++)frames.push({x:x*w,y:y*h,w,h});
  const order:Facing[]=layout==='lpc'?['up','left','down','right']:['down','left','right','up'];
  const animations:Clip[]=[];
  order.forEach((dir,i)=>{
    const row=(universal?8:0)+i;if(row>=lines)return;
    const at=row*cols;
    const walk=layout==='rpgmaker'?[0,1,2,1].map(n=>at+n):layout==='lpc'?range(at+1,Math.min(8,cols-1)):range(at,cols);
    animations.push({id:'idle-'+dir,frames:[layout==='rpgmaker'?at+1:at],fps:1});
    animations.push({id:'walk-'+dir,frames:walk.length?walk:[at],fps:layout==='lpc'?10:8});
  });
  return {image,width,height,frames,anchor:{x:.5,y:layout==='lpc'?0.95:1},animations};
}
/** Reads the sprites.json exported by the FreeDOM sprite studio (clips named walk-down, idle-up...). */
export function fromStudio(json:unknown,image:string,width:number,height:number):Sprite{
  const data=z.object({manifest:z.object({anchor:z.strictObject({x:unit,y:unit}),frames:z.array(z.object({atlasRect:spriteSchema.shape.frames.element}).passthrough()).min(1)}).passthrough(),
    animations:z.array(z.object({id:z.string(),frames:z.array(int.min(0)).min(1),fps:z.number()}).passthrough())}).passthrough().parse(json);
  const animations=data.animations.filter(a=>clipSchema.shape.id.safeParse(a.id).success).map(a=>({id:a.id,frames:a.frames,fps:a.fps}));
  if(!animations.length)throw Error('Nomeie as animações no Estúdio de sprites como walk-down, walk-left, walk-right, walk-up (e idle-… se quiser).');
  for(const dir of directions){
    const walk=animations.find(a=>a.id==='walk-'+dir);
    if(walk&&!animations.some(a=>a.id==='idle-'+dir))animations.push({id:'idle-'+dir,frames:[restFrame(walk)],fps:1});
  }
  return spriteSchema.parse({image,width,height,frames:data.manifest.frames.map(f=>f.atlasRect),anchor:data.manifest.anchor,animations});
}
/** The clip to show, with sensible fallbacks: a missing side is mirrored from the opposite one.
 *  A walk cycle without its own idle clip rests on the frame the cycle repeats (see restFrame). */
function pickClip(sprite:Sprite,motion:Motion,facing:Facing):{clip:Clip;flip:boolean}|undefined{
  const find=(m:Motion,d:Facing)=>sprite.animations.find(a=>a.id===m+'-'+d);
  if(motion!=='idle'&&motion!=='walk'){
    const action=find(motion,facing)??find(motion,'down');
    if(action)return {clip:action,flip:false};
    return pickClip(sprite,motion==='tired'?'walk':'idle',facing);
  }
  const mirror=facing==='left'?'right':facing==='right'?'left':undefined;
  const still=(c?:Clip)=>c&&{id:'idle-'+facing,frames:[restFrame(c)],fps:1};
  const own=find(motion,facing)??(motion==='idle'?still(find('walk',facing)):find('idle',facing));
  if(own)return {clip:own,flip:false};
  const other=mirror&&(find(motion,mirror)??find('walk',mirror)??find('idle',mirror));
  if(other)return {clip:other,flip:true};
  const any=find(motion,'down')??find('idle','down')??sprite.animations[0];
  return any&&{clip:any,flip:false};
}
/** The clip to show, with sensible fallbacks: a missing side is mirrored from the opposite one. */
export function clipFor(sprite:Sprite,motion:Motion,facing:Facing):{clip:Clip;flip:boolean}|undefined{
  const found=pickClip(sprite,motion,facing);
  return found&&{clip:found.clip,flip:found.flip};
}
/** What to show and where in the clip to start: the state's entry rule decides the frame
 *  (parado e andando começam no quadro de descanso, então o corpo não pula de pose). */
export function poseOf(sprite:Sprite,motion:Motion,facing:Facing):{clip:Clip;flip:boolean;start:number}|undefined{
  const found=pickClip(sprite,motion,facing);
  if(!found)return;
  return {...found,start:startAt(found.clip,motionOf(found.clip.id),sprite.entry)};
}
/** Frames of a clip in play order, starting at the state's first frame. */
export function poseFrames(pose:{clip:Clip;start:number}):number[]{
  return playOrder(pose.clip.frames,pose.start);
}
/** Where the entry rule is written for each state; the rest follows the default. */
export type SpriteEntry=Entry;
