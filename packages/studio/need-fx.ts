/** The standard balloon over a character that was asked for something it cannot do yet: what is
 *  missing, as icons. Any "items.missing" event gets it (tools today, building materials later). */
import type {ItemLook} from './collect-fx.ts';

type Actor={id:string;x:number;y:number};
export const NEED_LIFE=3000;

export function createNeedFx(look:(item:string)=>ItemLook){
  const shown=new Map<string,{items:readonly {item:string;count:number}[];at:number;held?:boolean}>(),images=new Map<string,HTMLImageElement>();
  let dirty=false;
  const imageOf=(src:string)=>{let im=images.get(src);if(!im){im=new Image();im.src=src;images.set(src,im);}return im.complete&&im.naturalWidth?im:undefined;};
  const alive=(now:number)=>{for(const [owner,b] of shown)if(!b.held&&now-b.at>=NEED_LIFE)shown.delete(owner);return shown;};
  return {
    add(owner:string,items:readonly {item:string;count:number}[]){shown.set(owner,{items,at:performance.now()});},
    /** Keeps the balloon up for as long as the character is waiting; pass nothing when it stops. */
    hold(owner:string,items?:readonly {item:string;count:number}[]){
      const b=shown.get(owner);
      if(items)shown.set(owner,{items,at:b?.at??performance.now(),held:true});
      else if(b?.held)shown.delete(owner);
    },
    /** True while a balloon is up, plus one last frame to wipe it. */
    busy(){const moving=alive(performance.now()).size>0,was=dirty;dirty=moving;return moving||was;},
    clear(){shown.clear();},
    draw(canvas:HTMLCanvasElement,t:number,actors:readonly Actor[],/** Width of the map in map pixels. */ wide=canvas.width){
      const g=canvas.getContext('2d')!,now=performance.now();g.save();g.textBaseline='middle';g.textAlign='left';
      for(const [owner,b] of alive(now)){
        const a=actors.find(x=>x.id===owner);if(!a)continue;
        const age=now-b.at,icon=t*.6,pad=t*.18;
        g.font=`900 ${t*.34}px Nunito,system-ui`;
        // Hunger and tiredness speak for themselves: only the icons.
        const full=b.items.some(i=>i.item==='need:bag'),title=full?'Cheia':b.items.every(i=>i.item.startsWith('need:'))?'':'Falta',parts=b.items.map(i=>({...i,text:i.count>1?'×'+i.count:''}));
        const width=pad*2+g.measureText(title).width+parts.reduce((w,p)=>w+pad*.6+icon+(p.text?g.measureText(p.text).width:0),0);
        const height=icon+pad*1.4,cx=(a.x+.5)*t,x=Math.max(2,Math.min(wide-width-2,cx-width/2)),y=Math.max(2,a.y*t-t*1.15-height),mid=y+height/2;
        g.globalAlpha=!b.held&&age>NEED_LIFE-400?(NEED_LIFE-age)/400:1;
        // It keeps pulsing from its tip while it is up.
        const beat=Math.sin(now/175)**2;
        g.save();g.translate(cx,y+height);g.scale(1+beat*.14,1+beat*.14);g.translate(-cx,-(y+height));
        g.fillStyle='#fff8e7';g.strokeStyle=beat>.5?'#c0392b':'#211d3a';g.lineWidth=3;
        g.beginPath();g.roundRect(x,y,width,height,height/2.6);g.fill();g.stroke();
        g.beginPath();g.moveTo(cx-t*.12,y+height);g.lineTo(cx,y+height+t*.18);g.lineTo(cx+t*.12,y+height);g.fill();g.stroke();
        g.fillRect(cx-t*.12+1,y+height-3,t*.24-2,4);
        g.fillStyle=full?'#c0392b':'#211d3a';g.fillText(title,x+pad,mid);g.fillStyle='#211d3a';
        let left=x+pad+g.measureText(title).width;
        for(const p of parts){
          left+=pad*.6;const l=look(p.item),im=l.image?imageOf(l.image):undefined;
          if(im){const k=icon/Math.max(im.naturalWidth,im.naturalHeight);g.drawImage(im,left+(icon-im.naturalWidth*k)/2,mid-im.naturalHeight*k/2,im.naturalWidth*k,im.naturalHeight*k);}
          else{g.font=`${icon*.8}px system-ui`;g.fillText(l.icon,left,mid);g.font=`900 ${t*.34}px Nunito,system-ui`;}
          left+=icon;if(p.text){g.fillText(p.text,left,mid);left+=g.measureText(p.text).width;}
        }
        g.restore();
      }
      g.restore();
    }
  };
}
