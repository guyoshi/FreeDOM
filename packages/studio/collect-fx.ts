/** The standard look of a character picking things up: each thing drops on the ground, is sucked into
 *  the character, which blinks, and the count over its head grows. Any "items.collected" event gets it. */
import {createCounter,LINE_LIFE} from '../core/collect-counter.ts';
import type {Point} from '../core/model.ts';

type Actor={id:string;x:number;y:number};
export type ItemLook={icon:string;image?:string};
type Piece={owner:string;item:string;count:number;from:Point;origin?:Point;i:number;start:number};
const DROP=300,REST=560,ARRIVE=920,GAP=130,FLASH=240,MAX_PIECES=10;

export function createCollectFx(look:(item:string)=>ItemLook,arrived:()=>void=()=>{}){
  const counter=createCounter(),images=new Map<string,HTMLImageElement>(),flashes=new Map<string,number>(),rise=new Map<string,number>();
  let pieces:Piece[]=[],dirty=false;
  const imageOf=(src:string)=>{let im=images.get(src);if(!im){im=new Image();im.src=src;images.set(src,im);}return im.complete&&im.naturalWidth?im:undefined;};
  const thing=(g:CanvasRenderingContext2D,item:string,x:number,y:number,size:number)=>{
    const l=look(item),im=l.image?imageOf(l.image):undefined;
    if(im){const k=size/Math.max(im.naturalWidth,im.naturalHeight);g.drawImage(im,x-im.naturalWidth*k/2,y-im.naturalHeight*k/2,im.naturalWidth*k,im.naturalHeight*k);return;}
    g.font=`${size*.85}px system-ui`;g.textAlign='center';g.textBaseline='middle';g.fillStyle='#fff';g.fillText(l.icon,x,y);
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
    /** True while something moves, plus one last frame to wipe it. */
    busy(){
      const now=performance.now();settle(now);
      const moving=pieces.length>0||counter.owners().some(o=>counter.lines(o,now).length>0),was=dirty;dirty=moving;return moving||was;
    },
    clear(){pieces=[];counter.clear();flashes.clear();rise.clear();},
    /** `lift` raises the count above whatever sits over a character's head (name tag, balloon). */
    draw(canvas:HTMLCanvasElement,t:number,actors:readonly Actor[],lift:(id:string)=>number=()=>0){
      const g=canvas.getContext('2d')!,now=performance.now();settle(now);g.save();
      for(const p of pieces){
        const age=now-p.start,a=actors.find(x=>x.id===p.owner);if(age<0||!a)continue;
        // Scattered around where it came from, always the same way for the same position in the burst.
        const angle=p.i*2.39996,gx=(p.from.x+.5+Math.cos(angle)*.45)*t,gy=(p.from.y+.65+Math.sin(angle)*.22)*t;
        let x=gx,y=gy,size=t*.5;
        if(age<DROP){const q=age/DROP;x=(p.from.x+.5)*t+(gx-(p.from.x+.5)*t)*q;y=gy-Math.sin(q*Math.PI)*t*.55-(1-q)*t*.3;if(p.origin){x=p.origin.x*t+(gx-p.origin.x*t)*q;y=p.origin.y*t+(gy-p.origin.y*t)*q*q;}}
        else if(age>REST){const q=((age-REST)/(ARRIVE-REST))**2;x=gx+((a.x+.5)*t-gx)*q;y=gy+((a.y+.45)*t-gy)*q;size*=1-q*.5;}
        g.fillStyle='#211d3a40';if(age>=DROP&&age<=REST){g.beginPath();g.ellipse(gx,gy+size*.4,size*.35,size*.12,0,0,Math.PI*2);g.fill();}
        thing(g,p.item,x,y,size);
      }
      for(const owner of counter.owners()){
        const a=actors.find(x=>x.id===owner),list=counter.lines(owner,now);if(!a)continue;
        for(const [index,line] of list.entries()){
          const id=owner+'/'+line.item,slot=list.length-1-index,from=rise.get(id),level=now-line.at<30||from===undefined?slot:from+(slot-from)*.25;
          rise.set(id,level);
          const age=now-line.at,pop=age<140?1+.25*(1-age/140):1,y=a.y*t-t*.35-lift(owner)-level*t*.6;
          g.globalAlpha=age>LINE_LIFE-400?(LINE_LIFE-age)/400:1;
          g.font=`900 ${t*.44*pop}px Nunito,system-ui`;
          const text='+'+line.count,icon=t*.55,x=(a.x+.5)*t-(g.measureText(text).width+icon)/2;
          g.textAlign='left';g.textBaseline='middle';g.lineWidth=4;g.strokeStyle='#211d3a';g.fillStyle='#8dff9d';
          g.strokeText(text,x,y);g.fillText(text,x,y);thing(g,line.item,x+g.measureText(text).width+icon*.6,y,icon);g.globalAlpha=1;
        }
      }
      g.restore();
    }
  };
}
