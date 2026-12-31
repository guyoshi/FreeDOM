/** Game cursors: a small glove, an open hand over what can be clicked and the tool that an order
 *  will use. Drawn as SVG and turned into PNG so that the browser accepts them as `cursor`. */
const N='#2b2350',C='#fff7e6',Y='#ffc94d';
export type CursorKind='normal'|'hand'|'area'|'tool'|'gift';

const glove=(shapes:string)=>`<g fill="${N}" stroke="${N}" stroke-width="5" stroke-linejoin="round">${shapes}</g><g fill="${C}">${shapes}</g>`;
const line=(d:string)=>`<path d="${d}" fill="none" stroke="${N}" stroke-width="1.6" stroke-linecap="round"/>`;
const cuff=(x:number,y:number)=>`<rect x="${x}" y="${y}" width="18" height="8" rx="2.5" fill="${Y}" stroke="${N}" stroke-width="2.5"/>`;
const box=(x:number,y:number,w:number,h:number,r:number,more='')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"${more}/>`;
const point='<g transform="rotate(-28 20 22)">'+glove(box(15,4,8,22,4)+box(14,19,22,18,8)+box(8,22,12,8,4,' transform="rotate(35 14 26)"'))+line('M23 21v7M29 21v7')+cuff(16,36)+'</g>';
const hand=glove(box(11,9,7,22,3.5)+box(18.5,5,7,24,3.5)+box(26,7,7,24,3.5)+box(33.5,12,6.5,20,3.2)+box(11,22,29,17,8)+box(4,23,14,8,4,' transform="rotate(38 11 27)"'))+line('M18.3 14v11M25.8 12v13M33.3 15v11')+cuff(16,37);
const tip=`<path d="M3 3 L19 8 L13 11 L10 18 Z" fill="${C}" stroke="${N}" stroke-width="2.5" stroke-linejoin="round"/>`;
const corners=(()=>{const d='M9 17V9h8 M31 9h8v8 M39 31v8h-8 M17 39H9v-8';
  return `<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${d}" stroke="${N}" stroke-width="7"/><path d="${d}" stroke="${C}" stroke-width="3.4"/></g><circle cx="24" cy="24" r="3" fill="${Y}" stroke="${N}" stroke-width="2"/>`;})();
const rod=`<g stroke-linecap="round" fill="none"><path d="M17 43 L42 15" stroke="${N}" stroke-width="6"/><path d="M17 43 L42 15" stroke="#b9773f" stroke-width="3"/><path d="M42 15 Q46 26 41 33 q-1 4 -4 2" stroke="${N}" stroke-width="1.6"/><circle cx="24" cy="36" r="4" fill="${Y}" stroke="${N}" stroke-width="2"/></g>`;
const outline=[[1,0],[-1,0],[0,1],[0,-1]].map(([x,y])=>`drop-shadow(${x}px ${y}px 0 ${C})`).join('');
const toolArt=(image:string)=>`<image href="${image.replace(/&/g,'&amp;').replace(/"/g,'&quot;')}" x="13" y="13" width="32" height="32" style="image-rendering:pixelated;filter:${outline} drop-shadow(0 1.5px 0 ${N})"/>`;
const parcel=`<g stroke="${N}" stroke-width="2.5" stroke-linejoin="round"><rect x="13" y="22" width="30" height="22" rx="3" fill="#e5533d"/><rect x="11" y="16" width="34" height="9" rx="2.5" fill="#f0705c"/><rect x="24" y="16" width="8" height="28" fill="${Y}"/><path d="M28 16 C18 16 17 6 23 7 C27 8 28 12 28 16 C28 12 29 8 33 7 C39 6 38 16 28 16Z" fill="${Y}"/></g>`;
const cross=`<circle cx="35" cy="35" r="10" fill="#e5533d" stroke="${N}" stroke-width="2.5"/><path d="M31 31l8 8M39 31l-8 8" stroke="${C}" stroke-width="3.4" stroke-linecap="round"/>`;

/** `toolImage` gives the item art of the tool an action uses (project data), if it has any.
 *  `onReady` fires when a picture finishes loading, for screens that set the
 *  cursor once (the title) instead of on every pointer move (the game). */
export function createCursors(toolImage:(action:string)=>string|undefined,onReady?:()=>void){
  const cache=new Map<string,string>();
  /** CSS value for `cursor`. Until the picture is ready the system cursor stands in. */
  return (kind:CursorKind,action='',no=false):string=>{
    const key=`${kind}:${action}:${no}`,ready=cache.get(key);if(ready)return ready;
    const fallback=kind==='hand'?'pointer':kind==='area'?'crosshair':'default';
    cache.set(key,fallback);
    const image=kind==='tool'?toolImage(action):undefined;
    const body=kind==='gift'?parcel+tip:kind==='hand'?hand:kind==='area'?corners:kind==='tool'&&image?toolArt(image)+tip:kind==='tool'&&action==='pescar'?rod+tip:kind==='tool'?hand:point;
    const [x,y]=body===hand?[22,14]:body===corners?[24,24]:body===point?[11,7]:[3,3];
    const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 48 48">${body}${no?cross:''}</svg>`;
    const picture=new Image();
    picture.onload=()=>{const canvas=document.createElement('canvas');canvas.width=canvas.height=48;canvas.getContext('2d')!.drawImage(picture,0,0);
      cache.set(key,`url("${canvas.toDataURL()}") ${x} ${y}, ${fallback}`);onReady?.();};
    picture.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
    return fallback;
  };
}
