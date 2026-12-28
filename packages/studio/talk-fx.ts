/** Balloons of daily life (talking dots, a short line, sleeping) and the crabs of the morning. */
type Balloon={kind:'dots'|'text'|'sleep';text?:string;seq:number};
type Actor={id:string;x:number;y:number;hidden?:boolean;balloon?:Balloon;needs?:unknown};

export function createTalkFx(){
  const since=new Map<string,{seq:number;at:number}>();let dirty=false,moving=false;
  let crabs:{x:number;y:number;image?:CanvasImageSource&{width:number};source:[number,number,number,number];crab?:HTMLImageElement;at:number;side:number}[]=[];
  return {
    /** A crab comes out of the sand next to each piece and takes it under. */
    bury(pieces:readonly {x:number;y:number;image?:HTMLImageElement;source:[number,number,number,number];crab?:HTMLImageElement}[]){
      const now=performance.now();pieces.forEach((p,i)=>crabs.push({...p,at:now+i*120,side:i%2?1:-1}));
    },
    /** True while something here is animating, plus one last frame to wipe it. */
    busy(){const was=dirty;dirty=moving;return moving||was||crabs.length>0;},
    draw(canvas:HTMLCanvasElement,t:number,actors:readonly Actor[],/** Width of the map in map pixels. */ wide=canvas.width){
      const g=canvas.getContext('2d')!,now=performance.now();g.save();
      moving=crabs.length>0;
      crabs=crabs.filter(c=>now-c.at<CRAB_MS);
      for(const c of crabs)drawCrab(g,t,c,Math.max(0,now-c.at)/CRAB_MS);
      g.textBaseline='middle';g.textAlign='center';
      for(const a of actors){
        const b=a.balloon;if(!b||a.hidden||a.needs){since.delete(a.id);continue;}
        let start=since.get(a.id);if(!start||start.seq!==b.seq)since.set(a.id,start={seq:b.seq,at:now});
        const age=now-start.at;moving=true;
        g.font=`900 ${t*.3}px Nunito,system-ui`;
        const text=b.kind==='text'?b.text??'':b.kind==='sleep'?'💤':'';
        const height=t*.55,width=b.kind==='dots'?t*.95:Math.max(t*.7,g.measureText(text).width+t*.35);
        const cx=(a.x+.5)*t,x=Math.max(2,Math.min(wide-width-2,cx-width/2)),y=Math.max(2,a.y*t-t*1.2-height),mid=y+height/2;
        g.fillStyle='#fff8e7';g.strokeStyle='#211d3a';g.lineWidth=2.5;
        g.beginPath();g.roundRect(x,y,width,height,height/2.4);g.fill();g.stroke();
        g.beginPath();g.moveTo(cx-t*.1,y+height);g.lineTo(cx,y+height+t*.15);g.lineTo(cx+t*.1,y+height);g.fill();g.stroke();
        g.fillRect(cx-t*.1+1,y+height-3,t*.2-2,4);
        g.fillStyle='#211d3a';
        if(b.kind==='dots'){
          // One dot after the other, then again.
          const count=1+Math.floor(age/350)%3;
          for(let i=0;i<count;i++){g.beginPath();g.arc(x+width/2+(i-1)*t*.22,mid,t*.065,0,Math.PI*2);g.fill();}
        }else g.fillText(text,x+width/2,mid);
      }
      g.restore();
    }
  };
}

const CRAB_MS=3200;
const ease=(n:number)=>Math.max(0,Math.min(1,n));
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
