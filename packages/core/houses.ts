/** Residents' houses: what can be chosen, what it costs and where things may go. Data and rules only, no DOM.
 * Each game documents its own house rules (docs/CASAS.md in that game's folder). */
import * as z from 'zod';
import type {Point} from './model.ts';
import {isHomeBin,binKey,homeBinContent} from './waste.ts';
/** Ground of a house on the map, and the cells its walls take (the row above is only roof). */
export const HOUSE_GROUND={w:6,h:5},HOUSE_BODY={x:1,y:0,w:4,h:3},HOUSE_SOLID={x:1,y:1,w:4,h:2};
/** Cells in front of the door, always free. */
export const HOUSE_PATH:Point[]=[{x:3,y:3},{x:3,y:4},{x:2,y:3},{x:2,y:4}];
/** Left edge of the door, centred on the walls, so it sits between two cells. */
export const DOOR_X=2.5;
export const COLORS=[['madeira','#c98d5a'],['creme','#f2dfb3'],['branco','#f7f5ef'],['vermelho','#d4604e'],['laranja','#e8964a'],['amarelo','#eec85a'],['verde','#7fae62'],['azul','#6f9fd0'],['roxo','#9a7cc0'],['cinza','#a9a6ad']] as const;
type Choice={id:string;name:string;/** Listed only once its art file exists. */needsArt?:boolean;/** Coins to unlock the model once, for every house. */price?:number;/** Material spent each time a house changes to it. */uses?:Use};
type Use={item:string;count:number};
export type HousePart='wall'|'roof'|'door'|'window'|'yard';
/** The basic models of the outside; each game adds its own in project.settings.houses.models. */
export const CHOICES:Record<HousePart,Choice[]>={
  wall:[{id:'madeira',name:'Madeira'},{id:'pedra',name:'Pedra'}],
  roof:[{id:'palha',name:'Palha'},{id:'madeira',name:'Madeira'}],
  door:[{id:'simples',name:'Simples'},{id:'arco',name:'Arco'}],
  window:[{id:'quadrada',name:'Quadrada'},{id:'redonda',name:'Redonda'}],
  yard:[{id:'terra',name:'Terra'},{id:'pedras',name:'Pedras'}]
};
/** Facade extras (art in media/art/casas/<id>.png), drawn over the wall when picked. */
export const EXTRAS=[{id:'chamine',name:'Chaminé'},{id:'toldo',name:'Toldo'},{id:'varandinha',name:'Varandinha'},{id:'lampiao_parede',name:'Lampião de parede'},{id:'guirlanda',name:'Guirlanda'}] as const;
export type ExtraId=typeof EXTRAS[number]['id'];
/** Art file of a model: parede_[id], telhado_[id], porta_[id], janela_[id] or chao_[id]. */
export const modelFile=(part:HousePart,id:string)=>({wall:'parede_',roof:'telhado_',door:'porta_',window:'janela_',yard:'chao_'})[part]+id;
/** Fireplaces of a home (the `lareira*` pieces of the catalog): they light themselves every night.
 *  Only the view reads this; no rule, comfort or economy changes with it. */
export const fireplaces=(house:House)=>house.furniture.filter(s=>/^lareira/.test(s.item));
/** Where the chimney mouth sits, in cells from the house origin: the `chamine` extra is drawn at
 *  122,2 (48x72) in the 192 px house art of 6x5 cells (32 px each). */
export const CHIMNEY_MOUTH={x:4.5625,y:.06};
export const FREE_COLORS=3;
export type Rarity='comum'|'medio'|'raro'|'lendario';
export type Item={id:string;name:string;price?:number;/** How often it is on the shop shelf; absent: comum. */ rarity?:Rarity;/** Always on the shelf once its milestone is reached, without the rarity rotation. */ always?:boolean;/** Not sold yet. */ locked?:boolean;/** Paid in this coin instead of the usual one. */ currency?:string;w:number;h:number;place:'yard'|'floor'|'against'|'hang'|'rug';solid?:boolean;
  /** Filters of the decorating screen. */ groups?:string[];/** Facings: 4 (front, right, back, left) or 2 (front, back). */ turns?:number;
  /** Listed only once its art file exists. */ needsArt?:boolean;
  /** Something to sleep on, and how it is: below 0 leaves one cross in the morning, above 0 glad. */ comfort?:number};
