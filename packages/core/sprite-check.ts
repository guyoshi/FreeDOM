/** Checks on a character sheet, over raw RGBA pixels. No DOM: the Studio and agents use the same rules. */
import {directions} from './characters.ts';
import type {Layout,Sprite} from './characters.ts';
export const directionNames={down:'baixo',left:'esquerda',right:'direita',up:'cima'} as const;
/** Best guess of the grid from the size of the image; the creator can change it. */
export function guessLayout(width:number,height:number):Layout{
  if(width%13===0&&height%(width/13)===0&&height/(width/13)>=21)return 'lpc';
  if(width/9===height/4)return 'lpc';
  const fits=([['rpgmaker',3],['grid4',4]] as const).filter(([,c])=>width%c===0&&height%4===0)
    // A standing character is a little taller than wide.
    .map(([layout,c])=>({layout,off:Math.abs((width/c)/(height/4)-.75)}));
  return fits.sort((a,b)=>a.off-b.off)[0]?.layout??'custom';
}
/** Makes a flat background transparent, taking its colour from the top-left pixel. Returns false when there is none. */
export function removeFlatBackground(data:Uint8ClampedArray,width:number,height:number,tolerance=16):boolean{
  const at=(x:number,y:number)=>(y*width+x)*4;
  const corners=[at(0,0),at(width-1,0),at(0,height-1),at(width-1,height-1)];
  const [r,g,b]=[data[0],data[1],data[2]];
  const like=(i:number)=>data[i+3]>250&&Math.abs(data[i]-r)<=tolerance&&Math.abs(data[i+1]-g)<=tolerance&&Math.abs(data[i+2]-b)<=tolerance;
  if(!corners.every(like))return false;
  for(let i=0;i<data.length;i+=4)if(like(i))data[i+3]=0;
  return true;
}
/** Problems a person would see in the game, in plain words. */
export function sheetWarnings(sprite:Sprite,data:Uint8ClampedArray):string[]{
  const out:string[]=[];
  const bottoms=sprite.frames.map(f=>{
    for(let y=f.y+f.h-1;y>=f.y;y--)for(let x=f.x;x<f.x+f.w;x++)if(data[(y*sprite.width+x)*4+3]>40)return y-f.y;
    return -1;
  });
  if(data.every((v,i)=>i%4!==3||v>250))out.push('A imagem não tem transparência: sobrou fundo atrás do personagem.');
  for(const dir of directions){
    const walk=sprite.animations.find(a=>a.id==='walk-'+dir);
    if(!walk){out.push(`Falta a caminhada para ${directionNames[dir]}.`);continue;}
    const feet=walk.frames.map(i=>bottoms[i]),empty=feet.filter(b=>b<0).length;
    if(empty)out.push(`Caminhada para ${directionNames[dir]}: ${empty} quadro(s) vazio(s).`);
    const drawn=feet.filter(b=>b>=0),h=sprite.frames[walk.frames[0]].h;
    if(drawn.length&&Math.max(...drawn)-Math.min(...drawn)>Math.max(2,h*.08))out.push(`Caminhada para ${directionNames[dir]}: os pés sobem e descem demais (quadros desalinhados).`);
    else if(new Set(walk.frames).size<2)out.push(`Caminhada para ${directionNames[dir]} tem um quadro só.`);
  }
  return out;
}
