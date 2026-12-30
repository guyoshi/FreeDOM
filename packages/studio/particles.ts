/** Ambient particles over the game view: fireflies, pollen, falling leaves, petals, spores, embers,
 *  drops after rain, dust under walking feet and the glow of night pieces. Drawn on their own layer,
 *  so the scene underneath is not repainted for them. Which scenery gives off what is project data.
 *  Nearly everything is a function of time and place; only the dust remembers anything. */
import {propBounds,propDrawBounds} from '../core/tileset-pack.ts';
import {createWildlife} from '../core/wildlife.ts';
import {hasNest,isAnthill,isBig,natureNames} from '../core/nature.ts';
import type {Project,Scene} from '../core/model.ts';
import type {WorldItem} from '../runtime-phaser/world-items.ts';
import type {Pen} from '../runtime-phaser/pen.ts';

export type Glow={x:number;y:number;color:string;sparkle?:boolean};
/** A horizontal strip of frames. */
type Strip=CanvasImageSource&{complete:boolean;naturalWidth:number;height:number};
type Walker={id:string;x:number;y:number;moving?:boolean;hidden?:boolean};
export type AirState={
  project:Project;map:Scene;actors:readonly Walker[];glows:readonly Glow[];
  /** Who is striking something this turn, and what flies off it. */ work?:readonly {x:number;y:number;facing?:string;kind:'chips'|'sparks'|'soil'|'fibers'|'drops'|'steam'|'dust'}[];
  /** Characters asleep or worn out: letters rise from them instead of a balloon. */ sleepers?:readonly string[];
  dark:boolean;weather:string;surfaceAt:(p:{x:number;y:number})=>string;
  water?:{foam?:Strip;ripples?:Strip;spot?:Strip};
  /** Where the fish are today, and which of them have rings on the water, how strong (0 to 1). */ spots?:readonly {x:number;y:number}[];rippling?:readonly {x:number;y:number}[];spotRipples?:number;
  /** Sheet of an animal named in the settings. */ sheet?:(ref:string)=>Strip|undefined;
  /** Things standing in the water (boats), in cells. */ stormComing?:boolean;afloat?:readonly {x:number;y:number;w:number;h:number}[];
  /** The Phaser screen: animals are listed here, to stand among the things, instead of painted. */ critters?:WorldItem[];
  /** Visible part, in cells, and canvas pixels per map pixel (used by the 2D view). */ view:{x:number;y:number;w:number;h:number;scale:number};
};
/** Seconds that trees go on dripping after the rain. */
const DRIP=30;
const hash=(a:number,b:number,c=0)=>{const n=Math.sin(a*127.1+b*311.7+c*74.7)*43758.5453;return n-Math.floor(n);};