/** The basic things every game has; each game adds its own in project.settings.houses.items. */
export const ITEMS:Item[]=[
  {id:'vaso',name:'Vaso',w:1,h:1,place:'yard',solid:true},{id:'arbusto',name:'Arbusto',w:1,h:1,place:'yard',solid:true},
  {id:'banco',name:'Banco',w:1,h:1,place:'yard',solid:true},{id:'lanterna',name:'Lanterna',w:1,h:1,place:'yard',solid:true},
  {id:'correio',name:'Correio',w:1,h:1,place:'yard',solid:true},
  {id:'cama_simples',name:'Cama',comfort:150,w:1,h:2,place:'floor',solid:true,groups:['Quarto']},{id:'mesa_pequena',name:'Mesa',w:1,h:1,place:'floor',solid:true,groups:['Sala','Cozinha']},
  {id:'cadeira',name:'Cadeira',w:1,h:1,place:'floor',solid:true,groups:['Sala','Cozinha'],turns:4},{id:'bau',name:'Baú',w:1,h:1,place:'floor',solid:true,groups:['Quarto','Sala']},
  {id:'fogao',name:'Fogão a lenha',w:1,h:1,place:'against',solid:true,groups:['Cozinha']},{id:'armario',name:'Armário',w:2,h:1,place:'against',solid:true,groups:['Quarto','Cozinha']},
  {id:'quadro',name:'Quadro',w:1,h:1,place:'hang',groups:['Enfeites']},
  // Rugs are one cell each and join their neighbours of the same kind.
  {id:'tapete',name:'Tapete',w:1,h:1,place:'rug',groups:['Enfeites','Quarto','Sala']},
  {id:'vaso_sanitario',name:'Vaso sanitário',w:1,h:1,place:'floor',solid:true,groups:['Banheiro']},{id:'pia_banheiro',name:'Pia',w:1,h:1,place:'against',solid:true,groups:['Banheiro']},
  {id:'chuveiro',name:'Chuveiro',w:1,h:1,place:'against',solid:true,groups:['Banheiro']},{id:'banheira',name:'Banheira',w:2,h:1,place:'floor',solid:true,groups:['Banheiro']}
];
/** Wall papers and floors, painted cell by cell; the first of each is what a room starts with. These are
 * the basic ones: each game adds its own in project.settings.houses.paints. */
export type Paint={id:string;name:string;file:string;price?:number;/** Listed only once its art file exists. */ needsArt?:boolean};
/** Art file of a paint: parede_interna[_id] or piso_[id]. */
export const paintFile=(surface:'wall'|'floor',id:string)=>surface==='floor'?'piso_'+id:id==='liso'?'parede_interna':'parede_interna_'+id;
const paints=(surface:'wall'|'floor',ids:string[]):Paint[]=>ids.map(id=>({id,name:id.replaceAll('_',' '),file:paintFile(surface,id)}));
export const PAINTS={
  wall:paints('wall',['liso','tabuas','reboco_branco','tijolo','pedra','bambu','listras','floral','xadrez','verde','azulejo']),
  floor:paints('floor',['madeira','madeira_clara','madeira_escura','taco','pedra','ladrilho','terracota','xadrez','esteira','carpete','azulejo'])
};
export type Surface=keyof typeof PAINTS;
export const paintAt=(house:House,surface:Surface,x:number,y:number,room:RoomId)=>(surface==='wall'?house.walls:house.floors)?.[x+','+y]??(room==='bath'?'azulejo':PAINTS[surface][0].id);
export const itemOf=(id:string,items:readonly Item[]=ITEMS)=>items.find(i=>i.id===id);
const shelfRoll=(text:string)=>{let h=2166136261;for(let i=0;i<text.length;i++)h=Math.imul(h^text.charCodeAt(i),16777619);h^=h>>>13;h=Math.imul(h,0x5bd1e995);h^=h>>>15;return (h>>>0)/4294967296;};
/** Whether a house item is on the shop shelf on this day of the game: comum every day, medio on
 *  some days, raro one day a week (always the same for the same day and week), lendario never
 *  unless `always`. No rarity counts as comum. Deterministic from day, item and seed. */
export function houseOnSale(id:string,rarity:Rarity|undefined,always:boolean|undefined,day:number,seed='casa'):boolean{
  if(always)return true;
  if(!rarity||rarity==='comum')return true;
  if(rarity==='lendario')return false;
  if(rarity==='medio')return shelfRoll(`${seed}:m:${day}:${id}`)<.5;
  const week=Math.floor((Math.max(1,day)-1)/7),d0=1+week*7+Math.floor(shelfRoll(`${seed}:r:${week}:${id}`)*7);
  return day===d0;
}
/** The rooms of the biggest house, on one grid: each keeps its place at every level. `x`,`y` is its
 * first floor cell; the two rows above it are its back wall, so things hang low or high. */
export const ROOMS={
  main:{name:'Principal',x:5,y:8,w:6,h:4},bath:{name:'Banheiro',x:11,y:8,w:3,h:2},
  left:{name:'Esquerda',x:0,y:8,w:5,h:4},right:{name:'Direita',x:14,y:8,w:5,h:4},
  back:{name:'Fundos',x:5,y:2,w:9,h:4},backLeft:{name:'Fundos à esquerda',x:0,y:2,w:5,h:4},backRight:{name:'Fundos à direita',x:14,y:2,w:5,h:4}
} as const;
export type RoomId=keyof typeof ROOMS;
/** The rooms a new house has, then the one each level adds. To change how many levels there are or
 * the order the rooms open in, change only these two lists and the limits; a room must open next to
 * one already open (see PASSAGES). */
