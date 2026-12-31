/** Title-screen diorama logic: a small living clone of the starting scene.
 *  Pure over project data, so it can be tested without a screen. See docs/TITLE.md. */
import type {Project,Scene} from './model.ts';
import {fireflyLevel,lampLevel} from './lighting.ts';

/** What a title neighbour "says": the same signs a normal ambient chat
 *  shows — mostly the forming dots, sometimes a UI-kit icon. Never a glyph
 *  or emoji of its own; the studio maps these names to the kit. */
export type TitleSay='dots'|'chat'|'heart'|'happy'|'great';
export type TitleChat={a:string;b:string;/** The only one whose balloon is up right now. */speaker:string;
  say:TitleSay;otherSay:TitleSay;from:number;swap:number;until:number};
export type TitleAgent={id:string;name:string;x:number;y:number;tx:number;ty:number;
  facing:'down'|'up'|'left'|'right';moving:boolean;wait:number;chat?:TitleChat};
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
 /* Sunset keeps its thirty seconds, but spends them where they are seen:
    eight seconds of gold and orange, fourteen slow seconds through the
    red peak (the silhouettes hold long enough to notice), then eight
    seconds of purple closing into night. Dawn comes up rosy and pale
    gold instead — morning never replays the sunset backwards. */
 else if(t<40)hour=mix(16.5,18.55,32,40);
 else if(t<54)hour=mix(18.55,19.5,40,54);
 else if(t<62)hour=mix(19.5,20.2,54,62);
 else if(t<82)hour=mix(20.2,29,62,82)%24;
 else if(t<88)hour=mix(5,6.5,82,88);
 else hour=mix(6.5,10.5,88,96);
 const lamp=lampLevel(hour),night=Math.max(0,Math.min(1,(lamp-.45)/.55));
 const fade=(from:number,to:number)=>Math.max(0,Math.min(1,(t-from)/1.5,(to-t)/1.5));
 /* Fireflies do not follow the lamps into dusk: the shared gate only opens
    once the compressed sunset is over and the title is truly at night.
    The showcase windows ride the same cycle: a rainbow just after the
    title rain passes, falling stars and the glowing shallows in the deep
    of the night, dew sparkling at dawn. */
 return {t,hour,rain,lamp,fireflies:fireflyLevel(hour)*(1-rain),stars:night*(1-rain),
   rainbow:fade(32.5,39),meteors:fade(66,80)*night,bioluminescence:fade(62,82)*(1-rain),
   dew:fade(82,93),
   phase:t<14?'day':t<32?'rain':t<62?'sunset':t<82?'night':'dawn'} as const;
}

const shuffle=<T,>(list:T[],rand:()=>number)=>{const out=[...list];
  for(let i=out.length-1;i>0;i--){const j=Math.floor(rand()*(i+1));[out[i],out[j]]=[out[j],out[i]];}return out;};

/** Render scale for the title canvas: enough pixels for the window it
 *  covers (device pixels included), capped at 2 so a huge monitor does not
 *  repaint the diorama at poster size. Scale 1 stretched by CSS was the
 *  blurry title ground: the crop is 30x17 cells, so on a 1920 screen each
 *  48px tile was stretched to 64px after painting. Quantised so a window
 *  drag does not reallocate the canvas every pixel. */
export function titleRenderScale(view:{w:number;h:number},tileSize:number,
  rootWidth:number,rootHeight:number,devicePixelRatio=1,light=false){
  if(!(rootWidth>0&&rootHeight>0&&tileSize>0))return 1;
  const cover=Math.max(rootWidth/(view.w*tileSize),rootHeight/(view.h*tileSize));
  const wanted=cover*Math.max(1,devicePixelRatio||1);
  return Math.max(1,Math.min(light?1.25:2,Math.ceil(wanted*20)/20));
}

/** The little scene: a crop of the starting map composed like a title card,
 *  and a random handful of the cast (whoever has a sprite) on its grass. */
