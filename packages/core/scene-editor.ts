/** Scene authoring commands shared by the Studio and the CLI. Pure: returns a validated copy. */
import {behaviorSchema} from './behavior-schema.ts';
import {pagesSchema} from './pages.ts';
import * as z from 'zod';
import {residentSchema} from './residents.ts';
import {key,validateProject,pointSchema} from './model.ts';
import type {Project,Scene} from './model.ts';
import {autotileIndex,autotileMembers,parseRef,tileRef} from './tileset.ts';
const id=z.string().regex(/^[a-z][a-z0-9_-]*$/),int=z.number().int(),size=int.min(1).max(1000);
const at={x:int.min(0),y:int.min(0)};
const layerName=z.enum(['tiles','details','above']).default('tiles');
const hex=z.string().regex(/^#[0-9a-fA-F]{6}$/);
export const sceneCommandSchema=z.discriminatedUnion('type',[
  z.strictObject({type:z.literal('tile.paint'),...at,tile:z.union([id,z.literal('')]),layer:layerName}),
  z.strictObject({type:z.literal('tile.fill'),...at,tile:z.union([id,z.literal('')]),layer:layerName}),
  z.strictObject({type:z.literal('tile.auto'),...at,tileset:id,index:int.min(0),layer:layerName}),
  z.strictObject({type:z.literal('mask.set'),...at,mask:int.min(0).max(65535).nullable()}),
  z.strictObject({type:z.literal('prop.place'),...at,id,tileset:id,index:int.min(0),w:int.min(1).max(32),h:int.min(1).max(32),base:int.min(0).max(32).optional()}),
  z.strictObject({type:z.literal('link.set'),...at,id,toScene:id,toX:int.min(0),toY:int.min(0)}),
  z.strictObject({type:z.literal('resident.put'),resident:residentSchema}),
  z.strictObject({type:z.literal('resident.remove'),id}),
  /** Turns a character of this map into a global NPC that starts where it stands. */
  z.strictObject({type:z.literal('resident.promote'),id}),
  z.strictObject({type:z.literal('entity.behavior'),id,behavior:behaviorSchema.nullable()}),
  z.strictObject({type:z.literal('event.pages'),target:z.enum(['entity','object']),id,pages:pagesSchema.nullable()}),
  z.strictObject({type:z.literal('event.attach'),target:z.enum(['entity','object']),id,eventId:id.optional()}),
  z.strictObject({type:z.literal('light.ambient'),color:hex}),
  z.strictObject({type:z.literal('light.point'),...at,radius:int.min(0).max(32),color:hex}),
  z.strictObject({type:z.literal('collision.set'),...at,blocked:z.boolean()}),
  z.strictObject({type:z.literal('occluder.set'),...at,enabled:z.boolean()}),
  z.strictObject({type:z.literal('straight.set'),...at,enabled:z.boolean()}),
  z.strictObject({type:z.literal('entity.place'),...at,id,name:z.string().min(1),model:id.optional()}),
  z.strictObject({type:z.literal('object.place'),...at,id,objectType:id}),
  z.strictObject({type:z.literal('erase'),...at}),
  z.strictObject({type:z.literal('region.set'),...at,id,width:size,height:size,eventId:id.optional(),points:z.array(z.strictObject({x:z.number(),y:z.number()})).min(3).max(200).optional()}),
  z.strictObject({type:z.literal('region.remove'),id}),
  z.strictObject({type:z.literal('scene.effects.set'),recipeId:id.nullable()}),
  z.strictObject({type:z.literal('scene.border'),material:z.string().max(90),border:z.strictObject({smooth:z.number().min(0).max(1),foam:z.boolean()}).nullable()}),
  z.strictObject({type:z.literal('scene.background'),image:z.string().max(3000000)}),
  z.strictObject({type:z.literal('scene.resize'),width:size,height:size,fill:z.union([id,z.literal('')])}),
]);
export type SceneCommand=z.input<typeof sceneCommandSchema>;
type Parsed=z.output<typeof sceneCommandSchema>;
function layerOf(s:Scene,name:'tiles'|'details'|'above'):string[]{return s[name]??=Array(s.width*s.height).fill('');}
function apply(p:Project,c:Parsed){
  const s=p.scene;
  if('x'in c&&(c.x>=s.width||c.y>=s.height))throw Error('Outside the map');
  switch(c.type){
    case 'tile.paint':layerOf(s,c.layer)[c.y*s.width+c.x]=c.tile;break;
    case 'tile.fill':{
      const layer=layerOf(s,c.layer),from=layer[c.y*s.width+c.x];if(from===c.tile)break;
      const stack=[[c.x,c.y]];
      while(stack.length){
        const [x,y]=stack.pop()!;
        if(x<0||y<0||x>=s.width||y>=s.height||layer[y*s.width+x]!==from)continue;
        layer[y*s.width+x]=c.tile;stack.push([x+1,y],[x-1,y],[x,y+1],[x,y-1]);
      }
      break;
    }
    case 'tile.auto':{
      const set=p.tilesets?.find(t=>t.id===c.tileset);if(!set)throw Error('Missing tileset: '+c.tileset);
      const layer=layerOf(s,c.layer),members=new Set(autotileMembers(c.index,set.columns));
      const is=(x:number,y:number)=>{
        if(x<0||y<0||x>=s.width||y>=s.height)return true;
        const r=parseRef(layer[y*s.width+x]);return !!r&&r.tileset===c.tileset&&members.has(r.index);
      };
      const shape=(x:number,y:number)=>{
        const bits=(is(x,y-1)?1:0)+(is(x+1,y)?2:0)+(is(x,y+1)?4:0)+(is(x-1,y)?8:0);
        layer[y*s.width+x]=tileRef(c.tileset,autotileIndex(c.index,set.columns,bits));
      };
      shape(c.x,c.y);
      for(const [x,y] of [[c.x,c.y-1],[c.x+1,c.y],[c.x,c.y+1],[c.x-1,c.y]])if(x>=0&&y>=0&&x<s.width&&y<s.height&&is(x,y))shape(x,y);
      shape(c.x,c.y);break;
    }
    case 'mask.set':{
      s.masks=(s.masks??[]).filter(q=>key(q)!==key(c));
      if(c.mask!==null)s.masks.push({x:c.x,y:c.y,mask:c.mask});
      break;
    }
    case 'prop.place':{
      s.props=(s.props??[]).filter(q=>q.id!==c.id);
      s.props.push({id:c.id,tileset:c.tileset,index:c.index,w:c.w,h:c.h,base:c.base??c.h,x:c.x,y:c.y});break;
    }
    case 'link.set':{
      s.links=(s.links??[]).filter(q=>q.id!==c.id&&key(q)!==key(c));
      s.links.push({id:c.id,x:c.x,y:c.y,toScene:c.toScene,toX:c.toX,toY:c.toY});break;
    }
    case 'event.attach':{
      const item=(c.target==='entity'?s.entities:s.objects??[]).find(q=>q.id===c.id);
      if(!item)throw Error('Unknown '+c.target+': '+c.id);
      if(c.eventId)item.eventId=c.eventId;else delete item.eventId;
      break;
    }
    case 'event.pages':{
      const item=(c.target==='entity'?s.entities:s.objects??[]).find(q=>q.id===c.id);
      if(!item)throw Error('Unknown '+c.target+': '+c.id);
      if(c.pages?.length)item.pages=c.pages;else delete item.pages;
      break;
    }
    case 'light.ambient':s.light={ambient:c.color,points:s.light?.points??[]};break;
    case 'light.point':{
      const light=s.light??{ambient:'#ffffff',points:[]};
      light.points=light.points.filter(q=>key(q)!==key(c));
      if(c.radius)light.points.push({x:c.x,y:c.y,radius:c.radius,color:c.color});
      s.light=light;break;
    }
    case 'collision.set':{
      s.blocked=s.blocked.filter(q=>key(q)!==key(c));
      if(c.blocked)s.blocked.push(pointSchema.parse({x:c.x,y:c.y}));
      break;
    }
    case 'straight.set':{
      const rest=(s.straight??[]).filter(q=>key(q)!==key(c));if(c.enabled)rest.push({x:c.x,y:c.y});
      if(rest.length)s.straight=rest;else delete s.straight;break;}
    case 'occluder.set':{
      s.occluders=(s.occluders??s.tiles.flatMap((tile,i)=>tile==='tree'?[{x:i%s.width,y:Math.floor(i/s.width)}]:[])).filter(q=>key(q)!==key(c));if(c.enabled)s.occluders.push({x:c.x,y:c.y});break;
    }
    case 'entity.place':{
      // Placing an existing ID moves it.
      const old=s.entities.find(e=>e.id===c.id);
      s.entities=s.entities.filter(e=>e.id!==c.id);s.entities.push({...old,id:c.id,name:c.name,x:c.x,y:c.y,...(c.model?{model:c.model}:{})});break;
    }
    case 'resident.put':p.residents=[...(p.residents??[]).filter(r=>r.id!==c.resident.id),c.resident];break;
    case 'resident.remove':p.residents=(p.residents??[]).filter(r=>r.id!==c.id);break;
    case 'resident.promote':{
      const e=s.entities.find(x=>x.id===c.id);if(!e)throw Error('Personagem inexistente: '+c.id);
      if(e.id==='player')throw Error('O jogador não pode virar NPC global.');
      const {x,y,behavior,...who}=e;
      s.entities=s.entities.filter(x=>x!==e);
      p.residents=[...p.residents??[],{...who,schedule:[{hour:0,mapId:s.id,x,y,...(behavior?{behavior}:{})}]}];
      break;
    }
    case 'entity.behavior':{
      const e=s.entities.find(x=>x.id===c.id);if(!e)throw Error('Personagem inexistente: '+c.id);
      // "Fixed" is only worth storing when the character would otherwise move by itself.
      const standard=p.characters?.find(m=>m.id===e.model)?.behavior;
      if(c.behavior&&(c.behavior.type!=='fixed'||standard&&standard.type!=='fixed'))e.behavior=c.behavior;else delete e.behavior;break;
    }
    case 'object.place':{
      s.objects=(s.objects??[]).filter(o=>o.id!==c.id&&key(o)!==key(c));
      s.objects.push({id:c.id,type:c.objectType,x:c.x,y:c.y});break;
    }
    case 'erase':{
      s.entities=s.entities.filter(e=>key(e)!==key(c));
      if(s.objects)s.objects=s.objects.filter(o=>key(o)!==key(c));
      if(s.links)s.links=s.links.filter(o=>key(o)!==key(c));
      if(s.props)s.props=s.props.filter(o=>!(c.x>=o.x&&c.x<o.x+o.w&&c.y>=o.y&&c.y<o.y+o.h));
      break;
    }
    case 'region.set':{
      const {type:_,...r}=c;s.regions=(s.regions??[]).filter(q=>q.id!==c.id);s.regions.push(r);break;
    }
    case 'region.remove':s.regions=(s.regions??[]).filter(q=>q.id!==c.id);break;
    case 'scene.effects.set':if(c.recipeId===null)delete s.startEffectsId;else s.startEffectsId=c.recipeId;break;
    case 'scene.border':{
      const borders={...s.borders};
      if(c.border)borders[c.material]=c.border;else delete borders[c.material];
      if(Object.keys(borders).length)s.borders=borders;else delete s.borders;
      break;}
    case 'scene.background':{if(c.image)s.background=c.image;else delete s.background;break;}
    case 'scene.resize':{
      const tiles:string[]=[];
      for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++)tiles.push(x<s.width&&y<s.height?s.tiles[y*s.width+x]:c.fill);
      const inside=(q:{x:number;y:number})=>q.x<c.width&&q.y<c.height;
      // Shrinking never silently discards characters, objects or regions.
      if(!s.entities.every(inside)||!(s.objects??[]).every(inside)||!(s.regions??[]).every(r=>r.x+r.width<=c.width&&r.y+r.height<=c.height))throw Error('Resize would discard content; erase it first');
      if(![...s.props??[],...s.links??[]].every(inside))throw Error('Resize would discard content; erase it first');
      const grow=(l?:string[])=>l&&Array.from({length:c.width*c.height},(_,i)=>{const x=i%c.width,y=Math.floor(i/c.width);return x<s.width&&y<s.height?l[y*s.width+x]:'';});
      if(s.details)s.details=grow(s.details);
      if(s.above)s.above=grow(s.above);
      if(s.materials)s.materials=grow(s.materials);
      if(s.overlays)s.overlays=grow(s.overlays);
      if(s.masks)s.masks=s.masks.filter(inside);
      if(s.straight)s.straight=s.straight.filter(inside);
      if(s.light)s.light.points=s.light.points.filter(inside);
      s.blocked=s.blocked.filter(inside);if(s.occluders)s.occluders=s.occluders.filter(inside);s.tiles=tiles;s.width=c.width;s.height=c.height;break;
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
/** Edits one map of a multi-map project; omitted or unknown ids never fall back silently. */
export function editMap(project:Project,sceneId:string,commands:readonly unknown[]):Project{
  if(sceneId===project.scene.id)return editScene(project,commands);
  const other=project.maps?.find(m=>m.id===sceneId);if(!other)throw Error('Unknown map: '+sceneId);
  const result=editScene({...project,scene:other,maps:[project.scene,...project.maps!.filter(m=>m.id!==sceneId)]},commands);
  const next=structuredClone(project);next.maps=next.maps!.map(m=>m.id===sceneId?result.scene:m);
  if(result.residents)next.residents=result.residents;
  validateProject(next);return next;
}