const FIRST:RoomId[]=['main','bath'],OPENS:RoomId[]=['left','right','back','backLeft','backRight'];
const YARD=[5,7,8,9,10,12],INSIDE=[12,18,24,30,36,42];
export const LEVELS=[FIRST,...OPENS].map((_,n)=>({rooms:[...FIRST,...OPENS.slice(0,n)] as RoomId[],yard:YARD[n],inside:INSIDE[n]}));
/** Openings between rooms: the two cells on each side stay free of solid furniture. */
export const PASSAGES:{rooms:[RoomId,RoomId];cells:[Point,Point]}[]=[
  {rooms:['main','bath'],cells:[{x:10,y:9},{x:11,y:9}]},
  {rooms:['left','main'],cells:[{x:4,y:10},{x:5,y:10}]},
  {rooms:['main','right'],cells:[{x:13,y:11},{x:14,y:11}]},
  {rooms:['back','main'],cells:[{x:8,y:5},{x:8,y:8}]},
  {rooms:['backLeft','back'],cells:[{x:4,y:4},{x:5,y:4}]},
  {rooms:['back','backRight'],cells:[{x:13,y:4},{x:14,y:4}]}
];
/** The floor cells of the back passage that cross the wall between the two rooms. */
export const THRESHOLD=[{x:8,y:6},{x:8,y:7}];
/** The cell just inside the front door. */
export const DOOR_IN:Point={x:8,y:11};
const amount=z.number().int().min(0).max(1000000);
const useSchema=z.strictObject({item:z.string().min(1).max(80),count:z.number().int().min(1).max(100000)});
/** A house item of the game: a new one, or a basic one (same id) with another name, size or price.
 * Its picture is media/art/casas/<id>.png; a new item is sold only once that file exists. */
const itemSchema=z.strictObject({id:z.string().regex(/^[a-z0-9_]+$/).max(80),name:z.string().min(1).max(80),
  w:z.number().int().min(1).max(4),h:z.number().int().min(1).max(4),place:z.enum(['yard','floor','against','hang','rug']),
  /** Filters of the decorating screen. */ groups:z.array(z.enum(['Quarto','Sala','Cozinha','Banheiro','Enfeites'])).max(5).optional(),
  /** Something to sleep on: below 0 leaves one cross in the morning, above 0 glad. */ comfort:z.number().int().min(-1000).max(1000).optional(),
  /** How often it is on the shop shelf; absent: comum. */
  rarity:z.enum(['comum','medio','raro','lendario']).optional(),always:z.boolean().optional(),
  price:amount.optional(),currency:z.string().regex(/^[a-z0-9_-]+$/).max(80).optional(),/** Drawn facings, for things that turn. */ turns:z.union([z.literal(2),z.literal(4)]).optional()});
/** A wall paper or floor of the game: a new one, or a basic one (same id) with another name or price.
 * Its picture is media/art/casas/parede_interna_<id>.png or piso_<id>.png; a new one is listed once that file exists. */
const paintList=z.array(z.strictObject({id:z.string().regex(/^[a-z0-9_]+$/).max(40),name:z.string().min(1).max(80),price:amount.optional()}))
  .max(500).refine(l=>new Set(l.map(p=>p.id)).size===l.length,'Textura da casa repetida.').optional();
/** An outside model of the game: a new one, or a basic one (same id) with another name or price.
 * Its picture is media/art/casas/<modelFile>.png, light grey for the parts that take a colour; a door also has
 * porta_<id>_animacao.png (closed, half open, open). A new one is listed once its file exists. */
const modelList=z.array(z.strictObject({id:z.string().regex(/^[a-z0-9_]+$/).max(40),name:z.string().min(1).max(80),price:amount.optional()}))
  .max(100).refine(l=>new Set(l.map(m=>m.id)).size===l.length,'Modelo da casa repetido.').optional();
