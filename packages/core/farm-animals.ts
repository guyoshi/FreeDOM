/** Domestic farm animals: persistent, non-humanoid world actors.
 * Engine owns identity, movement state, recolouring and save shape. A game
 * supplies species/art/product config in settings.farmAnimals; absent art
 * never blocks loading/simulation. Acquisition, feeding and breeding are
 * deliberately not invented: an approved system calls Game.addFarmAnimal. */
import * as z from 'zod';
const id=z.string().regex(/^[a-z][a-z0-9_-]*$/);
const ref=z.string().regex(/^[\w-]+:[\w-]+$/);
const hex=z.string().regex(/^#[0-9a-fA-F]{6}$/);
export const farmPaletteSchema=z.strictObject({body:hex,secondary:hex.nullable().default(null),
  accent:hex.nullable().default(null),pattern:hex.nullable().default(null)});
export type FarmPalette=z.infer<typeof farmPaletteSchema>;
export const farmVariantSchema=z.strictObject({id,name:z.string().min(1).max(60),
  rarity:z.enum(['common','uncommon','rare']),colors:farmPaletteSchema,
  /** Pattern mask channel chosen by this variant: none, A or B. */
  pattern:z.enum(['none','A','B']).default('none')});
export type FarmVariant=z.infer<typeof farmVariantSchema>;
export const farmSpeciesSchema=z.strictObject({
  id,name:z.string().min(1).max(60),posture:z.enum(['bird','quadruped']),
  behavior:z.enum(['peck','graze','browse','swim','trot']),
  size:z.number().min(.2).max(3).default(1),radius:z.number().min(.05).max(.9).default(.25),
  speed:z.number().min(.05).max(4).default(.45),range:z.number().min(1).max(64).default(6),
  swims:z.boolean().default(false),variants:z.array(farmVariantSchema).min(1).max(24),
  /** Pattern names by mask channel, for display/docs. */
  patterns:z.strictObject({A:z.string().max(60).optional(),B:z.string().max(60).optional()}).default({}),
  /** Atlas: 5 poses (idle,walkA,walkB,eat,sleep) x 4 directions
   * (down,up,left,right), index row*5+column. Region mask channels:
   * R body, G secondary, B accent/beak/feet; alpha 0 = keep original.
   * Pattern mask channels: R=A, G=B. All optional until art is linked. */
  art:z.strictObject({sheet:ref.optional(),regions:ref.optional(),patternsMask:ref.optional(),
    frameWidth:z.number().int().min(8).max(512).default(48),frameHeight:z.number().int().min(8).max(512).default(48),
    anchor:z.strictObject({x:z.number().min(0).max(512),y:z.number().min(0).max(512)}).default({x:24,y:42}),
    fps:z.number().min(1).max(30).default(6)}).optional(),
  product:z.strictObject({item:id,count:z.number().int().min(1).max(999).default(1),
    everyDays:z.number().positive().max(3650)}).optional(),
}).superRefine((s,ctx)=>{
  if(s.variants.filter(v=>v.rarity==='rare').length>2)ctx.addIssue({code:'custom',message:'No máximo duas variantes raras por espécie: '+s.id});
  if(new Set(s.variants.map(v=>v.id)).size!==s.variants.length)ctx.addIssue({code:'custom',message:'Variante repetida: '+s.id});
});
export type FarmSpecies=z.infer<typeof farmSpeciesSchema>;
export const farmAnimalsSchema=z.strictObject({
  species:z.array(farmSpeciesSchema).max(32).default([]),
  chances:z.strictObject({common:z.number().min(0).max(100).default(75),
    uncommon:z.number().min(0).max(100).default(23),rare:z.number().min(0).max(100).default(2)})
    .default({common:75,uncommon:23,rare:2}),
  /** Config version persisted with each animal, so table changes never reroll it. */
  version:z.number().int().min(1).default(1),
}).superRefine((s,ctx)=>{
  if(new Set(s.species.map(x=>x.id)).size!==s.species.length)ctx.addIssue({code:'custom',message:'Espécie de fazenda repetida'});
  if(Math.abs(s.chances.common+s.chances.uncommon+s.chances.rare-100)>.001)
    ctx.addIssue({code:'custom',message:'Chances de raridade devem somar 100'});
});
export type FarmAnimalsConfig=z.infer<typeof farmAnimalsSchema>;
export const farmAnimalSchema=z.strictObject({id,mapId:id,species:id,
  x:z.number(),y:z.number(),home:z.strictObject({x:z.number().int().min(0),y:z.number().int().min(0)}),
  facing:z.enum(['down','up','left','right']).default('down'),
  action:z.enum(['idle','walk','act','rest']).default('idle'),
  wait:z.number().int().min(0).max(100000).default(0),
  target:z.strictObject({x:z.number(),y:z.number()}).optional(),
  variant:id,pattern:z.enum(['none','A','B']),rarity:z.enum(['common','uncommon','rare']),
  seed:z.number().int().min(0).max(2147483647),configVersion:z.number().int().min(1).default(1),
  readyDay:z.number().min(0).optional()});
export type FarmAnimal=z.infer<typeof farmAnimalSchema>;
export const farmSaveSchema=z.array(farmAnimalSchema).max(10000);
const v=(id:string,rarity:FarmVariant['rarity'],body:string,secondary:string|null=null,
  pattern:FarmVariant['pattern']='none',patternColor:string|null=null):FarmVariant=>
  ({id,name:id.replaceAll('_',' '),rarity,pattern,colors:{body,secondary,accent:null,pattern:patternColor}});
/** Six approved species; variants/palettes/patterns follow the art manifest
 * of a game's farm pack, assets/animais/fazenda/manifest.json (version 1).
 * Art refs and products stay unset in the engine until a game links its
 * pack/items. */
export const DEFAULT_FARM_SPECIES:FarmSpecies[]=[
 {id:'galinha',name:'Galinha',posture:'bird',behavior:'peck',size:1,radius:.18,speed:.55,range:5,swims:false,
  art:{frameWidth:48,frameHeight:48,anchor:{x:24,y:42},fps:6},patterns:{A:'pintas',B:'carijó (faixas)'},variants:[
   v('branca','common','#EEE5D6'),v('preta','common','#35353B'),v('amarela','common','#EBC56B'),v('castanha','common','#A96540'),
   v('carijo','uncommon','#D9D5C9',null,'B','#48434A'),v('pintada','uncommon','#E7BD85',null,'A','#715642'),
   v('azul','rare','#6DA9D2'),v('dourada','rare','#E4AF39')]},
 {id:'pato',name:'Pato',posture:'bird',behavior:'swim',size:1,radius:.2,speed:.5,range:7,swims:true,
  art:{frameWidth:48,frameHeight:48,anchor:{x:24,y:42},fps:6},patterns:{A:'cabeça contrastante',B:'faixa no pescoço'},variants:[
   v('branco','common','#EEE9D9'),v('castanho','common','#AD805A'),v('cinza','common','#96949B'),
   v('cabeca_verde','uncommon','#B4A38B',null,'A','#547A57'),v('colar','uncommon','#A78C70',null,'B','#F4E8D0'),
   v('rosa','rare','#D88BAA'),v('dourado','rare','#E6BB48')]},
 {id:'ovelha',name:'Ovelha',posture:'quadruped',behavior:'graze',size:2,radius:.32,speed:.38,range:7,swims:false,
  art:{frameWidth:96,frameHeight:96,anchor:{x:48,y:82},fps:6},patterns:{A:'topete contrastante',B:'faixa inferior'},variants:[
   v('branca','common','#EEE7D7'),v('creme','common','#D9C197'),v('preta','common','#49454B'),
   v('cinzenta','uncommon','#A4A0A2'),v('bicolor','uncommon','#E8D9CA','#584D47','B','#9C7965'),
   v('lilas','rare','#C39BD9'),v('dourada','rare','#EBC36B')]},
 {id:'cabra',name:'Cabra',posture:'quadruped',behavior:'browse',size:2,radius:.3,speed:.5,range:8,swims:false,
  art:{frameWidth:96,frameHeight:96,anchor:{x:48,y:82},fps:6},patterns:{A:'mancha lateral',B:'faixa central'},variants:[
   v('branca','common','#E7DECF'),v('castanha','common','#AA805C'),v('cinza','common','#929299'),
   v('malhada','uncommon','#E8D8C8',null,'A','#815A42'),v('faixa','uncommon','#655C56',null,'B','#D8C5AE'),
   v('azul','rare','#7BAFC8'),v('prateada','rare','#CBD7E3')]},
 {id:'vaca',name:'Vaca',posture:'quadruped',behavior:'graze',size:2,radius:.42,speed:.32,range:8,swims:false,
  art:{frameWidth:96,frameHeight:96,anchor:{x:48,y:82},fps:6},patterns:{A:'manchas bovinas'},variants:[
   v('branca','common','#ECE4D6'),v('castanha','common','#A87452'),
   v('malhada_preta','common','#EDE6D7',null,'A','#414043'),
   v('malhada_castanha','uncommon','#E4D6BB',null,'A','#9A6443'),v('avermelhada','uncommon','#B87850'),
   v('rosa','rare','#D99AB0'),v('azulada','rare','#8AAFD4')]},
 {id:'cavalo',name:'Cavalo',posture:'quadruped',behavior:'trot',size:2,radius:.45,speed:.65,range:10,swims:false,
  art:{frameWidth:96,frameHeight:96,anchor:{x:48,y:82},fps:6},patterns:{A:'malhas',B:'listras'},variants:[
   v('castanho','common','#A7764F','#583B32'),v('preto','common','#44424B','#312E36'),v('branco','common','#EEE7D9','#C8C2B3'),
   v('malhado','uncommon','#E8DCCB','#79513D','A','#9C6745'),v('listrado','uncommon','#D3C5A8','#514B44','B','#69605A'),
   v('celeste','rare','#91B9DA','#5F83B1'),v('noite_dourada','rare','#373746','#D9B34B')]},
];
export const farmSpecies=(config?:FarmAnimalsConfig):FarmSpecies[]=>config?.species.length?config.species:DEFAULT_FARM_SPECIES;
export const farmChances=(config?:FarmAnimalsConfig)=>config?.chances??{common:75,uncommon:23,rare:2};
export function rollFarmIdentity(species:FarmSpecies,random:()=>number,chances=farmChances()){
  const r=random()*100,rarity=r<chances.common?'common':r<chances.common+chances.uncommon?'uncommon':'rare';
  const pool=species.variants.filter(x=>x.rarity===rarity);
  const list=pool.length?pool:species.variants.filter(x=>x.rarity==='common');
  const chosen=list[Math.min(list.length-1,Math.floor(random()*list.length))];
  return {variant:chosen.id,pattern:chosen.pattern,rarity:chosen.rarity};
}
export const farmPalette=(species:FarmSpecies,animal:Pick<FarmAnimal,'variant'>):FarmPalette=>
  (species.variants.find(x=>x.id===animal.variant)??species.variants[0]).colors;
const rgb=(c:string)=>[parseInt(c.slice(1,3),16),parseInt(c.slice(3,5),16),parseInt(c.slice(5,7),16)] as const;
/** Recolours by channel masks. Alpha 0 in a mask keeps the original pixel
 * (outline/eyes). Luminance becomes shading around mid-grey. Pattern channel
 * A=R / B=G applies only inside the body region, after region colours. */
export function recolorFarmPixels(pixels:Uint8ClampedArray,
  regions:Uint8ClampedArray|undefined,patterns:Uint8ClampedArray|undefined,
  palette:FarmPalette,pattern:'none'|'A'|'B'):Uint8ClampedArray{
  const out=new Uint8ClampedArray(pixels);
  for(let i=0;i+3<pixels.length;i+=4){
    if(pixels[i+3]===0)continue;
    const lum=(.2126*pixels[i]+.7152*pixels[i+1]+.0722*pixels[i+2])/255,shade=.55+lum*.9;
    const paint=(color:string|null,cover:number)=>{
      if(!color||cover<=0)return;const [r,g,b]=rgb(color);
      out[i]=out[i]*(1-cover)+Math.min(255,r*shade)*cover;
      out[i+1]=out[i+1]*(1-cover)+Math.min(255,g*shade)*cover;
      out[i+2]=out[i+2]*(1-cover)+Math.min(255,b*shade)*cover;};
    let inBody=false;
    if(regions&&regions[i+3]>0){
      const channels=[regions[i],regions[i+1],regions[i+2]],best=Math.max(...channels);
      if(best>24){const at=channels.indexOf(best),cover=(regions[i+3]/255)*(best/255);
        inBody=at===0;paint(at===0?palette.body:at===1?palette.secondary:palette.accent,cover);}
    }
    if(pattern!=='none'&&patterns&&patterns[i+3]>0&&(inBody||!regions)){
      const value=patterns[i+(pattern==='A'?0:1)];
      if(value>24)paint(palette.pattern,(patterns[i+3]/255)*(value/255));
    }
  }
  return out;
}
/** Atlas frame for direction/action at a moment (walk A/idle/B/idle). */
export function farmFrame(animal:Pick<FarmAnimal,'facing'|'action'|'seed'>,seconds:number,fps=6){
  const row={down:0,up:1,left:2,right:3}[animal.facing];
  const col=animal.action==='walk'?[1,0,2,0][Math.floor(seconds*fps+animal.seed)%4]
    :animal.action==='act'?3:animal.action==='rest'?4:0;
  return row*5+col;
}
