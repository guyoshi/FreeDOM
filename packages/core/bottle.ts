import {z} from 'zod';
/** A bottle that washes ashore now and then: a letter, or a map to a buried chest. */
const id=z.string().min(1).max(80),int=z.number().int();
export const bottlesSchema=z.strictObject({
  /** Days between one bottle and the next. Never more than one at a time, pending map included. */
  every:int.min(1).max(60),
  prop:z.string().regex(/^[^:]+:[^:]+$/),
  /** Ground it washes up on, as `tileset:material`. */ on:z.array(id).min(1).max(8),
  /** Percent of bottles that carry a map. The first one always does. */ mapChance:int.min(0).max(100),
  letters:z.array(z.strictObject({id,text:z.string().min(1).max(600),/** Recipe the letter teaches. */ recipe:id.optional()})).max(200),
  chest:z.strictObject({
    money:z.array(z.strictObject({currency:id,amount:int.min(1).max(1000000)})).max(4),
    /** One of these comes along. */ rare:z.array(id).max(30),
    /** Now and then, on top. */ exclusive:z.strictObject({item:id,chance:int.min(1).max(100)}).optional(),
    /** Ground it may be buried in. */ on:z.array(id).min(1).max(8),
    /** The first chest is no further than this from where the game starts. */ near:int.min(1).max(200)
  }),
  /** Now and then the note is from someone still at sea, who then comes on the next boat. One text per character. */
  newcomers:z.strictObject({chance:int.min(1).max(100),messages:z.record(id,z.string().min(1).max(600))}).optional(),
  /** The chest of a map bought in the shop; absent, the same as the others. */
  bought:z.strictObject({money:z.array(z.strictObject({currency:id,amount:int.min(1).max(1000000)})).max(4),
    /** `pick` different ones of these. */ rare:z.array(id).max(30),pick:int.min(1).max(5),
    exclusive:z.strictObject({item:id,chance:int.min(1).max(100)}).optional()}).optional()
});
export type Bottles=z.infer<typeof bottlesSchema>;
export type Spot={mapId:string;x:number;y:number};
export type BottleState={/** Day of the last arrival. */ day?:number;count:number;at?:Spot;map?:Spot&{/** Dug up and waiting for room. */ open?:boolean;/** From a map bought in the shop. */ bought?:boolean};read:string[]};
export type Prize={money:{currency:string;amount:number}[];items:Record<string,number>};
export type BottleNews={type:'arrived';first:boolean}|{type:'unearthed';prize:Prize};
export type Opened={type:'letter';text:string;recipe?:string}|{type:'map'};
export type Dug={type:'prize';prize:Prize}|{type:'full'};
export const noBottle=():BottleState=>({count:0,read:[]});
export const bottleDue=(rules:Bottles,state:BottleState,day:number)=>!state.at&&!state.map&&day-(state.day??0)>=rules.every;
/** The first unread letter, then round again. */
export const nextLetter=(rules:Bottles,state:BottleState)=>rules.letters.find(l=>!state.read.includes(l.id))??rules.letters[state.count%Math.max(1,rules.letters.length)];
const spot=z.strictObject({mapId:id,x:int.min(0),y:int.min(0)});
export const bottleStateSchema=z.strictObject({day:int.optional(),count:int.min(0),at:spot.optional(),
  map:spot.extend({open:z.boolean().optional(),bought:z.boolean().optional()}).optional(),read:z.array(id).max(500)});