/** What a game charges for its houses (project.settings.houses). Whatever it leaves out is free. */
export const houseRulesSchema=z.strictObject({
  /** The game's own furniture and yard things, besides the basic ones. */
  items:z.array(itemSchema).max(2000).refine(l=>new Set(l.map(i=>i.id)).size===l.length,'Item da casa repetido.').optional(),
  /** The game's own wall papers and floors, besides the basic ones. */
  paints:z.strictObject({wall:paintList,floor:paintList}).optional(),
  /** The game's own walls, roofs, doors, windows and entrance grounds, besides the basic ones. */
  models:z.strictObject({wall:modelList,roof:modelList,door:modelList,window:modelList,yard:modelList}).optional(),
  /** Coins, by 'door:arco' or 'paint:wall:tijolo' (unlocked once) or 'item:vaso' (each one bought). */
  prices:z.record(z.string(),amount).optional(),
  /** Material spent on each change to a model, by 'wall:pedra'. */
  materials:z.record(z.string(),useSchema).optional(),
  /** Coins to unlock each colour beyond the free ones. */
  colorPrice:amount.optional(),
  /** Cost of each level after the first, in order. `trust`: hearts of trust with the owner the player needs (1 to 5). */
  upgrades:z.array(z.strictObject({coins:amount,uses:useSchema.optional(),trust:z.number().int().min(1).max(5).optional()})).max(8).optional(),
  /** House items a new game starts with. */
  stock:z.record(z.string(),z.number().int().min(0).max(1000)).optional()
});
export type HouseRules=z.infer<typeof houseRulesSchema>;
/** The basic items with the game's own: the same id replaces the basic one. */
export function houseItems(rules:HouseRules={}):Item[]{
  const own=(rules.items??[]).map((i):Item=>({...i,...(i.place==='hang'||i.place==='rug'?{}:{solid:true}),...(itemOf(i.id)?{}:{needsArt:true})}));
  return [...ITEMS.map(i=>own.find(o=>o.id===i.id)??i),...own.filter(o=>!itemOf(o.id))];
}
/** The basic wall papers or floors with the game's own: the same id replaces the basic one. */
export function housePaints(surface:Surface,rules:HouseRules={}):Paint[]{
  const basic:Paint[]=PAINTS[surface],known=(id:string)=>basic.some(p=>p.id===id);
  const own=(rules.paints?.[surface]??[]).map((p):Paint=>({...p,file:paintFile(surface,p.id),...(known(p.id)?{}:{needsArt:true})}));
  return [...basic.map(p=>own.find(o=>o.id===p.id)??p),...own.filter(o=>!known(o.id))];
}
/** The basic models of one part with the game's own: the same id replaces the basic one. */
export function houseModels(part:HousePart,rules:HouseRules={}):Choice[]{
  const basic=CHOICES[part],known=(id:string)=>basic.some(c=>c.id===id);
  const own=(rules.models?.[part]??[]).map((m):Choice=>({...m,...(known(m.id)?{}:{needsArt:true})}));
  return [...basic.map(c=>own.find(o=>o.id===c.id)??c),...own.filter(o=>!known(o.id))];
}
/** The engine's house models with the items, paints and prices of one game. */
export function houseCatalog(rules:HouseRules={}){
  const priced=(part:string,list:Choice[])=>list.map(c=>({...c,price:rules.prices?.[part+':'+c.id]??c.price??0,uses:rules.materials?.[part+':'+c.id]}));
  const paints={wall:housePaints('wall',rules),floor:housePaints('floor',rules)};
  return {
    paints,
    choices:Object.fromEntries((Object.keys(CHOICES) as HousePart[]).map(part=>[part,priced(part,houseModels(part,rules))])) as Record<HousePart,Choice[]>,
    items:houseItems(rules).map(i=>({...i,price:rules.prices?.['item:'+i.id]??i.price??0})),
    colorPrice:rules.colorPrice??0,
    /** A wall paper or floor is bought once; painting with it is free. What rooms start with costs nothing. */
    paintPrice:(surface:Surface,id:string)=>id===PAINTS[surface][0].id||id==='azulejo'?0:rules.prices?.['paint:'+surface+':'+id]??paints[surface].find(p=>p.id===id)?.price??0,
    /** What it takes to leave this level; nothing when it is the last one. */
    upgrade:(level:number):{coins:number;uses?:Use;trust?:number}|undefined=>level<LEVELS.length?rules.upgrades?.[level-1]??{coins:0}:undefined,
    stock:rules.stock??{}
  };
}
export type HouseCatalog=ReturnType<typeof houseCatalog>;
const spot=z.strictObject({item:z.string(),x:z.number().int().min(0).max(20),y:z.number().int().min(0).max(20),dir:z.number().int().min(0).max(3).optional()});
const painted=z.record(z.string().regex(/^\d{1,2},\d{1,2}$/),z.string().max(40)).optional();
const houseSchema=z.strictObject({owner:z.string().optional(),level:z.number().int().min(1).max(LEVELS.length),
  /** Which floor plan the furniture cells are written for; absent in houses of the single-room plan. */
  plan:z.literal(2).optional(),/** Furniture that came with the house: it is not handed back on demolishing. */ kit:z.array(z.string()).max(20).optional(),
  wall:z.string(),roof:z.string(),door:z.string(),window:z.string(),yard:z.string(),
  wallColor:z.string(),roofColor:z.string(),doorColor:z.string(),windowColor:z.string(),
  decor:z.array(spot).max(40),furniture:z.array(spot).max(400),
  /** Fullness at the coordinate of each household bin. Older saves have none. */
  binWaste:z.record(z.string().regex(/^[0-9]+,[0-9]+$/),z.number().int().min(0).max(1000)).optional(),
  /** Facade extras picked (see EXTRAS): chaminé, toldo, varandinha, lampião de parede, guirlanda. */
  extras:z.array(z.string().regex(/^[a-z0-9_]+$/).max(30)).max(8).optional(),
  /** Cells painted differently from the room's start; `trim` draws a strip between two wall papers. */ walls:painted,floors:painted,trim:z.boolean().optional()});
