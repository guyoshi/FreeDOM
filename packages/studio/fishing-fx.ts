/** Drawn over the map: the rod and line while someone fishes, and the fish that got away. */
import type {Game} from '../core/game.ts';
import type {Pen} from '../runtime-phaser/pen.ts';
import {fishSprite,fishArt} from '../core/fish-sprite.ts';
import type {RodArt,Sheet} from './camp-art.ts';

type Actor={id:string;x:number;y:number};
type Pop={id:string;start:number};
const LIFE=2400;

export function createFishingFx(art?:()=>RodArt|undefined){
  const sprites=new Map<string,HTMLImageElement>();
  let pops:Pop[]=[],dirty=false;
  const drawFish=(pen:Pen,x:number,y:number,w:number,angle=0,flip=false,item="peixe",alpha=1)=>{
    let fish=sprites.get(item);if(!fish){fish=new Image();fish.src=fishArt(item)?.image??fishSprite;sprites.set(item,fish);}
    if(!fish.complete||!fish.naturalWidth)return;
    pen.image(fish,undefined,x-w/2,y-w/3,w,w*2/3,alpha,angle,flip);
  };
  /** A bent line, as the points of its curve. */
  const curve=(x0:number,y0:number,cx:number,cy:number,x1:number,y1:number)=>Array.from({length:11},(_,i)=>{const k=i/10,a=(1-k)*(1-k),b=2*(1-k)*k,d=k*k;return [a*x0+b*cx+d*x1,a*y0+b*cy+d*y1] as const;});
  const picture=(pen:Pen,s:Sheet,x:number,y:number,size:number,angle=0)=>{
    const [bx,by,bw,bh]=s.box,frame=s.fps?Math.floor(performance.now()/1000*s.fps)%s.frames:0;
    pen.image(s.image,[bx+frame*bw,by,bw,bh],x-size/2,y-size/2,size,size,1,angle);
  };
  return {
    missed:(id:string)=>pops.push({id,start:performance.now()}),
    /** True for a moment after this character's catch got away. */
    escaped:(id:string)=>pops.some(p=>p.id===id&&performance.now()-p.start<LIFE),
    /** True while something moves, plus one last frame to wipe it. */
    busy(game:Game,actors:readonly Actor[]){
      const now=pops.length>0||actors.some(a=>game.sim.fishing(a.id)),was=dirty;dirty=now;return now||was;
    },
    draw(pen:Pen,game:Game,actors:readonly Actor[]){
      const t=game.map.tileSize,now=performance.now();
      for(const a of actors){
        const f=game.sim.fishing(a.id);if(!f)continue;
        const u=t*1.35,cx=(a.x+.5)*t,cy=(a.y+.2)*t,wx=(f.water.x+.5)*t,wy=(f.water.y+.55)*t,side=wx<cx?-1:1;
        const dx=f.water.x-a.x,dy=f.water.y-a.y,way=Math.abs(dx)>=Math.abs(dy)?side<0?'left':'right':dy>0?'down':'up',set=art?.(),rod=set?.rod[way];
        const effort=f.phase==='reel'?Math.sin(now/45)*t*.04:0,cast=f.phase==='cast'?f.t:1;
        // The rod leans back before the throw and bends while the fish fights.
        const hx=cx+side*u*.16+effort,hy=cy+u*.06;
        let tipX=hx+side*u*(f.phase==='cast'?-.45+f.t*1.05:f.phase==='reel'?.42:.6),tipY=hy-u*(f.phase==='reel'?.42+Math.abs(effort)/t:.62),sag=f.phase==='reel'?u*.14:0;
        if(rod){
          // The picture turns about the hand: back before the throw, shaking while the fish pulls.
          const size=t*1.3,turn=side*(f.phase==='cast'?-(1-f.t)*.9:f.phase==='reel'?Math.sin(now/45)*.09:0),cos=Math.cos(turn),sin=Math.sin(turn);
          const gx=cx+(way==='left'?-.12:way==='right'?.12:way==='up'?.24:.16)*t,gy=cy+(way==='up'?.3:.45)*t;
          const at=(px:number,py:number)=>{const ox=(px-rod.grip[0])*size,oy=(py-rod.grip[1])*size;return [gx+ox*cos-oy*sin,gy+ox*sin+oy*cos] as const;};
          const [mx,my]=at(.5,.5);picture(pen,rod.sheet,mx,my,size,turn);[tipX,tipY]=at(...rod.tip);sag=0;
        }else pen.line(curve(hx,hy,hx+side*u*.22,tipY-u*(f.phase==='reel'?.28:.04),tipX,tipY+sag),'#7a4b22',u*.07);
        // Reeling draws the line in: float and fish travel together from the cast spot to the angler's feet.
        const pull=f.phase==='reel'?f.t*.8:0,hookX=wx+(cx-wx)*pull+(f.phase==='reel'?Math.sin(now/70)*u*.08:0),hookY=wy+(cy+u*.45-wy)*pull;
        const endX=tipX+(hookX-tipX)*cast,endY=tipY+(hookY-tipY)*cast-Math.sin(cast*Math.PI)*u*.8;
        const bob=f.phase==='wait'?Math.sin(now/260)*u*.03:f.phase==='reel'?Math.sin(now/60)*u*.09:0;
        // Slack and drifting while waiting; bowing from side to side and trembling while the fish pulls.
        const bowX=f.phase==='reel'?Math.sin(now/85)*u*.18:Math.sin(now/650)*u*.08,bowY=f.phase==='reel'?Math.sin(now/55)*u*.07:u*.18+Math.sin(now/430)*u*.03;
        pen.line(curve(tipX,tipY+sag,(tipX+endX)/2+(cast===1?bowX:0),(tipY+endY)/2+bowY,endX,endY+bob),'#ffffff',1,.8);
        if(cast===1){
          // Ripples around the float, and splashes while reeling.
          const r=(now/900)%1;
          // The float hits the water: a crown of drops.
          if(f.phase==='wait'&&f.t<.22){const k=f.t/.22;for(let i=0;i<12;i++){const a=i/12*Math.PI*2,far=u*(.1+k*.45);pen.dot(hookX+Math.cos(a)*far,hookY+Math.sin(a)*far*.4-Math.sin(k*Math.PI)*u*(.35+(i%3)*.12),u*.05*(1-k*.6),'#e7f8ff');}}
          pen.ring(hookX,hookY,u*(.12+r*.28),u*(.05+r*.12),'#ffffff',1,.7*(1-r));
          if(f.phase==='reel')for(let i=0;i<10;i++){const k=(now/300+i/10)%1,dx=(i-4.5)*u*.07;pen.dot(hookX+dx*k*2,hookY-Math.sin(k*Math.PI)*u*(.3+(i%3)*.08),u*.035*(1-k),'#e7f8ff');}
        }
        // The float sits still while waiting and goes under on the bite.
        if(set)picture(pen,f.phase==='reel'?set.bite:set.float,endX,endY+bob,t*.6);
        else{pen.oval(endX,endY+bob,u*.09,u*.09,0,'#211d3a');pen.oval(endX,endY+bob,u*.07,u*.07,0,'#e8505b');}
        // The fish comes to the float while waiting, then is dragged towards the shore.
        if(f.phase==='wait'&&f.t>.35){const k=(f.t-.35)/.65;drawFish(pen,wx+side*u*(1.4-1.4*k),wy+u*.14+Math.sin(now/180)*u*.05,u*.55,0,side<0,f.item,.55*k);}
        if(f.phase==='reel'){drawFish(pen,endX+side*u*.24,endY+bob+u*.06,u*.55,Math.sin(now/90)*.4,side<0,f.item,.95);
          // Effort: sweat drops.
          for(const s of [-1,1]){const k2=(now/420+(s+1)/4)%1;pen.oval(cx+s*u*(.26+k2*.2),a.y*t-u*.05+k2*u*.18,u*.045*(1-k2*.6),u*.045*(1-k2*.6),0,'#8fd8ff');}
        }
      }
      pops=pops.filter(p=>now-p.start<LIFE);
    }
  };
}
