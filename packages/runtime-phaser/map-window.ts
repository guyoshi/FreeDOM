/** The island map: the whole ground seen from above, what matters on it and a way to get there.
 * The host says what is where; this only draws the screen. Layout follows the
 * menu mockup: filter chips over the map, pins in a cream block at the side. */
import {button,div,el,icon,span,windowBox} from './ui-kit.ts';
import type {icons} from './ui-kit.ts';
import {t as tx} from '../core/strings.ts';

export type MapKind='resource'|'warehouse'|'house'|'fire'|'resident'|'visitor'|'farm'|'pin';
export type MapPlace={id:string;kind:MapKind;x:number;y:number;name:string;detail:string;image?:string;note?:string};
export type MapHost={
  ground:()=>{image:HTMLCanvasElement;x:number;y:number;w:number;h:number};
  places:()=>MapPlace[];
  go:(place:MapPlace)=>void;
  mark:(at?:{x:number;y:number},name?:string)=>string;
  rename:(id:string,name:string)=>boolean;
  unmark:(id:string)=>void;
};
export const MAP_KINDS:[MapKind,string,keyof typeof icons][]=[['resource',tx('mapa.recursos'),'hammer'],['house',tx('mapa.casas_e_tendas'),'bed'],['fire',tx('mapa.fogueiras'),'flame'],
  ['resident',tx('mapa.moradores'),'people'],['visitor',tx('mapa.visitantes'),'boat'],['warehouse',tx('mapa.armazens'),'bag'],['farm',tx('mapa.animais_da_fazenda'),'sprout'],['pin',tx('mapa.meus_alfinetes'),'pin']];
export const mapView={kind:'resident' as MapKind,pick:'',zoom:1,
  filters:new Set<MapKind>(MAP_KINDS.map(([kind])=>kind)),marking:false,
  draft:undefined as {x:number;y:number}|undefined,draftName:'',editing:''};
