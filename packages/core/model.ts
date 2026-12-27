/** Portable, JSON-serializable project data. No renderer imports. */
import * as z from 'zod';
const identifier=z.string().regex(/^[a-z][a-z0-9_-]*$/);
const integer=z.number().int();
export const pointSchema=z.strictObject({x:integer,y:integer});
export const entitySchema=pointSchema.extend({id:identifier,name:z.string()});
/** Optional authoring layers: additive, so existing schemaVersion 1 projects stay valid. */
export const objectSchema=pointSchema.extend({id:identifier,type:identifier});
export const regionSchema=pointSchema.extend({id:identifier,width:integer.min(1),height:integer.min(1),eventId:identifier.optional()});
const sceneSchema=z.strictObject({
  id:identifier,width:integer.min(1).max(1000000),height:integer.min(1).max(1000000),
  tileSize:integer.min(1).max(512),tiles:z.array(identifier).max(1000000),
  blocked:z.array(pointSchema).max(1000000),entities:z.array(entitySchema).max(1000000),
  objects:z.array(objectSchema).max(100000).optional(),regions:z.array(regionSchema).max(10000).optional()
});
export const projectSchema=z.strictObject({schemaVersion:z.literal(1),id:identifier,title:z.string(),scene:sceneSchema});
export type Point=z.infer<typeof pointSchema>;
export type Entity=z.infer<typeof entitySchema>;
export type SceneObject=z.infer<typeof objectSchema>;
export type Region=z.infer<typeof regionSchema>;
export type Scene=z.infer<typeof sceneSchema>;
export type Project=z.infer<typeof projectSchema>;
export type WorldState={schemaVersion:1;projectId:string;sceneId:string;tick:number;entities:Entity[]};
export type Command={type:'move';entityId:string;to:Point};
export type WorldEvent={type:'entity.moved';entityId:string;from:Point;to:Point;tick:number};
export const key=(p:Point)=>`${p.x},${p.y}`;
/** Regions crossed into by one movement; the single definition of "entering". */
export function enteredRegions(regions:readonly Region[],from:Point,to:Point):Region[]{
  const inside=(r:Region,p:Point)=>p.x>=r.x&&p.y>=r.y&&p.x<r.x+r.width&&p.y<r.y+r.height;
  return regions.filter(r=>inside(r,to)&&!inside(r,from));
}
export function validPoint(p:unknown,width:number,height:number):p is Point{
  // Entities also contain id/name, so validate the coordinate projection.
  if(!p||typeof p!=='object')return false;
  const point=p as Point;
  return Number.isSafeInteger(point.x)&&Number.isSafeInteger(point.y)&&point.x>=0&&point.y>=0&&point.x<width&&point.y<height;
}
export function validateProject(value:unknown):asserts value is Project{
  // Shape/types are owned by Zod; world-reference invariants are owned here.
  const {scene:s}=projectSchema.parse(value);
  const {width,height}=s;
  if(width*height>1000000||s.tiles.length!==width*height)throw Error('Invalid tile grid');
  if(!s.blocked.every(p=>validPoint(p,width,height)))throw Error('Invalid collision grid');
  const blocked=new Set(s.blocked.map(key));
  if(blocked.size!==s.blocked.length)throw Error('Duplicate blocked cell');
  const ids=new Set<string>(),cells=new Set<string>();
  for(const e of s.entities){
    if(!validPoint(e,width,height)||ids.has(e.id)||blocked.has(key(e))||cells.has(key(e)))throw Error('Invalid/duplicate/blocked entity');
    ids.add(e.id);cells.add(key(e));
  }
  const objectIds=new Set<string>(),objectCells=new Set<string>();
  for(const o of s.objects??[]){
    if(!validPoint(o,width,height)||objectIds.has(o.id)||objectCells.has(key(o))||cells.has(key(o)))throw Error('Invalid/duplicate object: '+o.id);
    objectIds.add(o.id);objectCells.add(key(o));
  }
  const regionIds=new Set<string>();
  for(const r of s.regions??[]){
    if(!validPoint(r,width,height)||r.x+r.width>width||r.y+r.height>height||regionIds.has(r.id))throw Error('Invalid/duplicate region: '+r.id);
    regionIds.add(r.id);
  }
}
