/** Walking through mist: whoever moves under an overcast sky stirs it, leaving wisps that
 *  roll to both sides of the path, grow and fade. Presentation only. */
import type {Pen,Picture} from '../runtime-phaser/pen.ts';

type Walker={id:string;x:number;y:number;hidden?:boolean};
type Wisp={x:number;y:number;dx:number;dy:number;born:number;size:number};
const LIFE=1500,/** Tiles walked between two wisps. */ STEP=.22,MOST=240;

export function createMistTrail(){
  let art:HTMLCanvasElement|undefined,wisps:Wisp[]=[],count=0;
  const last=new Map<string,{x:number;y:number}>();
  const puff=()=>{
    if(art)return art;
    art=document.createElement('canvas');art.width=art.height=64;
    const g=art.getContext('2d')!,soft=g.createRadialGradient(32,32,0,32,32,32);
    soft.addColorStop(0,'rgba(240,244,250,1)');soft.addColorStop(.55,'rgba(240,244,250,.6)');soft.addColorStop(1,'rgba(240,244,250,0)');
    g.fillStyle=soft;g.fillRect(0,0,64,64);return art;
  };
  return {
    draw(pen:Pen,walkers:readonly Walker[],tile:number,on:boolean,now=performance.now()){
      if(on)for(const w of walkers){
        if(w.hidden){last.delete(w.id);continue;}
        const from=last.get(w.id);
        if(!from){last.set(w.id,{x:w.x,y:w.y});continue;}
        const mx=w.x-from.x,my=w.y-from.y,d=Math.hypot(mx,my);
        if(d<STEP)continue;
        from.x=w.x;from.y=w.y;
        // A jump (arriving, being placed elsewhere) stirs nothing.
        if(d>2)continue;
        for(const side of [-1,1]){const k=count++;
          wisps.push({x:w.x+.5-mx/d*.25,y:w.y+.8-my/d*.2,dx:-my/d*side*.55-mx/d*.2,dy:mx/d*side*.35-my/d*.2,born:now,size:.8+(k*.618%1)*.5});}
      }else last.clear();
      wisps=wisps.filter(p=>now-p.born<LIFE).slice(-MOST);
      for(const p of wisps){
        const t=(now-p.born)/LIFE,ease=1-(1-t)**2,size=p.size*(.7+ease*1.1)*tile;
        pen.image(puff() as Picture,undefined,(p.x+p.dx*ease)*tile-size/2,(p.y+p.dy*ease)*tile-size*.3,size,size*.6,.34*Math.min(1,t*6)*(1-t));
      }
    }
  };
}
