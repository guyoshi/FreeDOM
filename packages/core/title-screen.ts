/** Title-screen diorama logic: a small living clone of the starting scene.
 *  Pure over project data, so it can be tested without a screen. See docs/TITLE.md. */
import type {Project,Scene} from './model.ts';
import {fireflyLevel,lampLevel} from './lighting.ts';

export type TitleAgent={id:string;name:string;x:number;y:number;tx:number;ty:number;
  facing:'down'|'up'|'left'|'right';moving:boolean;wait:number;chat?:{with:string;until:number;say:string}};
export type TitlePlan={scene:Scene;view:{x:number;y:number;w:number;h:number;scale:number};
  agents:TitleAgent[];walkable:(x:number,y:number)=>boolean;boat?:{image:string;x:number;y:number;w:number;h:number};
  /** Green specks waiting for a clear night, on dry ground in the crop. */
  fireflies:{x:number;y:number;seed:number}[];
  /** Lamp posts drawn by the title itself when the crop has no lit prop of its own. */
  lamps:{x:number;y:number}[]};

/** The title's compressed day: a 96-second loop. Bright day, a short rain,
 *  exactly thirty seconds of sunset, a clear night for lamps and fireflies,
 *  then dawn back to day. Pure, so the timing is testable without a screen. */
export const TITLE_CYCLE_SECONDS=96;
export function titleSky(seconds:number){
 const t=((seconds%TITLE_CYCLE_SECONDS)+TITLE_CYCLE_SECONDS)%TITLE_CYCLE_SECONDS;
 const mix=(a:number,b:number,from:number,to:number)=>a+(b-a)*Math.max(0,Math.min(1,(t-from)/(to-from)));
 let hour:number,rain=0;
 if(t<14)hour=mix(10.5,15,0,14);
 else if(t<32){hour=mix(15,16.5,14,32);rain=t<18?mix(0,1,14,18):t<28?1:mix(1,0,28,32);}
 else if(t<62)hour=mix(16.5,20.2,32,62);
 else if(t<82)hour=mix(20.2,29,62,82)%24;
 else hour=mix(5,10.5,82,96);
 const lamp=lampLevel(hour),night=Math.max(0,Math.min(1,(lamp-.45)/.55));
 /* Fireflies do not follow the lamps into dusk: the shared gate only opens
    once the compressed sunset is over and the title is truly at night. */
 return {t,hour,rain,lamp,fireflies:fireflyLevel(hour)*(1-rain),stars:night*(1-rain),
   phase:t<14?'day':t<32?'rain':t<62?'sunset':t<82?'night':'dawn'} as const;
}

const shuffle=<T,>(list:T[],rand:()=>number)=>{const out=[...list];
  for(let i=out.length-1;i>0;i--){const j=Math.floor(rand()*(i+1));[out[i],out[j]]=[out[j],out[i]];}return out;};

/** The little scene: a crop of the starting map around the camp, and a random
 *  handful of the cast (whoever has a sprite) standing on walkable ground. */
