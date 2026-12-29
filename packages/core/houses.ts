/** Residents' houses: what can be chosen, what it costs and where things may go. Data and rules only, no DOM.
 * The rules live in Projects/island-demo/docs/CASAS.md. */
import * as z from 'zod';
import type {Point} from './model.ts';
/** Ground of a house on the map, and the cells its walls take (the row above is only roof). */
export const HOUSE_GROUND={w:6,h:5},HOUSE_BODY={x:1,y:0,w:4,h:3},HOUSE_SOLID={x:1,y:1,w:4,h:2};
/** Cells in front of the door, always free. */
export const HOUSE_PATH:Point[]=[{x:3,y:3},{x:3,y:4},{x:2,y:3},{x:2,y:4}];
/** Left edge of the door, centred on the walls, so it sits between two cells. */
export const DOOR_X=2.5;
export const COLORS=[['madeira','#c98d5a'],['creme','#f2dfb3'],['branco','#f7f5ef'],['vermelho','#d4604e'],['laranja','#e8964a'],['amarelo','#eec85a'],['verde','#7fae62'],['azul','#6f9fd0'],['roxo','#9a7cc0'],['cinza','#a9a6ad']] as const;
type Choice={id:string;name:string;/** Coins to unlock the model once, for every house. */price?:number;/** Material spent each time a house changes to it. */uses?:Use};
type Use={item:string;count:number};
export const CHOICES:Record<'wall'|'roof'|'door'|'window'|'yard',Choice[]>={
  wall:[{id:'madeira',name:'Madeira'},{id:'pedra',name:'Pedra'}],
  roof:[{id:'palha',name:'Palha'},{id:'madeira',name:'Madeira'}],
  door:[{id:'simples',name:'Simples'},{id:'arco',name:'Arco'}],
  window:[{id:'quadrada',name:'Quadrada'},{id:'redonda',name:'Redonda'}],
  yard:[{id:'terra',name:'Terra'},{id:'pedras',name:'Pedras'}]
};
export const FREE_COLORS=3;
export type Item={id:string;name:string;price?:number;w:number;h:number;place:'yard'|'floor'|'against'|'hang'|'rug';solid?:boolean};
export const ITEMS:Item[]=[
  {id:'vaso',name:'Vaso',w:1,h:1,place:'yard',solid:true},{id:'arbusto',name:'Arbusto',w:1,h:1,place:'yard',solid:true},
  {id:'banco',name:'Banco',w:1,h:1,place:'yard',solid:true},{id:'lanterna',name:'Lanterna',w:1,h:1,place:'yard',solid:true},
  {id:'correio',name:'Correio',w:1,h:1,place:'yard',solid:true},
  {id:'cama_simples',name:'Cama',w:1,h:2,place:'floor',solid:true},{id:'mesa_pequena',name:'Mesa',w:1,h:1,place:'floor',solid:true},
  {id:'cadeira',name:'Cadeira',w:1,h:1,place:'floor',solid:true},{id:'bau',name:'Baú',w:1,h:1,place:'floor',solid:true},
  {id:'fogao',name:'Fogão a lenha',w:1,h:1,place:'against',solid:true},{id:'armario',name:'Armário',w:2,h:1,place:'against',solid:true},
  {id:'quadro',name:'Quadro',w:1,h:1,place:'hang'},{id:'tapete',name:'Tapete',w:2,h:2,place:'rug'}
];
export const itemOf=(id:string)=>ITEMS.find(i=>i.id===id);
/** By level: things in the yard, things inside, and the room (row 0 of the grid is the back wall). */
export const LEVELS=[
  {yard:5,inside:8,w:6,h:4},
  {yard:8,inside:16,w:8,h:5},
  {yard:12,inside:24,w:10,h:5}
] as const;
const amount=z.number().int().min(0).max(1000000);
const useSchema=z.strictObject({item:z.string().min(1).max(80),count:z.number().int().min(1).max(100000)});
/** What a game charges for its houses (project.settings.houses). Whatever it leaves out is free. */
export const houseRulesSchema=z.strictObject({
  /** Coins, by 'door:arco' (a model, unlocked once) or 'item:vaso' (each one bought). */
  prices:z.record(z.string(),amount).optional(),
  /** Material spent on each change to a model, by 'wall:pedra'. */
  materials:z.record(z.string(),useSchema).optional(),
  /** Coins to unlock each colour beyond the free ones. */
  colorPrice:amount.optional(),
  /** Cost of going to level 2 and to level 3. */
  upgrades:z.array(z.strictObject({coins:amount,uses:useSchema.optional()})).max(2).optional(),
  /** House items a new game starts with. */
  stock:z.record(z.string(),z.number().int().min(0).max(1000)).optional()
});
export type HouseRules=z.infer<typeof houseRulesSchema>;
/** The engine's house models with the prices of one game. */
export function houseCatalog(rules:HouseRules={}){
  const priced=(part:string,list:Choice[])=>list.map(c=>({...c,price:rules.prices?.[part+':'+c.id]??0,uses:rules.materials?.[part+':'+c.id]}));
  return {
    choices:Object.fromEntries(Object.entries(CHOICES).map(([part,list])=>[part,priced(part,list)])) as Record<keyof typeof CHOICES,Choice[]>,
    items:ITEMS.map(i=>({...i,price:rules.prices?.['item:'+i.id]??0})),
    colorPrice:rules.colorPrice??0,
    /** What it takes to leave this level; nothing when it is the last one. */
    upgrade:(level:number):{coins:number;uses?:Use}|undefined=>level<LEVELS.length?rules.upgrades?.[level-1]??{coins:0}:undefined,
    stock:rules.stock??{}
  };
}
export type HouseCatalog=ReturnType<typeof houseCatalog>;
const spot=z.strictObject({item:z.string(),x:z.number().int().min(0).max(20),y:z.number().int().min(0).max(20)});
const houseSchema=z.strictObject({owner:z.string().optional(),level:z.number().int().min(1).max(3),
  wall:z.string(),roof:z.string(),door:z.string(),window:z.string(),yard:z.string(),
  wallColor:z.string(),roofColor:z.string(),doorColor:z.string(),windowColor:z.string(),
  decor:z.array(spot).max(40),furniture:z.array(spot).max(60)});
