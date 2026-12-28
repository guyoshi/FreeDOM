/** Drawn over the map: the rod and line while someone fishes, the catch, and "+1" over heads. */
import type {Game} from '../core/game.ts';
import {fishSprite} from '../core/fish-sprite.ts';

type Actor={id:string;x:number;y:number};
type Pop={id:string;start:number;kind:'item'|'miss';item:string;count:number};
const LIFE=2400,ICONS:Record<string,string>={madeira:'🪵',pedra:'🪨',planta:'🌿',wood:'🪵',berry:'🫐'};

export function createFishingFx(){
  const fish=new Image();fish.src=fishSprite;
  let pops:Pop[]=[],dirty=false;
  const add=(id:string,kind:Pop['kind'],item='',count=0)=>pops.push({id,kind,item,count,start:performance.now()});
  const drawFish=(g:CanvasRenderingContext2D,x:number,y:number,w:number,angle=0,flip=false)=>{
    if(!fish.complete)return;
    g.save();g.translate(x,y);g.rotate(angle);if(flip)g.scale(-1,1);g.drawImage(fish,-w/2,-w/3,w,w*2/3);g.restore();
  };
  return {
    gained:(id:string,item:string,count:number)=>add(id,'item',item,count),
    missed:(id:string)=>add(id,'miss'),
    /** True while something moves, plus one last frame to wipe it. */
    busy(game:Game,actors:readonly Actor[]){
      const now=pops.length>0||actors.some(a=>game.sim.fishing(a.id)),was=dirty;dirty=now;return now||was;
    },
    draw(canvas:HTMLCanvasElement,game:Game,actors:readonly Actor[]){
      const g=canvas.getContext('2d')!,t=game.map.tileSize,now=performance.now();
      g.save();g.lineCap='round';
      for(const a of actors){
        const f=game.sim.fishing(a.id);if(!f)continue;
        const u=t*1.35,cx=(a.x+.5)*t,cy=(a.y+.2)*t,wx=(f.water.x+.5)*t,wy=(f.water.y+.55)*t,side=wx<cx?-1:1;
        const effort=f.phase==='reel'?Math.sin(now/45)*t*.04:0,cast=f.phase==='cast'?f.t:1;
        // The rod leans back before the throw and bends while the fish fights.
        const hx=cx+side*u*.16+effort,hy=cy+u*.06;
        const tipX=hx+side*u*(f.phase==='cast'?-.45+f.t*1.05:f.phase==='reel'?.42:.6),tipY=hy-u*(f.phase==='reel'?.42+Math.abs(effort)/t:.62);
        g.strokeStyle='#7a4b22';g.lineWidth=u*.07;g.beginPath();g.moveTo(hx,hy);g.quadraticCurveTo(hx+side*u*.22,tipY-u*(f.phase==='reel'?.28:.04),tipX,tipY+(f.phase==='reel'?u*.14:0));g.stroke();
        const endX=tipX+(wx-tipX)*cast,endY=tipY+(wy-tipY)*cast-Math.sin(cast*Math.PI)*u*.8;
        const bob=f.phase==='wait'?Math.sin(now/260)*u*.03:f.phase==='reel'?Math.sin(now/60)*u*.09:0;
        g.strokeStyle='#ffffffcc';g.lineWidth=1.5;g.beginPath();g.moveTo(tipX,tipY+(f.phase==='reel'?u*.14:0));
        g.quadraticCurveTo((tipX+endX)/2,(tipY+endY)/2+(f.phase==='reel'?0:u*.18),endX,endY+bob);g.stroke();
        if(cast===1){
          // Ripples around the float, and splashes while reeling.
          g.strokeStyle='#ffffff99';const r=(now/900)%1;
          g.beginPath();g.ellipse(wx,wy,u*(.12+r*.28),u*(.05+r*.12),0,0,Math.PI*2);g.stroke();
          if(f.phase==='reel')for(let i=0;i<6;i++){const k=(now/300+i/6)%1,dx=(i-2.5)*u*.11;g.fillStyle='#e7f8ff';g.beginPath();g.arc(wx+dx*k*1.6,wy-Math.sin(k*Math.PI)*u*.35,u*.035*(1-k),0,Math.PI*2);g.fill();}
        }
        g.fillStyle='#e8505b';g.strokeStyle='#211d3a';g.beginPath();g.arc(endX,endY+bob,u*.075,0,Math.PI*2);g.fill();g.stroke();
        // The fish comes to the float while waiting, then is dragged towards the shore.
        if(f.phase==='wait'&&f.t>.35){const k=(f.t-.35)/.65;g.globalAlpha=.55*k;drawFish(g,wx+side*u*(1.4-1.4*k),wy+u*.14+Math.sin(now/180)*u*.05,u*.55,0,side<0);g.globalAlpha=1;}
        if(f.phase==='reel'){const k=f.t*.75;g.globalAlpha=.8;drawFish(g,endX+(cx-endX)*k+Math.sin(now/70)*u*.12,wy+u*.1+(cy+u*.3-wy)*k,u*.55,Math.sin(now/90)*.5,side<0);g.globalAlpha=1;
          // Effort: sweat drops and an exclamation over the head.
          g.fillStyle='#8fd8ff';for(const s of [-1,1]){const k2=(now/420+(s+1)/4)%1;g.beginPath();g.arc(cx+s*u*(.26+k2*.2),a.y*t-u*.05+k2*u*.18,u*.045*(1-k2*.6),0,Math.PI*2);g.fill();}
          g.font=`900 ${u*.42}px Nunito,system-ui`;g.textAlign='center';g.lineWidth=4;g.strokeStyle='#211d3a';g.fillStyle='#ffc94d';g.strokeText('!',cx,a.y*t-u*.42);g.fillText('!',cx,a.y*t-u*.42);}
      }
      pops=pops.filter(p=>now-p.start<LIFE);
      for(const p of pops){
        const a=actors.find(x=>x.id===p.id);if(!a)continue;
        const k=(now-p.start)/LIFE,x=(a.x+.5)*t,y=a.y*t-t*.3-Math.min(1,k*1.6)*t*.55;
        g.globalAlpha=k>.75?(1-k)/.25:1;g.textAlign='center';g.textBaseline='middle';g.lineWidth=4;g.strokeStyle='#211d3a';
        g.font=`900 ${t*.6}px Nunito,system-ui`;
        const text=p.kind==='miss'?'escapou…':'+'+p.count;g.fillStyle=p.kind==='miss'?'#cfd6ff':'#8dff9d';
        const tx=p.kind==='miss'?x:x+t*.55;g.strokeText(text,tx,y);g.fillText(text,tx,y);
        if(p.kind==='item'){
          if(p.item==='peixe')drawFish(g,x-t*.4,y,t*1.05,Math.sin(now/120)*.18);
          else{g.font=`${t*.66}px system-ui`;g.fillStyle='#fff';g.fillText(ICONS[p.item]??'📦',x-t*.35,y);}
        }
        g.globalAlpha=1;
      }
      g.restore();
    }
  };
}
