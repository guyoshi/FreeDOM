/** Draws houses from the pieces in Projects/<id>/media/art/casas/. A piece without its file is drawn as a plain stand-in.
 * Walls, roof, door and window are light grey and take the chosen colour here. */
import {mediaUrl,onMediaGame} from './game-media.ts';
import {COLORS,HOUSE_BODY,DOOR_X,HOUSE_GROUND,LEVELS,itemOf,doorInside} from '../core/houses.ts';
import type {House} from '../core/houses.ts';
/** Art is drawn for 48px cells. */
const CELL=48;
const files=new Map<string,HTMLImageElement>(),painted=new Map<string,HTMLCanvasElement>();
/** Grows as files arrive, so screens know to draw again. */
export let artVersion=0;
function file(name:string){
  let img=files.get(name);
  if(!img){img=new Image();img.onload=()=>{painted.clear();artVersion++;};img.src=mediaUrl('art/casas/'+name+'.png');files.set(name,img);}
  return img.complete&&img.naturalWidth?img:undefined;
}
const sheet=(w:number,h:number)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;};
type Draw=(g:CanvasRenderingContext2D)=>void;
const rect=(g:CanvasRenderingContext2D,x:number,y:number,w:number,h:number,fill:string,r=6)=>{g.fillStyle=fill;g.strokeStyle='#3a2f3f';g.lineWidth=2;g.beginPath();g.roundRect(x+1,y+1,w-2,h-2,r);g.fill();g.stroke();};
const lines=(g:CanvasRenderingContext2D,x:number,y:number,w:number,h:number,step:number)=>{g.strokeStyle='#00000030';g.lineWidth=2;for(let at=y+step;at<y+h;at+=step){g.beginPath();g.moveTo(x+3,at);g.lineTo(x+w-3,at);g.stroke();}};
const roof:Draw=g=>{g.fillStyle='#e6e3de';g.strokeStyle='#3a2f3f';g.lineWidth=3;g.beginPath();g.moveTo(2,112);g.lineTo(40,16);g.lineTo(152,16);g.lineTo(190,112);g.closePath();g.fill();g.stroke();};
const stand:Record<string,[number,number,Draw]>={
  parede_madeira:[192,192,g=>{rect(g,8,96,176,96,'#e4e1dd');lines(g,8,96,176,96,14);}],
  parede_pedra:[192,192,g=>{rect(g,8,96,176,96,'#d8d8da');for(let r=0;r<5;r++)for(let c=0;c<6;c++)rect(g,12+c*28+(r%2)*8,100+r*18,25,14,'#e8e8ea',5);}],
  telhado_palha:[192,192,g=>{roof(g);g.strokeStyle='#00000030';g.lineWidth=2;for(let x=14;x<186;x+=10){g.beginPath();g.moveTo(x,108);g.lineTo(96+(x-96)*.65,22);g.stroke();}}],
  telhado_madeira:[192,192,g=>{roof(g);lines(g,24,18,144,92,16);}],
  porta_simples:[48,72,g=>{rect(g,4,4,40,68,'#e9e6e1',4);rect(g,32,38,6,6,'#8d8a86',3);}],
  porta_arco:[48,72,g=>{rect(g,4,4,40,68,'#e9e6e1',20);rect(g,32,40,6,6,'#8d8a86',3);}],
  janela_quadrada:[40,40,g=>{rect(g,2,2,36,36,'#e9e6e1',4);rect(g,8,8,24,24,'#c7e3ef',2);rect(g,18,8,4,24,'#e9e6e1',1);}],
  janela_redonda:[40,40,g=>{rect(g,2,2,36,36,'#e9e6e1',18);rect(g,8,8,24,24,'#c7e3ef',12);}],
  chao_terra:[48,48,g=>{g.fillStyle='#b98f62';g.fillRect(0,0,48,48);}],
  chao_pedras:[48,48,g=>{g.fillStyle='#b98f62';g.fillRect(0,0,48,48);for(const [x,y] of [[4,4],[26,10],[8,28],[28,30]])rect(g,x,y,18,14,'#c4bfb8',7);}],
  vaso:[48,48,g=>{rect(g,14,26,20,20,'#c46b45');rect(g,8,6,32,24,'#6fae55',14);}],
  arbusto:[48,48,g=>{rect(g,4,12,40,34,'#4f9a4a',17);}],
  banco:[48,48,g=>{rect(g,3,16,42,14,'#b97d46');rect(g,7,30,6,14,'#8a5a30',2);rect(g,35,30,6,14,'#8a5a30',2);}],
  lanterna:[48,96,g=>{rect(g,21,30,6,64,'#55495c',2);rect(g,12,8,24,26,'#ffe58a');}],
  correio:[48,72,g=>{rect(g,21,32,6,38,'#8a5a30',2);rect(g,8,10,32,26,'#d4604e',10);}],
  piso_madeira:[48,48,g=>{g.fillStyle='#d6a873';g.fillRect(0,0,48,48);lines(g,0,0,48,48,16);}],
  parede_interna:[48,96,g=>{g.fillStyle='#efe2c4';g.fillRect(0,0,48,96);g.fillStyle='#b98f62';g.fillRect(0,86,48,10);}],
  porta_interna:[48,24,g=>rect(g,2,2,44,22,'#7a4f2c',3)],
  cama_simples:[48,96,g=>{rect(g,3,6,42,88,'#b97d46');rect(g,7,30,34,60,'#6f9fd0');rect(g,10,12,28,16,'#f7f5ef');}],
  mesa_pequena:[48,48,g=>{rect(g,3,10,42,30,'#c98d5a');rect(g,8,38,5,9,'#8a5a30',1);rect(g,35,38,5,9,'#8a5a30',1);}],
  cadeira:[48,48,g=>{rect(g,12,4,24,26,'#b97d46');rect(g,10,26,28,12,'#c98d5a');rect(g,13,36,4,10,'#8a5a30',1);rect(g,31,36,4,10,'#8a5a30',1);}],
  bau:[48,48,g=>{rect(g,5,16,38,28,'#a9713f',8);rect(g,20,26,8,10,'#eec85a',2);}],
  fogao:[48,72,g=>{rect(g,18,2,12,30,'#55495c',2);rect(g,3,26,42,44,'#6b6470');rect(g,12,44,24,18,'#e8964a',4);}],
  armario:[96,96,g=>{rect(g,3,6,90,88,'#a9713f');rect(g,8,12,39,76,'#c98d5a');rect(g,49,12,39,76,'#c98d5a');}],
  quadro:[48,48,g=>{rect(g,6,8,36,30,'#eec85a',3);rect(g,11,13,26,20,'#8fc4d8',1);}],
  tapete:[96,96,g=>{rect(g,4,8,88,80,'#d4604e',14);rect(g,16,20,64,56,'#f2dfb3',8);}]
};
// Ask for every file at the start, so a newly picked option never shows its stand-in first.
// Ask for the art as soon as the game is known, from that game's folder.
onMediaGame(()=>{files.clear();painted.clear();artVersion++;if(typeof Image!=='undefined')for(const name of [...Object.keys(stand),'porta_simples_animacao','porta_arco_animacao'])file(name);});
/** The door at a frame: 0 closed, 1 half open, 2 open. Frames sit side by side in porta_*_animacao.png;
 * without that sheet the closed door is squeezed aside. */