export const housesSchema=z.strictObject({unlocked:z.array(z.string()).max(200),stock:z.record(z.string(),z.number().int().min(0)),homes:z.record(z.string(),houseSchema)});
export type House=z.infer<typeof houseSchema>;
export type Houses=z.infer<typeof housesSchema>;
export const noHouses=(stock:Record<string,number>={}):Houses=>({unlocked:[],stock:{...stock},homes:{}});
/** What every house comes with: ordinary furniture, free to move, swap or store. */
const BATH_KIT=[{item:'chuveiro',x:11,y:8},{item:'pia_banheiro',x:12,y:8},{item:'vaso_sanitario',x:13,y:8}];
const KIT=[...BATH_KIT,{item:'cama_simples',x:5,y:8},{item:'mesa_pequena',x:10,y:11}];
export const newHouse=():House=>({level:1,plan:2,kit:KIT.map(s=>s.item),wall:'madeira',roof:'palha',door:'simples',window:'quadrada',yard:'terra',wallColor:'madeira',roofColor:'amarelo',doorColor:'vermelho',windowColor:'creme',decor:[],furniture:KIT.map(s=>({...s}))});
/** Coins and materials of the game; `knows` tells whether the player ever got a material, `heart` the
 * hearts of trust with a resident (0 to 5). Games may leave them out. */
export type Wallet={coins:(currency?:string)=>number;pay:(coins:number,currency?:string)=>void;material:(item:string)=>number;spend:(item:string,count:number)=>void;knows?:(item:string)=>boolean;heart?:(resident:string)=>number};
export type HouseAction=
  |{type:'owner';owner:string}|{type:'choose';part:keyof typeof CHOICES;id:string}|{type:'extra';id:string}
  |{type:'color';part:'wallColor'|'roofColor'|'doorColor'|'windowColor';id:string}
  |{type:'buy';item:string}
  |{type:'place';item:string;x:number;y:number;dir?:number}|{type:'remove';inside:boolean;x:number;y:number}|{type:'upgrade'}
  /** Inside: `index` is the piece's place in house.furniture. */
  |{type:'move';index:number;x:number;y:number}|{type:'turn';index:number}|{type:'store';index:number}|{type:'emptyBin';index:number}
  /** `x`,`y` is the cell: a floor cell, or the wall row above a room. `all` paints the whole room. */
  |{type:'paint';surface:Surface;material:string;x:number;y:number;all?:boolean}|{type:'trim'}|{type:'buyPaint';surface:Surface;material:string};