export const housesSchema=z.strictObject({unlocked:z.array(z.string()).max(200),stock:z.record(z.string(),z.number().int().min(0)),homes:z.record(z.string(),houseSchema)});
export type House=z.infer<typeof houseSchema>;
export type Houses=z.infer<typeof housesSchema>;
export const noHouses=(stock:Record<string,number>={}):Houses=>({unlocked:[],stock:{...stock},homes:{}});
export const newHouse=():House=>({level:1,wall:'madeira',roof:'palha',door:'simples',window:'quadrada',yard:'terra',wallColor:'madeira',roofColor:'amarelo',doorColor:'vermelho',windowColor:'creme',decor:[],furniture:[]});
/** Coins and materials of the game. */
export type Wallet={coins:()=>number;pay:(coins:number)=>void;material:(item:string)=>number;spend:(item:string,count:number)=>void};
export type HouseAction=
  |{type:'owner';owner:string}|{type:'choose';part:keyof typeof CHOICES;id:string}
  |{type:'color';part:'wallColor'|'roofColor'|'doorColor'|'windowColor';id:string}
  |{type:'buy';item:string}
  |{type:'place';item:string;x:number;y:number}|{type:'remove';inside:boolean;x:number;y:number}|{type:'upgrade'};
const cellsOf=(i:Item,x:number,y:number)=>Array.from({length:i.w*i.h},(_,n)=>({x:x+n%i.w,y:y+Math.floor(n/i.w)}));
const same=(a:Point,b:Point)=>a.x===b.x&&a.y===b.y;
export const doorInside=(level:number):Point=>({x:Math.floor(LEVELS[level-1].w/2),y:LEVELS[level-1].h});
/** Whether two things fight for the same place; rugs and hanging things only fight their own kind. */
const layer=(i:Item)=>i.place==='rug'?'rug':i.place==='hang'?'hang':'stand';
export function placeProblem(house:House,item:string,x:number,y:number):string{
  const it=itemOf(item);if(!it)return 'Item desconhecido.';
  const cells=cellsOf(it,x,y),yard=it.place==='yard',list=yard?house.decor:house.furniture,level=LEVELS[house.level-1];
  if(yard){
    if(cells.some(p=>p.x<0||p.y<0||p.x>=HOUSE_GROUND.w||p.y>=HOUSE_GROUND.h))return 'Fora do terreno.';
    const b=HOUSE_BODY;if(cells.some(p=>p.x>=b.x&&p.x<b.x+b.w&&p.y>=b.y&&p.y<b.y+b.h))return 'Aqui é a casa.';
    if(cells.some(p=>HOUSE_PATH.some(q=>same(p,q))))return 'A porta precisa ficar livre.';
  }else{
    if(it.place==='hang'){if(y!==0||x<0||x+it.w>level.w)return 'Só na parede.';}
    else{
      if(cells.some(p=>p.x<0||p.y<1||p.x>=level.w||p.y>level.h))return 'Fora do cômodo.';
      if(it.place==='against'&&y!==1)return 'Tem que encostar na parede.';
      const door=doorInside(house.level);if(it.solid&&cells.some(p=>same(p,door)))return 'A porta precisa ficar livre.';
    }
  }
  if(list.some(s=>{const o=itemOf(s.item);return !!o&&layer(o)===layer(it)&&cellsOf(o,s.x,s.y).some(q=>cells.some(p=>same(p,q)));}))return 'Já tem algo aqui.';
  if(list.length>=(yard?level.yard:level.inside))return yard?`Limite de enfeites (${level.yard}).`:`Limite de móveis (${level.inside}).`;
  return '';
}
export function buyHouseItem(houses:Houses,item:string,wallet:Pick<Wallet,'coins'|'pay'>,catalog:HouseCatalog=houseCatalog()){
  const it=catalog.items.find(i=>i.id===item);if(!it)throw Error('Item desconhecido.');
  if(wallet.coins()<it.price)throw Error(`Faltam ${it.price-wallet.coins()} moedas.`);
  if(it.price)wallet.pay(it.price);houses.stock[item]=(houses.stock[item]??0)+1;
}
/** Takes a house down: its things go back to the player and whoever lived there has none. */
export function dropHouse(houses:Houses,id:string){
  const house=houses.homes[id];if(!house)return;
  for(const s of [...house.decor,...house.furniture])houses.stock[s.item]=(houses.stock[s.item]??0)+1;
  delete houses.homes[id];
}
/** Applies one choice. Throws with the reason and changes nothing when it cannot be done. */
export function actHouse(houses:Houses,id:string,action:HouseAction,wallet:Wallet,catalog:HouseCatalog=houseCatalog()){
  const house=houses.homes[id]??newHouse();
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
    unlock(action.part+':'+c.id,c.price??0);if(c.uses)charge(0,c.uses);
    house[action.part]=c.id;
  }else if(action.type==='color'){
    const at=COLORS.findIndex(c=>c[0]===action.id);if(at<0)throw Error('Cor desconhecida.');
    unlock('color:'+action.id,at<FREE_COLORS||['amarelo','vermelho'].includes(action.id)?0:catalog.colorPrice);
    house[action.part]=action.id;
  }else if(action.type==='place'){
    const problem=placeProblem(house,action.item,action.x,action.y);if(problem)throw Error(problem);
    const it=itemOf(action.item)!;
    if(!houses.stock[it.id])throw Error('Compre na Loja primeiro.');
    houses.stock[it.id]--;
    (it.place==='yard'?house.decor:house.furniture).push({item:it.id,x:action.x,y:action.y});
  }else if(action.type==='buy'){
    buyHouseItem(houses,action.item,wallet,catalog);return;
  }else if(action.type==='remove'){
    const list=action.inside?house.furniture:house.decor;
    const found=list.map((s,i)=>({s,i})).filter(({s})=>cellsOf(itemOf(s.item)!,s.x,s.y).some(p=>same(p,action)))
      // The thing standing on a rug goes first.
      .sort((a,b)=>Number(itemOf(a.s.item)!.place==='rug')-Number(itemOf(b.s.item)!.place==='rug'))[0];
    if(!found)return;
    list.splice(found.i,1);houses.stock[found.s.item]=(houses.stock[found.s.item]??0)+1;
  }else{
    const next=catalog.upgrade(house.level);if(!next)throw Error('A casa já está no nível máximo.');
    charge(next.coins,next.uses);
    // The door and the back wall move with the room.
    house.level++;const door=doorInside(house.level);
    house.furniture=house.furniture.filter(s=>{const it=itemOf(s.item)!;const hit=it.solid&&cellsOf(it,s.x,s.y).some(p=>same(p,door));if(hit)houses.stock[s.item]=(houses.stock[s.item]??0)+1;return !hit;});
  }
  houses.homes[id]=house;
}
/** Yard cells a house closes, relative to its ground. */
export const solidDecor=(house:House|undefined):Point[]=>(house?.decor??[]).flatMap(s=>{const i=itemOf(s.item);return i?.solid?cellsOf(i,s.x,s.y):[];});
