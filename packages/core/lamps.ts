/** Every light on a map, as data only: the ones placed by hand and the ones things give
 * (fire, lamp posts, a lantern held). No canvas and no DOM, so the tools, the tests and the
 * renderer all count the same lights from the same place. */
import type {Project,Scene} from './model.ts';

export type Lamp={key?:string;x:number;y:number;color:string;radius:number;strength?:number;tint?:string;fire?:boolean};

export function lampsOf(project:Project,s:Scene):Lamp[]{
  const packs=new Map((project.packs??[]).map(p=>[p.id,new Map(p.props.map(d=>[d.id,d]))]));
  const lit=(s.packProps??[]).flatMap(p=>{const own=packs.get(p.pack)?.get(p.prop),d=own?.night?packs.get(p.pack)?.get(own.night):own,radius=d?.glow??(d?.effect==='fire'?5:0);return radius?[{key:p.pack+':'+p.prop+':'+p.id+'@'+p.x+','+p.y,x:p.x,y:p.y-(d!.effect==='fire'||d!.ground?0:1),color:d!.glowColor??'#dcae72',radius,tint:d!.glowColor,fire:d!.effect==='fire'}]:[];});
  return [...s.light?.points??[],...lit];
}