export function createParticles(){
  let clock=0,drips=0,wet=false;
  const wild=createWildlife();
  /** What may come out of what is felled, by what it gave. */
  const hiding:Record<string,{chance:number;come:string[]}[]>={
    tree:[{chance:.35,come:['passarinho','passarinho','passarinho']},{chance:.2,come:['lagarto']},{chance:.1,come:['sapo']},{chance:.1,come:['joaninha','borboleta']}],
    pedra:[{chance:.2,come:['lagarto']},{chance:.08,come:['caranguejo']}],
    planta:[{chance:.2,come:['borboleta','borboleta']},{chance:.1,come:['sapo']},{chance:.1,come:['joaninha']}],
  };
  const dust:{x:number;y:number;at:number;seed:number}[]=[],stepped=new Map<string,number>();
  /** How far into the hole the ants are, from 0 (out) to 1. */
  let antsIn=0,antsAt=0;
  /** Bees after someone, and ants running from a broken mound. */
  const swarms=new Map<string,number>(),chases=new Map<string,{from:number;until:number;x:number;y:number;dx:number;dy:number;stung:number;sting:()=>void}>(),broken:{x:number;y:number;at:number}[]=[];
  /** Stars and hearts that rise over somebody for a moment. */
  const bursts:{id:string;kind:'stars'|'hearts';at:number}[]=[];
  return {
    burst(id:string,kind:'stars'|'hearts'){bursts.push({id,kind,at:clock});},
    swarm(id:string,seconds=8){swarms.set(id,clock+seconds);},
    /** The swarm runs after someone: falls behind, darts in and stings, over and over. */
    chase(id:string,seconds:number,sting:()=>void){swarms.delete(id);chases.set(id,{from:clock,until:clock+seconds,x:NaN,y:0,dx:1,dy:0,stung:0,sting});},
    scatter(x:number,y:number){broken.push({x,y,at:clock});},
    /** A tree came down, a rock broke or a plant was cut: sometimes someone was living there. */
    disturb(x:number,y:number,what:string){
      let luck=hash(x,y,clock);
      for(const h of hiding[what]??[]){if(luck<h.chance){wild.startle(x,y,h.come,clock);return;}luck-=h.chance;}
    },
    draw(pen:Pen,s:AirState,seconds:number){
      clock+=seconds;
      const raining=s.weather!=='clear';
      if(wet&&!raining)drips=clock+DRIP;
      wet=raining;
      const t=s.map.tileSize,{view}=s;
      // Positions are given in cells and handed to the pen in map pixels.
      const dot=(x:number,y:number,r:number,color:string,alpha:number)=>pen.dot(x*t,y*t,r*t,color,alpha);
      const halo=(x:number,y:number,r:number,color:string,alpha:number)=>pen.glow(x*t,y*t,r*t,color,alpha);
      const petal=(x:number,y:number,r:number,turn:number,color:string,alpha:number)=>pen.oval(x*t,y*t,r*t,r*t*.5,turn,color,alpha);
      // Zoomed far out there would be thousands of specks nobody can see.
      const few=view.w*view.h<=2200;
      const defs=new Map((s.project.packs??[]).flatMap(k=>k.props.map(d=>[k.id+':'+d.id,d] as const)));
      if(few&&s.water)drawWater(pen,s,defs,clock,raining);
      if(few&&s.spotRipples)for(const p of s.rippling??[]){
        if(p.x<view.x-2||p.y<view.y-2||p.x>view.x+view.w+1||p.y>view.y+view.h+1)continue;
        // Three rings, one after the other, wide and flat as seen from above; each spot at its own beat.
        for(let i=0;i<3;i++){
          const q=(clock/2.6+hash(p.x,p.y,9)+i/3)%1,fade=Math.min(1,q*5)*(1-q);
          pen.ring((p.x+.5)*t,(p.y+.5)*t,t*(.2+q*.95),t*(.12+q*.57),'#e8f7ff',t*.05,fade*s.spotRipples*(s.dark?.55:.85));
        }
      }
      const spot=s.water?.spot;
      if(few&&spot?.complete&&spot.naturalWidth){
        const size=spot.height;
        for(const p of s.spots??[])if(p.x>=view.x-1&&p.y>=view.y-1&&p.x<=view.x+view.w&&p.y<=view.y+view.h)
          pen.image(spot as HTMLImageElement,[(Math.floor(clock*6+hash(p.x,p.y)*6)%(spot.naturalWidth/size))*size,0,size,size],(p.x-.15)*t,(p.y-.15)*t,t*1.3,t*1.3,s.dark?.7:1);
      }
      const animals=few?s.project.settings?.wildlife:undefined;
      if(animals){
        const sheets=new Map(animals.map(k=>[k.id,k.sheet?s.sheet?.(k.sheet):undefined] as const));
        for(const c of wild.list(animals,{map:s.map,view,time:clock,dark:s.dark,raining,actors:s.actors})){
          const strip=sheets.get(c.kind);if(!strip?.complete||!strip.naturalWidth)continue;
          const size=strip.height,w=c.size*t;
          if(s.critters){
            s.critters.push({key:c.kind+':'+c.key,band:c.lift>.25?'over':'standing',depth:c.y*t,x:c.x*t-w/2,y:(c.y-c.lift)*t-w*.82,w,h:w,
              picture:strip as HTMLImageElement,crop:[c.frame*size,0,size,size],alpha:c.alpha,flip:c.flip});
            continue;
          }
          pen.image(strip as HTMLImageElement,[c.frame*size,0,size,size],c.x*t-w/2,(c.y-c.lift)*t-w*.82,w,w,c.alpha*(s.dark?.6:1),0,c.flip);
        }
      }
      // Groves: the same fireflies, in the same corners, every clear night.
      if(few&&s.dark&&!raining)for(const grove of s.project.settings?.fireflyGroves??[]){
        if(grove.x+grove.radius+2<view.x||grove.y+grove.radius+2<view.y||grove.x-grove.radius-2>view.x+view.w||grove.y-grove.radius-2>view.y+view.h)continue;
        for(let i=0;i<grove.count;i++){
          const far=Math.sqrt(hash(i,grove.x,1))*grove.radius,turn=hash(i,grove.y,2)*Math.PI*2,a=clock*(.3+hash(i,3)*.4)+i;
          const x=grove.x+.5+Math.cos(turn)*far+Math.sin(a)*.8+Math.sin(a*2.7)*.25,y=grove.y+.5+Math.sin(turn)*far+Math.cos(a*.8)*.5,blink=Math.max(0,Math.sin(clock*1.6+i*2.4));
          halo(x,y,.3,'#d9ff6b',.15+blink*.65);dot(x,y,.034,'#f7ffb0',.4+blink*.6);
        }
      }
      for(const l of s.glows)halo(l.x+.5,l.y+.6,.95+.1*Math.sin(clock*1.7+l.x*7+l.y*3),l.color,.6);
      if(s.dark)for(const p of s.map.packProps??[]){
        if(p.x<view.x-4||p.y<view.y-4||p.x>view.x+view.w+4||p.y>view.y+view.h+4)continue;
        const own=defs.get(p.pack+':'+p.prop),def=own?.night?defs.get(p.pack+':'+own.night):own;if(!def?.glow&&def?.effect!=='fire')continue;
        const flicker=Math.sin(clock*7+p.x*5)*.5+Math.sin(clock*11.3+p.y*3)*.5;
        halo(p.x+.5,p.y+(def.effect==='fire'?.5:-.4),(def.effect==='fire'?1.7:1.25)+flicker*.1,def.glowColor??'#ffb45e',.2+flicker*.05);
      }
      const rules=few?s.project.settings?.particles??[]:[];
      const byProp=new Map<string,string[]>();
      for(const r of rules)for(const ref of r.props)byProp.set(ref,[...byProp.get(ref)??[],r.kind]);
      for(const p of few?s.map.packProps??[]:[]){
        if(p.x<view.x-2||p.y<view.y-2||p.x>view.x+view.w+2||p.y>view.y+view.h+4)continue;
        const ref=p.pack+':'+p.prop,def=defs.get(ref);if(!def)continue;
        const kinds=byProp.get(ref)??byProp.get(p.pack+':*')??[],seed=hash(p.x,p.y);
        const {left,top,w:dw,h:dh}=propDrawBounds(def,p.x,p.y),cx=left+dw/2,cy=top+dh*.35,ground=top+dh-.15;
        if(def.effect==='fire')for(let i=0;i<7;i++){
          const life=(clock/1.4+i/7+seed)%1,x=p.x+.5+Math.sin(life*7+i*2.4)*.22*life+(hash(i,p.x)-.5)*.3,y=p.y+.6-life*1.5;
          halo(x,y,.09,'#ffb347',(1-life)*.7);dot(x,y,.022,i%3?'#ffd166':'#ff7b29',1-life);
        }
        for(const kind of kinds){
          if(kind==='leaves'||kind==='petals'){
            const petals=kind==='petals';
            // Trees shed now and then; petals never stop.
            for(let i=0;i<(petals?9:3);i++){
              const span=petals?5:7,turn=clock/span+hash(p.x,p.y,i),life=turn%1;
              if(!petals&&hash(Math.floor(turn),p.x+i,p.y)>.8)continue;
              const x=cx+(hash(i,p.y,p.x)-.5)*dw*.8+Math.sin(life*9+i)*.18+life*.5,y=cy+(hash(p.y,i)-.5)*.5+life*(ground-cy);
              const color=petals?(i%3?'#ff9ec7':'#ffc4dd'):(s.dark?['#3f6b33','#5c6b2a']:['#6fae3f','#b9b23a'])[i%2];
              petal(x,y,(petals?.085:.12)*(.75+.25*Math.abs(Math.sin(life*14+i))),life*8+i+Math.sin(life*11)*.8,color,life>.85?(1-life)/.15:1);
            }
          }else if(kind==='pollen'){
            if(s.dark||raining)continue;
            for(let i=0;i<3;i++){const a=clock*.35+seed*9+i*2.1;dot(p.x+.5+Math.sin(a)*.45,p.y+.35+Math.cos(a*1.3+i)*.3-((clock*.08+i/3)%1)*.3,.034,'#fff2a8',.45+.35*Math.sin(a*2.2));}
          }else if(kind==='fireflies'){
            // Away from the groves they are few: one or two, here and there.
            if(!s.dark||raining||seed>.25)continue;
            for(let i=0;i<(seed>.12?2:1);i++){
              const a=clock*.5+seed*40+i*3.3,x=p.x+.5+Math.sin(a)*.9+Math.sin(a*2.7)*.3,y=p.y+Math.cos(a*.8)*.6+Math.sin(a*3.1)*.18,blink=Math.max(0,Math.sin(clock*1.9+seed*20+i*2));
              halo(x,y,.3,'#d9ff6b',.2+blink*.6);dot(x,y,.034,'#f7ffb0',.45+blink*.55);
            }
          }else if(kind==='spores'){
            for(let i=0;i<4;i++){
              const life=(clock/4+i/4+seed)%1,x=p.x+.5+Math.sin(life*5+i*1.9+seed*6)*.3,y=p.y+.6-life*.9,alpha=Math.sin(life*Math.PI)*(s.dark?.9:.35);
              if(s.dark)halo(x,y,.11,'#8ff5e0',alpha*.6);dot(x,y,.02,'#d5fff4',alpha);
            }
          }else if(kind==='drops'){
            if(clock>=drips)continue;
            const fade=Math.min(1,(drips-clock)/8);
            for(let i=0;i<4;i++){
              const life=(clock*.9+hash(i,p.x,p.y))%1,x=cx+(hash(p.x,i,p.y)-.5)*dw*.75,y=cy+life*life*(ground-cy);
              if(life<.9)pen.line([[x*t,y*t],[x*t,(y+.11)*t]],'#bfe4ff',t*.035,fade*.85);
              else pen.ring(x*t,ground*t,(life-.9)*t*1.4,(life-.9)*t*.5,'#bfe4ff',t*.025,fade*(1-life)*8);
            }
          }
        }
      }
      // Arriving in the middle of the rain, they are already inside.
      if(raining&&!antsAt)antsIn=1;
      antsIn=Math.max(0,Math.min(1,antsIn+(s.stormComing?1:-1)*Math.max(0,Math.min(1,clock-antsAt))/8));antsAt=clock;
      const nature=s.project.settings?.nature;
      if(nature&&few){
        const names=natureNames(nature),nest=s.sheet?.(nature.pack+':'+names.nest);
        for(const p of s.map.packProps??[]){
          if(p.x<view.x-3||p.y<view.y-1||p.x>view.x+view.w+3||p.y>view.y+view.h+4)continue;
          if(p.pack===nature.pack&&isAnthill(names,p.prop)){
            const big=isBig(names,p.prop);
            // Little dots going out and back along their own trails.
            for(let i=0;i<(big?14:5);i++){
              const a=hash(p.x,i,p.y)*Math.PI*2,far=.18+((clock*(.12+hash(i,p.x)*.1)+hash(i,p.y))%1)*(big?.75:.4),out=Math.sin(clock*.7+i)>0?far:(big?1:.65)-far;
              // Before a storm everyone heads for the hole, the stragglers last.
              const gone=Math.max(0,Math.min(1,antsIn*1.6-hash(i,p.y,3)*.6)),back=out*(1-gone);
              if(gone>=.97)continue;
              dot(p.x+.5+Math.cos(a)*back+Math.sin(clock*9+i)*.015,p.y+.72+Math.sin(a)*back*.55,.022,'#2a120c',.95);
            }
          }else if(nest?.complete&&nest.naturalWidth&&nature.nests.trees.includes(p.pack+':'+p.prop)&&hasNest(s.project.id,p.id,nature.nests.percent)){
            const def=defs.get(p.pack+':'+p.prop);if(!def)continue;
            const {left,top,w:nw,h:nh}=propDrawBounds(def,p.x,p.y);
            pen.image(nest as HTMLImageElement,[0,0,nest.height,nest.height],(left+nw*.5-.3)*t,(top+nh*.22)*t,t*.7,t*.7,s.dark?.6:1);
          }
        }
      }
      for(const [id,until] of swarms){
        const a=s.actors.find(x=>x.id===id);
        if(clock>until||!a){swarms.delete(id);continue;}
        for(let i=0;i<12;i++){
          const turn=clock*(5+hash(i,1)*4)+i*2.3,r=.25+hash(i,2)*.4;
          dot(a.x+.5+Math.cos(turn)*r,a.y+.15+Math.sin(turn*1.7)*r*.6,.035,'#ffd21f',1);dot(a.x+.5+Math.cos(turn)*r+.03,a.y+.15+Math.sin(turn*1.7)*r*.6,.022,'#2a1c05',1);
        }
      }
      for(const [id,c] of chases){
        const a=s.actors.find(x=>x.id===id);
        if(clock>c.until||!a){chases.delete(id);continue;}
        const mx=a.x-c.x,my=a.y-c.y,far=Math.hypot(mx,my);
        if(far>.01&&far<2){c.dx=mx/far;c.dy=my/far;}
        c.x=a.x;c.y=a.y;
        // A moment of surprise, then rounds: lagging behind for most of it, a quick dart at the end.
        const age=clock-c.from,round=Math.max(0,age-.9)/1.4,part=round%1;
        const lag=age<.9?1.3:part<.72?1.7*Math.sin(part/.72*Math.PI/2):1.7*(1-(part-.72)/.28);
        if(Math.floor(round)>c.stung){c.stung=Math.floor(round);c.sting();}
        for(let i=0;i<14;i++){
          const turn=clock*(5+hash(i,1)*4)+i*2.3,r=.2+hash(i,2)*.35,back=lag*(.7+hash(i,3)*.6),
            x=a.x+.5-c.dx*back+Math.cos(turn)*r,y=a.y+.2-c.dy*back+Math.sin(turn*1.7)*r*.6;
          dot(x,y,.035,'#ffd21f',1);dot(x+.03,y,.022,'#2a1c05',1);
        }
      }
      while(broken.length&&clock-broken[0].at>2.5)broken.shift();
      for(const b of broken){
        const life=(clock-b.at)/2.5;
        for(let i=0;i<30;i++){const a=hash(i,b.x,b.y)*Math.PI*2,far=life*(.5+hash(i,b.y)*1.6);dot(b.x+.5+Math.cos(a)*far+Math.sin(clock*12+i)*.03,b.y+.7+Math.sin(a)*far*.6,.024,'#2a120c',1-life);}
      }
      // What flies off the work, thrown out at the moment the tool lands.
      for(const w of s.work??[]){
        const dx=w.facing==='left'?-1:w.facing==='right'?1:0,dy=w.facing==='up'?-1:w.facing==='down'?1:0;
        const x=w.x+.5+dx*.65,y=w.y+.55+dy*.5,kind=w.kind;
        if(kind==='steam'){
          for(let i=0;i<5;i++){const life=(clock/1.6+i/5+hash(w.x,i))%1;dot(x+Math.sin(life*5+i*2)*.14,y-.3-life*.9,.07+life*.1,'#f2f2f6',Math.sin(life*Math.PI)*.45);}
          continue;
        }
        if(kind==='drops'){
          for(let i=0;i<10;i++){const life=(clock*1.6+i/10)%1,side=(hash(i,w.x,w.y)-.5)*.5,px=x-dx*.25*(1-life)+side*life,py=y-.45+life*life*.75;
            if(life<.85)pen.line([[px*t,py*t],[px*t,(py+.08)*t]],'#8fd0ff',t*.04,.95);
            else pen.ring(px*t,(y+.3)*t,(life-.8)*t*.8,(life-.8)*t*.32,'#cfe9ff',t*.025,(1-life)*6);}
          continue;
        }
        // Same beat as the swing of the tool.
        const now=performance.now()/600,stroke=Math.floor(now-.62),life=(now-.62-stroke)/.75;
        if(life>=1)continue;
        if(kind==='sparks'&&life<.18)halo(x,y,.4,'#fff1b0',1-life/.18);
        const soil=kind==='soil',dust=kind==='dust';
        for(let i=0;i<(soil||dust?11:9);i++){
          const side=(hash(stroke,i,w.x)-.5)*(dust?1.1:1.5),up=dust?.2+hash(i,stroke,w.y)*.3:.55+hash(i,stroke,w.y)*.8;
          const px=x+side*life,py=y-up*life+(dust?.2:1.4)*life*life,alpha=1-life*life;
          if(kind==='sparks'){
            const tail=Math.max(0,life-.09);
            if(s.dark)halo(px,py,.13,'#ffb347',alpha*.6);
            pen.line([[(x+side*tail)*t,(y-up*tail+1.4*tail*tail)*t],[px*t,py*t]],i%3?'#ffe27a':'#ff9a2e',t*.035,alpha);
          }else if(dust)dot(px,py,.05+life*.07,'#cdb996',(1-life)*.65);
          else if(soil){dot(px,py,.028+hash(i,w.y)*.035,['#7a5230','#946a41','#5c3d24'][i%3]!,alpha);}
          else if(kind==='fibers'){const turn=life*9+i,l=.07;pen.line([[(px-Math.cos(turn)*l)*t,(py-Math.sin(turn)*l)*t],[(px+Math.cos(turn)*l)*t,(py+Math.sin(turn)*l)*t]],['#9ccc55','#c9d96a','#6fa83c'][i%3]!,t*.03,alpha);}
          else petal(px,py,.085,life*10+i,['#c99254','#e3b878','#8d5f31'][i%3]!,alpha);
        }
      }
      // Letters rising from whoever sleeps, one after the other.
      for(const id of s.sleepers??[]){
        const a=s.actors.find(x=>x.id===id);if(!a||a.hidden)continue;
        for(let i=0;i<3;i++){
          const life=(clock/2.4+i/3+hash(a.x,a.y))%1,size=.07+life*.1,x=a.x+.62+life*.45+Math.sin(life*6)*.07,y=a.y-.25-life*.9,alpha=Math.min(1,life*5)*(1-life*life);
          const z=[[x*t,y*t],[(x+size)*t,y*t],[x*t,(y+size)*t],[(x+size)*t,(y+size)*t]] as [number,number][];
          pen.line(z,'#2b2250',t*.075,alpha);pen.line(z,'#ffffff',t*.035,alpha);
        }
      }
      for(let n=bursts.length-1;n>=0;n--){
        const b=bursts[n]!,age=(clock-b.at)/1.5,a=s.actors.find(x=>x.id===b.id);
        if(age>=1){bursts.splice(n,1);continue;}
        if(!a||a.hidden)continue;
        for(let i=0;i<7;i++){
          const life=age*1.35-i*.05;if(life<=0||life>=1)continue;
          const x=(a.x+.5+(hash(i,b.at)-.5)*1.2*Math.sqrt(life))*t,y=(a.y-.1-life*(.6+hash(b.at,i)*.7))*t,size=t*(.11+hash(i,i,b.at)*.06)*Math.min(1,life*6),alpha=1-life**3;
          const shape=b.kind==='stars'?Array.from({length:8},(_,k)=>{const q=k*Math.PI/4,r=k%2?size*.38:size*1.15;return [x+Math.cos(q)*r,y+Math.sin(q)*r] as const;})
            :Array.from({length:14},(_,k)=>{const q=k/14*Math.PI*2;return [x+size*Math.sin(q)**3,y-size*(13*Math.cos(q)-5*Math.cos(2*q)-2*Math.cos(3*q)-Math.cos(4*q))/16] as const;});
          pen.poly(shape,b.kind==='stars'?'#ffe45e':'#ff6b8f',alpha);
        }
      }
      // Dust kicked up on earth and sand, one puff every few steps.
      for(const a of s.actors){
        if(!a.moving||a.hidden||raining||clock-(stepped.get(a.id)??-1)<.22)continue;
        const ground=s.surfaceAt({x:Math.round(a.x),y:Math.round(a.y)});if(ground!=='terra'&&ground!=='areia')continue;
        stepped.set(a.id,clock);dust.push({x:a.x+.5,y:a.y+.92,at:clock,seed:dust.length+clock});
      }
      while(dust.length&&clock-dust[0].at>.7)dust.shift();
      for(const d of dust){
        const life=(clock-d.at)/.7;
        for(let i=0;i<4;i++)dot(d.x+(hash(d.seed,i)-.5)*(.2+life*.5),d.y-life*.16*hash(i,d.seed),.03+life*.025,'#cdb27c',(1-life)*.7);
      }
      for(const l of s.glows)if(l.sparkle)for(const [n,[dx,dy]] of [[.2,.45],[.8,.35],[.6,.85]].entries()){
        const phase=(clock/1.1+n/3+(l.x*7+l.y*3)%10/10)%1,size=Math.max(0,Math.sin(phase*Math.PI*2))*t*.13;if(size<=0)continue;
        const x=(l.x+dx)*t,y=(l.y+dy)*t;
        pen.poly(Array.from({length:8},(_,i)=>{const a=i*Math.PI/4,r=i%2?size*.28:size;return [x+Math.cos(a)*r,y+Math.sin(a)*r] as const;}),'#fff6b8',1);
      }
    }
  };
}

