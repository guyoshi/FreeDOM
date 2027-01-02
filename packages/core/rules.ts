/** Data contract for simulation rules. The engine has no game-specific attributes, items or jobs. */
import * as z from 'zod';
import {potSchema} from './pot.ts';
const id=z.string().regex(/^[a-z][a-z0-9_-]*$/),int=z.number().int();
const unique=<T extends {id:string}>(list:T[])=>new Set(list.map(x=>x.id)).size===list.length;
const stack=z.strictObject({item:id,count:int.min(1).max(9999)});
/** One line of a catch table. Without conditions it bites anywhere, at any time. */
const speciesSchema=z.strictObject({item:id,weight:int.min(1).max(10000),
  /** Junk catch, like an old boot or a tyre: a better tool's `trash` percent makes it lighter. */
  junk:z.literal(true).optional(),
  /** Ground materials (`pack:material`) of the water it lives in. */ in:z.array(z.string().regex(/^[\w-]+:[\w-]+$/)).min(1).max(16).optional(),
  /** Hours of the day it bites, [from, to); may cross midnight. */ hours:z.tuple([z.number().min(0).max(24),z.number().min(0).max(24)]).optional(),
  /** Named waters (`rules.waters`) it lives in. */ areas:z.array(id).min(1).max(32).optional(),
  /** Months of the project's calendar it shows up, from 1. */ months:z.array(int.min(1).max(24)).min(1).max(24).optional(),
  /** Skies it bites under. */ weather:z.array(z.enum(['clear','rain','storm'])).min(1).max(3).optional(),
  /** Only bites while the water is in its rare state (`waters[].rare`). */ rare:z.literal(true).optional()});
