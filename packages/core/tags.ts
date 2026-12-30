/** Tile and object tags: what the art placed on a map can be used for.
 * A tree painted like any other piece can be cut because its art is tagged. */
import {propBounds} from './tileset-pack.ts';
import {parseRef} from './tileset.ts';
import type {Project,Scene} from './model.ts';
import type {PropDef} from './tileset-pack.ts';
import type {Rules} from './rules.ts';

export const TILE_TAGS=[
  {id:'cortavel',label:'Cortável',verb:'Cortar',work:6,item:'madeira',count:3,guess:/arvore|macieira|carvalho|pinheiro|palmeira|coqueiro|toco|tronco|tree/},
  {id:'mineravel',label:'Minerável',verb:'Minerar',work:8,item:'pedra',count:2,guess:/pedra|rocha|minerio|rock|stone/},
  {id:'coletavel',label:'Coletável',verb:'Coletar',work:2,item:'planta',count:1,guess:/flor|cogumelo|fruta|arbusto|moita|concha|flower|bush/}
] as const;
export type TileTag=typeof TILE_TAGS[number]['id'];
export const tileTagIds=TILE_TAGS.map(t=>t.id) as [TileTag,...TileTag[]];

/** Tags of a pack object: the ones set by hand, otherwise guessed from its name. */
export function propTags(def:PropDef):readonly TileTag[]{
  if(def.tags)return def.tags;
  /* The piece itself decides, never its category: a rock filed under trees is still
     mined with a pickaxe, not cut with an axe. Rock words win over tree words. */
  const own=(def.id+' '+def.name).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
  const rock=TILE_TAGS.find(t=>t.id==='mineravel')!;
  if(rock.guess.test(own))return ['mineravel'];
  const found=TILE_TAGS.filter(t=>t.guess.test(own));
  if(found.length)return found.slice(0,1).map(t=>t.id);
  const category=(def.category??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
  return TILE_TAGS.filter(t=>t.guess.test(category)).slice(0,1).map(t=>t.id);
}

/** Objects created from tags are not solid by themselves: the art already says what blocks. */
export const isTagged=(object:object)=>'type' in object&&String((object as {type:unknown}).type).startsWith('tag-');

/** Objects linked to a visual prop share its collision instead of adding a full cell. */
export const usesArtCollision=(scene:Scene,object:object)=>isTagged(object)||'id' in object&&!!scene.packProps?.some(p=>p.id===object.id);

const typeId=(tags:readonly TileTag[])=>'tag-'+TILE_TAGS.filter(t=>tags.includes(t.id)).map(t=>t.id).join('-');

/** The rules plus one object type for each combination of tags. */
export function withTagRules(rules:Rules):Rules{
  const types=[];
  for(let bits=1;bits<1<<TILE_TAGS.length;bits++){
    const tags=TILE_TAGS.filter((_,i)=>bits&(1<<i)),id=typeId(tags.map(t=>t.id));
    if(rules.objectTypes.some(t=>t.id===id))continue;
    types.push({id,label:tags.map(t=>t.label).join(' e '),
      interactions:tags.map(t=>({id:t.id,label:t.verb,work:t.work,requires:[],gives:[{item:t.item,count:t.count}],effects:[],cooldown:0,removes:true}))});
  }
  // The built-in bench works in any project that places one.
  if(!rules.objectTypes.some(t=>t.id==='tag-banco'))types.push({id:'tag-banco',label:'Banco',
    interactions:[{id:'descansar',label:'Descansar',work:1,requires:[],gives:[],effects:[],cooldown:0}]});
  return {...rules,objectTypes:[...rules.objectTypes,...types]};
}

type Piece={id:string;tags:readonly TileTag[];type?:string;x:number;y:number;left:number;top:number;w:number;h:number;lift?:boolean;drop:()=>void};
/** Every tagged piece of art on a map, with the cell it stands on and the cells it covers. */
function pieces(project:Project,map:Scene):Piece[]{
  const out:Piece[]=[];
  const packs=new Map((project.packs??[]).map(p=>[p.id,p])),sets=new Map((project.tilesets??[]).map(t=>[t.id,t]));
  const tileTags=(set:string,index:number)=>sets.get(set)?.tiles[String(index)]?.tags??[];
  const inside=(y:number)=>Math.max(0,Math.min(map.height-1,y));
  for(const p of map.packProps??[]){
    const def=packs.get(p.pack)?.props.find(d=>d.id===p.prop);if(!def)continue;
    const tags=propTags(def);if(!tags.length&&!def.interactionType)continue;
    const bounds=propBounds(def,p.x+(p.dx??0),p.y+(p.dy??0));
    out.push({id:'tag-p-'+p.id,tags,type:def.interactionType,x:p.x,y:p.y,left:bounds.left,top:inside(bounds.top),w:def.w,h:def.h,lift:p.dy!==undefined,
      drop:()=>{map.packProps=map.packProps!.filter(o=>o.id!==p.id);}});
  }
  for(const p of map.props??[]){
    const columns=sets.get(p.tileset)?.columns??1,tags=new Set<TileTag>();
    for(let dy=0;dy<p.h;dy++)for(let dx=0;dx<p.w;dx++)for(const t of tileTags(p.tileset,p.index+dy*columns+dx))tags.add(t);
    if(!tags.size)continue;
    out.push({id:'tag-s-'+p.id,tags:[...tags],x:Math.min(map.width-1,p.x+Math.floor(p.w/2)),y:inside(p.y+Math.min(p.h,Math.max(1,p.base))-1),left:p.x,top:p.y,w:p.w,h:p.h,
      drop:()=>{map.props=map.props!.filter(o=>o.id!==p.id);}});
  }
  // Single tiles on the layers above the ground (never the ground itself: removing it would leave a hole).
  const layers=[['details',map.details],['above',map.above],...(map.customLayers??[]).map(l=>[l.id,l.tiles] as const)] as const;
  for(const [name,layer] of layers)layer?.forEach((ref,i)=>{
    const r=ref?parseRef(ref):null;if(!r)return;
    const tags=tileTags(r.tileset,r.index);if(!tags.length)return;
    const x=i%map.width,y=Math.floor(i/map.width);
    out.push({id:'tag-t-'+name+'-'+i,tags,x,y,left:x,top:y,w:1,h:1,drop:()=>{layer[i]='';}});
  });
  return out;
}

/** The map as it is played: tagged art becomes usable objects, and what was taken is gone. */
export function withTagged(project:Project,map:Scene,gone:ReadonlySet<string>):Scene{
  if(!pieces(project,map).length)return map;
  const copy=structuredClone(map),objects=[...copy.objects??[]];
  for(const piece of pieces(project,copy)){
    if(gone.has(piece.id))piece.drop();
    else objects.push({id:piece.id,type:piece.type??typeId(piece.tags),x:piece.x,y:piece.y});
  }
  return {...copy,objects};
}

/** The tagged object whose art covers a cell (the front-most one). */
export function taggedAt(project:Project,map:Scene,cell:{x:number;y:number}):string|undefined{
  /* What stands on the clicked cell wins over art merely covering it, so a rock at
     the foot of a tree is mined, not cut through the canopy above it. */
  return pieces(project,map).filter(p=>cell.x+.5>=p.left&&cell.x+.5<p.left+p.w&&cell.y+.5>=p.top&&cell.y+.5<p.top+p.h)
    /* Hanging art (a hive in the canopy) wins its own cell; the trunk cell below still belongs to the tree. */
    .sort((a,b)=>Number(!!b.lift)-Number(!!a.lift)||Number(b.x===cell.x&&b.y===cell.y)-Number(a.x===cell.x&&a.y===cell.y)||b.y-a.y)[0]?.id;
}
