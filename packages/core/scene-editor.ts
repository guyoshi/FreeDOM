/** Scene authoring commands shared by the Studio and the CLI. Pure: returns a validated copy. */
import * as z from 'zod';
import {key,validateProject,pointSchema} from './model.ts';
import type {Project} from './model.ts';
const id=z.string().regex(/^[a-z][a-z0-9_-]*$/),int=z.number().int(),size=int.min(1).max(1000);
const at={x:int.min(0),y:int.min(0)};
export const sceneCommandSchema=z.discriminatedUnion('type',[
  z.strictObject({type:z.literal('tile.paint'),...at,tile:id}),
  z.strictObject({type:z.literal('tile.fill'),...at,tile:id}),
  z.strictObject({type:z.literal('collision.set'),...at,blocked:z.boolean()}),
  z.strictObject({type:z.literal('entity.place'),...at,id,name:z.string().min(1)}),
  z.strictObject({type:z.literal('object.place'),...at,id,objectType:id}),
  z.strictObject({type:z.literal('erase'),...at}),
  z.strictObject({type:z.literal('region.set'),...at,id,width:size,height:size,eventId:id.optional()}),
  z.strictObject({type:z.literal('region.remove'),id}),
  z.strictObject({type:z.literal('scene.resize'),width:size,height:size,fill:id}),
]);
export type SceneCommand=z.infer<typeof sceneCommandSchema>;
function apply(p:Project,c:SceneCommand){
  const s=p.scene;
  if('x'in c&&(c.x>=s.width||c.y>=s.height))throw Error('Outside the map');
  switch(c.type){
    case 'tile.paint':s.tiles[c.y*s.width+c.x]=c.tile;break;
    case 'tile.fill':{
      const from=s.tiles[c.y*s.width+c.x];if(from===c.tile)break;
      const stack=[[c.x,c.y]];
      while(stack.length){
        const [x,y]=stack.pop()!;
        if(x<0||y<0||x>=s.width||y>=s.height||s.tiles[y*s.width+x]!==from)continue;
        s.tiles[y*s.width+x]=c.tile;stack.push([x+1,y],[x-1,y],[x,y+1],[x,y-1]);
      }
      break;
    }
    case 'collision.set':{
      s.blocked=s.blocked.filter(q=>key(q)!==key(c));
      if(c.blocked)s.blocked.push(pointSchema.parse({x:c.x,y:c.y}));
      break;
    }
    case 'entity.place':{
      // Placing an existing ID moves it.
      s.entities=s.entities.filter(e=>e.id!==c.id);s.entities.push({id:c.id,name:c.name,x:c.x,y:c.y});break;
    }
    case 'object.place':{
      s.objects=(s.objects??[]).filter(o=>o.id!==c.id&&key(o)!==key(c));
      s.objects.push({id:c.id,type:c.objectType,x:c.x,y:c.y});break;
    }
    case 'erase':{
      s.entities=s.entities.filter(e=>key(e)!==key(c));
      if(s.objects)s.objects=s.objects.filter(o=>key(o)!==key(c));
      break;
    }
    case 'region.set':{
      const {type:_,...r}=c;s.regions=(s.regions??[]).filter(q=>q.id!==c.id);s.regions.push(r);break;
    }
    case 'region.remove':s.regions=(s.regions??[]).filter(q=>q.id!==c.id);break;
    case 'scene.resize':{
      const tiles:string[]=[];
      for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++)tiles.push(x<s.width&&y<s.height?s.tiles[y*s.width+x]:c.fill);
      const inside=(q:{x:number;y:number})=>q.x<c.width&&q.y<c.height;
      // Shrinking never silently discards characters, objects or regions.
      if(!s.entities.every(inside)||!(s.objects??[]).every(inside)||!(s.regions??[]).every(r=>r.x+r.width<=c.width&&r.y+r.height<=c.height))throw Error('Resize would discard content; erase it first');
      s.blocked=s.blocked.filter(inside);s.tiles=tiles;s.width=c.width;s.height=c.height;break;
    }
  }
}
/** Atomic: any invalid command rejects the whole batch. */
export function editScene(project:Project,commands:readonly unknown[]):Project{
  const next=structuredClone(project);
  for(const raw of commands)apply(next,sceneCommandSchema.parse(raw));
  validateProject(next);
  return next;
}