const cellsOf=(i:Item,x:number,y:number)=>Array.from({length:i.w*i.h},(_,n)=>({x:x+n%i.w,y:y+Math.floor(n/i.w)}));
const same=(a:Point,b:Point)=>a.x===b.x&&a.y===b.y;
const inRoom=(r:RoomId,p:Point)=>{const a=ROOMS[r];return p.x>=a.x&&p.x<a.x+a.w&&p.y>=a.y&&p.y<a.y+a.h;};
/** The open room whose floor holds this cell. */
export const roomAt=(level:number,p:Point):RoomId|undefined=>LEVELS[level-1].rooms.find(r=>inRoom(r,p));
export const passagesOf=(level:number)=>PASSAGES.filter(p=>p.rooms.every(r=>LEVELS[level-1].rooms.includes(r)));
/** Cells solid furniture may not take: the front door and both sides of every opening. */
export const freeCells=(level:number):Point[]=>[DOOR_IN,...passagesOf(level).flatMap(p=>p.cells)];
/** The part of the grid the open rooms use, back wall rows included. */
export function houseBounds(level:number){
  const open=LEVELS[level-1].rooms.map(r=>ROOMS[r]);
  const x=Math.min(...open.map(r=>r.x)),y=Math.min(...open.map(r=>r.y))-2;
  return {x,y,w:Math.max(...open.map(r=>r.x+r.w))-x,h:Math.max(...open.map(r=>r.y+r.h))-y};
}
/** Whether two things fight for the same place; rugs and hanging things only fight their own kind. */
const layer=(i:Item)=>i.place==='rug'?'rug':i.place==='hang'?'hang':'stand';
export const isThreshold=(level:number,x:number,y:number)=>LEVELS[level-1].rooms.includes('back')&&THRESHOLD.some(p=>p.x===x&&p.y===y);
/** The room whose back wall has this cell: the two rows above its floor. */
export function wallRoom(level:number,x:number,y:number):RoomId|undefined{
  if(isThreshold(level,x,y))return undefined;
  return LEVELS[level-1].rooms.find(r=>{const a=ROOMS[r];return x>=a.x&&x<a.x+a.w&&(y===a.y-1||y===a.y-2);});
}
/** The piece inside on this cell; what stands on a rug comes before the rug. */
export function furnitureAt(house:House,x:number,y:number,items:readonly Item[]=ITEMS):number{
  let found=-1;
  house.furniture.forEach((s,i)=>{const it=itemOf(s.item,items);if(it&&cellsOf(it,s.x,s.y).some(p=>p.x===x&&p.y===y)&&(found<0||it.place!=='rug'))found=i;});
  return found;
}
/** `skip` is the furniture being moved, which does not get in its own way. */
export function placeProblem(house:House,item:string,x:number,y:number,skip=-1,items:readonly Item[]=ITEMS):string{
  const it=itemOf(item,items);if(!it)return 'Item desconhecido.';
  const cells=cellsOf(it,x,y),yard=it.place==='yard',list=yard?house.decor:house.furniture,level=LEVELS[house.level-1];
  if(yard){
    if(cells.some(p=>p.x<0||p.y<0||p.x>=HOUSE_GROUND.w||p.y>=HOUSE_GROUND.h))return 'Fora do terreno.';
    const b=HOUSE_BODY;if(cells.some(p=>p.x>=b.x&&p.x<b.x+b.w&&p.y>=b.y&&p.y<b.y+b.h))return 'Aqui é a casa.';
    if(cells.some(p=>HOUSE_PATH.some(q=>same(p,q))))return 'A porta precisa ficar livre.';
  }else{
    if(it.place==='hang'){
      // The wall row is just above a room; its cells count for the room below.
      const room=wallRoom(house.level,x,y);
      if(!room||cells.some(p=>wallRoom(house.level,p.x,p.y)!==room))return 'Só na parede.';
    }else{
      const room=roomAt(house.level,{x,y});
      if(!room||cells.some(p=>!inRoom(room,p)))return 'Fora do cômodo.';
      if(it.place==='against'&&y!==ROOMS[room].y)return 'Tem que encostar na parede.';
      const free=freeCells(house.level);if(it.solid&&cells.some(p=>free.some(q=>same(p,q))))return 'A passagem precisa ficar livre.';
    }
  }
  if(list.some((s,i)=>{if(!yard&&i===skip)return false;const o=itemOf(s.item,items);return !!o&&layer(o)===layer(it)&&cellsOf(o,s.x,s.y).some(q=>cells.some(p=>same(p,q)));}))return 'Já tem algo aqui.';
  // Rugs do not count towards the furniture limit.
  if(skip<0&&it.place!=='rug'&&(yard?list.length:list.filter(s=>itemOf(s.item,items)?.place!=='rug').length)>=(yard?level.yard:level.inside))return yard?`Limite de enfeites (${level.yard}).`:`Limite de móveis (${level.inside}).`;
  return '';
}
export function buyHouseItem(houses:Houses,item:string,wallet:Pick<Wallet,'coins'|'pay'>,catalog:HouseCatalog=houseCatalog()){
  const it=catalog.items.find(i=>i.id===item);if(!it)throw Error('Item desconhecido.');
  const have=wallet.coins(it.currency);
  if(have<it.price)throw Error(`Faltam ${it.price-have} ${it.currency==='shells'?'conchas':'moedas'}.`);
  if(it.price)wallet.pay(it.price,it.currency);houses.stock[item]=(houses.stock[item]??0)+1;
}
/** Takes a house down: its things go back to the player and whoever lived there has none. */
export function dropHouse(houses:Houses,id:string){
  const house=houses.homes[id];if(!house)return;
  if(house.furniture.some(s=>isHomeBin(s.item)&&homeBinContent(house,s.x,s.y)>0))throw Error('Esvazie as lixeiras antes de demolir a casa.');
  for(const s of [...house.decor,...house.furniture])houses.stock[s.item]=(houses.stock[s.item]??0)+1;
  // What came with the house leaves with it, wherever it is now.
  for(const item of house.kit??[])if(houses.stock[item])houses.stock[item]--;
  delete houses.homes[id];
}
/** Level of a house of the single-room plan in the room-by-room plan: it gets as much or more space. */
const OLD_LEVEL=[1,3,6];
/** Reads saved houses, moving those of the single-room plan to the fixed floor plan. Their room
 * becomes the main one; furniture that no longer has a place goes back to the player. */
