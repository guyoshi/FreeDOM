/** Flat placeholder drawing shared by the editor and simulation views. */
import type {Project,Point} from '../core/model.ts';
const tileColors:Record<string,string>={water:'#397d91',sand:'#d9c38b',grass:'#86b579',path:'#bba676',tree:'#34694a',stone:'#8b9293'};
const objectColors=['#b4456a','#e8812f','#7d5bb5','#2f7fbf','#8a6a3f','#c2a12b'];
export const tileColor=(tile:string)=>tileColors[tile]??'#777777';
export function drawScene(canvas:HTMLCanvasElement,project:Project,options:{entities?:Project['scene']['entities'];collision?:boolean;regions?:boolean;selected?:string;cooling?:Record<string,number>}={}){
  const s=project.scene,t=s.tileSize;
  if(canvas.width!==s.width*t)canvas.width=s.width*t;
  if(canvas.height!==s.height*t)canvas.height=s.height*t;
  const g=canvas.getContext('2d')!;g.textAlign='center';g.textBaseline='middle';
  for(let y=0;y<s.height;y++)for(let x=0;x<s.width;x++){
    g.fillStyle=tileColor(s.tiles[y*s.width+x]);g.fillRect(x*t,y*t,t,t);
    g.strokeStyle='#243b3622';g.strokeRect(x*t,y*t,t,t);
  }
  if(options.collision){g.strokeStyle='#b0182a';g.lineWidth=2;for(const p of s.blocked){g.beginPath();g.moveTo(p.x*t+8,p.y*t+8);g.lineTo(p.x*t+t-8,p.y*t+t-8);g.moveTo(p.x*t+t-8,p.y*t+8);g.lineTo(p.x*t+8,p.y*t+t-8);g.stroke();}g.lineWidth=1;}
  const label=(text:string,p:Point,dy:number)=>{g.font=`${Math.max(9,t*.22)}px system-ui`;g.lineWidth=3;g.strokeStyle='#20312d';g.fillStyle='#fff';g.strokeText(text,(p.x+.5)*t,(p.y+.5)*t+dy);g.fillText(text,(p.x+.5)*t,(p.y+.5)*t+dy);g.lineWidth=1;};
  const types=[...new Set((s.objects??[]).map(o=>o.type))].sort();
  for(const o of s.objects??[]){
    g.globalAlpha=options.cooling?.[o.id]?.valueOf()?.5:1;
    g.fillStyle=objectColors[types.indexOf(o.type)%objectColors.length];g.fillRect(o.x*t+t*.18,o.y*t+t*.18,t*.64,t*.64);
    label(o.id,o,t*.36);g.globalAlpha=1;
  }
  for(const e of options.entities??s.entities){
    g.beginPath();g.arc((e.x+.5)*t,(e.y+.5)*t,t*.28,0,Math.PI*2);g.fillStyle='#edcaa1';g.fill();
    g.lineWidth=e.id===options.selected?4:2;g.strokeStyle=e.id===options.selected?'#fff':'#304c47';g.stroke();g.lineWidth=1;
    label(e.name,e,t*.36);
  }
  if(options.regions)for(const r of s.regions??[]){
    g.fillStyle='#f2b84b33';g.fillRect(r.x*t,r.y*t,r.width*t,r.height*t);
    g.strokeStyle='#f2b84b';g.lineWidth=2;g.strokeRect(r.x*t+1,r.y*t+1,r.width*t-2,r.height*t-2);g.lineWidth=1;
    label(r.id,r,-t*.28);
  }
}
export function cellAt(canvas:HTMLCanvasElement,event:PointerEvent,project:Project):Point{
  const box=canvas.getBoundingClientRect(),s=project.scene;
  const clamp=(v:number,max:number)=>Math.max(0,Math.min(max-1,Math.floor(v)));
  return {x:clamp((event.clientX-box.left)/box.width*s.width,s.width),y:clamp((event.clientY-box.top)/box.height*s.height,s.height)};
}