function doorArt(door:string,color:string,frame:number):HTMLCanvasElement{
  const closed=piece('porta_'+door,color);if(!frame)return closed;
  // Kept, so the screen reuses one texture per door and frame.
  const key='door:'+door+':'+color+':'+frame+':'+artVersion,kept=painted.get(key);if(kept)return kept;
  const out=openDoor(door,color,frame,closed);painted.set(key,out);return out;
}
function openDoor(door:string,color:string,frame:number,closed:HTMLCanvasElement):HTMLCanvasElement{
  const name='porta_'+door+'_animacao';
  if(file(name)){const all=piece(name,color),w=all.width/3,c=sheet(w,all.height);c.getContext('2d')!.drawImage(all,w*frame,0,w,all.height,0,0,w,all.height);return c;}
  const c=sheet(closed.width,closed.height),g=c.getContext('2d')!,x=c.width*.15,y=c.height*.12,w=c.width*.7,h=c.height*.88;
  g.drawImage(closed,0,0);g.fillStyle='#2a1d22';g.fillRect(x,y,w,h);g.drawImage(closed,x,y,w,h,x,y,w*(frame===1?.55:.18),h);return c;
}
export function piece(name:string,color?:string):HTMLCanvasElement{
  const img=file(name),key=name+':'+(color??'')+':'+(img?1:0);
  let out=painted.get(key);if(out)return out;
  const [w,h,draw]=stand[name]??[48,48,(g:CanvasRenderingContext2D)=>rect(g,4,4,40,40,'#ccc')];
  out=sheet(img?.naturalWidth??w,img?.naturalHeight??h);
  const g=out.getContext('2d')!;if(img)g.drawImage(img,0,0);else draw(g);
  if(color){
    // Multiplying fills the empty parts too: cut the result back to the drawing's own shape.
    const shape=sheet(out.width,out.height);shape.getContext('2d')!.drawImage(out,0,0);
    g.globalCompositeOperation='multiply';g.fillStyle=COLORS.find(c=>c[0]===color)?.[1]??'#fff';g.fillRect(0,0,out.width,out.height);
    g.globalCompositeOperation='destination-in';g.drawImage(shape,0,0);
  }
  painted.set(key,out);return out;
}
/** One piece of a house, placed: its picture and box in map pixels. */
export type Bit={art:HTMLCanvasElement;x:number;y:number;w:number;h:number};
/** Puts a piece with its bottom centred on the cell area, at `t` pixels per cell. */
function place(art:HTMLCanvasElement,x:number,y:number,w:number,h:number,t:number):Bit{
  const wide=art.width*t/CELL,tall=art.height*t/CELL;return {art,x:(x+w/2)*t-wide/2,y:(y+h)*t-tall,w:wide,h:tall};
}
const paint=(g:CanvasRenderingContext2D,bits:readonly Bit[])=>{for(const b of bits)g.drawImage(b.art,b.x,b.y,b.w,b.h);};
/** A house on the map or in its screen, split so characters can walk around it. `x`,`y` in cells. */
export function houseParts(house:House,x:number,y:number,t:number,door=0){
  const floor=()=>Array.from({length:HOUSE_GROUND.h-HOUSE_BODY.y-HOUSE_BODY.h},(_,i)=>place(piece('chao_'+house.yard),x+DOOR_X,y+HOUSE_BODY.y+HOUSE_BODY.h+i,1,1,t));
  const body=()=>{
    const b=HOUSE_BODY,left=x+b.x,base=y+b.y+b.h;
    return [
      place(piece('parede_'+house.wall,house.wallColor),left,y,b.w,b.h,t),
      place(piece('janela_'+house.window,house.windowColor),left+.325,base-1.5,.85,.85,t),
      place(piece('janela_'+house.window,house.windowColor),left+2.825,base-1.5,.85,.85,t),
      place(doorArt(house.door,house.doorColor,door),x+DOOR_X,base-1.5,1,1.5,t),
      place(piece('telhado_'+house.roof,house.roofColor),left,y,b.w,b.h,t)
    ];
  };
  const part=(at:number,bits:()=>Bit[])=>({y:at,bits,draw:(g:CanvasRenderingContext2D)=>paint(g,bits())});
  const standing=[part((y+HOUSE_BODY.h)*t,body),...house.decor.map(s=>part((y+s.y+1)*t,()=>[place(piece(s.item),x+s.x,y+s.y,1,1,t)]))];
  return {floor,ground:(g:CanvasRenderingContext2D)=>paint(g,floor()),standing};
}
/** The house screen's pictures. Canvas sizes are cells × 48. */
export function yardPicture(house:House,grass=true):HTMLCanvasElement{
  // One row above the ground holds the top of the roof.
  const c=sheet(HOUSE_GROUND.w*CELL,(HOUSE_GROUND.h+1)*CELL),g=c.getContext('2d')!;if(grass){g.fillStyle='#8cc063';g.fillRect(0,0,c.width,c.height);}g.translate(0,CELL);
  const parts=houseParts(house,0,0,CELL);parts.ground(g);parts.standing.sort((a,b)=>a.y-b.y).forEach(p=>p.draw(g));return c;
}
export function roomPicture(house:House):HTMLCanvasElement{
  const {w,h}=LEVELS[house.level-1],c=sheet(w*CELL,(h+1)*CELL),g=c.getContext('2d')!;
  // Row 0 is the back wall; its art is two cells tall and tucks under the top edge.
  for(let x=0;x<w;x++){for(let y=1;y<=h;y++)g.drawImage(piece('piso_madeira'),x*CELL,y*CELL,CELL,CELL);paint(g,[place(piece('parede_interna'),x,0,1,1,CELL)]);}
  const door=doorInside(house.level);paint(g,[place(piece('porta_interna'),door.x,door.y,1,1,CELL)]);
  const order=[...house.furniture].sort((a,b)=>rank(a.item)-rank(b.item)||a.y-b.y);
  for(const s of order){const i=itemOf(s.item)!;paint(g,[place(piece(s.item),s.x,s.y,i.w,i.h,CELL)]);}
  return c;
}
const rank=(id:string)=>{const p=itemOf(id)?.place;return p==='rug'?0:p==='hang'?1:2;};
