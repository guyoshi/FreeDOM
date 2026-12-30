/** The standard look of a character picking things up: each thing drops on the ground, is sucked into
 *  the character, which blinks, and the count over its head grows. Any "items.collected" event gets it. */
import {createCounter} from '../core/collect-counter.ts';
import type {Point} from '../core/model.ts';
import type {Pen} from '../runtime-phaser/pen.ts';

type Actor={id:string;x:number;y:number};
export type ItemLook={icon:string;image?:string};
type Piece={owner:string;item:string;count:number;from:Point;origin?:Point;i:number;start:number};
const DROP=300,REST=720,ARRIVE=1080,GAP=130,FLASH=240,MAX_PIECES=10;

export function createCollectFx(look:(item:string)=>ItemLook,arrived:()=>void=()=>{},/** A colour for things worth noticing, like a rare find. */shine:(item:string)=>string|undefined=()=>undefined){
  const counter=createCounter(),images=new Map<string,HTMLImageElement>(),flashes=new Map<string,number>();
  let pieces:Piece[]=[],dirty=false;
  const imageOf=(src:string)=>{let im=images.get(src);if(!im){im=new Image();im.src=src;images.set(src,im);}return im.complete&&im.naturalWidth?im:undefined;};
  const thing=(pen:Pen,item:string,x:number,y:number,size:number)=>{
    const l=look(item),im=l.image?imageOf(l.image):undefined;
    if(im){const k=size/Math.max(im.naturalWidth,im.naturalHeight),w=im.naturalWidth*k,h=im.naturalHeight*k;pen.image(im,undefined,x-w/2,y-h/2,w,h);return;}
    pen.text(l.icon,x,y,size*.85);
  };
  /** Pieces that reached the character are counted. */
  const settle=(now:number)=>{
    pieces=pieces.filter(p=>{
      if(now-p.start<ARRIVE)return true;
      counter.add(p.owner,p.item,p.count,p.start+ARRIVE);flashes.set(p.owner,p.start+ARRIVE);arrived();return false;
    });
  };
  return {
    add(owner:string,at:Point,items:readonly {item:string;count:number}[],origin?:Point){
      const now=performance.now();
      // Big amounts fly as at most ten pieces; the last one carries the rest.
      let i=pieces.filter(p=>p.owner===owner).length;
      for(const it of items){
        const n=Math.min(MAX_PIECES,it.count);
        for(let k=0;k<n;k++,i++)pieces.push({owner,item:it.item,count:k===n-1?it.count-n+1:1,from:at,origin,i,start:now+i*GAP});
      }
    },
    /** True while the character blinks after receiving something. */
    flash(owner:string){
      const now=performance.now();settle(now);
      const age=now-(flashes.get(owner)??-FLASH);return age>=0&&age<FLASH&&Math.floor(age/60)%2===0;
    },
    /** The counts to show over a character, oldest first. */
    lines(owner:string){const now=performance.now();settle(now);return counter.lines(owner,now);},
    /** True while something moves, plus one last frame to wipe it. */
    busy(){
      const now=performance.now();settle(now);
      const moving=pieces.length>0||counter.owners().some(o=>counter.lines(o,now).length>0),was=dirty;dirty=moving;return moving||was;
    },
    clear(){pieces=[];counter.clear();flashes.clear();},
    draw(pen:Pen,t:number,actors:readonly Actor[]){
      const now=performance.now();settle(now);
      for(const p of pieces){
        const age=now-p.start,a=actors.find(x=>x.id===p.owner);if(age<0||!a)continue;
        // Scattered around where it came from, always the same way for the same position in the burst.
        const angle=p.i*2.39996,gx=(p.from.x+.5+Math.cos(angle)*.45)*t,gy=(p.from.y+.65+Math.sin(angle)*.22)*t;
        let x=gx,y=gy,size=t*.5;
        if(age<DROP){const q=age/DROP;x=(p.from.x+.5)*t+(gx-(p.from.x+.5)*t)*q;y=gy-Math.sin(q*Math.PI)*t*.55-(1-q)*t*.3;if(p.origin){x=p.origin.x*t+(gx-p.origin.x*t)*q;y=p.origin.y*t+(gy-p.origin.y*t)*q*q;}}
        else if(age>REST){const q=((age-REST)/(ARRIVE-REST))**2;x=gx+((a.x+.5)*t-gx)*q;/* A leap into the bag, not a straight pull. */y=gy+((a.y+.45)*t-gy)*q-Math.sin((age-REST)/(ARRIVE-REST)*Math.PI)*t*.6;size*=1-q*.5;}
        if(age>=DROP&&age<=REST){
          pen.oval(gx,gy+size*.4,size*.35,size*.12,0,'#211d3a',.25);
          // It bounces twice, lower each time, before going to the bag.
          const q=(age-DROP)/(REST-DROP)/.8;if(q<1)y-=Math.abs(Math.sin(q*Math.PI*2))*(1-q)*t*.3;
        }
        // A short trail while it is pulled in.
        if(age>REST)for(const k of [.25,.5]){const q=((age-REST)/(ARRIVE-REST))**2*(1-k);pen.glow(gx+((a.x+.5)*t-gx)*q,gy+((a.y+.45)*t-gy)*q-Math.sin(Math.sqrt(q)*Math.PI)*t*.6,size*.4,'#fff3a6',.5-k*.6);}
        const colour=shine(p.item);
        if(colour){const beat=.75+.25*Math.sin(now/90+p.i);pen.glow(x,y,size*1.6*beat,colour,.85);}
        thing(pen,p.item,x,y,size);
      }
    }
  };
}
