/** Experience shown on the character: little golden balls that fly into it after a job, and a
 *  celebration when its bar fills. */
import type {Point} from '../core/model.ts';

type Actor={id:string;x:number;y:number};
type Orbs={owner:string;from?:Point;start:number};
const WAIT=350,FLY=650,GAP=80,BALLS=4,PARTY=1100;

export function createGrowthFx(arrived:(owner:string)=>void=()=>{}){
  let orbs:Orbs[]=[],parties:{owner:string;start:number}[]=[],dirty=false;
  const settle=(now:number)=>{
    orbs=orbs.filter(o=>{if(now-o.start<FLY+BALLS*GAP)return true;arrived(o.owner);return false;});
    parties=parties.filter(p=>now-p.start<PARTY);
  };
  return {
    /** Jobs done back to back share one flight. */
    add(owner:string,from?:Point){if(!orbs.some(o=>o.owner===owner))orbs.push({owner,from,start:performance.now()+WAIT});},
    party(owner:string){parties.push({owner,start:performance.now()});},
    busy(){const now=performance.now();settle(now);const moving=orbs.length>0||parties.length>0,was=dirty;dirty=moving;return moving||was;},
    clear(){orbs=[];parties=[];},
    draw(canvas:HTMLCanvasElement,t:number,actors:readonly Actor[]){
      const g=canvas.getContext('2d')!,now=performance.now();settle(now);g.save();
      const ball=(x:number,y:number,r:number,color='#ffd34d')=>{g.fillStyle=color;g.strokeStyle='#8a5a00';g.lineWidth=Math.max(1,r*.35);g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();g.stroke();};
      for(const o of orbs){
        const a=actors.find(x=>x.id===o.owner);if(!a)continue;
        const tx=(a.x+.5)*t,ty=(a.y+.45)*t,fx=o.from?(o.from.x+.5)*t:tx,fy=o.from?(o.from.y+.5)*t:ty-t*.2;
        for(let i=0;i<BALLS;i++){
          const q=(now-o.start-i*GAP)/FLY;if(q<0||q>1)continue;
          // Out in an arc first, then drawn in.
          const angle=i*1.9-2.4,swing=Math.sin(q*Math.PI),e=q*q;
          ball(fx+(tx-fx)*e+Math.cos(angle)*swing*t*.8,fy+(ty-fy)*e+Math.sin(angle)*swing*t*.6-swing*t*.3,t*.09*(1-q*.35));
        }
      }
      for(const p of parties){
        const a=actors.find(x=>x.id===p.owner);if(!a)continue;
        const q=(now-p.start)/PARTY,x=(a.x+.5)*t,y=(a.y+.3)*t;g.globalAlpha=1-q*q;
        g.strokeStyle='#fff3a6';g.lineWidth=t*.08;g.beginPath();g.arc(x,y,t*(.3+q*1.1),0,Math.PI*2);g.stroke();
        for(let i=0;i<10;i++){const angle=i*Math.PI/5,far=t*(.3+q*1.3);ball(x+Math.cos(angle)*far,y+Math.sin(angle)*far-Math.sin(q*Math.PI)*t*.3,t*.08,i%2?'#ff9fd0':'#ffd34d');}
        g.globalAlpha=1;
      }
      g.restore();
    }
  };
}