export function titlePlan(project:Project,rand:()=>number=Math.random):TitlePlan{
  const scene=project.scene,title=project.settings?.title;
  const focus=title?.at??project.settings?.start?.intro?.walk??project.settings?.start?.shelter
    ??{x:Math.floor(scene.width/2),y:Math.floor(scene.height/2)};
  const w=Math.min(scene.width,30),hh=Math.min(scene.height,17);
  /* 0 land, 1 sand, 2 sea. */
  const kindAt=(x:number,y:number)=>{const m=scene.materials?.[y*scene.width+x]??'';
    return m.endsWith(':agua')||m.endsWith(':rio')?2:m.endsWith(':areia')?1:0;};
  let vx=Math.max(0,Math.min(scene.width-w,focus.x-Math.floor(w/2))),
      vy=Math.max(0,Math.min(scene.height-hh,focus.y-Math.floor(hh/2)));
  if(!title?.at){
    /* The camp can sit well inland, so every crop of the starting scene is
       scored, not only the ones holding the camp. The layout is the title
       card itself: grass across the top and down the right, sea on the left
       and along the foot, a sand band running diagonally under the logo and
       menu, and sand again in the bottom-right corner. Distance from the
       camp only breaks ties (0.4 a cell) and scenery on the right adds a
       capped bonus, so a dense thicket cannot outvote the shore.
       Prefix sums per ground kind (plus props) make each crop a handful of
       rectangle counts: the whole island is searched without rescanning
       every crop cell by cell. */
    const stride=scene.width+1;
    const prefix=[0,1,2,3].map(()=>new Int32Array(stride*(scene.height+1)));
    const mark=(table:Int32Array,x:number,y:number)=>{
      if(x>=0&&x<scene.width&&y>=0&&y<scene.height)table[(y+1)*stride+x+1]++;};
    for(let y=0;y<scene.height;y++)for(let x=0;x<scene.width;x++)mark(prefix[kindAt(x,y)],x,y);
    for(const p of scene.packProps??[])mark(prefix[3],p.x,p.y);
    for(let y=1;y<=scene.height;y++)for(let x=1;x<=scene.width;x++){
      const i=y*stride+x;
      for(const table of prefix)table[i]+=table[i-stride]+table[i-1]-table[i-stride-1];}
    const count=(table:Int32Array,x0:number,y0:number,x1:number,y1:number)=>
      table[y1*stride+x1]-table[y0*stride+x1]-table[y1*stride+x0]+table[y0*stride+x0];
    /* Zone bounds in crop cells, from fractions across the crop. */
    const after=(f:number,n:number)=>Math.floor(f*Math.max(0,n-1))+1;
    const before=(f:number,n:number)=>Math.ceil(f*Math.max(0,n-1));
    const zones:{k:number;weight:number;x0:number;x1:number;y0:number;y1:number}[]=[];
    const zone=(k:number,weight:number,x0:number,x1:number,y0:number,y1:number)=>{
      x0=Math.max(0,x0);y0=Math.max(0,y0);x1=Math.min(w,x1);y1=Math.min(hh,y1);
      if(x1>x0&&y1>y0)zones.push({k,weight,x0,x1,y0,y1});};
    zone(0,3,after(.35,w),w,0,before(.8,hh));        // grass down the right
    zone(0,2.4,after(.15,w),w,0,before(.2,hh));      // grass across the top
    zone(0,-1.2,0,before(.2,w),0,hh);                // land crowds the sea out
    zone(0,-1.8,0,w,after(.85,hh),hh);               // land along the foot
    zone(0,-1.5,after(.55,w),w,after(.8,hh),hh);     // land in the sand corner
    zone(2,2.1,0,before(.22,w),after(.12,hh),hh);    // sea on the left
    zone(2,2.1,0,before(.5,w),after(.85,hh),hh);     // sea along the foot
    zone(2,-3,after(.45,w),w,0,before(.8,hh));       // sea where the grass plays
    zone(2,-2.5,0,w,0,before(.2,hh));                // sea across the top
    zone(2,-2,after(.6,w),w,after(.8,hh),hh);        // sea in the sand corner
    zone(1,3,after(.5,w),w,after(.78,hh),hh);        // sand, bottom-right corner
    zone(1,-2.2,after(.45,w),w,0,before(.7,hh));     // sand where the grass plays
    zone(1,-1.5,after(.28,w),w,0,before(.2,hh));     // sand across the top
    for(let y=0;y<hh;y++){                           // the diagonal sand band
      const fy=hh>1?y/(hh-1):0,centre=(.07+.27*fy)*Math.max(0,w-1),half=.16*Math.max(0,w-1);
      zone(1,3,Math.floor(centre-half)+1,Math.ceil(centre+half),y,y+1);}
    const score=(cx:number,cy:number)=>{
      let n=count(prefix[0],cx,cy,cx+w,cy+hh)*.3
        +count(prefix[1],cx,cy,cx+w,cy+hh)*.2
        -count(prefix[2],cx,cy,cx+w,cy+hh)*.5;
      for(const z of zones)n+=z.weight*count(prefix[z.k],cx+z.x0,cy+z.y0,cx+z.x1,cy+z.y1);
      const propsRight=count(prefix[3],cx+Math.ceil(w*.35),cy,cx+w,cy+hh);
      return n+Math.min(propsRight,12)*1.5
        -Math.hypot(cx+w/2-focus.x,cy+hh/2-focus.y)*.4;};
    let best=-Infinity;
    for(let y=0;y<=scene.height-hh;y++)for(let x=0;x<=scene.width-w;x++){
      const s=score(x,y);if(s>best){best=s;vx=x;vy=y;}}
  }
  /* Born at scale 1; the studio raises it to the window's real pixels
     (titleRenderScale) so the ground is painted at screen size, not
     stretched to it afterwards. */
  const view={x:vx,y:vy,w,h:hh,scale:1};
  const blocked=new Set(scene.blocked.map(p=>p.x+','+p.y));
  const solid=new Set<string>();
  const defs=new Map((project.packs??[]).flatMap(k=>k.props.map(d=>[k.id+':'+d.id,d] as const)));
  for(const p of scene.packProps??[]){
    const def=defs.get(p.pack+':'+p.prop);
    if(def?.solid)for(let dy=0;dy<def.h;dy++)for(let dx=0;dx<def.w;dx++)solid.add((p.x+dx)+','+(p.y+dy));
  }
  const baseWalkable=(x:number,y:number)=>{
    if(x<view.x+1||y<view.y+1||x>=view.x+view.w-1||y>=view.y+view.h-1)return false;
    if(blocked.has(x+','+y)||solid.has(x+','+y))return false;
    return kindAt(x,y)!==2;
  };
  const cast=shuffle((project.characters??[]).filter(c=>c.sprite),rand)
    .slice(0,title?.residents??5);
  const allSpots=shuffle(Array.from({length:view.w*view.h},(_,i)=>({x:view.x+i%view.w,y:view.y+Math.floor(i/view.w)}))
    .filter(p=>baseWalkable(p.x,p.y)),rand);
  /* The cast plays on the grass to the right, well clear of the logo and
     menu, and stays there: when that grass is roomy enough it is the whole
     stage, so nobody drifts under the menu or down onto the sand. A crop
     without such grass falls back to any dry ground on the right, then to
     the whole crop. */
  const rightGrass=allSpots.filter(p=>p.x>=view.x+view.w*.45&&kindAt(p.x,p.y)===0);
  const right=allSpots.filter(p=>p.x>=view.x+view.w*.34);
  const spots=rightGrass.length>=Math.max(12,cast.length*3)?rightGrass
    :right.length>=cast.length*3?right:allSpots;
  const stage=spots===rightGrass?new Set(spots.map(p=>p.x+','+p.y)):undefined;
  const walkable=(x:number,y:number)=>baseWalkable(x,y)&&(!stage||stage.has(x+','+y));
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
  const packs=project.packs??[],defOf=(pack:string,prop:string)=>defs.get(pack+':'+prop);
  const litInView=(scene.packProps??[]).filter(p=>p.x>=view.x&&p.x<view.x+view.w&&p.y>=view.y&&p.y<view.y+view.h)
    .filter(p=>{const d=defOf(p.pack,p.prop),night=d?.night?defOf(p.pack,d.night):d;return !!night?.glow&&night.effect!=='fire';});
  const borrowed=litInView.length>=2?undefined:packs.flatMap(k=>k.props.map(d=>({pack:k.id,def:d})))
    .filter(({pack,def})=>{const night=def.night?defOf(pack,def.night):def;return !!night?.glow&&night.effect!=='fire';})
    .sort((a,b)=>Number(!!b.def.night)-Number(!!a.def.night)
      ||Number(/lamp|lanterna|poste|lumin/.test(b.def.id))-Number(/lamp|lanterna|poste|lumin/.test(a.def.id)))[0];
  const extraProps=borrowed?lampSpots.slice(0,3-litInView.length).map((p,i)=>({id:'title-lamp-'+i,pack:borrowed.pack,prop:borrowed.def.id,x:p.x,y:p.y})):[];
  const lamps=litInView.length+extraProps.length>=2?[]:lampSpots;
  /* Glowing mushrooms: if the crop has no spore prop of its own, borrow up
     to two from the project for the grass on the right, clear of the cast
     and the lamps — only in the clone, never on the real map. Their spores
     and night halo are the particle layer's own (settings.particles). */
  const sporeRefs=new Set((project.settings?.particles??[]).filter(r=>r.kind==='spores').flatMap(r=>r.props));
  const sporeInView=(scene.packProps??[]).filter(p=>p.x>=view.x&&p.x<view.x+view.w&&p.y>=view.y&&p.y<view.y+view.h
    &&(sporeRefs.has(p.pack+':'+p.prop)||sporeRefs.has(p.pack+':*')));
  const sporeCandidates=packs.flatMap(k=>k.props.map(d=>({pack:k.id,def:d})))
    .filter(({pack,def})=>sporeRefs.has(pack+':'+def.id)||sporeRefs.has(pack+':*'));
  const sporeDef=sporeInView.length>=2?undefined
    :sporeCandidates.filter(({def})=>/cogumelo|mushroom|fungo/.test(def.id))
      .sort((a,b)=>Number(!!b.def.glow)-Number(!!a.def.glow))[0]??sporeCandidates[0];
  const mushroomSpots:{x:number;y:number}[]=[];
  if(sporeDef)for(const p of spots){
    if(mushroomSpots.length>=2-sporeInView.length)break;
    if(p.x<view.x+view.w*.5||p.y<view.y+2||p.y>view.y+view.h-2)continue;
    if(agents.some(a=>Math.hypot(a.x-p.x,a.y-p.y)<2))continue;
    if([...lampSpots,...mushroomSpots].every(q=>Math.hypot(q.x-p.x,q.y-p.y)>=5))mushroomSpots.push(p);
  }
  if(sporeDef)extraProps.push(...mushroomSpots.map((p,i)=>({id:'title-mushroom-'+i,pack:sporeDef.pack,prop:sporeDef.def.id,x:p.x,y:p.y})));
  /* The clone carries the cast as entities so the shared drawing finds their
     models; the real scene is never written to. */
  const clone:Scene={...scene,packProps:[...(scene.packProps??[]),...extraProps],
    entities:agents.map((a,i)=>({id:a.id,name:a.name,
    x:Math.round(a.x),y:Math.round(a.y),model:cast[i].id}))};
  const shore=project.settings?.start?.intro;
  let boat=shore&&shore.shore.x>=view.x&&shore.shore.x<view.x+view.w&&shore.shore.y>=view.y&&shore.shore.y<view.y+view.h
    ?{image:shore.boat,x:shore.shore.x,y:shore.shore.y,w:2,h:3}:undefined;
  if(shore&&!boat){
    /* The chosen shore can fall just outside the crop (the beach crop ends
       above the landing). The boat still belongs in the picture: anchor it
       on the sea cell at the foot of the crop nearest the real shore, sized
       to sit whole inside the frame; only a crop with no sea at its foot
       looks further up. */
    let anchor:{x:number;y:number}|undefined,best=Infinity;
    for(const footOnly of [true,false]){
      if(anchor)break;
      for(let y=view.y;y<=view.y+view.h-2;y++){
        if(footOnly&&y<view.y+view.h-3)continue;
        for(let x=view.x+1;x<=view.x+view.w-2;x++){
          if(kindAt(x,y)!==2)continue;
          const d=Math.hypot(x-shore.shore.x,y-shore.shore.y);
          if(d<best){best=d;anchor={x,y};}
        }
      }
    }
    if(anchor)boat={image:shore.boat,x:anchor.x,y:anchor.y,w:2,h:3};
  }
  return {scene:clone,view,agents,walkable,boat,fireflies,lamps};
}