export function titlePlan(project:Project,rand:()=>number=Math.random):TitlePlan{
  const scene=project.scene,title=project.settings?.title;
  const focus=title?.at??project.settings?.start?.intro?.walk??project.settings?.start?.shelter
    ??{x:Math.floor(scene.width/2),y:Math.floor(scene.height/2)};
  const w=Math.min(scene.width,30),hh=Math.min(scene.height,17);
  /* Composition like a title card: sea on the left and along the bottom, a sand
     band running diagonally under the menu, grass and scenery on the right.
     Every crop near the camp is scored against that layout and the best wins,
     so the little scene reads as the game's own shore, not a centred window. */
  const kind=(x:number,y:number)=>{const m=scene.materials?.[y*scene.width+x]??'';
    return m.endsWith(':agua')||m.endsWith(':rio')?'sea':m.endsWith(':areia')?'sand':'land';};
  const props=(scene.packProps??[]).map(p=>({x:p.x,y:p.y}));
  const score=(vx:number,vy:number)=>{let n=0;
    for(let y=0;y<hh;y++)for(let x=0;x<w;x++){const k=kind(vx+x,vy+y),fx=x/w,fy=y/hh;
      if(k==='sea')n+=fx<.22||fy>.82?3:fx>.55?-2:-.5;
      else if(k==='sand')n+=Math.abs(fx-(.08+fy*.35))<.16?2:.4;
      else n+=fx>.3?1.2:-.6;}
    for(const p of props)if(p.x>=vx+w*.35&&p.x<vx+w&&p.y>=vy&&p.y<vy+hh)n+=6;
    return n-Math.hypot(vx+w/2-focus.x,vy+hh/2-focus.y)*2;};
  let vx=Math.max(0,Math.min(scene.width-w,focus.x-Math.floor(w/2))),
      vy=Math.max(0,Math.min(scene.height-hh,focus.y-Math.floor(hh/2))),best=-Infinity;
  if(!title?.at)for(let y=Math.max(0,focus.y-hh);y<=Math.min(scene.height-hh,focus.y);y++)
    for(let x=Math.max(0,focus.x-w);x<=Math.min(scene.width-w,focus.x);x++){
      const s=score(x,y);if(s>best){best=s;vx=x;vy=y;}}
  /* Scale 1: the CSS stretches it pixelated to the screen; rendering 1.5x
     meant repainting 2.25x the pixels thirty times a second for no gain. */
  const view={x:vx,y:vy,w,h:hh,scale:1};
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
  const allSpots=shuffle(Array.from({length:view.w*view.h},(_,i)=>({x:view.x+i%view.w,y:view.y+Math.floor(i/view.w)}))
    .filter(p=>walkable(p.x,p.y)),rand);
  /* The cast plays on the grass to the right, clear of the logo and menu. */
  const right=allSpots.filter(p=>p.x>=view.x+view.w*.34);
  const spots=right.length>=cast.length*3?right:allSpots;
  const agents:TitleAgent[]=[];
  for(const model of cast){
    const at=spots.find(p=>agents.every(a=>Math.hypot(a.x-p.x,a.y-p.y)>=2.5))??spots[agents.length];
    if(!at)break;
    agents.push({id:'title-'+model.id,name:model.name,x:at.x,y:at.y,tx:at.x,ty:at.y,
      facing:'down',moving:false,wait:rand()*2});
  }
  /* Fireflies wait over the grass on the right; lamps stand where the cast
     plays. If the crop already has lit props they are the title's lamps. If
     not, borrow the project's own lamp prop for the clone when it has one;
     only a project with no lamp art at all gets posts drawn by the title. */
  const fireflies=spots.slice(0,30).map((p,i)=>({x:p.x+rand(),y:p.y+rand(),seed:rand()+i}));
  const lampSpots:{x:number;y:number}[]=[];
  for(const p of spots){
    if(lampSpots.length>=3)break;
    if(p.y<view.y+3||p.y>view.y+view.h-3)continue;
    if(lampSpots.every(q=>Math.hypot(q.x-p.x,q.y-p.y)>=7))lampSpots.push(p);
  }
  const packs=project.packs??[],defOf=(pack:string,prop:string)=>packs.find(k=>k.id===pack)?.props.find(d=>d.id===prop);
  const litInView=(scene.packProps??[]).filter(p=>p.x>=view.x&&p.x<view.x+view.w&&p.y>=view.y&&p.y<view.y+view.h)
    .filter(p=>{const d=defOf(p.pack,p.prop),night=d?.night?defOf(p.pack,d.night):d;return !!night?.glow&&night.effect!=='fire';});
  const borrowed=litInView.length>=2?undefined:packs.flatMap(k=>k.props.map(d=>({pack:k.id,def:d})))
    .filter(({pack,def})=>{const night=def.night?defOf(pack,def.night):def;return !!night?.glow&&night.effect!=='fire';})
    .sort((a,b)=>Number(!!b.def.night)-Number(!!a.def.night)
      ||Number(/lamp|lanterna|poste|lumin/.test(b.def.id))-Number(/lamp|lanterna|poste|lumin/.test(a.def.id)))[0];
  const extraProps=borrowed?lampSpots.slice(0,3-litInView.length).map((p,i)=>({id:'title-lamp-'+i,pack:borrowed.pack,prop:borrowed.def.id,x:p.x,y:p.y})):[];
  const lamps=litInView.length+extraProps.length>=2?[]:lampSpots;
  /* The clone carries the cast as entities so the shared drawing finds their
     models; the real scene is never written to. */
  const clone:Scene={...scene,packProps:[...(scene.packProps??[]),...extraProps],
    entities:agents.map((a,i)=>({id:a.id,name:a.name,
    x:Math.round(a.x),y:Math.round(a.y),model:cast[i].id}))};
  const shore=project.settings?.start?.intro;
  const boat=shore&&shore.shore.x>=view.x&&shore.shore.x<view.x+view.w&&shore.shore.y>=view.y&&shore.shore.y<view.y+view.h
    ?{image:shore.boat,x:shore.shore.x,y:shore.shore.y,w:2,h:3}:undefined;
  return {scene:clone,view,agents,walkable,boat,fireflies,lamps};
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

