/** Renewable, individually timed resource slots. No rendering, species or island-specific rules. */
import * as z from 'zod';
import type {Project,Scene,Point} from './model.ts';
import {propBounds} from './tileset-pack.ts';
const saveSchema=z.strictObject({tick:z.number().int().min(0),trees:z.record(z.string(),z.array(z.number().int().min(0)).max(32))});
export type OrchardSave=z.infer<typeof saveSchema>;
type FruitVisual={i:number;x:number;y:number;size:number;image:string;ripe:boolean};
/** Stable pseudo-random 0..1 from a string, so each tree and slot keeps its own rhythm. */
const jitter=(seed:string)=>{let h=2166136261;for(let i=0;i<seed.length;i++){h^=seed.charCodeAt(i);h=Math.imul(h,16777619);}return ((h>>>0)%1000)/1000;};
export class Orchard{
  private state:OrchardSave;
  private project:Project;
  constructor(project:Project,saved?:OrchardSave){this.project=project;this.state=saved?saveSchema.parse(saved):{tick:0,trees:{}};}
  tick(){this.state.tick++;}
  save(){return structuredClone(this.state);}
  private entries(map:Scene){
    return (map.packProps??[]).flatMap(p=>{
      const def=this.project.packs?.find(k=>k.id===p.pack)?.props.find(d=>d.id===p.prop);
      if(!def?.fruit)return [];
      return [{p,def,fruit:def.fruit,key:map.id+'/'+p.id}];
    });
  }
  sync(maps:Scene[]){
    for(const map of maps){
      const entries=this.entries(map),active=new Set(entries.map(e=>e.key));
      for(const key of Object.keys(this.state.trees))if(key.startsWith(map.id+'/')&&!active.has(key))delete this.state.trees[key];
      for(const e of entries)if(this.state.trees[e.key]?.length!==e.fruit.slots.length)this.state.trees[e.key]=e.fruit.slots.map((s,i)=>this.state.tick-Math.floor(jitter(e.key+':'+i)*(e.fruit.growTicks+e.fruit.ripenTicks+s.delay)));
    }
  }
  private slots(e:ReturnType<Orchard['entries']>[number]){
    const born=this.state.trees[e.key],b=propBounds(e.def,e.p.x,e.p.y);
    return e.fruit.slots.flatMap((s,i)=>{
      const age=this.state.tick-(born?.[i]??this.state.tick)-s.delay-e.fruit.growTicks;
      if(age<0)return [];
      const ripe=age>=e.fruit.ripenTicks;
      return [{i,x:b.left+s.x*e.def.w,y:b.top+s.y*e.def.h,ripe,size:e.fruit.size*(ripe?1:.64),image:ripe?e.fruit.ripe:e.fruit.green}];
    });
  }
  visuals(map:Scene):Record<string,FruitVisual[]>{
    return Object.fromEntries(this.entries(map).map(e=>[e.p.id,this.slots(e)]));
  }
  harvest(map:Scene,id:string,commit:boolean):{item:string;from:Point}[]{
    const e=this.entries(map).find(e=>'tag-p-'+e.p.id===id);if(!e)return [];
    const ripe=this.slots(e).filter(s=>s.ripe);
    if(commit)for(const s of ripe)this.state.trees[e.key][s.i]=this.state.tick+Math.floor(jitter(e.key+':'+s.i+':'+this.state.tick)*e.fruit.growTicks);
    return ripe.map(s=>({item:e.fruit.item,from:{x:s.x,y:s.y}}));
  }
}
