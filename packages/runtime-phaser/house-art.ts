/** Draws houses from the pieces in Projects/<id>/media/art/casas/. A piece without its file is drawn as a plain stand-in.
 * Walls, roof, door and window are light grey and take the chosen colour here. */
import {mediaUrl,onMediaGame} from './game-media.ts';
import {COLORS,HOUSE_BODY,DOOR_X,HOUSE_GROUND,LEVELS,ROOMS,THRESHOLD,DOOR_IN,paintFile,itemOf,houseBounds,passagesOf,roomAt,paintAt} from '../core/houses.ts';
import type {House,Item,Surface} from '../core/houses.ts';
import {isHomeBin,homeBinContent} from '../core/waste.ts';
/** Art is drawn for 48px cells. */
const CELL=48;
/** Facade pieces that may carry a coloured <name>_detalhe layer over the tinted base; door sheets and masks never do. */
const FACADE=/^(parede|telhado|porta|janela)_(?!.*_(animacao|entrada)$)/;
const files=new Map<string,HTMLImageElement>(),painted=new Map<string,HTMLCanvasElement>();
/** Grows as files arrive, so screens know to draw again. */
export let artVersion=0;
function file(name:string){
  let img=files.get(name);
  if(!img){img=new Image();img.onload=()=>{painted.clear();artVersion++;};img.src=mediaUrl('art/casas/'+name+(name==='lixeiras_domesticas_atlas'?'.svg':'.png'));files.set(name,img);}
  return img.complete&&img.naturalWidth?img:undefined;
}
/** Resolves when every file asked for so far has arrived or failed. */
export const houseArtReady=()=>Promise.all([...files.values()].map(img=>img.decode().catch(()=>{})));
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
  piso_azulejo:[48,48,g=>{g.fillStyle='#cfe6ea';g.fillRect(0,0,48,48);g.fillStyle='#b5d6dc';g.fillRect(24,0,24,24);g.fillRect(0,24,24,24);}],
  vaso_sanitario:[48,72,g=>{rect(g,12,22,24,22,'#f7f5ef');rect(g,8,40,32,28,'#eef7f8',12);}],
  pia_banheiro:[48,72,g=>{rect(g,18,40,12,30,'#eef7f8');rect(g,6,30,36,20,'#f7f5ef',9);rect(g,21,16,6,14,'#9aa7ad',2);}],
  chuveiro:[48,96,g=>{rect(g,6,78,36,14,'#b5d6dc');rect(g,32,12,6,68,'#9aa7ad',2);rect(g,12,8,24,12,'#9aa7ad');}],
  banheira:[96,72,g=>{rect(g,4,30,88,38,'#f7f5ef',18);rect(g,12,34,72,14,'#7fb9c4',7);}],
  porta_interna:[48,24,g=>rect(g,2,2,44,22,'#7a4f2c',3)],
  cama_simples:[48,96,g=>{rect(g,3,6,42,88,'#b97d46');rect(g,7,30,34,60,'#6f9fd0');rect(g,10,12,28,16,'#f7f5ef');}],
  mesa_pequena:[48,48,g=>{rect(g,3,10,42,30,'#c98d5a');rect(g,8,38,5,9,'#8a5a30',1);rect(g,35,38,5,9,'#8a5a30',1);}],
  cadeira:[48,48,g=>{rect(g,12,4,24,26,'#b97d46');rect(g,10,26,28,12,'#c98d5a');rect(g,13,36,4,10,'#8a5a30',1);rect(g,31,36,4,10,'#8a5a30',1);}],
  bau:[48,48,g=>{rect(g,5,16,38,28,'#a9713f',8);rect(g,20,26,8,10,'#eec85a',2);}],
  fogao:[48,72,g=>{rect(g,18,2,12,30,'#55495c',2);rect(g,3,26,42,44,'#6b6470');rect(g,12,44,24,18,'#e8964a',4);}],
  armario:[96,96,g=>{rect(g,3,6,90,88,'#a9713f');rect(g,8,12,39,76,'#c98d5a');rect(g,49,12,39,76,'#c98d5a');}],
  quadro:[48,48,g=>{rect(g,6,8,36,30,'#eec85a',3);rect(g,11,13,26,20,'#8fc4d8',1);}],
  tapete_vermelho:[192,144,g=>{rect(g,3,3,138,138,'#d4604e',14);rect(g,12,12,120,120,'#f2dfb3',8);g.fillStyle='#f2dfb3';g.fillRect(144,0,48,48);g.fillStyle='#d4604e';for(const [x,y] of [[144,0],[180,0],[144,36],[180,36]])g.fillRect(x,y,12,12);}],
  cadeira_lado:[48,48,g=>{rect(g,10,4,8,42,'#c76826',3);rect(g,12,24,28,9,'#e8922f',3);rect(g,32,31,7,15,'#c76826',2);rect(g,15,10,4,14,'#e8922f',1);}],
  cadeira_costas:[48,48,g=>{rect(g,10,22,28,14,'#e8922f',4);rect(g,12,32,6,14,'#c76826',2);rect(g,30,32,6,14,'#c76826',2);rect(g,11,8,7,30,'#c76826',3);rect(g,30,8,7,30,'#c76826',3);rect(g,13,10,22,8,'#e8922f',3);rect(g,17,24,14,6,'#e8922f',2);}]
};
// Ask for every file at the start, so a newly picked option never shows its stand-in first.
// Ask for the art as soon as the game is known, from that game's folder.
onMediaGame(()=>{files.clear();painted.clear();artVersion++;if(typeof Image!=='undefined')for(const name of Object.keys(stand))file(name);});
/** The door at a frame: 0 closed, 1 half open, 2 open. Frames sit side by side in porta_*_animacao.png;
 * without that sheet the closed door is squeezed aside. */
