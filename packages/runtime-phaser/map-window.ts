/** The island map: the whole ground seen from above, what matters on it and a way to get there.
 * The host says what is where; this only draws the screen. */
import {button,div,el,span,windowBox} from './ui-kit.ts';

export type MapKind='warehouse'|'house'|'fire'|'boat'|'resident'|'rock'|'pin';
export type MapPlace={id:string;kind:MapKind;x:number;y:number;name:string;detail:string;image?:string;note?:string};
export type MapHost={
  /** The ground as a picture, one point per cell or more, and the part of the map it covers. */
  ground:()=>{image:HTMLCanvasElement;x:number;y:number;w:number;h:number};
  places:()=>MapPlace[];
  go:(place:MapPlace)=>void;
  /** A mark of the player's own, here or where the camera looks. */
  mark:(at?:{x:number;y:number})=>void;unmark:(id:string)=>void;
};
export const MAP_KINDS:[MapKind,string,string][]=[['warehouse','Armazéns','📦'],['house','Casas e tendas','🏠'],['fire','Fogueiras','🔥'],
  ['boat','Barcos e píer','⚓'],['resident','Moradores','🐾'],['rock','Pedras','🪨'],['pin','Meus alfinetes','📍']];
export const mapView={kind:'warehouse' as MapKind,pick:'',zoom:1};
const W=604,H=510;
export function mapWindow(host:MapHost,close:()=>void,render:()=>void,notice:string){
  const places=host.places(),list=places.filter(p=>p.kind===mapView.kind);
  if(!list.some(p=>p.id===mapView.pick))mapView.pick=list[0]?.id??'';
  const picked=list.find(p=>p.id===mapView.pick);
  const g=host.ground(),fit=Math.min(W/g.w,H/g.h),scale=fit*mapView.zoom;
  // Zoomed in, the picked place stays in the middle, without showing past the edges.
  const along=(size:number,whole:number,at:number)=>whole<=size?(size-whole)/2:Math.min(0,Math.max(size-whole,size/2-at));
  const ox=along(W,g.w*scale,((picked?.x??g.x+g.w/2)-g.x+.5)*scale),oy=along(H,g.h*scale,((picked?.y??g.y+g.h/2)-g.y+.5)*scale);
  const canvas=el('canvas',{className:'gh-map-ground'});canvas.width=W;canvas.height=H;
  const c=canvas.getContext('2d')!;c.imageSmoothingEnabled=false;c.drawImage(g.image,ox,oy,g.w*scale,g.h*scale);
  const sea=el('div',{className:'gh-map-sea'},canvas);
  canvas.addEventListener('click',e=>{if(mapView.kind!=='pin')return;const box=canvas.getBoundingClientRect(),k=W/box.width;
    host.mark({x:Math.floor(((e.clientX-box.left)*k-ox)/scale)+g.x,y:Math.floor(((e.clientY-box.top)*k-oy)/scale)+g.y});render();});
  const art=(p:MapPlace)=>p.image?el('img',{src:p.image,alt:''}):span('gh-map-glyph',MAP_KINDS.find(k=>k[0]===p.kind)![2]);
  const go=()=>{if(picked){host.go(picked);close();}};
  let n=0;
  for(const p of places){
    // Every building and resident is always on the map; rocks and pins only when asked for.
    if((p.kind==='rock'||p.kind==='pin')&&p.kind!==mapView.kind)continue;
    let x=ox+(p.x-g.x+.5)*scale,y=oy+(p.y-g.y+.5)*scale;if(x<0||y<0||x>W||y>H)continue;
    // A pin at the very edge stays whole.
    x=Math.max(28,Math.min(W-28,x));y=Math.max(28,Math.min(H-28,y));
    const mine=p.kind===mapView.kind;
    const pin=button('gh-pin '+p.kind+(mine?' mine':'')+(p.id===mapView.pick?' on':''),p.name,()=>{mapView.kind=p.kind;mapView.pick=p.id;render();},art(p),...(mine&&list.length>1?[span('gh-pin-n',String(++n))]:[]));
    pin.dataset.key='pin:'+p.id;pin.style.left=x+'px';pin.style.top=y+'px';sea.append(pin);
  }
  const cats=div('gh-map-cats',...MAP_KINDS.map(([kind,label,glyph])=>{
    const b=button('gh-map-cat'+(kind===mapView.kind?' on':''),label,()=>{mapView.kind=kind;mapView.pick='';render();},glyph);b.title=label;return b;}));
  const rows=div('gh-map-list',...list.map((p,i)=>{
    const b=button('gh-map-row'+(p.id===mapView.pick?' on':''),p.name,()=>{if(mapView.pick===p.id){go();return;}mapView.pick=p.id;render();},art(p),
      span('gh-map-text',el('b',{},p.name),el('small',{},p.detail)),...(p.note?[span('gh-map-note',p.note)]:[]),...(list.length>1?[span('gh-map-i',String(i+1))]:[]));
    b.dataset.key='map:'+p.id;return b;}),
    ...(list.length?[]:[div('gh-line small',mapView.kind==='pin'?'Clique no mapa para marcar um lugar.':'Ainda não há nenhum.')]));
  const extra=mapView.kind==='pin'?[div('gh-map-extra',button('gh-pill','Marcar onde estou olhando',()=>{host.mark();render();},'Marcar aqui'),
    ...(picked?[button('gh-pill','Tirar alfinete',()=>{host.unmark(picked.id);render();},'Tirar')]:[]))]:[];
  return windowBox('Mapa',close,notice,div('gh-map',sea,div('gh-map-side',cats,rows,...extra,
    button('gh-pill yellow gh-map-go','Ir até lá',go,'📍 Ir até lá'))));
}
