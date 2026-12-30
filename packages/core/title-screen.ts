/** Title-screen diorama logic: a small living clone of the starting scene.
 *  Pure over project data, so it can be tested without a screen. See docs/TITLE.md. */
import type {Project,Scene} from './model.ts';

export type TitleAgent={id:string;name:string;x:number;y:number;tx:number;ty:number;
  facing:'down'|'up'|'left'|'right';moving:boolean;wait:number;chat?:{with:string;until:number;say:string}};
export type TitlePlan={scene:Scene;view:{x:number;y:number;w:number;h:number;scale:number};
  agents:TitleAgent[];walkable:(x:number,y:number)=>boolean;boat?:{image:string;x:number;y:number;w:number;h:number}};

const shuffle=<T,>(list:T[],rand:()=>number)=>{const out=[...list];
  for(let i=out.length-1;i>0;i--){const j=Math.floor(rand()*(i+1));[out[i],out[j]]=[out[j],out[i]];}return out;};

/** The little scene: a crop of the starting map around the camp, and a random
 *  handful of the cast (whoever has a sprite) standing on walkable ground. */
export function titlePlan(project:Project,rand:()=>number=Math.random):TitlePlan{
  const scene=project.scene,title=project.settings?.title;
  const focus=title?.at??project.settings?.start?.intro?.walk??project.settings?.start?.shelter
    ??{x:Math.floor(scene.width/2),y:Math.floor(scene.height/2)};
  const w=Math.min(scene.width,26),hh=Math.min(scene.height,15);
  const view={x:Math.max(0,Math.min(scene.width-w,focus.x-Math.floor(w/2))),
    y:Math.max(0,Math.min(scene.height-hh,focus.y-Math.floor(hh/2))),w,h:hh,scale:1.5};
  const blocked=new Set(scene.blocked.map(p=>p.x+','+p.y));
  const solid=new Set<string>();
  for(const p of scene.packProps??[]){
    const def=project.packs?.find(k=>k.id===p.pack)?.props.find(d=>d.id===p.prop);
    if(def?.solid)for(let dy=0;dy<def.h;dy++)for(let dx=0;dx<def.w;dx++)solid.add((p.x+dx)+','+(p.y+dy));
  }
  const walkable=(x:number,y:number)=>{
    if(x<view.x+1||y<view.y+1||x>=view.x+view.w-1||y>=view.y+view.h-1)return false;
    if(blocked.has(x+','+y)||solid.has(x+','+y))return false;
    const material=scene.materials?.[y*scene.width+x]??'';
    return !material.endsWith(':agua')&&!material.endsWith(':rio');
  };
  const cast=shuffle((project.characters??[]).filter(c=>c.sprite),rand)
    .slice(0,title?.residents??5);
  const spots=shuffle(Array.from({length:view.w*view.h},(_,i)=>({x:view.x+i%view.w,y:view.y+Math.floor(i/view.w)}))
    .filter(p=>walkable(p.x,p.y)),rand);
  const agents:TitleAgent[]=[];
  for(const model of cast){
    const at=spots.find(p=>agents.every(a=>Math.hypot(a.x-p.x,a.y-p.y)>=2.5))??spots[agents.length];
    if(!at)break;
    agents.push({id:'title-'+model.id,name:model.name,x:at.x,y:at.y,tx:at.x,ty:at.y,
      facing:'down',moving:false,wait:rand()*2});
  }
  /* The clone carries the cast as entities so the shared drawing finds their
     models; the real scene is never written to. */
  const clone:Scene={...scene,entities:agents.map((a,i)=>({id:a.id,name:a.name,
    x:Math.round(a.x),y:Math.round(a.y),model:cast[i].id}))};
  const shore=project.settings?.start?.intro;
  const boat=shore&&shore.shore.x>=view.x&&shore.shore.x<view.x+view.w&&shore.shore.y>=view.y&&shore.shore.y<view.y+view.h
    ?{image:shore.boat,x:shore.shore.x,y:shore.shore.y,w:2,h:3}:undefined;
  return {scene:clone,view,agents,walkable,boat};
}

const SAYS=['…','♪','♥','!','…'];
/** One step of the diorama: stroll to a nearby spot, rest, sometimes meet a
 *  neighbour and chat face to face. Pure over the plan, so it can be tested. */
export function titleStep(plan:TitlePlan,seconds:number,now:number,rand:()=>number=Math.random){
  for(const a of plan.agents){
    if(a.chat){a.moving=false;if(now>=a.chat.until){a.chat=undefined;a.wait=.5+rand()*2;}continue;}
    if(a.wait>0){a.moving=false;a.wait-=seconds;continue;}
    const dx=a.tx-a.x,dy=a.ty-a.y,dist=Math.hypot(dx,dy);
    if(dist<.05){
      a.moving=false;
      const near=plan.agents.find(b=>b!==a&&!b.chat&&Math.hypot(b.x-a.x,b.y-a.y)<=1.8);
      if(near&&rand()<.55){
        const until=now+2600+rand()*1600,say=SAYS[Math.floor(rand()*SAYS.length)];
        a.chat={with:near.id,until,say};near.chat={with:a.id,until,say:SAYS[Math.floor(rand()*SAYS.length)]};
        a.facing=Math.abs(near.x-a.x)>Math.abs(near.y-a.y)?near.x>a.x?'right':'left':near.y>a.y?'down':'up';
        near.facing=a.facing==='right'?'left':a.facing==='left'?'right':a.facing==='down'?'up':'down';
        continue;
      }
      a.wait=1+rand()*3.5;
      for(let tries=0;tries<14;tries++){
        const x=Math.round(a.x+(rand()*2-1)*6),y=Math.round(a.y+(rand()*2-1)*4);
        if(plan.walkable(x,y)){a.tx=x;a.ty=y;break;}
      }
      continue;
    }
    const step=Math.min(dist,1.15*seconds);
    a.x+=dx/dist*step;a.y+=dy/dist*step;a.moving=true;
    a.facing=Math.abs(dx)>Math.abs(dy)?dx>0?'right':'left':dy>0?'down':'up';
  }
}

