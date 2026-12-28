/** World editor: maps, layers, tile pages, stamps, collision, regions, links and light. */
import {backgroundPanel} from './background-panel.ts';
import {editMap} from '../core/scene-editor.ts';
import type {SceneCommand} from '../core/scene-editor.ts';
import {collisionOf} from '../core/collision.ts';
import {tileRef,autotileIndex} from '../core/tileset.ts';
import type {Project} from '../core/model.ts';
import {history,scene,maps,openMap} from './store.ts';
import {h,iconButton,select} from './dom.ts';
import {drawScene,cellAt,tileColor,drawTile} from './canvas.ts';
import {tilePicker,selection} from './art-view.ts';
import {materialTile,propPlace,isOverlay,splitLayers,propBounds} from '../core/tileset-pack.ts';
import type {PropDef,TilesetPack,PropPlace} from '../core/tileset-pack.ts';
import {icon} from './icons.ts';
import {eventPicker,behaviorFields} from './cast-view.ts';
import {runCharacters} from './characters-view.ts';
import {eventSection} from './event-window.ts';
import {mapsPanel} from './maps-panel.ts';
import {sfx,puffAt,sfxEnabled,setSfxEnabled} from './sfx.ts';
import type {Sfx} from './sfx.ts';
import type {App} from './main.ts';
const tools=[['select','select','Seleção (mover/apagar)'],['paint','brush','Pincel (quadrado)'],['curve','curvebrush','Pincel de curva'],['packprop','tree','Objeto (árvore, placa, pedra)'],['path','curve','Caminho em curva'],['fill','bucket','Preencher'],['auto','autotile','Autotile (bordas automáticas)'],['stamp','stamp','Carimbo grande (casa)'],['collision','collision','Colisão 4×4'],['entity','person','Evento'],['object','packprop','Objeto'],['region','region','Região com evento'],['link','link','Passagem para outro mapa'],['light','light','Iluminação'],['shadow','occluder','Oclusor'],['unshadow','unoccluder','Remover oclusor'],['erase','erase','Apagar']] as const;
type Tool=typeof tools[number][0];
const modes={chao:['select','paint','curve','path','fill','auto','erase'],objetos:['select','packprop','stamp','entity','object','collision','erase'],eventos:['select','entity','object','light','shadow','unshadow','erase'],areas:['select','region','link','erase']} as const;
const settings={mode:'chao' as keyof typeof modes,tool:'paint' as Tool,brush:'material' as 'material'|'decor'|'tile',decor:'',layer:'tiles' as string,color:'grass',smooth:1,useTileset:true,auto:0,blocked:true,whole:false,entity:'',name:'Novo morador',model:'',objectType:'',region:'area-1',eventId:'',toScene:'',toX:1,toY:1,radius:3,light:'#ffd37a',zoom:1,material:'',packProp:'',pathMaterial:'',pathWidth:1.6,show:true,ruler:localStorage.getItem('freedom:ruler')!=='off',grid:localStorage.getItem('freedom:grid')!=='off',filter:'',eventLayer:'eventos',areaShape:'square' as 'square'|'polygon',cell:null as {x:number;y:number}|null,creating:false,dragEntity:'',dragObject:'',clipboard:null as {name:string;model?:string}|null,object:''};
export function nextId(prefix:string,used:readonly string[]){let n=1;while(used.includes(`${prefix}-${n}`))n++;return `${prefix}-${n}`;}
let fittedFor='';
type Rect={x:number;y:number;w:number;h:number};
let selectionRect:Rect|null=null;
let viewScroll={map:'',left:0,top:0};
let pathDraft:{x:number;y:number}[]=[];
let selectedProp='';
/** Other screens use this to show a character where it stands. */
export function showOnMap(mapId:string,entityId:string){openMap(mapId);settings.mode='eventos';settings.tool='entity';settings.entity=entityId;settings.object='';settings.cell=null;settings.creating=false;}
export function sceneView(app:App):Node[]{
  const doc=history.current,project=doc.project,s=scene(project),set=project.tilesets?.find(t=>t.id===selection.tileset)??project.tilesets?.[0];
  if(set)selection.tileset=set.id;else settings.useTileset=false;
  if(fittedFor!==s.id){fittedFor=s.id;settings.zoom=Math.max(.12,Math.min(1.6,Math.min(900/(s.width*s.tileSize),620/(s.height*s.tileSize))));}
  const canvas=h('canvas');canvas.style.cursor=settings.mode==='chao'||settings.mode==='eventos'||settings.mode==='areas'||settings.tool==='select'?'crosshair':settings.tool==='packprop'?'copy':settings.tool==='erase'?'cell':'none';
  let preview:Project=project,start:{x:number;y:number}|null=null,last='',painting=true,hover:{x:number;y:number}|null=null;
  const current=()=>scene(preview);
  // Only the part of the map on screen is painted, and from far away only what matters to build:
  // flat ground, what blocks the way, no night light and no names.
  const sheet=h('div',{className:'world'},canvas);
  let shown={x:0,y:0,w:s.width,h:s.height,scale:1,far:false};
  const visible=()=>{
    const parent=sheet.closest('.viewport');if(!parent)return;
    const box=sheet.getBoundingClientRect(),vp=parent.getBoundingClientRect(),cell=box.width/s.width;if(!cell)return;
    const x=Math.max(0,Math.floor((vp.left-box.left)/cell)-2),y=Math.max(0,Math.floor((vp.top-box.top)/cell)-2);
    const w=Math.max(1,Math.min(s.width,Math.ceil((vp.right-box.left)/cell)+2)-x),high=Math.max(1,Math.min(s.height,Math.ceil((vp.bottom-box.top)/cell)+2)-y);
    const far=cell<14,scale=Math.ceil(Math.min(2,cell*(devicePixelRatio||1)/s.tileSize)*8)/8;
    shown={x,y,w,h:high,scale,far};
    Object.assign(canvas.style,{left:x/s.width*100+'%',top:y/s.height*100+'%',width:w/s.width*100+'%',height:high/s.height*100+'%'});
    return shown;
  };
  const overlay=()=>{
    const g=canvas.getContext('2d')!,t=s.tileSize,scale=canvas.width/(shown.w*t);
    g.setTransform(scale,0,0,scale,-shown.x*t*scale,-shown.y*t*scale);
    return {g,t,scale};
  };
  const size=()=>{sheet.style.width=s.width*s.tileSize*settings.zoom+'px';sheet.style.height=s.height*s.tileSize*settings.zoom+'px';};
  size();
  const draw=()=>{const view=visible();if(!view)return;drawScene(canvas,preview,current(),{view,far:view.far,actorsAlpha:settings.mode==='eventos'?undefined:.35,collision:settings.tool==='collision',occluders:settings.tool==='shadow'||settings.tool==='unshadow',regions:(settings.mode==='eventos')&&settings.show,links:(settings.mode==='eventos')&&settings.show,grid:settings.grid,lights:settings.tool==='light'});};
  const drawSelection=()=>{
    if(!selectionRect||settings.tool!=='select')return;
    const {g,t,scale}=overlay();
    
    g.fillStyle='#ffc94d33';g.fillRect(selectionRect.x*t,selectionRect.y*t,selectionRect.w*t,selectionRect.h*t);
    g.strokeStyle='#ffc94d';g.lineWidth=2/scale;g.setLineDash([8/scale,5/scale]);
    g.strokeRect(selectionRect.x*t+1,selectionRect.y*t+1,selectionRect.w*t-2,selectionRect.h*t-2);g.setLineDash([]);
  };
  const drawAll=()=>{draw();drawSelection();
    if(settings.tool==='path'&&pathDraft.length){
      const {g,t,scale}=overlay();
      g.lineCap='round';g.lineJoin='round';
      g.strokeStyle='#ffc94dcc';g.lineWidth=settings.pathWidth*t;
      g.beginPath();pathDraft.forEach((p,i)=>i?g.lineTo(p.x*t,p.y*t):g.moveTo(p.x*t,p.y*t));g.stroke();
      g.fillStyle='#211d3a';for(const p of pathDraft){g.beginPath();g.arc(p.x*t,p.y*t,5,0,Math.PI*2);g.fill();}
    }
    if(settings.mode==='eventos'&&settings.entity){
      const who=s.entities.find(x=>x.id===settings.entity);
      if(who){const {g,t,scale}=overlay();
        
        g.strokeStyle='#ffc94d';g.lineWidth=3/scale;
        g.strokeRect(who.x*t+2,who.y*t+2,t-4,t-4);
        g.beginPath();g.moveTo((who.x+.5)*t,who.y*t-8);g.lineTo((who.x+.5)*t-6,who.y*t-16);g.lineTo((who.x+.5)*t+6,who.y*t-16);g.closePath();
        g.fillStyle='#ffc94d';g.fill();}
    }
    if(settings.mode==='eventos'&&settings.cell&&!settings.entity){
      const {g,t,scale}=overlay();
      g.strokeStyle='#ffc94d';g.lineWidth=3/scale;
      g.strokeRect(settings.cell.x*t+2,settings.cell.y*t+2,t-4,t-4);
    }
    if(areaDraft.length){
      const {g,t,scale}=overlay();
      g.strokeStyle='#ffc94d';g.lineWidth=2/scale;g.setLineDash([8/scale,5/scale]);
      g.beginPath();areaDraft.forEach((pt,i)=>i?g.lineTo(pt.x*t,pt.y*t):g.moveTo(pt.x*t,pt.y*t));g.stroke();g.setLineDash([]);
      g.fillStyle='#ffc94d';for(const pt of areaDraft){g.beginPath();g.arc(pt.x*t,pt.y*t,4,0,Math.PI*2);g.fill();}
    }
    if(hover&&!start){
      const {g,t,scale}=overlay();
      
      if(settings.tool==='packprop'){
        const found=props.find(x=>x.ref===settings.packProp);
        const image=found?.pack.images.find(im=>im.id===found.def.image);
        if(found&&image){
          const img=new Image();img.src=image.src;
          if(img.complete&&img.naturalWidth){g.globalAlpha=.55;const ts=found.pack.tileSize;
            g.drawImage(img,found.def.x*ts,found.def.y*ts,found.def.w*ts,found.def.h*ts,propBounds(found.def,hover.x,hover.y).left*t,propBounds(found.def,hover.x,hover.y).top*t,found.def.w*t,found.def.h*t);g.globalAlpha=1;}
        }
        const fw=found?.def.footprint.w??1,fh=found?.def.footprint.h??1;
        g.strokeStyle=propAt(hover.x,hover.y)?'#e0304f':'#3f9a55';g.lineWidth=2/scale;
        g.strokeRect((hover.x-Math.floor(fw/2))*t+1,(hover.y-fh+1)*t+1,fw*t-2,fh*t-2);
      }else if(settings.mode!=='chao'&&['paint','auto','erase','collision'].includes(settings.tool)){
        g.strokeStyle='#ffffffcc';g.lineWidth=2/scale;g.beginPath();
        g.arc((hover.x+.5)*t,(hover.y+.5)*t,t/2-2,0,Math.PI*2);g.stroke();
        g.strokeStyle='#211d3a88';g.beginPath();g.arc((hover.x+.5)*t,(hover.y+.5)*t,t/2,0,Math.PI*2);g.stroke();
      }else{
        g.strokeStyle='#ffc94d';g.lineWidth=2/scale;g.strokeRect(hover.x*t+1,hover.y*t+1,t-2,t-2);
      }
    }};
  app.repaint=drawAll;
  const paintTile=()=>settings.useTileset&&set?tileRef(set.id,selection.index):settings.color;
  const packs=project.packs??[];
  const materials=packs.flatMap(pack=>pack.materials.map(m=>({ref:pack.id+':'+m.id,pack,def:m})));
  const props=packs.flatMap(pack=>pack.props.map(d=>({ref:pack.id+':'+d.id,pack,def:d})));
  const propDef=(o:{pack:string;prop:string})=>props.find(x=>x.ref===o.pack+':'+o.prop)?.def;
  const categories=[...new Set([...materials,...props].map(x=>x.def.category).filter(Boolean))] as string[];
  const matches=(x:{pack:{id:string;name:string};def:{category?:string;name:string}})=>
    !settings.filter||x.def.category===settings.filter||x.pack.id===settings.filter||x.def.name.toLowerCase().includes(settings.filter.toLowerCase());
  const filterChips=()=>categories.length||packs.length>1?h('div',{className:'row'},
    h('button',{type:'button','aria-pressed':String(!settings.filter),onclick:()=>{settings.filter='';app.render();}},'Tudo'),
    ...categories.map(c=>h('button',{type:'button','aria-pressed':String(settings.filter===c),onclick:()=>{settings.filter=c;app.render();}},c)),
    ...(packs.length>1?packs.map(pk=>h('button',{type:'button','aria-pressed':String(settings.filter===pk.id),onclick:()=>{settings.filter=pk.id;app.render();}},pk.name)):[]),
    h('input',{placeholder:'buscar',value:settings.filter,onchange:e=>{settings.filter=(e.target as HTMLInputElement).value.trim();app.render();}})):null;
  if(!materials.some(x=>x.ref===settings.material))settings.material=materials[0]?.ref??'';
  if(!props.some(x=>x.ref===settings.decor&&x.def.ground))settings.decor=props.find(x=>x.def.ground)?.ref??'';
  if(!props.some(x=>x.ref===settings.packProp&&!x.def.ground))settings.packProp=props.find(x=>!x.def.ground)?.ref??'';
  if((settings.brush==='material'&&!materials.length)||(settings.brush==='decor'&&!settings.decor))settings.brush='tile';
  // Each layer only offers what belongs on it, so a path never replaces the ground by accident.
  if(!materials.length&&settings.layer==='overlay')settings.layer='tiles';
  const onOverlay=settings.layer==='overlay';
  if(materials.length){
    const fits=materials.filter(x=>isOverlay(x.def)===onOverlay&&matches(x));
    if(!fits.some(x=>x.ref===settings.material))settings.material=(fits.find(x=>x.ref.endsWith(':caminho'))??fits[0])?.ref??'';
    if(onOverlay||(settings.layer==='tiles'&&(!set||settings.brush==='decor')))settings.brush='material';
    else if(settings.layer==='details'&&settings.decor&&(!set||settings.brush!=='tile'))settings.brush='decor';
    else if(settings.layer!=='tiles')settings.brush='tile';
  }
  if(!set&&(settings.tool==='auto'||settings.tool==='stamp'))settings.tool=settings.mode==='objetos'?'packprop':'paint';
  /** Both pencils paint the same things; the curve one also rounds the outline. */
  const isPencil=()=>settings.tool==='paint'||settings.tool==='curve';
  /** The ground a material grows on; erasing goes back to it. */
  const usesMaterial=()=>settings.brush==='material'&&(isPencil()||settings.tool==='fill');
  /** Brush, bucket and eraser over pack content. Returns false when the tool is not one of these. */
  const paintPack=(p:ReturnType<typeof cellAt>)=>{
    const erasing=settings.tool==='erase'||!painting;
    const brushing=(isPencil()||settings.tool==='fill')&&settings.brush!=='tile';
    if(!materials.length||settings.mode==='eventos'||!(brushing||settings.tool==='erase'))return false;
    const target=settings.layer;
    if(settings.mode!=='objetos'&&!['tiles','overlay','details'].includes(target))return false;
    if(preview===project)preview=structuredClone(project);
    const m=current(),i=p.y*m.width+p.x;
    const decorHere=(o:{pack:string;prop:string;x:number;y:number})=>o.x===p.x&&o.y===p.y&&!!propDef(o)?.ground;
    if(settings.mode==='objetos'){
      // Pack objects first; anything else in the cell goes to the normal eraser.
      const count=m.packProps?.length??0;
      m.packProps=(m.packProps??[]).filter(o=>!(o.x===p.x&&o.y===p.y));
      return m.packProps.length!==count;
    }else if(target==='details'){
      const had=(m.packProps??[]).some(decorHere);
      if(erasing){m.packProps=(m.packProps??[]).filter(o=>!decorHere(o));return had||!m.details?.[i];}
      const [pack,prop]=settings.decor.split(':');
      m.packProps=(m.packProps??[]).filter(o=>!decorHere(o));
      m.packProps.push({id:nextId(prop,m.packProps.map(o=>o.id)),pack,prop,x:p.x,y:p.y});
    }else{
      splitLayers(m,project.packs??[]);
      const layer=target==='overlay'?m.overlays!:m.materials!;
      if(erasing&&!layer[i])return target==='overlay'||!m.tiles[i];
      const value=erasing?'':settings.material;
      if(settings.tool!=='fill'){
        layer[i]=value;
        const mine=target==='overlay'?'overlay' as const:undefined;
        const rest=(m.curves??[]).filter(q=>!(q.x===p.x&&q.y===p.y&&q.layer===mine));
        if(value&&settings.tool==='curve')rest.push({x:p.x,y:p.y,smooth:settings.smooth,...(mine?{layer:mine}:{})});
        if(rest.length)m.curves=rest;else delete m.curves;
      }
      else{
        const old=layer[i],queue=[i];
        if(old!==value)while(queue.length){
          const c=queue.pop()!;if(layer[c]!==old)continue;
          layer[c]=value;const x=c%m.width;
          if(x>0)queue.push(c-1);if(x<m.width-1)queue.push(c+1);
          if(c>=m.width)queue.push(c-m.width);if(c+m.width<layer.length)queue.push(c+m.width);
        }
      }
    }
    return true;
  };
  const commands=(p:ReturnType<typeof cellAt>):SceneCommand[]=>{
    const at={x:p.x,y:p.y},layer=settings.layer as 'tiles'|'details'|'above',m=current();
    switch(settings.tool){
      // Handled by the pointer events or by paintPack; no scene command.
      case 'select':case 'packprop':case 'path':return [];
      case 'paint':case 'curve':case 'fill':{
        const type=settings.tool!=='fill'?'tile.paint' as const:'tile.fill' as const;
        if(!(settings.useTileset&&set)||type==='tile.fill')return [{type,...at,layer,tile:paintTile()}];
        // A block picked in the palette is painted as a whole.
        const list:SceneCommand[]=[];
        for(let dy=0;dy<selection.h&&p.y+dy<m.height;dy++)for(let dx=0;dx<selection.w&&p.x+dx<m.width;dx++)list.push({type,x:p.x+dx,y:p.y+dy,layer,tile:tileRef(set.id,selection.index+dy*set.columns+dx)});
        return list;
      }
      case 'auto':{
        const a=set?.autotiles[settings.auto];if(!set||!a)throw Error('Marque um bloco 4×4 como autotile em Arte e som');
        return [{type:'tile.auto',...at,layer,tileset:set.id,index:a.index}];
      }
      case 'stamp':{
        if(!set)throw Error('Adicione um tileset em Arte e som');
        return [{type:'prop.place',...at,id:nextId('prop',(m.props??[]).map(o=>o.id)),tileset:set.id,index:selection.index,w:selection.w,h:selection.h}];
      }
      case 'collision':{
        const mask=collisionOf(preview,m).mask(p.x,p.y),bit=1<<(p.sy*4+p.sx);
        const next=settings.whole?(painting?0xffff:0):painting?mask|bit:mask&~bit;
        const list:SceneCommand[]=[{type:'mask.set',...at,mask:next}];
        if(next!==0xffff&&m.blocked.some(b=>b.x===p.x&&b.y===p.y))list.unshift({type:'collision.set',...at,blocked:false});
        return list;
      }
      case 'erase':return settings.layer==='tiles'?[{type:'erase',...at}]:[{type:'tile.paint',...at,layer,tile:''},{type:'erase',...at}];
      case 'entity':{
        const existing=m.entities.find(e=>e.id===settings.entity);
        if(existing)return []; // selected character moves only by dragging, never by clicking elsewhere
        return [{type:'entity.place',...at,id:nextId('resident',maps(preview).flatMap(x=>x.entities.map(e=>e.id))),name:settings.name,...(preview.characters?.some(c=>c.id===settings.model)?{model:settings.model}:{})}];
      }
      case 'object':{
        const type=settings.objectType||doc.rules.objectTypes[0]?.id;if(!type)throw Error('Crie um tipo de objeto em Sistemas');
        return [{type:'object.place',...at,id:nextId(type,(m.objects??[]).map(o=>o.id)),objectType:type}];
      }
      case 'region':{const a=start!;return [{type:'region.set',id:settings.region,x:Math.min(a.x,p.x),y:Math.min(a.y,p.y),width:Math.abs(a.x-p.x)+1,height:Math.abs(a.y-p.y)+1,...(settings.eventId?{eventId:settings.eventId}:{})}];}
      case 'link':{
        const to=settings.toScene||maps(preview).find(x=>x.id!==m.id)?.id;if(!to)throw Error('Crie um segundo mapa primeiro');
        return [{type:'link.set',...at,id:nextId('link',(m.links??[]).map(l=>l.id)),toScene:to,toX:settings.toX,toY:settings.toY}];
      }
      case 'shadow':case 'unshadow':return [{type:'occluder.set',...at,enabled:settings.tool==='shadow'}];
      case 'light':return [{type:'light.point',...at,radius:settings.radius,color:settings.light}];
    }
  };
  const puffCell=(x:number,y:number)=>{const b=sheet.getBoundingClientRect();puffAt(b.left+(x+.5)/s.width*b.width,b.top+(y+.5)/s.height*b.height);};
  /** Sound of the current stroke; null for tools that neither place nor remove anything. */
  const strokeSound=():Sfx|null=>{
    if(settings.tool==='erase'||(!painting&&(isPencil()||settings.tool==='fill')))return 'puff';
    if(['paint','curve','fill','auto'].includes(settings.tool))return 'earth';
    return ['entity','object','stamp'].includes(settings.tool)?'pop':null;
  };
  const stroke=(p:ReturnType<typeof cellAt>)=>{
    const before=strokeSound()?JSON.stringify(current()):'';
    apply(p);
    const kind=strokeSound();
    if(!kind||!before||JSON.stringify(current())===before)return;
    sfx(kind);if(kind==='puff')puffCell(p.x,p.y);
  };
  const apply=(p:ReturnType<typeof cellAt>)=>{
    const k=settings.tool==='collision'?`${p.x},${p.y},${p.sx},${p.sy}`:`${p.x},${p.y}`;if(k===last)return;last=k;
    try{
      if(paintPack(p)){app.message('');drawAll();return;}
      if(materials.length&&!set&&settings.tool!=='erase'&&(isPencil()||settings.tool==='fill')){app.message('Nada para pintar nesta camada. Escolha Chão, Caminhos ou Detalhes.');return;}
      if((isPencil()||settings.tool==='erase')&&!['tiles','details','above'].includes(settings.layer)){
        if(preview===project)preview=structuredClone(project);
        const m=current(),custom=(m.customLayers??[]).find(l=>l.id===settings.layer);
        if(custom)custom.tiles[p.y*m.width+p.x]=settings.tool==='erase'?'':paintTile();
        drawAll();return;
      }
      preview=editMap(settings.tool==='region'?project:preview,s.id,commands(p));app.message('');drawAll();
    }catch(e){app.message(e);}
  };
  const insideRect=(p:{x:number;y:number},r:Rect)=>p.x>=r.x&&p.y>=r.y&&p.x<r.x+r.w&&p.y<r.y+r.h;
  const rectFrom=(a:{x:number;y:number},b:{x:number;y:number}):Rect=>({x:Math.min(a.x,b.x),y:Math.min(a.y,b.y),w:Math.abs(a.x-b.x)+1,h:Math.abs(a.y-b.y)+1});
  const moveSelection=(origin:Rect,dx:number,dy:number)=>{
    const r=origin,next=structuredClone(project),m=scene(next),src=scene(project);
    const layers=['tiles','details','above'] as const;
    for(const layer of layers){
      const from=src[layer];if(!from)continue;
      m[layer]??=Array(m.width*m.height).fill('');
      const cells:string[]=[];
      for(let y=0;y<r.h;y++)for(let x=0;x<r.w;x++){cells.push(from[(r.y+y)*m.width+r.x+x]??'');m[layer][(r.y+y)*m.width+r.x+x]='';}
      for(let y=0;y<r.h;y++)for(let x=0;x<r.w;x++){
        const nx=r.x+x+dx,ny=r.y+y+dy;
        if(nx>=0&&ny>=0&&nx<m.width&&ny<m.height)m[layer][ny*m.width+nx]=cells[y*r.w+x];
      }
    }
    for(const list of [m.entities,m.objects??[],m.props??[]])for(const item of list)if(insideRect(item,r)){item.x+=dx;item.y+=dy;}
    m.blocked=m.blocked.filter(b=>!insideRect(b,r)).concat(src.blocked.filter(b=>insideRect(b,r)).map(b=>({x:b.x+dx,y:b.y+dy})).filter(b=>b.x>=0&&b.y>=0&&b.x<m.width&&b.y<m.height));
    preview=next;
  };
  const deleteSelection=()=>{
    if(!selectionRect)return;
    const r=selectionRect;
    sfx('puff');puffCell(r.x+(r.w-1)/2,r.y+(r.h-1)/2);
    app.commit(d=>{
      const m=scene(d.project);
      for(const layer of ['tiles','details','above'] as const)if(m[layer])for(let y=0;y<r.h;y++)for(let x=0;x<r.w;x++)m[layer][(r.y+y)*m.width+r.x+x]='';
      m.entities=m.entities.filter(e=>!insideRect(e,r));
      if(m.objects)m.objects=m.objects.filter(o=>!insideRect(o,r));
      if(m.props)m.props=m.props.filter(o=>!insideRect(o,r));
      m.blocked=m.blocked.filter(b=>!insideRect(b,r));
    });
    app.message('Seleção apagada. Ctrl+Z desfaz.');
  };
  let selectStart:{x:number;y:number}|null=null,moving=false,moveOrigin:Rect|null=null;
  canvas.tabIndex=0;
  const propAt=(x:number,y:number)=>(current().packProps??[]).find(o=>o.x===x&&o.y===y);
  const placeProp=(x:number,y:number)=>{
    const [pack,prop]=settings.packProp.split(':');if(!pack||!prop||propAt(x,y))return false;
    if(preview===project)preview=structuredClone(project);
    const m=current();const id=nextId(prop,(m.packProps??[]).map(o=>o.id));
    m.packProps=[...(m.packProps??[]),{id,pack,prop,x,y}];selectedProp=id;sfx('pop');drawAll();return true;
  };
  const removeProp=(id:string)=>{
    const o=(current().packProps??[]).find(x=>x.id===id);if(!o)return;
    sfx('puff');puffCell(o.x,o.y);
    app.commit(d=>{const m=scene(d.project);m.packProps=(m.packProps??[]).filter(x=>x.id!==id);});
  };
  const propMenu=(e:MouseEvent,id:string)=>{
    document.querySelector('.context-menu')?.remove();
    const menu=h('div',{className:'context-menu'});menu.style.left=e.clientX+'px';menu.style.top=e.clientY+'px';
    const item=(label:string,fn:()=>void,cls='')=>h('button',{type:'button',className:cls,onclick:()=>{menu.remove();fn();}},label);
    menu.append(
      item('Duplicar (Ctrl+D)',()=>duplicateProp(id)),
      item('Trazer para frente',()=>app.commit(d=>{const m=scene(d.project);const o=(m.packProps??[]).find(x=>x.id===id);if(o)m.packProps=[...(m.packProps??[]).filter(x=>x.id!==id),o];})),
      item('Enviar para trás',()=>app.commit(d=>{const m=scene(d.project);const o=(m.packProps??[]).find(x=>x.id===id);if(o)m.packProps=[o,...(m.packProps??[]).filter(x=>x.id!==id)];})),
      item('Apagar',()=>removeProp(id),'danger'));
    document.body.append(menu);
    setTimeout(()=>{const close=(ev:Event)=>{if(!menu.contains(ev.target as Node)){menu.remove();document.removeEventListener('pointerdown',close,true);}};document.addEventListener('pointerdown',close,true);},0);
  };
  const duplicateProp=(id:string)=>{
    const o=(s.packProps??[]).find(x=>x.id===id);if(!o)return;
    const spot=[[1,0],[0,1],[-1,0],[0,-1],[1,1]].map(([dx,dy])=>({x:o.x+dx,y:o.y+dy}))
      .find(c=>c.x>=0&&c.y>=0&&c.x<s.width&&c.y<s.height&&!propAt(c.x,c.y));
    if(!spot){app.message('Sem espaço livre ao lado para duplicar.');return;}
    const newId=nextId(o.prop,(s.packProps??[]).map(x=>x.id));selectedProp=newId;
    sfx('pop');
    app.commit(d=>{const m=scene(d.project);m.packProps=[...(m.packProps??[]),{...o,id:newId,x:spot.x,y:spot.y}];});
  };
  let dragProp='',scatter=false;let areaDraft:{x:number;y:number}[]=[];
  const eventMenu=(e:MouseEvent,id:string)=>{
    document.querySelector('.context-menu')?.remove();
    const menu=h('div',{className:'context-menu'});menu.style.left=e.clientX+'px';menu.style.top=e.clientY+'px';
    const item=(label:string,fn:()=>void,cls='')=>h('button',{type:'button',className:cls,onclick:()=>{menu.remove();fn();}},label);
    const who=s.entities.find(x=>x.id===id);
    menu.append(
      item('Duplicar',()=>{if(!who)return;const spot=[[1,0],[0,1],[-1,0],[0,-1]].map(([dx,dy])=>({x:who.x+dx,y:who.y+dy})).find(c=>!s.entities.some(x=>x.x===c.x&&x.y===c.y));if(spot)app.commit(d=>{const m=scene(d.project);m.entities=[...m.entities,{...who,id:nextId(who.id,m.entities.map(x=>x.id)),x:spot.x,y:spot.y}];});}),
      item('Copiar',()=>{if(who)settings.clipboard={name:who.name,model:who.model};}),
      item('Recortar',()=>{if(who){settings.clipboard={name:who.name,model:who.model};app.commit(d=>{const m=scene(d.project);m.entities=m.entities.filter(x=>x.id!==id);});}}),
      item('Apagar',()=>app.commit(d=>{const m=scene(d.project);m.entities=m.entities.filter(x=>x.id!==id);}),'danger'));
    document.body.append(menu);
    setTimeout(()=>{const close=(ev:Event)=>{if(!menu.contains(ev.target as Node)){menu.remove();document.removeEventListener('pointerdown',close,true);}};document.addEventListener('pointerdown',close,true);},0);
  };
  const pasteMenu=(e:MouseEvent,p:{x:number;y:number})=>{
    if(!settings.clipboard)return;
    document.querySelector('.context-menu')?.remove();
    const menu=h('div',{className:'context-menu'});menu.style.left=e.clientX+'px';menu.style.top=e.clientY+'px';
    const clip=settings.clipboard;
    menu.append(h('button',{type:'button',onclick:()=>{menu.remove();app.commit(d=>{const m=scene(d.project);m.entities=[...m.entities,{id:nextId(clip.name.toLowerCase(),m.entities.map(x=>x.id)),name:clip.name,model:clip.model,x:p.x,y:p.y}];});}},'Colar aqui'));
    document.body.append(menu);
    setTimeout(()=>{const close=(ev:Event)=>{if(!menu.contains(ev.target as Node)){menu.remove();document.removeEventListener('pointerdown',close,true);}};document.addEventListener('pointerdown',close,true);},0);
  };
  canvas.onkeydown=e=>{
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='d'){e.preventDefault();if(selectedProp)duplicateProp(selectedProp);return;}
    if(settings.mode==='eventos'&&(e.key==='Delete'||e.key==='Backspace')&&settings.entity){
      e.preventDefault();const id=settings.entity;settings.entity='';
      app.commit(d=>{const m=scene(d.project);m.entities=m.entities.filter(x=>x.id!==id);});return;
    }
    if(settings.tool==='packprop'&&(e.key==='Delete'||e.key==='Backspace')&&selectedProp){
      e.preventDefault();const id=selectedProp;selectedProp='';
      removeProp(id);return;
    }
    if(settings.tool==='region'&&settings.areaShape==='polygon'){
      if(e.key==='Enter'&&areaDraft.length>=3){
        const pts=areaDraft;areaDraft=[];
        const xs=pts.map(p=>p.x),ys=pts.map(p=>p.y);
        const x=Math.max(0,Math.floor(Math.min(...xs))),y=Math.max(0,Math.floor(Math.min(...ys)));
        const w=Math.min(s.width-x,Math.ceil(Math.max(...xs))-x),h=Math.min(s.height-y,Math.ceil(Math.max(...ys))-y);
        app.commit(d=>{const m=scene(d.project);m.regions=[...(m.regions??[]).filter(r=>r.id!==settings.region),
          {id:settings.region||'area-1',x,y,width:Math.max(1,w),height:Math.max(1,h),points:pts,...(settings.eventId?{eventId:settings.eventId}:{})}];});
      }
      if(e.key==='Escape'){areaDraft=[];drawAll();}
      if(e.key==='Backspace'){e.preventDefault();areaDraft.pop();drawAll();}
      return;
    }
    if(settings.tool==='path'){
      if(e.key==='Enter'){e.preventDefault();finishPath();}
      if(e.key==='Escape'){pathDraft=[];drawAll();}
      if(e.key==='Backspace'){e.preventDefault();pathDraft.pop();drawAll();}
      return;
    }
    if(settings.tool!=='select')return;
    if((e.key==='Delete'||e.key==='Backspace')&&selectionRect){e.preventDefault();deleteSelection();}
    if(e.key==='Escape'){selectionRect=null;drawAll();app.render();}
  };
  const finishPath=()=>{
    if(pathDraft.length<2){pathDraft=[];app.render();return;}
    const points=[...pathDraft];pathDraft=[];
    sfx('earth');
    app.commit(d=>{const m=scene(d.project);m.paths=[...(m.paths??[]),
      {id:nextId('caminho',(m.paths??[]).map(p=>p.id)),material:settings.pathMaterial||settings.material,width:settings.pathWidth,points}];});
  };
  canvas.addEventListener('dblclick',()=>{if(settings.tool==='path')finishPath();});
  canvas.onpointerdown=e=>{canvas.focus();
    if(settings.tool==='region'&&settings.areaShape==='polygon'&&e.button===0){
      const box=sheet.getBoundingClientRect();
      areaDraft.push({x:(e.clientX-box.left)/box.width*s.width,y:(e.clientY-box.top)/box.height*s.height});
      canvas.focus();drawAll();return;
    }
    if(settings.tool==='path'&&e.button===0){
      const box=sheet.getBoundingClientRect();
      pathDraft.push({x:(e.clientX-box.left)/box.width*s.width,y:(e.clientY-box.top)/box.height*s.height});
      canvas.focus();drawAll();return;
    }
    canvas.setPointerCapture(e.pointerId);canvas.focus();const p=cellAt(sheet,e,s);start=p;last='';
    if(e.button===0){const obj=s.objects?.find(x=>x.x===p.x&&x.y===p.y);
      if(obj&&settings.mode!=='chao'){settings.object=obj.id;settings.dragObject=obj.id;settings.entity='';drawAll();return;}}
    if(e.button===2){const obj=s.objects?.find(x=>x.x===p.x&&x.y===p.y);
      if(obj){settings.object=obj.id;
        document.querySelector('.context-menu')?.remove();
        const menu=h('div',{className:'context-menu'});menu.style.left=e.clientX+'px';menu.style.top=e.clientY+'px';
        const item=(label:string,fn:()=>void,cls='')=>h('button',{type:'button',className:cls,onclick:()=>{menu.remove();fn();}},label);
        menu.append(
          item('Duplicar',()=>app.commit(d=>{const m=scene(d.project);m.objects=[...(m.objects??[]),{...obj,id:nextId(obj.id,(m.objects??[]).map(x=>x.id)),x:obj.x+1}];})),
          item('Apagar',()=>app.commit(d=>{const m=scene(d.project);m.objects=(m.objects??[]).filter(x=>x.id!==obj.id);}),'danger'));
        document.body.append(menu);
        setTimeout(()=>{const close=(ev:Event)=>{if(!menu.contains(ev.target as Node)){menu.remove();document.removeEventListener('pointerdown',close,true);}};document.addEventListener('pointerdown',close,true);},0);
        start=null;app.render();return;}}
    if(settings.mode==='eventos'&&e.button===2){
      const who=s.entities.find(x=>x.x===p.x&&x.y===p.y);
      if(who){settings.entity=who.id;eventMenu(e,who.id);}else pasteMenu(e,p);
      start=null;return;
    }
    if(settings.mode==='eventos'&&e.button===0){
      const who=s.entities.find(x=>x.x===p.x&&x.y===p.y);
      if(who){settings.entity=who.id;settings.tool='entity';settings.dragEntity=who.id;settings.cell=null;settings.creating=false;start=p;canvas.focus();drawAll();return;}
      const obj=s.objects?.find(x=>x.x===p.x&&x.y===p.y);
      if(obj){settings.dragObject=obj.id;start=p;canvas.focus();drawAll();return;}
      settings.entity='';settings.cell={x:p.x,y:p.y};settings.creating=false;settings.tool='entity';app.render();return;
    }
    if(settings.tool==='select'){
      selectStart=p;moving=!!selectionRect&&insideRect(p,selectionRect);moveOrigin=selectionRect?{...selectionRect}:null;
      if(!moving)selectionRect=rectFrom(p,p);
      drawAll();return;
    }
    if(settings.tool==='packprop'){
      const existing=propAt(p.x,p.y);
      if(e.button===2){if(existing){selectedProp=existing.id;propMenu(e,existing.id);}start=null;return;}
      scatter=e.shiftKey;
      if(existing&&!scatter){selectedProp=existing.id;dragProp=existing.id;drawAll();return;}
      placeProp(p.x,p.y);return;
    }
    // Only the collision tool toggles: starting on a blocked quarter erases.
    painting=e.button!==2&&!(settings.tool==='collision'&&collisionOf(preview,current()).mask(p.x,p.y)&(1<<(p.sy*4+p.sx)));
    stroke(p);
  };
  canvas.oncontextmenu=e=>e.preventDefault();canvas.onpointerleave=()=>{hover=null;drawAll();};
  canvas.onpointermove=e=>{
    const hp=cellAt(sheet,e,s);
    if(!hover||hover.x!==hp.x||hover.y!==hp.y){hover=hp;if(!start)drawAll();}
    if(!start)return;
    const p=cellAt(sheet,e,s);
    if(settings.tool==='select'&&selectStart){
      if(moving&&moveOrigin){
        const dx=Math.max(-moveOrigin.x,Math.min(s.width-moveOrigin.x-moveOrigin.w,p.x-selectStart.x));
        const dy=Math.max(-moveOrigin.y,Math.min(s.height-moveOrigin.y-moveOrigin.h,p.y-selectStart.y));
        selectionRect={...moveOrigin,x:moveOrigin.x+dx,y:moveOrigin.y+dy};
        moveSelection(moveOrigin,dx,dy);
      }else selectionRect=rectFrom(selectStart,p);
      drawAll();return;
    }
    if(settings.dragObject){
      if(preview===project)preview=structuredClone(project);
      const o=current().objects?.find(x=>x.id===settings.dragObject);if(o){o.x=p.x;o.y=p.y;drawAll();}
      return;
    }
    if(settings.dragEntity){
      if(preview===project)preview=structuredClone(project);
      const o=current().entities.find(x=>x.id===settings.dragEntity);if(o){o.x=p.x;o.y=p.y;drawAll();}
      return;
    }
    if(settings.tool==='packprop'){
      if(scatter)placeProp(p.x,p.y);
      else if(dragProp&&!propAt(p.x,p.y)){
        if(preview===project)preview=structuredClone(project);
        const o=(current().packProps??[]).find(x=>x.id===dragProp);if(o){o.x=p.x;o.y=p.y;drawAll();}
      }
      return;
    }
    if(['paint','curve','auto','collision','erase','region','shadow','unshadow'].includes(settings.tool))stroke(p);
  };
  canvas.onpointerup=canvas.onpointercancel=()=>{
    if(!start)return;start=null;
    if(settings.tool==='select'){
      const wasMoving=moving;selectStart=null;moving=false;moveOrigin=null;
      if(wasMoving&&preview!==project)app.commit(d=>{d.project=preview;});
      else app.render();
      return;
    }
    dragProp='';scatter=false;settings.dragEntity='';settings.dragObject='';
    if(preview!==project)app.commit(d=>{d.project=preview;});else app.render();
  };
  // The first paint needs the map on the page; after that, scrolling paints what came into view.
  let due=0;
  const later=()=>{due||=requestAnimationFrame(()=>{due=0;drawAll();});};
  requestAnimationFrame(later);
  const run=(...c:SceneCommand[])=>app.commit(d=>{d.project=editMap(d.project,s.id,c);});
  const pick=(tool:Tool)=>{settings.tool=tool;app.render();};
  const centerOn=(x:number,y:number)=>{
    const cell=s.tileSize*settings.zoom;
    viewport.scrollLeft=Math.max(0,x*cell-viewport.clientWidth/2+cell/2);
    viewport.scrollTop=Math.max(0,y*cell-viewport.clientHeight/2+cell/2);
  };
  /** Zooms keeping the map point under `at` (the mouse; the middle of the view without it) in place. */
  const zoom=(factor:number,at?:{clientX:number;clientY:number})=>{const box=viewport.getBoundingClientRect(),cx=at?at.clientX:box.left+viewport.clientWidth/2,cy=at?at.clientY:box.top+viewport.clientHeight/2,old=sheet.getBoundingClientRect(),fx=(cx-old.left)/old.width,fy=(cy-old.top)/old.height;
    settings.zoom=Math.max(.08,Math.min(4,settings.zoom*factor));size();paintRulers();
    const now=sheet.getBoundingClientRect();viewport.scrollLeft+=now.left+fx*now.width-cx;viewport.scrollTop+=now.top+fy*now.height-cy;drawAll();document.querySelectorAll('.zoom-label').forEach(el=>el.textContent=Math.round(settings.zoom*100)+'%');};
  const rulerTop=h('div',{className:'ruler ruler-top'}),rulerLeft=h('div',{className:'ruler ruler-left'});
  const paintRulers=()=>{
    const cell=s.tileSize*settings.zoom;
    rulerTop.replaceChildren(...Array.from({length:s.width},(_,i)=>{const c=h('span',{},cell>=22?String(i):'');c.style.width=cell+'px';return c;}));
    rulerLeft.replaceChildren(...Array.from({length:s.height},(_,i)=>{const c=h('span',{},cell>=22?String(i):'');c.style.height=cell+'px';return c;}));
    const numbered=settings.ruler&&cell>=14;rulerTop.style.display=rulerLeft.style.display=numbered?'flex':'none';document.querySelectorAll('.ruler-corner').forEach(el=>(el as HTMLElement).style.display=numbered?'block':'none');
  };
  const viewport=h('div',{className:'viewport'},h('div',{className:'map-wrap'},h('div',{className:'map-row'},h('span',{className:'ruler-corner'}),rulerTop),h('div',{className:'map-row'},rulerLeft,sheet)));
  paintRulers();
  if(viewScroll.map===s.id)requestAnimationFrame(()=>{viewport.scrollLeft=viewScroll.left;viewport.scrollTop=viewScroll.top;});
  viewport.addEventListener('scroll',()=>{viewScroll={map:s.id,left:viewport.scrollLeft,top:viewport.scrollTop};later();},{passive:true});
  viewport.onwheel=e=>{if(e.ctrlKey){e.preventDefault();zoom(e.deltaY<0?1.15:1/1.15,e);}};
  const pan=(e:PointerEvent)=>{if(e.button!==1)return;e.preventDefault();const x=e.clientX+viewport.scrollLeft,y=e.clientY+viewport.scrollTop;const move=(m:PointerEvent)=>{viewport.scrollLeft=x-m.clientX;viewport.scrollTop=y-m.clientY;};const up=()=>{removeEventListener('pointermove',move);removeEventListener('pointerup',up);};addEventListener('pointermove',move);addEventListener('pointerup',up);start=null;};
  viewport.addEventListener('pointerdown',pan,true);
  const events=[['','sem evento'],...doc.recipes.map(r=>[r.id,r.id])] as [string,string][];
  const number=(value:number,label:string,set:(n:number)=>void,min=0,max=1000)=>{const i=h('input',{type:'number',min:String(min),max:String(max),value:String(value),ariaLabel:label,className:'short',onchange:()=>set(Math.max(min,Math.min(max,Math.trunc(Number(i.value)||0))))});return i;};
  // Contextual options of the active tool.
  const options:(Node|null)[]=[h('h3',{},tools.find(t=>t[0]===settings.tool)![2])];
  if(settings.tool==='select')options.push(
    h('p',{className:'muted'},selectionRect?`Seleção ${selectionRect.w} × ${selectionRect.h} em (${selectionRect.x}, ${selectionRect.y}). Arraste dentro dela para mover.`:'Arraste no mapa para marcar um retângulo.'),
    selectionRect?h('div',{className:'row'},iconButton('trash','Apagar seleção (Delete)',deleteSelection,{className:'danger'},true),iconButton('erase','Limpar seleção',()=>{selectionRect=null;app.render();}, {},true)):null);
  const thumbOf=(pack:TilesetPack,image:string,x:number,y:number,cols:number,rows:number)=>{
    const found=pack.images.find(i=>i.id===image),node=h('span',{className:'thumb thumb-prop'});
    if(found){const k=Math.min(48/(cols*48),48/(rows*48));
      node.style.backgroundImage='url('+found.src+')';
      node.style.backgroundSize=(found.columns*48*k)+'px '+(found.rows*48*k)+'px';
      // The box is exactly the object, so neighbours of the sheet never show.
      node.style.width=cols*48*k+'px';node.style.height=rows*48*k+'px';
      node.style.backgroundPosition=(-x*48*k)+'px '+(-y*48*k)+'px';}
    return node;
  };
  const thumbButton=(node:Node,name:string,on:boolean,pickIt:()=>void)=>{
    const b=h('button',{type:'button',className:'thumb-button',onclick:()=>{pickIt();app.render();}},node,h('span',{},name));
    b.setAttribute('aria-pressed',String(on));return b;
  };
  const propButton=(x:{ref:string;pack:TilesetPack;def:PropDef},on:boolean,pickIt:()=>void)=>
    thumbButton(thumbOf(x.pack,x.def.image,x.def.x,x.def.y,x.def.w,x.def.h),x.def.name,on,pickIt);
  if(['paint','curve','fill'].includes(settings.tool)||settings.tool==='stamp'){
    if(settings.tool!=='stamp'&&materials.length){
      const decor=props.filter(x=>x.def.ground);
      if(settings.layer==='tiles'||onOverlay)options.push(h('h3',{},onOverlay?'Caminhos e coberturas':'Chão'),h('div',{className:'thumb-grid'},...materials.filter(x=>isOverlay(x.def)===onOverlay&&matches(x)).map(x=>{
        const idx=materialTile(x.def,255,0),image=x.pack.images.find(i=>i.id===x.def.image);
        return thumbButton(thumbOf(x.pack,x.def.image,idx%(image?.columns??1),Math.floor(idx/(image?.columns??1)),1,1),x.def.name,
          settings.brush==='material'&&settings.material===x.ref,()=>{settings.brush='material';settings.material=x.ref;});})));
      if(settings.layer==='details'&&decor.length)options.push(h('h3',{},'Enfeites do chão'),h('div',{className:'thumb-grid'},...decor.filter(matches).map(x=>propButton(x,settings.brush==='decor'&&settings.decor===x.ref,()=>{settings.brush='decor';settings.decor=x.ref;}))));
      
    }
    if(set)options.push(tilePicker(app,project,()=>{settings.useTileset=true;settings.brush='tile';},true,false));
    else if(!materials.length)options.push(h('p',{className:'muted'},'Sem tilesets ainda.'),iconButton('art','Adicionar tileset',()=>app.go('art'),{},true));
  }
  if(settings.tool==='packprop'){
    const standing=props.filter(x=>!x.def.ground);
    if(!standing.length)options.push(h('p',{className:'muted'},'Nenhum objeto em pacote neste projeto.'));
    else options.push(h('div',{className:'thumb-grid'},...standing.filter(matches).map(x=>propButton(x,settings.packProp===x.ref,()=>{settings.packProp=x.ref;}))),
      );
  }
  if(settings.tool==='path'){
    const mats=(project.packs??[]).flatMap(pack=>pack.materials.map(m=>[pack.id+':'+m.id,m.name] as const));
    if(!settings.pathMaterial)settings.pathMaterial=mats.find(([r])=>r.endsWith(':caminho'))?.[0]??mats[0]?.[0]??'';
    const width=h('input',{type:'range',min:'0.6',max:'3.5',step:'0.1',value:String(settings.pathWidth),ariaLabel:'Largura do caminho',
      oninput:()=>{settings.pathWidth=Number(width.value);drawAll();}});
    options.push(h('div',{className:'row'},...mats.map(([ref,name])=>{
        const b=h('button',{type:'button',onclick:()=>{settings.pathMaterial=ref;app.render();}},name);
        b.setAttribute('aria-pressed',String(settings.pathMaterial===ref));return b;})),
      h('label',{},'Largura',width),
      
      iconButton('play','Fechar caminho',finishPath,{},true),
      (s.paths?.length?iconButton('trash','Apagar último caminho',()=>{sfx('puff');app.commit(d=>{scene(d.project).paths=(scene(d.project).paths??[]).slice(0,-1);});},{className:'danger'},true):null));
  }
  if(settings.tool==='auto')options.push(set?.autotiles.length?h('div',{},select((project.tilesets??[]).map(t=>[t.id,t.name] as const),set.id,v=>{selection.tileset=v;settings.auto=0;app.render();}),h('div',{className:'row'},...set.autotiles.map((a,i)=>{
    const c=h('canvas',{width:32,height:32});drawTile(c.getContext('2d')!,set,autotileIndex(a.index,set.columns,15),0,0,32);
    const b=h('button',{type:'button',onclick:()=>{settings.auto=i;app.render();}},c,h('span',{},a.name));b.setAttribute('aria-pressed',String(settings.auto===i));return b;}))):h('p',{className:'muted'},'Nenhum autotile neste tileset.'));
  if(settings.tool==='collision')options.push(
    h('div',{className:'row'},h('button',{type:'button',ariaPressed:String(!settings.whole),onclick:()=>{settings.whole=false;app.render();}},'Quarto'),h('button',{type:'button',ariaPressed:String(settings.whole),onclick:()=>{settings.whole=true;app.render();}},'Tile inteiro')));
  if(settings.mode==='eventos')options.push(select([['',''],...s.entities.map(e=>[e.id,e.name] as const)],settings.entity,v=>{
    settings.entity=v;settings.cell=null;settings.creating=false;
    const who=s.entities.find(e=>e.id===v);app.render();if(who)requestAnimationFrame(()=>centerOn(who.x,who.y));
  }));
  const selObject=s.objects?.find(o=>o.id===settings.object);
  if(selObject)options.push(h('div',{className:'card'},h('h3',{},selObject.id),h('p',{},'Tipo: '+selObject.type),h('p',{},`Posição: ${selObject.x}, ${selObject.y}`),
    h('button',{type:'button',className:'danger',onclick:()=>{settings.object='';app.commit(d=>{const m=scene(d.project);m.objects=(m.objects??[]).filter(x=>x.id!==selObject.id);});}},'Apagar objeto')));
  const who=settings.mode!=='chao'?s.entities.find(e=>e.id===settings.entity):undefined;
  if(who)options.push(h('div',{className:'card here'},h('h3',{},who.name+' neste mapa'),
    h('label',{},'Nome',h('input',{value:who.name,onchange:e=>{const name=(e.target as HTMLInputElement).value.trim();if(name)run({type:'entity.place',x:who.x,y:who.y,id:who.id,name});}})),
    h('label',{},'Personagem',select([['','sem ficha (círculo)'],...(project.characters??[]).map(m=>[m.id,m.name] as const)],who.model??'',v=>runCharacters(app,{type:'character.assign',sceneId:s.id,entityId:who.id,model:v||null}))),
    who.model?h('label',{},'Velocidade só aqui',h('input',{type:'number',min:'1',max:'10',step:'0.5',placeholder:'a da ficha',value:who.speed===undefined?'':String(who.speed),onchange:e=>{const v=(e.target as HTMLInputElement).value;runCharacters(app,{type:'character.assign',sceneId:s.id,entityId:who.id,speed:v?Number(v):null});}})):null,
    ...(who.id==='player'?[]:behaviorFields(who.behavior,behavior=>run({type:'entity.behavior',id:who.id,behavior}),!!project.characters?.find(m=>m.id===who.model)?.behavior)),
    who.id==='player'?null:iconButton('clock','Dar agenda (NPC global)',()=>{settings.entity='';run({type:'resident.promote',id:who.id});},{},true)));
  // Event pages of what is selected, with the window to configure them.
  if(settings.mode==='eventos'&&settings.entity&&s.entities.some(e=>e.id===settings.entity))options.push(eventSection(app,'entity',settings.entity));
  else if(settings.mode!=='chao'&&selObject)options.push(eventSection(app,'object',selObject.id));
  if(settings.tool==='entity'&&settings.cell&&!settings.entity&&!settings.creating)
    options.push(h('button',{type:'button',className:'go',onclick:()=>{settings.creating=true;app.render();}},'Criar evento'));
  else if(settings.tool==='entity'&&settings.creating)options.push(
    h('input',{value:settings.name,ariaLabel:'Nome',onchange:e=>{settings.name=(e.target as HTMLInputElement).value.trim()||'Novo morador';}}),
    settings.creating&&settings.cell?h('button',{type:'button',className:'go',onclick:()=>{
      const cell=settings.cell!;settings.creating=false;settings.cell=null;
      run({type:'entity.place',x:cell.x,y:cell.y,id:nextId('resident',maps(project).flatMap(x=>x.entities.map(e=>e.id))),name:settings.name});
    }},'Colocar aqui'):null,
    !settings.entity&&project.characters?.length?select([['','sem modelo'],...project.characters.map(c=>[c.id,'modelo: '+c.name] as const)],settings.model,v=>{settings.model=v;}):null);
  if(settings.tool==='object')options.push(doc.rules.objectTypes.length?select(doc.rules.objectTypes.map(t=>[t.id,t.label] as const),settings.objectType||doc.rules.objectTypes[0].id,v=>{settings.objectType=v;}):iconButton('gear','Criar tipo de objeto',()=>app.go('systems'),{},true));
  if(settings.tool==='region')options.push(h('div',{className:'row'},
    h('button',{type:'button','aria-pressed':String(settings.areaShape==='square'),onclick:()=>{settings.areaShape='square';app.render();}},'Quadrado'),
    h('button',{type:'button','aria-pressed':String(settings.areaShape==='polygon'),onclick:()=>{settings.areaShape='polygon';app.render();}},'Polígono')),
    h('label',{},'Nome da região',h('input',{value:settings.region,onchange:e=>{settings.region=(e.target as HTMLInputElement).value.trim();}})),h('label',{},'Ao entrar',select(events,settings.eventId,v=>{settings.eventId=v;})),eventPicker(app,settings.eventId,id=>{settings.eventId=id;app.render();}),
    ...(s.regions??[]).map(r=>h('div',{className:'item'},
      h('button',{type:'button','aria-pressed':String(settings.region===r.id),onclick:()=>{settings.region=r.id;settings.eventId=r.eventId??'';app.render();}},`${r.id} · ${r.eventId??'sem evento'}`),
      iconButton('trash','Remover região',()=>run({type:'region.remove',id:r.id})))));
  if(settings.tool==='link')options.push(h('label',{},'Vai para',select(maps(project).filter(m=>m.id!==s.id).map(m=>[m.id,m.id] as const),settings.toScene||maps(project).find(m=>m.id!==s.id)?.id||'',v=>{settings.toScene=v;})),
    h('div',{className:'row'},'Chegada X',number(settings.toX,'Chegada X',n=>settings.toX=n),'Y',number(settings.toY,'Chegada Y',n=>settings.toY=n)));
  if(settings.tool==='light'){
    const ambient=h('input',{type:'color',value:s.light?.ambient??'#ffffff',ariaLabel:'Luz ambiente',onchange:()=>run({type:'light.ambient',color:ambient.value})});
    const color=h('input',{type:'color',value:settings.light,ariaLabel:'Cor da luz',onchange:()=>{settings.light=color.value;}});
    options.push(h('label',{},'Luz ambiente (branco = dia)',ambient),h('label',{},'Cor da luz',color),h('label',{},'Alcance (0 apaga)',number(settings.radius,'Alcance',n=>settings.radius=n,0,32)));
  }
  const width=number(s.width,'Largura',()=>{},1),height=number(s.height,'Altura',()=>{},1);
  const layerRows=()=>{
    const order=s.layerOrder??['terreno','detalhes','objetos','acima'];
    const layered=!!materials.length;
    const names:Record<string,string>={terreno:layered?'Chão':'Terreno',caminhos:'Caminhos',detalhes:'Detalhes',objetos:'Objetos',acima:'Acima'};
    const paintId:Record<string,string>={terreno:'tiles',caminhos:'overlay',detalhes:'details',acima:'above'};
    // Ground and paths are fixed at the bottom, in this order.
    const all=layered?order.flatMap(id=>id==='terreno'?['terreno','caminhos']:[id]):order;
    // Terreno: only the two fixed layers (+ custom). Objetos: the rest (+ custom).
    const shown=settings.mode==='chao'?all.filter(id=>id==='terreno'||id==='caminhos'||(s.customLayers??[]).some(l=>l.id===id))
      :settings.mode==='objetos'?all.filter(id=>id!=='terreno'&&id!=='caminhos'):all;
    const fixed=(id:string)=>id==='terreno'||id==='caminhos';
    return [...shown].reverse().map(id=>{
      const custom=(s.customLayers??[]).find(l=>l.id===id);
      const label=names[id]??custom?.name??id,hidden=(s.hiddenLayers??[]).includes(id);
      const move=(dir:number)=>app.commit(d=>{const m=scene(d.project);const o=[...(m.layerOrder??order)];const i=o.indexOf(id),j=i+dir;
        if(i<=0||j<=0||j>=o.length)return;[o[i],o[j]]=[o[j],o[i]];m.layerOrder=o;});
      const row=h('div',{className:'layer-row'+(fixed(id)?' locked':''),draggable:!fixed(id),
        ondragstart:(e:DragEvent)=>{e.dataTransfer?.setData('text/plain',id);},
        ondragover:(e:DragEvent)=>{if(!fixed(id))e.preventDefault();},
        ondrop:(e:DragEvent)=>{e.preventDefault();const from=e.dataTransfer?.getData('text/plain');if(!from||from===id)return;
          app.commit(d=>{const m=scene(d.project);const o=[...(m.layerOrder??order)].filter(x=>x!==from);
            o.splice(Math.max(1,o.indexOf(id)),0,from);m.layerOrder=o;});}},
        h('button',{type:'button',className:'layer-name',ariaPressed:String(settings.layer===(paintId[id]??id)),
          title:id==='terreno'?'Chão: água, areia, grama':id==='caminhos'?'Montáveis sobre o chão: caminho, grama alta':'Clique direito: renomear ou apagar',
          onclick:()=>{if(paintId[id]||custom){settings.layer=paintId[id]??id;app.render();}},
          oncontextmenu:(e:MouseEvent)=>{e.preventDefault();if(!custom)return;
            document.querySelector('.context-menu')?.remove();
            const menu=h('div',{className:'context-menu'});menu.style.left=e.clientX+'px';menu.style.top=e.clientY+'px';
            menu.append(
              h('button',{type:'button',onclick:()=>{menu.remove();const name=prompt('Renomear camada',custom.name)?.trim();
                if(name)app.commit(d=>{const l=(scene(d.project).customLayers??[]).find(x=>x.id===id);if(l)l.name=name;});}},'Renomear'),
              h('button',{type:'button',className:'danger',onclick:()=>{menu.remove();
                if(!confirm('Apagar a camada "'+custom.name+'"? Ctrl+Z desfaz.'))return;
                app.commit(d=>{const m=scene(d.project);m.customLayers=(m.customLayers??[]).filter(x=>x.id!==id);
                  m.layerOrder=(m.layerOrder??order).filter(x=>x!==id);});}},'Apagar camada'));
            document.body.append(menu);
            setTimeout(()=>{const close=(ev:Event)=>{if(!menu.contains(ev.target as Node)){menu.remove();document.removeEventListener('pointerdown',close,true);}};document.addEventListener('pointerdown',close,true);},0);}},label),
        iconButton(hidden?'eyeoff':'eye',hidden?'Mostrar camada':'Esconder camada',()=>app.commit(d=>{const m=scene(d.project);
          m.hiddenLayers=hidden?(m.hiddenLayers??[]).filter(x=>x!==id):[...(m.hiddenLayers??[]),id];})),
        );
      return row;
    });
  };
  const eventLayerRows=()=>{
    const layers=s.eventLayers?.length?s.eventLayers:[{id:'eventos',name:'Eventos'}];
    return [...layers.map(l=>h('div',{className:'layer-row'},
      h('button',{type:'button',className:'layer-name','aria-pressed':String(settings.eventLayer===l.id),
        onclick:()=>{settings.eventLayer=l.id;app.render();}},l.name))),
      iconButton('new','Nova camada de eventos',()=>{
        const id=nextId('eventos',(s.eventLayers??[]).map(x=>x.id));settings.eventLayer=id;
        app.commit(d=>{const m=scene(d.project);m.eventLayers=[...(m.eventLayers?.length?m.eventLayers:[{id:'eventos',name:'Eventos'}]),{id,name:'Eventos '+id.split('-')[1]}];});
      },{},true)];
  };
  const left=h('div',{className:'panel side'},mapsPanel(app,project,s),
    ...(settings.mode==='eventos'
      ?[h('h3',{},'Camadas de eventos'),...eventLayerRows()]
      :[h('h3',{},'Camadas'),...layerRows(),iconButton('new','Nova camada',()=>{
      const id=nextId('camada',[...(s.customLayers??[]).map(l=>l.id),'terreno','detalhes','objetos','acima']);
      settings.layer=id;
      app.commit(d=>{const m=scene(d.project);m.customLayers=[...(m.customLayers??[]),{id,name:'Camada '+id.split('-')[1],tiles:Array(m.width*m.height).fill('')}];
        m.layerOrder=[...(m.layerOrder??['terreno','detalhes','objetos','acima']),id];});
    },{},true)]),
    h('h3',{},'Efeitos iniciais'),h('p',{},s.startEffectsId??'Nenhum'),iconButton('light','Efeitos no cenário',()=>app.go('effects'),{},true),s.startEffectsId?iconButton('trash','Desvincular efeitos',()=>run({type:'scene.effects.set',recipeId:null})):null,
    ...backgroundPanel(s,run),
    h('h3',{},'Tamanho'),h('div',{className:'row'},width,'×',height,iconButton('save','Redimensionar',()=>run({type:'scene.resize',width:Number(width.value),height:Number(height.value),fill:''}))));
  const toolButton=([id,i,label]:typeof tools[number])=>{const b=iconButton(i,label,()=>pick(id));b.setAttribute('aria-pressed',String(settings.tool===id));return b;};
  const zoomLabel=h('span',{className:'zoom-label'},Math.round(settings.zoom*100)+'%');
  const zoomBy=(factor:number)=>{zoom(factor);document.querySelectorAll('.zoom-label').forEach(el=>el.textContent=Math.round(settings.zoom*100)+'%');};
  const bar=h('div',{className:'row tools'},

    ...tools.filter(([id])=>(modes[settings.mode] as readonly string[]).includes(id)&&(!!set||(id!=='auto'&&id!=='stamp'))).map(toolButton),
    settings.tool==='curve'?h('div',{className:'smooth-pick'},h('span',{},'Suavidade'),...([['Leve',.35],['Média',.65],['Forte',1]] as const).map(([name,value])=>{
      const b=h('button',{type:'button',onclick:()=>{settings.smooth=value;app.render();}},name);
      b.setAttribute('aria-pressed',String(settings.smooth===value));return b;})):h('span',{}),
    h('span',{className:'spacer'}),
    iconButton('zoomout','Afastar (Ctrl + roda)',()=>zoomBy(1/1.25)),zoomLabel,iconButton('zoomin','Aproximar (Ctrl + roda)',()=>zoomBy(1.25)));
  const layerName=({tiles:'Terreno',details:'Detalhes',above:'Acima'} as Record<string,string>)[settings.layer]??(s.customLayers??[]).find(l=>l.id===settings.layer)?.name??settings.layer;
  const status=h('div',{className:'statusbar slim'},
    h('span',{className:'spacer'}),
    h('label',{className:'row'},h('input',{type:'checkbox',checked:sfxEnabled(),onchange:e=>{setSfxEnabled((e.target as HTMLInputElement).checked);sfx('pop');}}),'Sons'),
    h('label',{className:'row'},h('input',{type:'checkbox',checked:settings.ruler,onchange:()=>{settings.ruler=!settings.ruler;localStorage.setItem('freedom:ruler',settings.ruler?'on':'off');paintRulers();}}),'Régua'),
    h('label',{className:'row'},h('input',{type:'checkbox',checked:settings.show,onchange:()=>{settings.show=!settings.show;app.render();}}),'Regiões e passagens'),h('label',{className:'row'},h('input',{type:'checkbox',checked:settings.grid,onchange:()=>{settings.grid=!settings.grid;localStorage.setItem('freedom:grid',settings.grid?'on':'off');app.render();}}),'Grades'));
  const rail=h('div',{className:'mode-rail'},...([['chao','map','Terreno'],['objetos','stamp','Objetos'],['eventos','book','Eventos'],['areas','region','Áreas']] as const).map(([id,i,label])=>{
    const b=h('button',{type:'button',className:'mode-button',title:label,onclick:()=>{settings.mode=id;settings.tool=modes[id][1] as Tool;app.render();}},icon(i),h('span',{},label));
    b.setAttribute('aria-pressed',String(settings.mode===id));return b;}));
  return [left,h('div',{className:'stage'},bar,h('div',{className:'map-area'},rail,viewport),status),h('div',{className:'panel inspector'},...options.filter((n):n is Node=>!!n))];
}