export function readHouses(saved:unknown,items:readonly Item[]=ITEMS):Houses{
  const houses=housesSchema.parse(structuredClone(saved));let rugs=false;
  for(const house of Object.values(houses.homes)){
    if(house.plan)continue;
    // Rugs were 2x2 pieces and are now single cells.
    if(!rugs){rugs=true;if(houses.stock.tapete)houses.stock.tapete*=4;}
    const old=house.furniture,main=ROOMS.main;
    house.plan=2;house.level=Math.min(OLD_LEVEL[house.level-1]??house.level,LEVELS.length);house.furniture=[];house.kit=BATH_KIT.map(s=>s.item);
    // The old grid had the wall in row 0; cells past the first room size have no counterpart.
    for(const s of old.flatMap(s=>s.item==='tapete'?[0,1,2,3].map(n=>({item:s.item,x:s.x+n%2,y:s.y+(n>>1)})):[s])){
      const x=s.x+main.x,y=s.y+main.y-1,it=itemOf(s.item,items);
      if(it&&s.x+it.w<=main.w&&s.y+it.h<=main.h+1&&!placeProblem(house,s.item,x,y,-1,items))house.furniture.push({item:s.item,x,y});
      else houses.stock[s.item]=(houses.stock[s.item]??0)+1;
    }
    house.furniture.push(...BATH_KIT.map(s=>({...s})));
  }
  return houses;
}
/** Applies one choice. Throws with the reason and changes nothing when it cannot be done. */
export function actHouse(houses:Houses,id:string,action:HouseAction,wallet:Wallet,catalog:HouseCatalog=houseCatalog()){
  const house=houses.homes[id]??newHouse(),items=catalog.items;
  const charge=(coins:number,uses?:{item:string;count:number})=>{
    if(wallet.coins()<coins)throw Error(`Faltam ${coins-wallet.coins()} moedas.`);
    if(uses&&wallet.material(uses.item)<uses.count)throw Error(`Faltam ${uses.count-wallet.material(uses.item)} de ${uses.item}.`);
    if(coins)wallet.pay(coins);if(uses)wallet.spend(uses.item,uses.count);
  };
  const unlock=(key:string,price:number)=>{if(price&&!houses.unlocked.includes(key)){charge(price);houses.unlocked.push(key);}};
  if(action.type==='owner'){
    // An occupied house keeps its resident; moving into an empty one leaves the old house free.
    if(house.owner)throw Error('Esta casa já tem morador.');
    if(!action.owner)throw Error('Escolha um morador.');
    for(const other of Object.values(houses.homes))if(other.owner===action.owner)delete other.owner;
    house.owner=action.owner;
  }else if(action.type==='choose'){
    const c=catalog.choices[action.part].find(c=>c.id===action.id);if(!c)throw Error('Opção desconhecida.');
    if(house[action.part]===c.id)return;
    // A model made of a material only shows up once the player has got that material for the first time.
    if(c.uses&&wallet.knows&&!wallet.knows(c.uses.item))throw Error('Ainda não conseguiu '+c.uses.item+'.');
    unlock(action.part+':'+c.id,c.price??0);if(c.uses)charge(0,c.uses);
    house[action.part]=c.id;
  }else if(action.type==='extra'){
    const e=EXTRAS.find(x=>x.id===action.id);if(!e)throw Error('Opção desconhecida.');
    const list=house.extras??[];
    house.extras=list.includes(e.id)?list.filter(x=>x!==e.id):[...list,e.id];
  }else if(action.type==='color'){
    const at=COLORS.findIndex(c=>c[0]===action.id);if(at<0)throw Error('Cor desconhecida.');
    unlock('color:'+action.id,at<FREE_COLORS||['amarelo','vermelho'].includes(action.id)?0:catalog.colorPrice);
    house[action.part]=action.id;
  }else if(action.type==='place'){
    const problem=placeProblem(house,action.item,action.x,action.y,-1,items);if(problem)throw Error(problem);
    const it=itemOf(action.item,items)!;
    if(!houses.stock[it.id])throw Error('Compre na Loja primeiro.');
    houses.stock[it.id]--;
    (it.place==='yard'?house.decor:house.furniture).push({item:it.id,x:action.x,y:action.y,...(action.dir&&it.turns?{dir:action.dir}:{})});
  }else if(action.type==='move'){
    const s=house.furniture[action.index];if(!s)return;
    if(isHomeBin(s.item)&&homeBinContent(house,s.x,s.y)>0)throw Error('Retire o saco de lixo antes de mover a lixeira.');
    const problem=placeProblem(house,s.item,action.x,action.y,action.index,items);if(problem)throw Error(problem);
    s.x=action.x;s.y=action.y;
  }else if(action.type==='turn'){
    const s=house.furniture[action.index],turns=s&&itemOf(s.item,items)?.turns;if(!turns)return;
    const dir=((s.dir??0)+4/turns)%4;if(dir)s.dir=dir;else delete s.dir;
  }else if(action.type==='store'){
    const s=house.furniture[action.index];if(!s)return;
    if(isHomeBin(s.item)&&homeBinContent(house,s.x,s.y)>0)throw Error('Retire o saco antes de guardar a lixeira.');
    house.furniture.splice(action.index,1);
    houses.stock[s.item]=(houses.stock[s.item]??0)+1;
  }else if(action.type==='emptyBin'){
    // The game hands the sealed bag to the player. Never destroy its contents here.
    return;
  }else if(action.type==='paint'){
    const {surface,x,y}=action;
    if(!catalog.paints[surface].some(p=>p.id===action.material))throw Error('Opção desconhecida.');
    if(catalog.paintPrice(surface,action.material)&&!houses.unlocked.includes('paint:'+surface+':'+action.material))throw Error('Compre a textura primeiro.');
    const room=surface==='wall'?wallRoom(house.level,x,y):roomAt(house.level,{x,y});
    if(!room)throw Error(surface==='wall'?'Clique numa parede.':'Clique no chão.');
    // A wall is painted a whole column at a time, kept at its lower row.
    const r=ROOMS[room],cells=action.all?Array.from({length:r.w*(surface==='wall'?1:r.h)},(_,n)=>({x:r.x+n%r.w,y:surface==='wall'?r.y-1:r.y+Math.floor(n/r.w)})):[{x,y:surface==='wall'?r.y-1:y}];
    const map={...(surface==='wall'?house.walls:house.floors)};
    for(const c of cells)if(surface!=='wall'||wallRoom(house.level,c.x,c.y))map[c.x+','+c.y]=action.material;
    if(surface==='wall')house.walls=map;else house.floors=map;
  }else if(action.type==='buyPaint'){
    if(!catalog.paints[action.surface].some(p=>p.id===action.material))throw Error('Opção desconhecida.');
    unlock('paint:'+action.surface+':'+action.material,catalog.paintPrice(action.surface,action.material));
  }else if(action.type==='trim'){
    if(house.trim===false)delete house.trim;else house.trim=false;
  }else if(action.type==='buy'){
    buyHouseItem(houses,action.item,wallet,catalog);return;
  }else if(action.type==='remove'){
    const list=action.inside?house.furniture:house.decor;
    const found=list.map((s,i)=>({s,i})).filter(({s})=>{const it=itemOf(s.item,items);return !!it&&cellsOf(it,s.x,s.y).some(p=>same(p,action));})
      // The thing standing on a rug goes first.
      .sort((a,b)=>Number(itemOf(a.s.item,items)!.place==='rug')-Number(itemOf(b.s.item,items)!.place==='rug'))[0];
    if(!found)return;
    if(isHomeBin(found.s.item)&&homeBinContent(house,found.s.x,found.s.y)>0)throw Error('Retire o saco antes de remover a lixeira.');
    list.splice(found.i,1);houses.stock[found.s.item]=(houses.stock[found.s.item]??0)+1;
  }else{
    const next=catalog.upgrade(house.level);if(!next)throw Error('A casa já está no nível máximo.');
    // A better house asks for the resident's trust as well.
    if(next.trust){
      if(!house.owner)throw Error('A casa precisa de um morador para melhorar.');
      const hearts=wallet.heart?.(house.owner)??0;
      if(hearts<next.trust)throw Error(`Falta amizade: ${hearts} de ${next.trust} corações.`);
    }
    // Check the bin before charging; a refused upgrade must not take money or resources.
    const free=freeCells(house.level+1);
    if(house.furniture.some(s=>isHomeBin(s.item)&&homeBinContent(house,s.x,s.y)>0&&free.some(p=>same(p,s))))throw Error('Esvazie a lixeira antes de melhorar a casa.');
    charge(next.coins,next.uses);
    house.level++;
    house.furniture=house.furniture.filter(s=>{const it=itemOf(s.item,items);if(!it)return true;const hit=it.solid&&cellsOf(it,s.x,s.y).some(p=>free.some(q=>same(p,q)))||it.place==='hang'&&cellsOf(it,s.x,s.y).some(p=>isThreshold(house.level,p.x,p.y));if(hit)houses.stock[s.item]=(houses.stock[s.item]??0)+1;return !hit;});
  }
  houses.homes[id]=house;
}
/** Yard cells a house closes, relative to its ground. */
export const solidDecor=(house:House|undefined,items:readonly Item[]=ITEMS):Point[]=>(house?.decor??[]).flatMap(s=>{const i=itemOf(s.item,items);return i?.solid?cellsOf(i,s.x,s.y):[];});
