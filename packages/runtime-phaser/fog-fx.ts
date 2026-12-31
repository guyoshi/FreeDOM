/** Fog over the closed parts of the map, on the Phaser screen: a soft body the shape of the area,
 *  slow clouds inside and puffs along its edge. It lies over the ground and behind everything that stands
 *  outside it, and hides what stands inside. When an area opens, a wavy front runs in from the open side:
 *  the puffs it reaches come loose, rise and melt away, and what was under them appears. */
import Phaser from 'phaser';
import type {FogGrid} from '../core/fog.ts';

/** `lift` goes from 0 (closed) to 1 (gone). */
export type FogLook={areas:readonly {id:string;grid:FogGrid;lift:number}[];tile:number};
export type Fog={show(look:FogLook|undefined):void;freeze(still:boolean):void;
  /** How much the fog hides a point of the map, in pixels: 0 in the open, 1 under it. */ cover(x:number,y:number):number;
  /** Changes whenever `cover` may answer something else. */ readonly turn:number};
const PUFF=128,BODY=0xe9eff7,SHADE=0xc9d5e6,/** Pixels of the body per tile. */ FINE=2,/** Tiles the front runs before the rest just fades. */ RUN=30;
/** The same puffs every time, without touching the dice of the game. */
const dice=(n:number)=>{const v=Math.sin(n*127.1+311.7)*43758.5453;return v-Math.floor(v);};
const clamp=(n:number)=>Math.max(0,Math.min(1,n)),smooth=(n:number)=>{const k=clamp(n);return k*k*(3-2*k);};
/** The soft round cloud every fog is made of. */
export function art(scene:Phaser.Scene){
  if(scene.textures.exists('fog-puff'))return;
  const puff=scene.textures.createCanvas('fog-puff',PUFF,PUFF)!,soft=puff.context.createRadialGradient(PUFF/2,PUFF/2,0,PUFF/2,PUFF/2,PUFF/2);
  soft.addColorStop(0,'rgba(255,255,255,1)');soft.addColorStop(.45,'rgba(255,255,255,.85)');soft.addColorStop(.75,'rgba(255,255,255,.3)');soft.addColorStop(1,'rgba(255,255,255,0)');
  puff.context.fillStyle=soft;puff.context.fillRect(0,0,PUFF,PUFF);puff.refresh();
}
/** Tiles from every cell of an area to the nearest cell in the open, walking in from its edge. */
export function fogDepths(grid:FogGrid,others:readonly FogGrid[]){
  const {w,h,cells}=grid,out=new Float32Array(w*h),D=Math.SQRT2;
  for(let i=0;i<out.length;i++)out[i]=cells[i]||others.some(o=>o.cells[i])?1e6:0;
  const near=(i:number,j:number,step:number)=>{if(out[j]+step<out[i])out[i]=out[j]+step;};
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;if(!out[i])continue;if(x)near(i,i-1,1);if(y){near(i,i-w,1);if(x)near(i,i-w-1,D);if(x<w-1)near(i,i-w+1,D);}}
  for(let y=h-1;y>=0;y--)for(let x=w-1;x>=0;x--){const i=y*w+x;if(!out[i])continue;if(x<w-1)near(i,i+1,1);if(y<h-1){near(i,i+w,1);if(x)near(i,i+w-1,D);if(x<w-1)near(i,i+w+1,D);}}
  return out;
}
type Puff={image:Phaser.GameObjects.Image;x:number;y:number;size:number;seed:number;/** Tiles from the open. */ far:number;alpha:number;/** Seen only while it comes loose. */ loose:boolean};
type Bank={grid:FogGrid;depths:Float32Array;/** The same, uneven, per pixel of the body. */ front:Float32Array;texture:Phaser.Textures.CanvasTexture;pixels:ImageData;body:Phaser.GameObjects.Image;puffs:Puff[];lift:number;drawn:number};
/** `depth` is over the ground; `ahead`, over what stands on it, for the clouds that come loose. */
export function createFog(scene:Phaser.Scene,depth:number,ahead:number):Fog{
  const banks=new Map<string,Bank>();
  let built='',still=false,time=0,tile=32,turn=0,count=0;
  const drop=(id:string)=>{const b=banks.get(id);if(!b)return;b.body.destroy();for(const p of b.puffs)p.image.destroy();scene.textures.remove(b.texture.key);banks.delete(id);turn++;};
  const front=(lift:number)=>lift<=0?-1:lift**1.7*RUN;
  const build=(id:string,grid:FogGrid,others:FogGrid[])=>{
    art(scene);
    const {w,h}=grid,depths=fogDepths(grid,others),W=w*FINE,H=h*FINE,uneven=new Float32Array(W*H);
    // Between cell centres the depth is blended, then bent by slow waves so the edge billows.
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){
      const fx=Math.max(0,Math.min(w-1,(x+.5)/FINE-.5)),fy=Math.max(0,Math.min(h-1,(y+.5)/FINE-.5)),x0=Math.floor(fx),y0=Math.floor(fy),x1=Math.min(w-1,x0+1),y1=Math.min(h-1,y0+1),kx=fx-x0,ky=fy-y0;
      const at=(cx:number,cy:number)=>grid.cells[cy*w+cx]?depths[cy*w+cx]:depths[cy*w+cx]?-1e6:0;
      const corners=[at(x0,y0),at(x1,y0),at(x0,y1),at(x1,y1)];
      // Next to another closed area there is no edge to soften: that area carries on from here.
      if(corners.some(c=>c<-1)){uneven[y*W+x]=grid.cells[Math.floor(y/FINE)*w+Math.floor(x/FINE)]?depths[Math.floor(y/FINE)*w+Math.floor(x/FINE)]:0;continue;}
      const d=(corners[0]*(1-kx)+corners[1]*kx)*(1-ky)+(corners[2]*(1-kx)+corners[3]*kx)*ky;
      uneven[y*W+x]=d<=0?0:d+Math.min(1,d/3)*(Math.sin(fx*.55+Math.sin(fy*.31)*2)+Math.sin(fy*.47+fx*.23))*.7;
    }
    const texture=scene.textures.createCanvas('fog-body-'+(++count),W,H)!,pixels=texture.context.createImageData(W,H);
    for(let i=0;i<W*H;i++){pixels.data[i*4]=BODY>>16;pixels.data[i*4+1]=BODY>>8&255;pixels.data[i*4+2]=BODY&255;}
    const body=scene.add.image(0,0,texture.key).setOrigin(0,0).setDisplaySize(w*tile,h*tile).setDepth(depth),puffs:Puff[]=[];
    const add=(x:number,y:number,size:number,alpha:number,color:number,far:number,loose:boolean)=>{
      const seed=puffs.length+1;puffs.push({image:scene.add.image(0,0,'fog-puff').setTint(color).setDepth(loose?ahead:depth+(color===SHADE?1:2)).setVisible(false),x,y,size,seed,far,alpha,loose});
    };
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const i=y*w+x;if(!grid.cells[i])continue;const far=depths[i],r=dice(i+7),q=dice(i+977);
      if(far<2)add(x+.5+(r-.5)*.6,y+.5+(q-.5)*.6,3.4+r*1.7,.9,BODY,far,false);
      else if(x%4===1&&y%4===1){const dark=q>.5;add(x+r*3,y+q*3,8+r*5,dark?.5:.75,dark?SHADE:0xffffff,far,false);}
      if(far<RUN&&(x+y*2)%7===0)add(x+r,y+q,2.6+q*3.2,.7,0xffffff,far,true);
    }
    banks.set(id,{grid,depths,front:uneven,texture,pixels,body,puffs,lift:-1,drawn:-1});turn++;
  };
  const paint=(b:Bank)=>{
    const run=front(b.lift),rest=1-smooth((b.lift-.72)/.28),data=b.pixels.data,moving=b.lift>0,W=b.pixels.width;
    for(let i=0;i<b.front.length;i++){
      const f=b.front[i];if(!f){data[i*4+3]=0;continue;}
      const wave=moving?Math.sin((i%W)*.11+time*1.6)*.8+Math.sin(Math.floor(i/W)*.13-time*1.3)*.8:0;
      data[i*4+3]=255*(moving?smooth((f+wave-run)/4)*rest:smooth(f/1.7));
    }
    b.texture.context.putImageData(b.pixels,0,0);b.texture.refresh();b.drawn=b.lift;
  };
  const place=(b:Bank)=>{
    const run=front(b.lift),view=scene.cameras.main.worldView,t=tile,rest=1-smooth((b.lift-.8)/.2);
    for(const p of b.puffs){
      // Conservative bounds include the largest drift, lift and puff size.
      // Off-camera puffs need no trigonometry and no repeated sprite writes.
      const reach=(p.size*1.7+7)*t,px=p.x*t,py=p.y*t;
      if((p.loose&&b.lift<=0)||px+reach<view.x||py+reach<view.y||px-reach>view.right||py-reach>view.bottom){
        if(p.image.visible)p.image.setVisible(false);
        continue;
      }
      // How far this puff is into coming loose: 0 still in place, 1 gone.
      const go=b.lift<=0?0:clamp((run+1.5-p.far)/7),size=p.size*(1+go*.7)*t;
      const x=(p.x+Math.sin(time*.32+p.seed*1.7)*.35+Math.sin(p.seed*2.1)*go*2.4)*t,y=(p.y+Math.cos(time*.27+p.seed*2.3)*.25-go*go*(3+dice(p.seed+60)*3.5))*t;
      const alpha=(p.loose?Math.sin(Math.PI*Math.sqrt(go)):(1-go)**1.4)*p.alpha*rest;
      const seen=alpha>.01&&x+size>view.x&&y+size>view.y&&x-size<view.right&&y-size<view.bottom;
      if(p.image.visible!==seen)p.image.setVisible(seen);if(seen)p.image.setPosition(x,y).setDisplaySize(size,size*.88).setAlpha(alpha);
    }
  };
  const frame=(_now:number,ms:number)=>{if(!banks.size)return;if(!still)time+=ms/1000;for(const b of banks.values())place(b);};
  // After the game loop has moved the camera, so nothing lags behind it.
  scene.events.on(Phaser.Scenes.Events.POST_UPDATE,frame);
  return {
    get turn(){return turn;},
    show(look){
      const areas=(look?.areas??[]).filter(a=>a.lift<1),key=JSON.stringify([areas.map(a=>a.id),look?.tile]);
      if(key!==built){
        // An area that opens uncovers the edge of the one behind it: they are worked out again together.
        if(look)tile=look.tile;for(const id of [...banks.keys()])drop(id);built=key;
        for(const a of areas)build(a.id,a.grid,areas.filter(o=>o!==a&&(a.lift>0||o.lift<=0)).map(o=>o.grid));
      }
      for(const a of areas){const b=banks.get(a.id)!;if(b.lift!==a.lift||b.drawn<0){b.lift=a.lift;paint(b);turn++;}}
    },
    cover(x,y){
      const cx=Math.floor(x/tile),cy=Math.floor(y/tile);let most=0;
      for(const b of banks.values()){
        if(cx<0||cy<0||cx>=b.grid.w||cy>=b.grid.h||!b.grid.cells[cy*b.grid.w+cx])continue;
        most=Math.max(most,b.lift<=0?1:clamp((b.depths[cy*b.grid.w+cx]+1-front(b.lift))/3)*(1-smooth((b.lift-.72)/.28)));
      }
      return most;
    },
    freeze(value){still=value;}
  };
}