const SAYS:TitleSay[]=['dots','dots','chat','heart','happy','great','dots'];
/** One step of the diorama: stroll to a nearby spot, rest, sometimes meet a
 *  neighbour and chat face to face. Pure over the plan, so it can be tested. */
export function titleStep(plan:TitlePlan,seconds:number,now:number,rand:()=>number=Math.random){
  for(const a of plan.agents){
    if(a.chat){a.moving=false;
      /* One balloon at a time: the first crumples away, a beat of quiet,
         then the neighbour's rises. Never both together. */
      if(now>=a.chat.swap&&a.chat.speaker===a.chat.a){a.chat.speaker=a.chat.b;a.chat.from=a.chat.swap+380;}
      if(now>=a.chat.until){a.chat=undefined;a.wait=.5+rand()*2;}
      continue;}
    if(a.wait>0){a.moving=false;a.wait-=seconds;continue;}
    const dx=a.tx-a.x,dy=a.ty-a.y,dist=Math.hypot(dx,dy);
    if(dist<.05){
      a.moving=false;
      const near=plan.agents.find(b=>b!==a&&!b.chat&&Math.hypot(b.x-a.x,b.y-a.y)<=1.8);
      if(near&&rand()<.55){
        const turn=1300+rand()*700,chat:TitleChat={a:a.id,b:near.id,speaker:a.id,
          say:SAYS[Math.floor(rand()*SAYS.length)],otherSay:SAYS[Math.floor(rand()*SAYS.length)],
          from:now,swap:now+turn,until:now+turn+380+turn};
        a.chat=chat;near.chat=chat;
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