const W=582,H=410;
export function mapWindow(host:MapHost,close:()=>void,render:()=>void,notice:string){
  const places=host.places(),pins=places.filter(p=>p.kind==='pin');
  const visible=places.filter(p=>mapView.filters.has(p.kind));
  if(!visible.some(p=>p.id===mapView.pick))mapView.pick=visible.find(p=>p.kind===mapView.kind)?.id??visible[0]?.id??'';
  const picked=visible.find(p=>p.id===mapView.pick);
  if(picked)mapView.kind=picked.kind;
  const g=host.ground(),fit=Math.min(W/g.w,H/g.h),scale=fit*mapView.zoom;
  const along=(size:number,whole:number,at:number)=>whole<=size?(size-whole)/2:Math.min(0,Math.max(size-whole,size/2-at));
  const ox=along(W,g.w*scale,((picked?.x??g.x+g.w/2)-g.x+.5)*scale),oy=along(H,g.h*scale,((picked?.y??g.y+g.h/2)-g.y+.5)*scale);
  const canvas=el('canvas',{className:'gh-map-ground'});canvas.width=W;canvas.height=H;
  const c=canvas.getContext('2d')!;c.imageSmoothingEnabled=false;c.drawImage(g.image,ox,oy,g.w*scale,g.h*scale);
  const sea=el('div',{className:'gh-map-sea'+(mapView.marking?' marking':'')},canvas);
  canvas.addEventListener('click',e=>{
    if(!mapView.marking)return;
    const box=canvas.getBoundingClientRect(),k=W/box.width;
    mapView.draft={x:Math.floor(((e.clientX-box.left)*k-ox)/scale)+g.x,y:Math.floor(((e.clientY-box.top)*k-oy)/scale)+g.y};
    mapView.editing='';render();
  });
  const art=(p:MapPlace)=>p.image?el('img',{src:p.image,alt:''}):icon(MAP_KINDS.find(k=>k[0]===p.kind)![2],24);
  const go=()=>{if(picked){host.go(picked);close();}};
  const pick=(p:MapPlace)=>{mapView.kind=p.kind;mapView.pick=p.id;mapView.editing='';render();};
  for(const p of visible){
    let x=ox+(p.x-g.x+.5)*scale,y=oy+(p.y-g.y+.5)*scale;if(x<0||y<0||x>W||y>H)continue;
    x=Math.max(24,Math.min(W-24,x));y=Math.max(24,Math.min(H-24,y));
    const pin=button('gh-pin '+p.kind+(p.id===mapView.pick?' on':''),p.name,()=>pick(p),art(p));
    pin.dataset.key='pin:'+p.id;pin.style.left=x+'px';pin.style.top=y+'px';sea.append(pin);
  }
  if(mapView.draft){
    const x=Math.max(24,Math.min(W-24,ox+(mapView.draft.x-g.x+.5)*scale)),y=Math.max(24,Math.min(H-24,oy+(mapView.draft.y-g.y+.5)*scale));
    const draft=span('gh-pin pin draft',icon('pin',24));draft.style.left=x+'px';draft.style.top=y+'px';sea.append(draft);
  }
  const zoomBy=(by:number)=>{mapView.zoom=Math.max(1,Math.min(4,mapView.zoom*by));render();};
  sea.append(
    div('gh-map-compass',icon('up',14),el('br',{}),'N'),
    ...(mapView.marking?[div('gh-map-tip',tx('mapa.clique_no_mapa'))]:[]),
    div('gh-map-controls',
      button('gh-map-zoom',tx('mapa.ampliar_mapa'),()=>zoomBy(1.25),icon('plus',20)),
      button('gh-map-zoom',tx('mapa.reduzir_mapa'),()=>zoomBy(1/1.25),icon('minus',20)),
      button('gh-map-zoom',tx('mapa.recentrar_mapa'),()=>{mapView.zoom=1;render();},icon('target',20)),
      span('gh-map-zoom-pct',Math.round(mapView.zoom*100)+'%')));
  const filters=div('gh-map-filters',...MAP_KINDS.map(([kind,label,glyph])=>{
    const on=mapView.filters.has(kind);
    const b=button('gh-map-filter'+(on?' on':''),label,()=>{
      if(on)mapView.filters.delete(kind);else{mapView.filters.add(kind);mapView.kind=kind;}
      render();
    },icon(glyph,22));
    b.setAttribute('aria-pressed',String(on));return b;
  }));
  const cancelDraft=()=>{mapView.marking=false;mapView.draft=undefined;mapView.draftName='';mapView.editing='';render();};
  const saveDraft=()=>{
    if(mapView.editing){host.rename(mapView.editing,mapView.draftName);mapView.pick=mapView.editing;}
    else if(mapView.draft){
      const id=host.mark(mapView.draft,mapView.draftName);
      mapView.filters.add('pin');if(id){mapView.kind='pin';mapView.pick=id;}
    }
    mapView.marking=false;mapView.draft=undefined;mapView.draftName='';mapView.editing='';render();
  };
  const pinForm=()=>{
    const at=mapView.draft??picked!;
    const input=el('input',{className:'gh-pin-name',value:mapView.draftName,maxLength:32,placeholder:tx('mapa.nome_do_local'),required:true});
    input.addEventListener('input',()=>{mapView.draftName=input.value;});
    const form=el('form',{className:'gh-pin-form'},input,
      div('gh-row2',button('gh-pill yellow gh-grow',tx('mapa.salvar_alfinete'),()=>{},icon('check',18),tx('mapa.salvar')),
      button('gh-pill',tx('mapa.cancelar'),cancelDraft,icon('close',18))));
    form.addEventListener('submit',e=>{e.preventDefault();saveDraft();});
    return form;
  };
  const detail=()=>{
    if(mapView.marking||mapView.editing||mapView.draft)
      return div('gh-map-detail',div('gh-sub',mapView.editing?tx('mapa.editar_alfinete'):tx('mapa.novo_alfinete')),
        mapView.draft||mapView.editing?pinForm():div('gh-muted',tx('mapa.clique_no_mapa_para_marcar')));
    if(!picked)return div('gh-map-detail',div('gh-muted',tx('mapa.selecione_um_ponto_no_mapa')));
    if(picked.kind==='pin')return div('gh-map-detail',
      div('gh-line',icon('pin',22,'#da655b'),span('gh-sub',picked.name)),
      
      button('gh-pill yellow',tx('mapa.ir_ate_la'),go,icon('right',18),tx('mapa.ir_ate_la')),
      div('gh-row2',
        button('gh-pill',tx('mapa.editar_alfinete'),()=>{mapView.editing=picked.id;mapView.draft={x:picked.x,y:picked.y};mapView.draftName=picked.name;render();},icon('pencil',18)),
        button('gh-pill danger',tx('mapa.remover_alfinete'),()=>{host.unmark(picked.id);mapView.pick='';render();},icon('trash',18))));
    return div('gh-map-detail',
      div('gh-line',art(picked),span('gh-sub',picked.name)),
      div('gh-muted',picked.detail+(picked.note?' · '+picked.note:'')),
      button('gh-pill yellow',tx('mapa.ir_ate_la'),go,icon('right',18),tx('mapa.ir_ate_la')));
  };
  const side=div('gh-block gh-map-side',
    div('gh-between',span('gh-sub',tx('mapa.alfinetes')),span('gh-tag',String(pins.length)),
      button('gh-pill yellow gh-icon-btn',tx('mapa.novo_alfinete'),()=>{mapView.marking=true;mapView.draft=undefined;mapView.draftName='';mapView.editing='';render();},icon('plus',20))),
    detail(),
    div('gh-pin-list',...(pins.length?pins.map(p=>{
      const b=button('gh-pin-row'+(p.id===mapView.pick?' on':''),p.name,()=>pick(p),
        span('gh-pin-icon',icon('pin',22,'#da655b')),
        el('b',{className:'gh-grow gh-pin-name-text'},p.name),
        icon('right',18));
      b.dataset.key='map:'+p.id;return b;
    }):[div('gh-map-empty',tx('mapa.nenhum_alfinete'))])))
  const box=windowBox(tx('mapa.mapa'),close,notice,filters,
    div('gh-map',div('gh-map-main',sea),side));
  box.classList.add('gh-mapwin');
  return box;
}
