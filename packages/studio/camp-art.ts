/** Art the project names by pack:prop for things the game draws on its own: campfires, pots, plates, rod and float. */
import type {Project,Scene} from '../core/model.ts';

/** The pictures behind a pack:prop: its sheet, and the box of its first frame. */
export function propArt(project:Project,ref:string|undefined){
  const [packId,propId]=ref?.split(':')??[];
  const pack=project.packs?.find(p=>p.id===packId),def=pack?.props.find(d=>d.id===propId),image=pack?.images.find(i=>i.id===def?.image);
  if(!pack||!def||!image)return undefined;
  const t=pack.tileSize;
  return {src:image.src,def,box:[def.x*t,def.y*t,def.w*t,def.h*t] as const};
}
/** A copy of the map for drawing and listening, with each campfire swapped for its state.
 *  When every fire already shows the picture of its state, the map comes back as it is: no new
 *  list of props to build, and the index of what is in view stays good. */
export function dressFires(map:Scene,project:Project,state:(x:number,y:number)=>'off'|'embers'|'lit'):Scene{
  const rules=project.settings?.campfire;
  if(!rules||!map.packProps?.some(p=>rules.props.includes(p.pack+':'+p.prop)))return map;
  let changed=false;
  const packProps=map.packProps.map(p=>{
    if(!rules.props.includes(p.pack+':'+p.prop))return p;
    const [pack,prop]=rules[state(p.x,p.y)].split(':');
    if(p.pack===pack&&p.prop===prop)return p;
    changed=true;return {...p,pack,prop};
  });
  return changed?{...map,packProps}:map;
}
export type Sheet={image:HTMLImageElement;box:readonly [number,number,number,number];frames:number;fps:number};
export type RodArt={rod:Record<'up'|'down'|'left'|'right',{sheet:Sheet;tip:readonly [number,number];grip:readonly [number,number]}>;float:Sheet;bite:Sheet};
/** The rod and float pictures of the project, once they have loaded. */
export function rodArt(project:Project,load:(src:string)=>HTMLImageElement):()=>RodArt|undefined{
  const rules=project.settings?.fishing;
  const sheet=(ref:string)=>{const a=propArt(project,ref);if(!a)return undefined;const image=load(a.src);return image.complete&&image.naturalWidth?{image,box:a.box,frames:a.def.frames,fps:a.def.fps}:undefined;};
  return ()=>{
    if(!rules)return undefined;
    const float=sheet(rules.float),bite=sheet(rules.bite),sides=(['up','down','left','right'] as const).map(d=>{const r=rules.rod[d],s=r&&sheet(r.art);return s&&[d,{sheet:s,tip:r.tip,grip:r.grip}] as const;});
    if(!float||!bite||sides.some(s=>!s))return undefined;
    return {float,bite,rod:Object.fromEntries(sides as NonNullable<typeof sides[number]>[]) as unknown as RodArt['rod']};
  };
}

/** Draws what was just used (a picked bush) in the stage it has grown back to. */
export function dressRegrow(map:Scene,project:Project,recovery:(placement:string)=>number):Scene{
  const rules=project.settings?.regrow;if(!rules?.length||!map.packProps)return map;
  // One look-up for the rules, not one search per prop of the island on every frame.
  const ready=new Map(rules.map(r=>[r.ready,r]));
  let changed=false;
  const packProps=map.packProps.map(p=>{
    const rule=ready.get(p.pack+':'+p.prop),left=rule?recovery(p.id):0;
    if(!rule||!left)return p;
    changed=true;
    const [pack,prop]=rule.stages[Math.min(rule.stages.length-1,Math.floor((1-left)*rule.stages.length))].split(':');
    return {...p,pack,prop};
  });
  return changed?{...map,packProps}:map;
}