function doorArt(door:string,color:string,frame:number):HTMLCanvasElement{
  // Asking for the sheet while the door is shut has it ready by the time it opens.
  file('porta_'+door+'_animacao');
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
/** Eight house styles, each with empty, open and full states in one 48px atlas. */
const BIN_THEMES=['madeira','bambu','concha','cristal','cogumelo','nautico','coral','dourado'];
function binFrame(name:string):{col:number;row:number}|undefined{
  const match=/^lixeira_(madeira|bambu|concha|cristal|cogumelo|nautico|coral|dourado)(?:_(aberta|cheia))?$/.exec(name);
  if(!match)return;
  return {col:BIN_THEMES.indexOf(match[1]),row:match[2]==='cheia'?2:match[2]==='aberta'?1:0};
}
export function piece(name:string,color?:string):HTMLCanvasElement{
  const bin=binFrame(name),img=file(bin?'lixeiras_domesticas_atlas':name),key=name+':'+(color??'')+':'+(img?1:0);
  let out=painted.get(key);if(out)return out;
  const [w,h,draw]=stand[name]??[48,48,(g:CanvasRenderingContext2D)=>rect(g,4,4,40,40,'#ccc')];
  out=sheet(bin?48:img?.naturalWidth??w,bin?48:img?.naturalHeight??h);
  const g=out.getContext('2d')!;g.imageSmoothingEnabled=false;
  if(img&&bin)g.drawImage(img,bin.col*48,bin.row*48,48,48,0,0,48,48);
  else if(img)g.drawImage(img,0,0);else draw(g);
  if(color){
    // Multiplying fills the empty parts too: cut the result back to the drawing's own shape.
    const shape=sheet(out.width,out.height);shape.getContext('2d')!.drawImage(out,0,0);
    g.globalCompositeOperation='multiply';g.fillStyle=COLORS.find(c=>c[0]===color)?.[1]??'#fff';g.fillRect(0,0,out.width,out.height);
    g.globalCompositeOperation='destination-in';g.drawImage(shape,0,0);
  }
  // Fixed colours of an exotic facade (coral, vitral) live in a <name>_detalhe file drawn over the tinted base.
  const detail=FACADE.test(name)?file(name+'_detalhe'):undefined;
  if(detail){g.globalCompositeOperation='source-over';g.drawImage(detail,0,0,out.width,out.height);}
  painted.set(key,out);return out;
}
/** One piece of a house, placed: its picture and box in map pixels. `name` is the art id the piece
 *  came from (the same name the normal-map table uses: `telhado_telha`, `parede_pedra`…). */
export type Bit={art:HTMLCanvasElement;name?:string;x:number;y:number;w:number;h:number;/** The roof piece catches the low sun's warm rim (dusk 'roof'). */dusk?:'roof'};
/** Puts a piece with its bottom centred on the cell area, at `t` pixels per cell. */
function place(art:HTMLCanvasElement,x:number,y:number,w:number,h:number,t:number,dusk?:'roof',name?:string):Bit{
  const wide=art.width*t/CELL,tall=art.height*t/CELL;return {art,name,x:(x+w/2)*t-wide/2,y:(y+h)*t-tall,w:wide,h:tall,...dusk?{dusk}:{}};
}
const paint=(g:CanvasRenderingContext2D,bits:readonly Bit[])=>{for(const b of bits)g.drawImage(b.art,b.x,b.y,b.w,b.h);};
/** Where each facade extra sits inside the 192x192 wall/roof art, in that art's pixels. */
const EXTRA_AT:Record<string,[number,number,number,number]>={chamine:[122,2,48,72],toldo:[60,84,72,40],varandinha:[0,144,192,48],lampiao_parede:[122,78,40,40],guirlanda:[76,112,40,40]};
/** A house on the map or in its screen, split so characters can walk around it. `x`,`y` in cells. */
export function houseParts(house:House,x:number,y:number,t:number,door=0){
  const floor=()=>Array.from({length:HOUSE_GROUND.h-HOUSE_BODY.y-HOUSE_BODY.h},(_,i)=>place(piece('chao_'+house.yard),x+DOOR_X,y+HOUSE_BODY.y+HOUSE_BODY.h+i,1,1,t,undefined,'chao_'+house.yard));
  /** Facade extras picked, on the same 192x192 box as the wall art; only drawn once their file exists. */
  const extras=()=>{
    const b=HOUSE_BODY,left=x+b.x,k=t/CELL,wall=piece('parede_'+house.wall),w=wall.width*k,h=wall.height*k;
    const originX=(left+b.w/2)*t-w/2,originY=(y+b.h)*t-h;
    return (house.extras??[]).flatMap(id=>{
      const at=EXTRA_AT[id];if(!at||!file(id))return [];
      const [ax,ay,aw,ah]=at;
      return [{art:piece(id),name:id,x:originX+ax*k,y:originY+ay*k,w:aw*k,h:ah*k}];
    });
  };
  const body=()=>{
    const b=HOUSE_BODY,left=x+b.x,base=y+b.y+b.h;
    return [
      place(piece('parede_'+house.wall,house.wallColor),left,y,b.w,b.h,t,undefined,'parede_'+house.wall),
      place(piece('janela_'+house.window,house.windowColor),left+.325,base-1.5,.85,.85,t,undefined,'janela_'+house.window),
      place(piece('janela_'+house.window,house.windowColor),left+2.825,base-1.5,.85,.85,t,undefined,'janela_'+house.window),
      place(doorArt(house.door,house.doorColor,door),x+DOOR_X,base-1.5,1,1.5,t,undefined,'porta_'+house.door),
      place(piece('telhado_'+house.roof,house.roofColor),left,y,b.w,b.h,t,'roof','telhado_'+house.roof),
      ...extras()
    ];
  };
  const part=(at:number,bits:()=>Bit[])=>({y:at,bits,draw:(g:CanvasRenderingContext2D)=>paint(g,bits())});
  const standing=[part((y+HOUSE_BODY.h)*t,body),...house.decor.map(s=>part((y+s.y+1)*t,()=>[place(piece(s.item),x+s.x,y+s.y,1,1,t,undefined,s.item)]))];
  return {floor,ground:(g:CanvasRenderingContext2D)=>paint(g,floor()),standing};
}
/** The house screen's pictures. Canvas sizes are cells × 48. */
export function yardPicture(house:House,grass=true):HTMLCanvasElement{
  // One row above the ground holds the top of the roof.
  const c=sheet(HOUSE_GROUND.w*CELL,(HOUSE_GROUND.h+1)*CELL),g=c.getContext('2d')!;if(grass){g.fillStyle='#8cc063';g.fillRect(0,0,c.width,c.height);}g.translate(0,CELL);
  const parts=houseParts(house,0,0,CELL);parts.ground(g);parts.standing.sort((a,b)=>a.y-b.y).forEach(p=>p.draw(g));return c;
}
/** Stand-ins for wall papers and floors without art: a colour and a simple pattern. */
const LOOKS:Record<string,[string,string]>={tabuas:['#c98d5a','plank'],reboco_branco:['#f7f5ef',''],tijolo:['#c97a58','brick'],pedra:['#b9b4ac','tile'],bambu:['#d9c27a','list'],listras:['#a9cbd8','list'],floral:['#eec3bd','dots'],xadrez:['#f2dfb3','check'],verde:['#b4cc9c',''],azulejo:['#cfe6ea','tile'],
  madeira_clara:['#e8c493','plank'],madeira_escura:['#8c5a36','plank'],taco:['#c98d5a','brick'],ladrilho:['#ddd6c8','tile'],terracota:['#c46b45','tile'],esteira:['#d9c27a','check'],carpete:['#b6493c','dots']};
function pattern(name:string,w:number,h:number):HTMLCanvasElement{
  const [color,kind]=LOOKS[name.replace(/^(parede_interna|piso)_/,'')]??['#ccc',''],c=sheet(w,h),x=c.getContext('2d')!;
  x.fillStyle=color;x.fillRect(0,0,w,h);x.fillStyle='#00000022';
  if(kind==='list')for(let i=6;i<w;i+=16)x.fillRect(i,0,6,h);
  if(kind==='dots')for(let j=8;j<h;j+=16)for(let i=8+(j%32?0:8);i<w;i+=16)x.fillRect(i,j,4,4);
  if(kind==='brick')for(let j=0;j<h;j+=12){x.fillRect(0,j,w,2);for(let i=j%24?12:0;i<w;i+=24)x.fillRect(i,j,2,12);}
  if(kind==='tile')for(let i=0;i<w;i+=24){x.fillRect(i,0,2,h);for(let j=0;j<h;j+=24)x.fillRect(i,j,24,2);}
  if(kind==='plank')for(let j=0;j<h;j+=16)x.fillRect(0,j,w,2);
  if(kind==='check'){x.fillStyle='#54919588';x.fillRect(0,0,24,24);x.fillRect(24,24,24,24);}
  return c;
}
/** The wooden base of the wall art: the same under every paper, so papers meet without a step. */
const BASE=67;
export function paintArt(surface:Surface,id:string):HTMLCanvasElement{
  // A paint with neither its file nor a stand-in looks like the plain one.
  const own=paintFile(surface,id),name=file(own)||id in LOOKS?own:surface==='wall'?'parede_interna':'piso_madeira';
  if(name==='parede_interna'||name==='piso_madeira'||name==='piso_azulejo')return piece(name);
  const key='paint:'+name+':'+artVersion,kept=painted.get(key);if(kept)return kept;
  const wall=surface==='wall',c=sheet(48,wall?96:48),g=c.getContext('2d')!;
  g.drawImage(file(name)?piece(name):pattern(name,c.width,c.height),0,0);
  if(wall){const base=piece('parede_interna');g.drawImage(base,0,BASE,48,96-BASE,0,BASE,48,96-BASE);}
  painted.set(key,c);return c;
}
/** A rug cell, put together from quarters of its sheet so that neighbours of the same kind join.
 * The sheet is 192x144: a 3x3 frame (corners, edges, middle) and, to its right, the inner corners. */
export function rugArt(id:string,has:(dx:number,dy:number)=>boolean):HTMLCanvasElement{
  const sheetArt=piece(id==='tapete'?'tapete_vermelho':id),c=sheet(48,48),g=c.getContext('2d')!;
  for(const qx of [0,1])for(const qy of [0,1]){
    const dx=qx?1:-1,dy=qy?1:-1,h=has(dx,0),v=has(0,dy),inner=h&&v&&!has(dx,dy);
    const sx=inner?144:(h?1:qx*2)*48,sy=inner?0:(v?1:qy*2)*48;
    g.drawImage(sheetArt,sx+qx*24,sy+qy*24,24,24,qx*24,qy*24,24,24);
  }
  return c;
}
/** Whether there is something to show for a piece: its file, or a stand-in of the engine's own. */
export const hasArt=(id:string)=>binFrame(id)?!!file('lixeiras_domesticas_atlas'):!!file(id)||id in stand;
/** The piece facing a way: 0 front, 1 right, 2 back, 3 left (the right side mirrored). */
export function turned(id:string,dir=0):HTMLCanvasElement{
  const front=piece(id);if(!dir)return front;
  const name=id+(dir===2?'_costas':'_lado');if(!hasArt(name))return front;
  if(dir!==3)return piece(name);
  const key='left:'+id+':'+artVersion,kept=painted.get(key);if(kept)return kept;
  const side=piece(name),c=sheet(side.width,side.height),g=c.getContext('2d')!;g.translate(c.width,0);g.scale(-1,1);g.drawImage(side,0,0);
  painted.set(key,c);return c;
}
/** Where the room picture starts on the grid, in cells; one row under it shows the way out. */
export function roomView(house:House){const b=houseBounds(house.level);return {x:b.x,y:b.y,w:b.w,h:b.h+1};}
/** `lit` is the piece being chosen or moved: it gets a light round it. */
export function roomPicture(house:House,skip=-1,items?:readonly Item[],lit=-1):HTMLCanvasElement{
  const b=roomView(house),c=sheet(b.w*CELL,b.h*CELL),g=c.getContext('2d')!;
  g.translate(-b.x*CELL,-b.y*CELL);
  const open=passagesOf(house.level),behind=open.some(p=>p.rooms.includes('back'));
  for(const id of LEVELS[house.level-1].rooms){
    const r=ROOMS[id];
    for(let x=r.x;x<r.x+r.w;x++){
      for(let y=r.y;y<r.y+r.h;y++)g.drawImage(paintArt('floor',paintAt(house,'floor',x,y,id)),x*CELL,y*CELL,CELL,CELL);
      g.drawImage(paintArt('wall',paintAt(house,'wall',x,r.y-1,id)),x*CELL,(r.y-2)*CELL,CELL,CELL*2);
    }
    if(house.trim!==false)for(let x=r.x+1;x<r.x+r.w;x++)if(paintAt(house,'wall',x,r.y-1,id)!==paintAt(house,'wall',x-1,r.y-1,id)){
      g.fillStyle='#4e1e10';g.fillRect(x*CELL-4,(r.y-2)*CELL,8,BASE);g.fillStyle='#e8922f';g.fillRect(x*CELL-2,(r.y-2)*CELL,4,BASE);
    }
  }
  if(behind)for(const p of THRESHOLD)g.drawImage(paintArt('floor',paintAt(house,'floor',p.x,p.y,'main')),p.x*CELL,p.y*CELL,CELL,CELL);
  // Room edges, left out where there is an opening. Plain lines until the divider art exists.
  g.fillStyle='#4e1e10';
  const door=(x:number,y:number)=>open.some(p=>p.cells.some(q=>q.x===x&&q.y===y));
  for(const id of LEVELS[house.level-1].rooms){
    const r=ROOMS[id];
    for(let y=r.y-2;y<r.y+r.h;y++)for(const [x,side] of [[r.x,-1],[r.x+r.w-1,1]]){
      const next=roomAt(house.level,{x:x+side,y});
      if(!next||!door(x,y))g.fillRect((x+(side>0?1:0))*CELL-4,y*CELL,8,CELL);
    }
    for(let x=r.x;x<r.x+r.w;x++)if(!roomAt(house.level,{x,y:r.y+r.h})&&!(behind&&x===THRESHOLD[0].x&&r.y+r.h===THRESHOLD[0].y))g.fillRect(x*CELL,(r.y+r.h)*CELL-6,CELL,6);
  }
  if(behind)for(const p of THRESHOLD){g.fillRect(p.x*CELL-4,p.y*CELL,8,CELL);g.fillRect((p.x+1)*CELL-4,p.y*CELL,8,CELL);}
  // The way out: the door and a path going down from it. Residents always leave this way.
  paint(g,[place(piece('chao_'+house.yard),DOOR_IN.x,DOOR_IN.y+1,1,1,CELL),place(piece('porta_interna'),DOOR_IN.x,DOOR_IN.y,1,1,CELL)]);
  const rugs=new Set(house.furniture.flatMap((s,i)=>i!==skip&&itemOf(s.item,items)?.place==='rug'?[s.item+':'+s.x+','+s.y]:[]));
  const order=house.furniture.map((s,i)=>({s,i})).filter(o=>o.i!==skip).sort((a,b)=>rank(a.s.item,items)-rank(b.s.item,items)||a.s.y-b.s.y);
  for(const {s,i:at} of order){
    const i=itemOf(s.item,items);if(!i)continue;
    g.save();if(at===lit){g.shadowColor='#ffd34d';g.shadowBlur=14;}
    // Drawn three times over, so the light reads on any floor.
    for(let pass=at===lit?3:1;pass>0;pass--){
    if(i.place==='rug')g.drawImage(rugArt(s.item,(dx,dy)=>rugs.has(s.item+':'+(s.x+dx)+','+(s.y+dy))),s.x*CELL,s.y*CELL);
    else {const fill=isHomeBin(s.item)?homeBinContent(house,s.x,s.y):0;
      const image=isHomeBin(s.item)?s.item+(fill>=5?'_cheia':fill>0?'_aberta':''):s.item;
      paint(g,[place(turned(image,s.dir),s.x,s.y,i.w,i.h,CELL)]);}
    }
    g.restore();
  }
  return c;
}
const rank=(id:string,items?:readonly Item[])=>{const p=itemOf(id,items)?.place;return p==='rug'?0:p==='hang'?1:2;};
