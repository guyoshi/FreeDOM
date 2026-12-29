import type {WorldItem} from '../runtime-phaser/world-items.ts';
/** The crabs of the morning. Balloons are in the pile over each head. */

export function createTalkFx(){
  let dirty=false,moving=false;
  let crabs:{x:number;y:number;image?:CanvasImageSource&{width:number};source:[number,number,number,number];crab?:HTMLImageElement;at:number;side:number}[]=[];
  return {
    /** A crab comes out of the sand next to each piece and takes it under. */
    bury(pieces:readonly {x:number;y:number;image?:HTMLImageElement;source:[number,number,number,number];crab?:HTMLImageElement}[]){
      const now=performance.now();pieces.forEach((p,i)=>crabs.push({...p,at:now+i*120,side:i%2?1:-1}));
    },
    /** True while something here is animating, plus one last frame to wipe it. */
    busy(){const was=dirty;dirty=moving;return moving||was||crabs.length>0;},
    draw(canvas:HTMLCanvasElement,t:number){
      const g=canvas.getContext('2d')!,now=performance.now();g.save();
      moving=crabs.length>0;
      crabs=crabs.filter(c=>now-c.at<CRAB_MS);
      for(const c of crabs)drawCrab(g,t,c,Math.max(0,now-c.at)/CRAB_MS);
      g.restore();
    },
    /** The same as sprites, for the Phaser screen. Positions in map pixels. */
    sprites(t:number):WorldItem[]{
      const now=performance.now();moving=crabs.length>0;crabs=crabs.filter(c=>now-c.at<CRAB_MS);
      return crabs.flatMap((c,i)=>crabSprites('crab:'+i,t,c,Math.max(0,now-c.at)/CRAB_MS));
    }
  };
}

const CRAB_MS=3200;
const ease=(n:number)=>Math.max(0,Math.min(1,n));
type Crab={x:number;y:number;image?:CanvasImageSource;source:[number,number,number,number];crab?:HTMLImageElement;side:number};
/** Where the crab and what it takes are at this point of the visit. */
function crabPose(t:number,c:Crab,p:number){
  const out=ease(p/.2),walk=ease((p-.2)/.3),dig=ease((p-.55)/.45);
  const frame=p<.2?[4,0,1][Math.min(2,Math.floor(out*3))]:p<.55?(walk<1?1+Math.floor(p*CRAB_MS/125)%2:1):[1,3,4][Math.min(2,Math.floor(dig*3))];
  return {dig,frame,ground:(c.y+.82)*t,cx:(c.x+.5+c.side*.55*(1-walk))*t,flying:p<.25?1-out*.4:dig};
}
/** Grain k of the sand thrown up. */
const grain=(t:number,cx:number,ground:number,p:number,i:number)=>{const k=(p*4+i/9)%1;return {k,x:cx+(i-4)*t*.07*(1+k),y:ground-Math.sin(k*Math.PI)*t*.3};};
const spots=new Map<string,HTMLCanvasElement>();
function spot(color:string,round:boolean){
  let c=spots.get(color+round);if(c)return c;
  c=document.createElement('canvas');c.width=c.height=round?64:2;const g=c.getContext('2d')!;g.fillStyle=color;
  if(round){g.beginPath();g.arc(32,32,32,0,Math.PI*2);g.fill();}else g.fillRect(0,0,2,2);
  spots.set(color+round,c);return c;
}
function crabSprites(key:string,t:number,c:Crab&{image?:CanvasImageSource},p:number):WorldItem[]{
  const {dig,frame,ground,cx,flying}=crabPose(t,c,p),items:WorldItem[]=[],depth=ground;
  const add=(id:string,order:number,item:Omit<WorldItem,'key'|'band'|'depth'>)=>items.push({...item,key:key+':'+id,band:'over',depth:depth+order});
  // Both sink into the sand: only what is above the ground line is shown.
  const top=c.y*t+dig*t*.6,shown=Math.min(t,ground-top);
  if(c.image&&shown>0){const [sx,sy,sw,sh]=c.source;add('piece',0,{x:c.x*t,y:top,w:t,h:shown,picture:c.image as HTMLImageElement,crop:[sx,sy,sw,Math.max(1,Math.round(sh*shown/t))]});}
  const art=c.crab;
  if(art?.complete&&art.naturalWidth){const size=art.height,tall=39/48;add('crab',.001,{x:cx-t/2,y:ground-t*tall,w:t,h:t*tall,picture:art,crop:[frame*size,0,size,Math.round(size*tall)],flip:c.side<0});}
  if(flying>0)for(let i=0;i<9;i++){const g=grain(t,cx,ground,p,i);add('sand'+i,.002,{x:g.x,y:g.y,w:t*.06,h:t*.06,picture:spot('#d9bd7c',false),version:0,keep:true,alpha:Math.min(1,flying*2)*(1-g.k*.6)});}
  if(dig>0)add('hole',.003,{x:(c.x+.5-.3*dig)*t,y:ground-t*.08*dig,w:t*.6*dig,h:t*.16*dig,picture:spot('rgb(150,115,60)',true),version:0,keep:true,alpha:.45*dig});
  return items;
}
/** Out of the sand, a few steps to the piece, and both go down. Frames: 0 peeking, 1 and 2 walking, 3 digging, 4 nearly gone. */
function drawCrab(g:CanvasRenderingContext2D,t:number,c:{x:number;y:number;image?:CanvasImageSource;source:[number,number,number,number];crab?:HTMLImageElement;side:number},p:number){
  const out=ease(p/.2),walk=ease((p-.2)/.3),dig=ease((p-.55)/.45);
  const ground=(c.y+.82)*t,cx=(c.x+.5+c.side*.55*(1-walk))*t;
  const frame=p<.2?[4,0,1][Math.min(2,Math.floor(out*3))]:p<.55?(walk<1?1+Math.floor(p*CRAB_MS/125)%2:1):[1,3,4][Math.min(2,Math.floor(dig*3))];
  g.save();g.beginPath();g.rect((c.x-1)*t,(c.y-1)*t,t*3,ground-(c.y-1)*t);g.clip();
  // The piece sinks with it.
  if(c.image)g.drawImage(c.image,...c.source,c.x*t,c.y*t+dig*t*.6,t,t);
  const art=c.crab;
  if(art?.complete&&art.naturalWidth){
    const size=art.height;g.imageSmoothingEnabled=false;
    // Anchor of the sheet: (24,39) in a 48 px frame.
    g.translate(cx,ground);if(c.side<0)g.scale(-1,1);
    g.drawImage(art,frame*size,0,size,size,-t/2,-t*39/48,t,t);
  }
  g.restore();
  // Sand thrown up while coming out and digging in.
  const flying=p<.25?1-out*.4:dig;
  if(flying>0){g.fillStyle='#d9bd7c';for(let i=0;i<9;i++){const k=(p*4+i/9)%1,x=cx+(i-4)*t*.07*(1+k),dy=Math.sin(k*Math.PI)*t*.3;g.globalAlpha=Math.min(1,flying*2)*(1-k*.6);g.fillRect(x,ground-dy,t*.06,t*.06);}g.globalAlpha=1;}
  g.fillStyle='rgba(150,115,60,'+(.45*dig).toFixed(2)+')';g.beginPath();g.ellipse((c.x+.5)*t,ground,t*.3*dig,t*.08*dig,0,0,Math.PI*2);g.fill();
}