const FRAMES=6;
let glintArt:HTMLCanvasElement|undefined;
const glint=()=>{
  if(glintArt)return glintArt;
  const c=glintArt=document.createElement('canvas');c.width=56;c.height=16;
  const g=c.getContext('2d')!;g.strokeStyle='#a9dcff';g.lineWidth=3;g.lineCap='round';
  g.beginPath();g.moveTo(3,10);g.quadraticCurveTo(14,3,26,9);g.quadraticCurveTo(38,14,52,6);g.stroke();
  return c;
};
/** Foam where the sea meets sand and, now and then, a ring on open water. Nothing is kept: both follow the clock. */
function drawWater(pen:Pen,s:AirState,defs:ReadonlyMap<string,Parameters<typeof propBounds>[0]>,clock:number,raining:boolean){
  const {map,view}=s,t=map.tileSize,materials=map.materials;if(!materials)return;
  const ready=(i?:Strip)=>i&&i.complete&&i.naturalWidth?i:undefined,foam=ready(s.water?.foam),ripples=ready(s.water?.ripples);
  const is=(x:number,y:number,name:string)=>x>=0&&y>=0&&x<map.width&&y<map.height&&!!materials[y*map.width+x]?.endsWith(name);
  const x0=Math.max(0,Math.floor(view.x)-1),y0=Math.max(0,Math.floor(view.y)-1),x1=Math.min(map.width,Math.ceil(view.x+view.w)+1),y1=Math.min(map.height,Math.ceil(view.y+view.h)+1);
  const taken=new Set<number>(),take=(left:number,top:number,w:number,h:number)=>{for(let y=Math.floor(top);y<top+h;y++)for(let x=Math.floor(left);x<left+w;x++)taken.add(y*map.width+x);};
  for(const p of map.packProps??[]){
    if(p.x<x0-8||p.y<y0-8||p.x>x1+8||p.y>y1+8)continue;
    const def=defs.get(p.pack+':'+p.prop);if(!def)continue;
    const {left,top}=propBounds(def,p.x,p.y);take(left,top,def.w,def.h);
  }
  for(const b of s.afloat??[])take(b.x,b.y,b.w,b.h);
  const stamp=(strip:Strip,frame:number,x:number,y:number,turn:number)=>{
    const size=strip.height;pen.image(strip as HTMLImageElement,[frame*size,0,size,size],x*t-t/2,y*t-t/2,t,t,s.dark?.4:.9,turn);
  };
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
    const sea=is(x,y,':agua');
    if((!sea&&!is(x,y,':rio'))||taken.has(y*map.width+x)||map.overlays?.[y*map.width+x])continue;
    let shore=false;
    if(sea&&foam)for(const [dx,dy,turn] of [[0,-1,0],[0,1,Math.PI],[-1,0,-Math.PI/2],[1,0,Math.PI/2]] as const){
      if(!is(x+dx,y+dy,':areia'))continue;
      shore=true;
      // The wave rolls along the coast, so neighbours are a little out of step.
      const frame=Math.floor(clock*4+(x+y)*.7)%FRAMES;
      stamp(foam,frame,x+.5+dx*.4,y+.5+dy*.4,turn);
    }
    // Quiet glints of a lighter blue come and go on the water, drifting a little.
    if(!shore&&!ripples&&hash(x,y,5)<.07){
      const h=hash(x,y),light=Math.sin(clock*.9+h*40);
      if(light>0){
        const gx=(x+.5+Math.sin(clock*.5+h*9)*.18)*t,gy=(y+.3+hash(y,x)*.4)*t,art=glint();
        if(s.critters)s.critters.push({key:'glint:'+x+','+y,band:'ground',depth:1,x:gx-t*.35,y:gy-t*.1,w:t*.7,h:t*.2,picture:art,alpha:light*.8});
        else pen.image(art,undefined,gx-t*.35,gy-t*.1,t*.7,t*.2,light*(s.dark?.3:.8));
      }
    }
    if(!shore&&ripples&&hash(x,y,3)<.07){
      const beat=Math.floor(clock*6+hash(x,y)*24)%24;
      if(beat<FRAMES)stamp(ripples,beat,x+.5,y+.5,0);
    }
    // Rain rings the water; on a quiet day a fish stirs it now and then.
    const often=raining?.3:.012;
    if(!shore&&hash(x,y,11)<often){
      const span=raining?.9:4,turn=clock/span+hash(x,y,13),round=Math.floor(turn),life=(turn-round)*(raining?1:2.2);
      if(life<1){
        const cx=(x+.2+hash(round,x,y)*.6)*t,cy=(y+.2+hash(y,round,x)*.6)*t,r=t*(.06+life*(raining?.22:.42));
        pen.ring(cx,cy,r,r*.45,'#cfeaff',t*.025,(1-life)*(s.dark?.35:.75));
      }
    }
  }
}
