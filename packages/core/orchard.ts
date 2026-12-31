/** Renewable, individually timed resource slots. No rendering, species or island-specific rules. */
import * as z from 'zod';
import type {Project,Scene,Point} from './model.ts';
import {propDrawBounds} from './tileset-pack.ts';
import {perf} from './perf.ts';
const saveSchema=z.strictObject({tick:z.number().int().min(0),trees:z.record(z.string(),z.array(z.number().int()).max(32)),
  /** Managed supply only: the day being served, fruit already grown in it and when each picked tree may bear again. */
  period:z.number().int().optional(),grown:z.number().int().min(0).optional(),rest:z.record(z.string(),z.number().int()).optional()});
/** A slot with no fruit coming: the managed supply has not picked it. */
const NEVER=Number.MAX_SAFE_INTEGER;
/** Everything the managed supply needs to know about the island now. */
export type Supply={residents:number;/** Counts dawns. */ period:number;ticksPerDay:number;maps:()=>Scene[];anchors:(map:string)=>readonly Point[];
  /** A tree the player planted: it bears before the wild ones close to home. */ planted?:(id:string)=>boolean};
export type OrchardSave=z.infer<typeof saveSchema>;
type FruitVisual={i:number;x:number;y:number;size:number;image:string;ripe:boolean;/** Optional rarity accent set by the game. */ golden?:boolean};
/** Stable pseudo-random 0..1 from a string, so each tree and slot keeps its own rhythm. */
const jitter=(seed:string)=>{let h=2166136261;for(let i=0;i<seed.length;i++){h^=seed.charCodeAt(i);h=Math.imul(h,16777619);}return ((h>>>0)%1000)/1000;};
/** The fruit-bearing props of a map: the prop, its definition and the fruit it gives. */
function treesOf(project:Project,map:Scene){
  return (map.packProps??[]).flatMap(p=>{
    const def=project.packs?.find(k=>k.id===p.pack)?.props.find(d=>d.id===p.prop);
    if(!def?.fruit)return [];
    return [{p,def,fruit:def.fruit,key:map.id+'/'+p.id}];
  });
}
export class Orchard{
  private state:OrchardSave;
  private ticksPerDay=0;
  private project:Project;
  constructor(project:Project,saved?:OrchardSave){this.project=project;this.state=saved?saveSchema.parse(saved):{tick:0,trees:{}};}
  tick(){this.state.tick++;}
  save(){return structuredClone(this.state);}
  /** The fruit trees of a map, looked up once for each list of props: the list is a new one
   *  when a tree is planted, felled or the packs change, and the same list keeps the same trees. */
  private found=new WeakMap<object,{map:string;count:number;packs:unknown;entries:ReturnType<typeof treesOf>}>();
  private entries(map:Scene){
    const props=map.packProps,hit=props&&this.found.get(props);
    if(hit&&hit.map===map.id&&hit.count===props!.length&&hit.packs===this.project.packs)return hit.entries;
    const entries=treesOf(this.project,map);
    if(props)this.found.set(props,{map:map.id,count:props.length,packs:this.project.packs,entries});
    return entries;
  }
  /** Trees there from the start open at different points of their cycle; one that grows later starts bare. */
  sync(maps:Scene[]){
    const opening=this.state.tick===0;
    for(const map of maps){
      const entries=this.entries(map),active=new Set(entries.map(e=>e.key));
      for(const key of Object.keys(this.state.trees))if(key.startsWith(map.id+'/')&&!active.has(key))delete this.state.trees[key];
      const managed=!!this.project.settings?.harvest;
      for(const e of entries)if(this.state.trees[e.key]?.length!==e.fruit.slots.length)this.state.trees[e.key]=e.fruit.slots.map((s,i)=>managed?NEVER:!opening?this.state.tick:this.state.tick-Math.floor(jitter(e.key+':'+i)*(e.fruit.growTicks+e.fruit.ripenTicks+s.delay)));
    }
  }
  /** Grows fruit up to what the population needs: at dawn, or later in the day if it runs short and the day allows. */
  supply(s:Supply){
    const rule=this.project.settings?.harvest;if(!rule)return;
    this.ticksPerDay=s.ticksPerDay;
    const first=this.state.period===undefined,dawn=this.state.period!==s.period;
    if(dawn){this.state.period=s.period;this.state.grown=0;}
    let stock=0;for(const born of Object.values(this.state.trees))for(const t of born)if(t!==NEVER)stock++;
    const max=Math.max(rule.min,rule.perResident*s.residents),cap=rule.perDay*Math.max(1,s.residents);
    // Under a third of the store is under one day of meals.
    if(!first&&!dawn&&(stock>=max/3||this.state.grown!>=cap))return;
    const maps=s.maps();if(first){this.sync(maps);for(const born of Object.values(this.state.trees))born.fill(NEVER);stock=0;}
    let want=first?max:Math.min(max-stock,cap-this.state.grown!);if(want<=0)return;
    const rest=this.state.rest??={};for(const [key,until] of Object.entries(rest))if(until<=this.state.tick)delete rest[key];
    const free=maps.flatMap(map=>{
      const anchors=s.anchors(map.id);
      return this.entries(map).filter(e=>!rest[e.key]&&this.state.trees[e.key]?.every(t=>t===NEVER)).map(e=>({...e,
        near:anchors.some(a=>Math.max(Math.abs(a.x-e.p.x),Math.abs(a.y-e.p.y))<=rule.nearRadius),order:jitter(e.key+'@'+s.period)-(s.planted?.(e.p.id)?1:0)}));
    }).sort((a,b)=>a.order-b.order||(a.key<b.key?-1:1));
    const near=free.filter(e=>e.near),far=free.filter(e=>!e.near);
    const picked=near.splice(0,Math.ceil(want*rule.nearShare/rule.perTree));
    for(const e of [...picked,...[...far,...near].sort((a,b)=>a.order-b.order)]){
      if(want<=0)break;
      const n=Math.min(want,rule.perTree,e.fruit.slots.length),born=this.state.trees[e.key];
      // A new island opens with the fruit already ripe; later ones are seen growing.
      for(let i=0;i<n;i++)born[i]=first?this.state.tick-e.fruit.growTicks-e.fruit.ripenTicks-e.fruit.slots[i].delay:this.state.tick;
      want-=n;if(!first)this.state.grown!+=n;
    }
  }
  private slots(e:ReturnType<Orchard['entries']>[number]){
    const born=this.state.trees[e.key],b=propDrawBounds(e.def,e.p.x,e.p.y);
    return e.fruit.slots.flatMap((s,i)=>{
      const age=this.state.tick-(born?.[i]??this.state.tick)-s.delay-e.fruit.growTicks;
      if(age<0)return [];
      const ripe=age>=e.fruit.ripenTicks;
      return [{i,x:b.left+s.x*b.w,y:b.top+s.y*b.h,ripe,size:e.fruit.size*(e.def.scale??1)*(ripe?1:.64),image:ripe?e.fruit.ripe:e.fruit.green}];
    });
  }
  visuals(map:Scene):Record<string,FruitVisual[]>{
    const entries=this.entries(map);perf.treesScanned+=entries.length;
    return Object.fromEntries(entries.map(e=>{perf.fruitSlots+=e.fruit.slots.length;return [e.p.id,this.slots(e)];}));
  }
  harvest(map:Scene,id:string,commit:boolean):{item:string;from:Point}[]{
    // One prop only: a hungry character asks this of every tree on the island.
    if(!id.startsWith('tag-p-'))return [];
    const key=map.id+'/'+id.slice(6);if(!this.state.trees[key]?.some(t=>t!==NEVER))return [];
    const p=map.packProps?.find(p=>p.id===id.slice(6)),def=p&&this.project.packs?.find(k=>k.id===p.pack)?.props.find(d=>d.id===p.prop);if(!p||!def?.fruit)return [];
    const e={p,def,fruit:def.fruit,key},ripe=this.slots(e).filter(s=>s.ripe),rule=this.project.settings?.harvest;
    if(commit&&ripe.length){
      for(const s of ripe)this.state.trees[key][s.i]=rule?NEVER:this.state.tick+Math.floor(jitter(key+':'+s.i+':'+this.state.tick)*e.fruit.growTicks);
      if(rule)(this.state.rest??={})[key]=this.state.tick+Math.round(rule.restDays*this.ticksPerDay);
    }
    return ripe.map(s=>({item:e.fruit.item,from:{x:s.x,y:s.y}}));
  }
}