/** The rare state of a stretch of water: for a few hours now and then it changes look and, with it, what bites. */
const waterRareSchema=z.strictObject({
  /** Short name shown to the player when the water turns (never spoils what lives in it). */ name:z.string().min(1).max(60),
  /** Percent of the stretches of `hours` in which it turns (100: every one). */ chance:z.number().min(0).max(100),
  /** Hours each stretch lasts, from the start of the day (default 1). */ hours:z.number().min(1).max(24).optional(),
  /** Colour the water takes while rare, e.g. '#ffd15c'. */ tint:z.string().regex(/^#[0-9a-f]{6}$/i).optional(),
  /** First casts of each rare stretch that bring up the rare catch, guaranteed. */ guarantee:int.min(1).max(20).optional(),
  /** After the guarantee, each further cast weighs this percent of the one before (100: never rarer). */ decay:int.min(1).max(100).optional()});
/** A stretch of water with a name, so a fish may live in one lake and not in the other. */
const watersSchema=z.strictObject({id,name:z.string().min(1).max(40),/** Map it is on. */ map:id,
  /** Only cells of these ground materials; absent, any water inside the rectangle. */ in:z.array(z.string().regex(/^[\w-]+:[\w-]+$/)).min(1).max(16).optional(),
  /** A rare state of this water, if it has one. */ rare:waterRareSchema.optional(),
  x:int.min(0),y:int.min(0),w:int.min(1),h:int.min(1)});
export const interactionSchema=z.strictObject({
  id,label:z.string().min(1),work:int.min(1).max(10000),skill:id.optional(),
  /** Lowest step of the tool that does this work: 1 is the basic tool of `rules.tools`, 2 the first of `toolLevels`, and so on. */
  toolFrom:int.min(1).max(8).optional(),
  requires:z.array(stack).max(20).default([]),gives:z.array(stack).max(20).default([]),
  /** Keep rewards on the worker instead of depositing automatically in shared stock. */
  givesTo:z.enum(['agent','warehouse']).optional(),
  /** What may also turn up now and then: each one is rolled on its own, in percent. Skipped when the bag is full. */
  finds:z.array(z.strictObject({item:id,count:int.min(1).max(999),chance:int.min(1).max(100)})).max(12).optional(),
  /** Mends every worn tool in the worker's bag at once; the price comes from `rules.wear`. */
  repairs:z.literal(true).optional(),
  effects:z.array(z.strictObject({attribute:id,delta:int})).max(20).default([]),
  cooldown:int.min(0).max(100000).default(0),
  /** The object is used up and leaves the map. */
  removes:z.boolean().optional(),
  /** Replace the consumed scenery with another prop; optionally continue work on it. */
  replacement:z.strictObject({pack:id,prop:id,followUp:id.optional(),delayTicks:int.min(0).max(100).default(0),animation:z.enum(['fall']).optional()}).optional(),
  /** Character states changed on completion; an empty value clears the state. */
  sets:z.record(id,z.string().max(60)).optional(),
  /** Shown in the recipe book; ingredients come only from the cook's own bag. */
  recipe:z.boolean().optional(),
  /** Percent chance of failing at skill level 0 (7 less per level); `burnt` is what comes out then. */
  burn:int.min(0).max(100).optional(),burnt:id.optional(),
  /** Effect run on the character each time the action completes (fixed or project effect). */
  effectId:id.optional(),
  /** Collect only ripe slots of a renewable prop, rather than a fixed reward. */
  fruitHarvest:z.literal(true).optional(),
  /** Optional reusable work animation: a handheld sprite and falling particles. */
  workVisual:z.strictObject({motion:z.enum(['strike','pour','stir']).optional(),/** Where the hand holds the picture, as shares of its width and height. */grip:z.tuple([z.number().min(0).max(1),z.number().min(0).max(1)]).optional(),reaction:z.enum(['shake']).optional(),image:z.string().startsWith('data:image/png;base64,').max(200000).optional(),particles:z.string().startsWith('data:image/png;base64,').max(200000).optional()}).optional()
});
export const rulesSchema=z.strictObject({
  schemaVersion:z.literal(1),
  attributes:z.array(z.strictObject({id,max:int.min(1).max(100000),initial:int.min(0),perTick:int.min(-1000).max(1000)})).max(50).refine(unique,'Duplicate attribute'),
  objectTypes:z.array(z.strictObject({id,label:z.string().min(1),interactions:z.array(interactionSchema).max(40).refine(unique,'Duplicate interaction')})).max(500).refine(unique,'Duplicate object type'),
  /** Places in the recipe book; those without a known recipe show as "?". */
  recipeSlots:int.min(1).max(200).optional(),
  /** Cooking by choosing ingredients: recipes, stand-ins and what a mix that is no recipe turns into. */
  pot:potSchema.optional(),
  /** Item a character must carry in its own bag to do an interaction (by interaction id; fishing is "pescar"). */
  tools:z.record(id,id).optional(),
  /** Higher steps of a tool by work, rising above the basic one in `tools`: the item, how fast it works, how many uses it lasts and what mending it asks for. Absent values come from `rules.wear`. */
  toolLevels:z.record(id,z.array(z.strictObject({item:id,speed:int.min(1).max(500).optional(),uses:int.min(1).max(100000).optional(),repair:stack.extend({coins:int.min(0).max(100000).optional()}).optional(),
    /** Gift of the step: percent on the chance of each extra find of the work (100 leaves it as it is). */
    finds:int.min(100).max(400).optional(),
    /** Gift of the step: how many waterings one watering counts for (1 is one). */
    waters:int.min(1).max(4).optional(),
    /** Gift of the step: percent on the weight of junk catches, like old boots and tyres (100 leaves it as it is). */
    trash:int.min(0).max(100).optional(),
    /** Gift of the step: percent on the weight of rare and legendary catches (125 is a quarter more). */
    rare:int.min(100).max(400).optional(),
    /** Gift of the step: how many cells or plants of the same task one job covers at once, side by side (2 is a pair). */
    spread:int.min(1).max(16).optional(),
    /** Gift of the step: now and then a gem of this list turns up on any work; one is picked by the roll. */
    gems:z.strictObject({chance:int.min(1).max(100),items:z.array(id).min(1).max(8)}).optional(),
    /** Gift of the step: these come along on every completed job, besides what the work itself gives. */
    bonus:z.array(stack).max(4).optional(),
    /** Gift of the step: percent chance that a catch comes doubled; a legendary one never doubles. */
    double:int.min(1).max(100).optional(),
    /** Gift of the step: the soil this tool prepares is already fertilized. */
    enriches:z.literal(true).optional(),
    /** Gift of the step: fells without leaving a stump, and the stump's own wood comes along. */
    noStump:z.literal(true).optional(),
    /** The tool never wears out and is never mended. */
    everlasting:z.literal(true).optional()})).min(1).max(8)).optional(),
  /** Tools wear out slowly and never break: after `uses` jobs the work goes at `pace` percent until mended for `repair` each. */
  wear:z.strictObject({uses:int.min(1).max(100000),pace:int.min(10).max(100),repair:stack.extend({coins:int.min(0).max(100000).optional()})}).optional(),
  /** Weighted species per cast; absent retains the original generic catch. */
  fishing:z.array(speciesSchema).min(1).max(200).optional(),
  /** Named waters of the maps. Where two overlap, the first of the list counts. A map may be named before it exists. */
  waters:z.array(watersSchema).min(1).max(64).refine(unique,'Duplicate waters').optional(),
  /** Places marked on the water where a cast never comes up empty, with its own catch table. */
  /** Better bait: the next catch is of the first of these rarities that bites there. Used up by the catch. */ lure:z.strictObject({item:id,rarities:z.array(z.string().min(1).max(40)).min(1).max(8)}).optional(),
  bait:z.strictObject({item:id,/** Catches that a baited hook gets a second try at. */ common:z.array(id).min(1).max(32)}).optional(),
  fishingSpots:z.strictObject({count:int.min(1).max(64),species:z.array(speciesSchema).min(1).max(200),
    /** Rare shoals: for some hours, a few of today's places where a fish of these rarities may bite have it bite `boost` times as often. */
    shoals:z.strictObject({min:int.min(0).max(16),max:int.min(1).max(16),hours:int.min(1).max(24),boost:int.min(1).max(50),/** How many stretches in a hundred have a shoal; absent, all. */ chance:int.min(0).max(100).optional(),rarities:z.array(z.string().min(1).max(40)).min(1).max(8)}).refine(s=>s.min<=s.max,'min above max').optional(),
    /** Rarities that may still get away at a marked place, by the fishing level of who fishes; the others never do there. */ escapes:z.array(z.string().min(1).max(40)).min(1).max(8).optional()}).optional(),
  /** Food transferred to the bag is available for autonomous consumption unless manually reserved. */
  freeBagFood:z.boolean().optional(),
  /** Turns on hunger, tiredness, mood and trust: which attributes they are, where to rest and what can be eaten. */
  needs:z.strictObject({energy:id,food:id,rest:z.strictObject({objectType:id,interaction:id,
      /** How each thing on the map is to sleep on, by object type: below 0 leaves one cross in the morning, above 0 glad. Only these are slept on. */
      beds:z.record(id,int.min(-1000).max(1000)).optional()}),
    /** How fast each character gets hungry and tired, in percent of normal (by entity id). */
    traits:z.record(z.string(),z.strictObject({energy:int.min(10).max(400).optional(),food:int.min(10).max(400).optional()})).optional(),
    /** How tiring each kind of work is (by interaction id, plus 'pescar' and 'construir'): 1 is light. It also makes hungrier. */
    effort:z.record(z.string(),z.number().min(.25).max(20)).optional()}).optional(),
  autonomy:z.array(z.strictObject({attribute:id,below:int,objectType:id,interaction:id,priority:int.min(0).max(100)})).max(100)
}).superRefine((r,ctx)=>{
  const attributes=new Set(r.attributes.map(a=>a.id));
  const fail=(message:string)=>ctx.addIssue({code:'custom',message});
  for(const a of r.attributes)if(a.initial>a.max)fail('Initial above max: '+a.id);
  for(const t of r.objectTypes)for(const i of t.interactions){
    for(const e of i.effects)if(!attributes.has(e.attribute))fail('Unknown attribute: '+e.attribute);
    if(i.replacement&&(!i.removes||!t.id.startsWith('tag-')))fail('Replacement requires a consumed tagged prop: '+t.id+'.'+i.id);
  }
  const waters=new Set((r.waters??[]).map(w=>w.id));
  for(const s of [...r.fishing??[],...r.fishingSpots?.species??[]])for(const a of s.areas??[])if(!waters.has(a))fail(`Unknown waters: ${a} (${s.item})`);
  for(const s of Object.keys(r.pot?.stations??{}))if(!r.objectTypes.some(t=>t.id===s)&&s!=='tag-casa-cozinha')fail('Unknown pot station: '+s);
  if(r.needs){
    for(const a of [r.needs.energy,r.needs.food])if(!attributes.has(a))fail('Unknown attribute: '+a);
    const rest=r.needs.rest;
    // The built-in bench type is only added when the game starts (tags.ts).
    const spot=r.objectTypes.find(t=>t.id===rest.objectType);
    if(spot?!spot.interactions.some(i=>i.id===rest.interaction):rest.objectType!=='tag-banco')fail(`Unknown interaction: ${rest.objectType}.${rest.interaction}`);
  }
  for(const a of r.autonomy){
    if(!attributes.has(a.attribute))fail('Unknown attribute: '+a.attribute);
    if(!r.objectTypes.find(t=>t.id===a.objectType)?.interactions.some(i=>i.id===a.interaction))fail(`Unknown interaction: ${a.objectType}.${a.interaction}`);
  }
});
export type Rules=z.infer<typeof rulesSchema>;
/** One step of a tool: the item, plus how fast it works, how many uses it lasts, what mending it asks for and its gift (extra finds, waterings, less junk); absent values come from `rules.wear`. */
export type ToolStep={item:string;speed?:number;uses?:number;repair?:{item:string;count:number;coins?:number};finds?:number;waters?:number;trash?:number;rare?:number;spread?:number;noStump?:true;everlasting?:true;gems?:{chance:number;items:string[]};bonus?:{item:string;count:number}[];double?:number;enriches?:true};
/** Chance of an extra find with the step's gift: the plain chance raised by `finds` percent, never above all. */
export const findChance=(chance:number,step?:ToolStep)=>Math.min(100,chance*(step?.finds??100)/100);
/** All steps of a work's tool, from the basic one (in `tools`) up; without extra levels it is just the basic tool. */
export const toolSteps=(rules:Rules,interaction:string):ToolStep[]=>{
  const basic=rules.tools?.[interaction],extra=rules.toolLevels?.[interaction]??[];
  return basic?[{item:basic},...extra]:[...extra];
};
export type Waters=z.infer<typeof watersSchema>;
export type Interaction=z.infer<typeof interactionSchema>;
