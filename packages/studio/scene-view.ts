/** World editor: maps, layers, tile pages, stamps, collision, regions, links and light. */
import {editMap} from '../core/scene-editor.ts';
import type {SceneCommand} from '../core/scene-editor.ts';
import {collisionOf} from '../core/collision.ts';
import {tileRef,autotileIndex} from '../core/tileset.ts';
import type {Project} from '../core/model.ts';
import {history,scene,maps,openMap} from './store.ts';
import {h,iconButton,select} from './dom.ts';
import {drawScene,cellAt,tileColor,drawTile} from './canvas.ts';
import {tilePicker,selection} from './art-view.ts';
import {materialTile} from '../core/tileset-pack.ts';
import {icon} from './icons.ts';
import {eventPicker} from './cast-view.ts';
import type {App} from './main.ts';
const tools=[['select','select','Seleção (mover/apagar)'],['paint','brush','Pincel'],['material','material','Material (transição automática)'],['packprop','tree','Objeto (árvore, placa, pedra)'],['path','curve','Caminho em curva'],['fill','bucket','Preencher'],['auto','autotile','Autotile (bordas automáticas)'],['stamp','stamp','Carimbo grande (casa)'],['collision','collision','Colisão 4×4'],['entity','person','Personagem'],['object','packprop','Objeto'],['region','region','Região com evento'],['link','link','Passagem para outro mapa'],['light','light','Iluminação'],['shadow','occluder','Oclusor'],['unshadow','unoccluder','Remover oclusor'],['erase','erase','Apagar']] as const;
type Tool=typeof tools[number][0];
const modes={chao:['select','material','path','paint','fill','auto','erase'],objetos:['select','packprop','stamp','entity','object','collision','erase'],eventos:['select','region','link','light','shadow','unshadow','erase']} as const;
const settings={mode:'chao' as keyof typeof modes,tool:'material' as Tool,layer:'tiles' as string,color:'grass',useTileset:true,auto:0,blocked:true,whole:false,entity:'',name:'Novo morador',model:'',objectType:'',region:'area-1',eventId:'',toScene:'',toX:1,toY:1,radius:3,light:'#ffd37a',zoom:1,material:'',packProp:'',pathMaterial:'',pathWidth:1.6,show:true,ruler:localStorage.getItem('freedom:ruler')!=='off'};
export function nextId(prefix:string,used:readonly string[]){let n=1;while(used.includes(`${prefix}-${n}`))n++;return `${prefix}-${n}`;}
let fittedFor='';
type Rect={x:number;y:number;w:number;h:number};
let selectionRect:Rect|null=null;
let viewScroll={map:'',left:0,top:0};
let pathDraft:{x:number;y:number}[]=[];
let selectedProp='';
export function sceneView(app:App):Node[]{
  const doc=history.current,project=doc.project,s=scene(project),set=project.tilesets?.find(t=>t.id===selection.tileset)??project.tilesets?.[0];
  if(set)selection.tileset=set.id;else settings.useTileset=false;
  if(fittedFor!==s.id){fittedFor=s.id;settings.zoom=Math.max(.4,Math.min(1.6,Math.min(900/(s.width*s.tileSize),620/(s.height*s.tileSize))));}
  const canvas=h('canvas');canvas.style.width=s.width*s.tileSize*settings.zoom+'px';
  let preview:Project=project,start:{x:number;y:number}|null=null,last='',painting=true;
  const current=()=>scene(preview);
  const draw=()=>drawScene(canvas,preview,current(),{collision:settings.tool==='collision',occluders:settings.tool==='shadow'||settings.tool==='unshadow',regions:settings.show,links:settings.show,grid:true,lights:settings.tool==='light'});
  const drawSelection=()=>{
    if(!selectionRect||settings.tool!=='select')return;
    const g=canvas.getContext('2d')!,t=s.tileSize,scale=canvas.width/(s.width*t);
    g.setTransform(scale,0,0,scale,0,0);
    g.fillStyle='#ffc94d33';g.fillRect(selectionRect.x*t,selectionRect.y*t,selectionRect.w*t,selectionRect.h*t);
    g.strokeStyle='#ffc94d';g.lineWidth=2/scale;g.setLineDash([8/scale,5/scale]);
    g.strokeRect(selectionRect.x*t+1,selectionRect.y*t+1,selectionRect.w*t-2,selectionRect.h*t-2);g.setLineDash([]);
  };
  const drawAll=()=>{draw();drawSelection();
    if(settings.tool==='path'&&pathDraft.length){
      const g=canvas.getContext('2d')!,t=s.tileSize,scale=canvas.width/(s.width*t);
      g.setTransform(scale,0,0,scale,0,0);g.lineCap='round';g.lineJoin='round';
      g.strokeStyle='#ffc94dcc';g.lineWidth=settings.pathWidth*t;
      g.beginPath();pathDraft.forEach((p,i)=>i?g.lineTo(p.x*t,p.y*t):g.moveTo(p.x*t,p.y*t));g.stroke();
      g.fillStyle='#211d3a';for(const p of pathDraft){g.beginPath();g.arc(p.x*t,p.y*t,5,0,Math.PI*2);g.fill();}
    }};
  app.repaint=drawAll;
  const paintTile=()=>settings.useTileset&&set?tileRef(set.id,selection.index):settings.color;
  const commands=(p:ReturnType<typeof cellAt>):SceneCommand[]=>{
    const at={x:p.x,y:p.y},layer=settings.layer,m=current();
    switch(settings.tool){
      case 'paint':case 'fill':{
        const type=settings.tool==='paint'?'tile.paint' as const:'tile.fill' as const;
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
        return [{type:'entity.place',...at,id:existing?.id??nextId('resident',maps(preview).flatMap(x=>x.entities.map(e=>e.id))),name:existing?.name??settings.name,...(!existing&&preview.characters?.some(c=>c.id===settings.model)?{model:settings.model}:{})}];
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
  const stroke=(p:ReturnType<typeof cellAt>)=>{
    const k=settings.tool==='collision'?`${p.x},${p.y},${p.sx},${p.sy}`:`${p.x},${p.y}`;if(k===last)return;last=k;
    try{
      if(settings.tool==='material'){
        if(preview===project)preview=structuredClone(project);
        const m=current();m.materials??=Array(m.width*m.height).fill('');
        m.materials[p.y*m.width+p.x]=painting?settings.material:'';
        drawAll();return;
      }
      if(settings.tool==='packprop'){
        const [pack,prop]=settings.packProp.split(':');if(!pack||!prop)throw Error('Escolha um objeto do pacote');
        if(preview===project)preview=structuredClone(project);
        const m=current();m.packProps=[...(m.packProps??[]).filter(o=>!(o.x===p.x&&o.y===p.y)),
          {id:nextId(prop,(m.packProps??[]).map(o=>o.id)),pack,prop,x:p.x,y:p.y}];
        drawAll();return;
      }
      if((settings.tool==='paint'||settings.tool==='erase')&&!['tiles','details','above'].includes(settings.layer)){
        if(preview===project)preview=structuredClone(project);
        const m=current(),custom=(m.customLayers??[]).find(l=>l.id===settings.layer);
        if(custom)custom.tiles[p.y*m.width+p.x]=settings.tool==='erase'?'':(settings.useTileset&&selection.tile!==undefined?'ts-'+selection.tileset+'-'+selection.tile:settings.color);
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
    m.packProps=[...(m.packProps??[]),{id,pack,prop,x,y}];selectedProp=id;drawAll();return true;
  };
  const propMenu=(e:MouseEvent,id:string)=>{
    document.querySelector('.context-menu')?.remove();
    const menu=h('div',{className:'context-menu'});menu.style.left=e.clientX+'px';menu.style.top=e.clientY+'px';
    const item=(label:string,fn:()=>void,cls='')=>h('button',{type:'button',className:cls,onclick:()=>{menu.remove();fn();}},label);
    menu.append(
      item('Duplicar (Ctrl+D)',()=>duplicateProp(id)),
      item('Trazer para frente',()=>app.commit(d=>{const m=scene(d.project);const o=(m.packProps??[]).find(x=>x.id===id);if(o)m.packProps=[...(m.packProps??[]).filter(x=>x.id!==id),o];})),
      item('Enviar para trás',()=>app.commit(d=>{const m=scene(d.project);const o=(m.packProps??[]).find(x=>x.id===id);if(o)m.packProps=[o,...(m.packProps??[]).filter(x=>x.id!==id)];})),
      item('Apagar',()=>app.commit(d=>{const m=scene(d.project);m.packProps=(m.packProps??[]).filter(x=>x.id!==id);}),'danger'));
    document.body.append(menu);
    setTimeout(()=>document.addEventListener('click',()=>menu.remove(),{once:true}),0);
  };
  const duplicateProp=(id:string)=>{
    const o=(s.packProps??[]).find(x=>x.id===id);if(!o)return;
    const spot=[[1,0],[0,1],[-1,0],[0,-1],[1,1]].map(([dx,dy])=>({x:o.x+dx,y:o.y+dy}))
      .find(c=>c.x>=0&&c.y>=0&&c.x<s.width&&c.y<s.height&&!propAt(c.x,c.y));
    if(!spot){app.message('Sem espaço livre ao lado para duplicar.');return;}
    const newId=nextId(o.prop,(s.packProps??[]).map(x=>x.id));selectedProp=newId;
    app.commit(d=>{const m=scene(d.project);m.packProps=[...(m.packProps??[]),{...o,id:newId,x:spot.x,y:spot.y}];});
  };
  let dragProp='',scatter=false;
  canvas.onkeydown=e=>{
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='d'){e.preventDefault();if(selectedProp)duplicateProp(selectedProp);return;}
    if(settings.tool==='packprop'&&(e.key==='Delete'||e.key==='Backspace')&&selectedProp){
      e.preventDefault();const id=selectedProp;selectedProp='';
      app.commit(d=>{const m=scene(d.project);m.packProps=(m.packProps??[]).filter(x=>x.id!==id);});return;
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
    app.commit(d=>{const m=scene(d.project);m.paths=[...(m.paths??[]),
      {id:nextId('caminho',(m.paths??[]).map(p=>p.id)),material:settings.pathMaterial||settings.material,width:settings.pathWidth,points}];});
  };
  canvas.addEventListener('dblclick',()=>{if(settings.tool==='path')finishPath();});
  canvas.onpointerdown=e=>{
    if(settings.tool==='path'&&e.button===0){
      const box=canvas.getBoundingClientRect();
      pathDraft.push({x:(e.clientX-box.left)/box.width*s.width,y:(e.clientY-box.top)/box.height*s.height});
      canvas.focus();drawAll();return;
    }
    canvas.setPointerCapture(e.pointerId);canvas.focus();const p=cellAt(canvas,e,s);start=p;last='';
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
    painting=e.button!==2&&!(collisionOf(preview,current()).mask(p.x,p.y)&(1<<(p.sy*4+p.sx)));
    stroke(p);
  };
  canvas.oncontextmenu=e=>e.preventDefault();
  canvas.onpointermove=e=>{
    if(!start)return;
    const p=cellAt(canvas,e,s);
    if(settings.tool==='select'&&selectStart){
      if(moving&&moveOrigin){
        const dx=Math.max(-moveOrigin.x,Math.min(s.width-moveOrigin.x-moveOrigin.w,p.x-selectStart.x));
        const dy=Math.max(-moveOrigin.y,Math.min(s.height-moveOrigin.y-moveOrigin.h,p.y-selectStart.y));
        selectionRect={...moveOrigin,x:moveOrigin.x+dx,y:moveOrigin.y+dy};
        moveSelection(moveOrigin,dx,dy);
      }else selectionRect=rectFrom(selectStart,p);
      drawAll();return;
    }
    if(settings.tool==='packprop'){
      if(scatter)placeProp(p.x,p.y);
      else if(dragProp&&!propAt(p.x,p.y)){
        if(preview===project)preview=structuredClone(project);
        const o=(current().packProps??[]).find(x=>x.id===dragProp);if(o){o.x=p.x;o.y=p.y;drawAll();}
      }
      return;
    }
    if(['paint','material','auto','collision','erase','region','shadow','unshadow'].includes(settings.tool))stroke(p);
  };
  canvas.onpointerup=canvas.onpointercancel=()=>{
    if(!start)return;start=null;
    if(settings.tool==='select'){
      const wasMoving=moving;selectStart=null;moving=false;moveOrigin=null;
      if(wasMoving&&preview!==project)app.commit(d=>{d.project=preview;});
      else app.render();
      return;
    }
    dragProp='';scatter=false;
    if(preview!==project)app.commit(d=>{d.project=preview;});
  };
  drawAll();
  const run=(...c:SceneCommand[])=>app.commit(d=>{d.project=editMap(d.project,s.id,c);});
  const pick=(tool:Tool)=>{settings.tool=tool;app.render();};
  const zoom=(factor:number)=>{settings.zoom=Math.max(.25,Math.min(4,settings.zoom*factor));canvas.style.width=s.width*s.tileSize*settings.zoom+'px';paintRulers();};
  const rulerTop=h('div',{className:'ruler ruler-top'}),rulerLeft=h('div',{className:'ruler ruler-left'});
  const paintRulers=()=>{
    const cell=s.tileSize*settings.zoom;
    rulerTop.replaceChildren(...Array.from({length:s.width},(_,i)=>{const c=h('span',{},cell>=22?String(i):'');c.style.width=cell+'px';return c;}));
    rulerLeft.replaceChildren(...Array.from({length:s.height},(_,i)=>{const c=h('span',{},cell>=22?String(i):'');c.style.height=cell+'px';return c;}));
    rulerTop.style.display=rulerLeft.style.display=settings.ruler?'flex':'none';document.querySelectorAll('.ruler-corner').forEach(el=>(el as HTMLElement).style.display=settings.ruler?'block':'none');
  };
  const viewport=h('div',{className:'viewport'},h('div',{className:'map-wrap'},h('div',{className:'map-row'},h('span',{className:'ruler-corner'}),rulerTop),h('div',{className:'map-row'},rulerLeft,canvas)));
  paintRulers();
  if(viewScroll.map===s.id)requestAnimationFrame(()=>{viewport.scrollLeft=viewScroll.left;viewport.scrollTop=viewScroll.top;});
  viewport.addEventListener('scroll',()=>{viewScroll={map:s.id,left:viewport.scrollLeft,top:viewport.scrollTop};},{passive:true});
  viewport.onwheel=e=>{if(e.ctrlKey){e.preventDefault();zoom(e.deltaY<0?1.15:1/1.15);}};
  const pan=(e:PointerEvent)=>{if(e.button!==1)return;e.preventDefault();const x=e.clientX+viewport.scrollLeft,y=e.clientY+viewport.scrollTop;const move=(m:PointerEvent)=>{viewport.scrollLeft=x-m.clientX;viewport.scrollTop=y-m.clientY;};const up=()=>{removeEventListener('pointermove',move);removeEventListener('pointerup',up);};addEventListener('pointermove',move);addEventListener('pointerup',up);start=null;};
  viewport.addEventListener('pointerdown',pan,true);
  const events=[['','sem evento'],...doc.recipes.map(r=>[r.id,r.id])] as [string,string][];
  const number=(value:number,label:string,set:(n:number)=>void,min=0,max=1000)=>{const i=h('input',{type:'number',min:String(min),max:String(max),value:String(value),ariaLabel:label,className:'short',onchange:()=>set(Math.max(min,Math.min(max,Math.trunc(Number(i.value)||0))))});return i;};
  // Contextual options of the active tool.
  const options:(Node|null)[]=[h('h3',{},tools.find(t=>t[0]===settings.tool)![2])];
  if(settings.tool==='select')options.push(
    h('p',{className:'muted'},selectionRect?`Seleção ${selectionRect.w} × ${selectionRect.h} em (${selectionRect.x}, ${selectionRect.y}). Arraste dentro dela para mover.`:'Arraste no mapa para marcar um retângulo.'),
    selectionRect?h('div',{className:'row'},iconButton('trash','Apagar seleção (Delete)',deleteSelection,{className:'danger'},true),iconButton('erase','Limpar seleção',()=>{selectionRect=null;app.render();}, {},true)):null);
  if(['paint','fill','stamp'].includes(settings.tool)){
    if(set)options.push(tilePicker(app,project,()=>{settings.useTileset=true;},true,false),
      iconButton('import','Importar outro tileset',()=>app.go('art'),{},true));
    else options.push(h('p',{className:'muted'},'Sem tilesets ainda.'),iconButton('art','Adicionar tileset',()=>app.go('art'),{},true));
  }
  if(settings.tool==='material'||settings.tool==='packprop'){
    const packs=project.packs??[];
    if(!packs.length)options.push(h('p',{className:'muted'},'Nenhum pacote de tileset neste projeto.'));
    else if(settings.tool==='material'){
      const mats=packs.flatMap(pack=>pack.materials.map(m=>[pack.id+':'+m.id,m.name] as const));
      if(!settings.material)settings.material=mats[0]?.[0]??'';
      options.push(h('div',{className:'thumb-grid'},...packs.flatMap(pack=>pack.materials.map(m=>{
        const ref=pack.id+':'+m.id,image=pack.images.find(i=>i.id===m.image),idx=materialTile(m,255,0);
        const thumb=h('span',{className:'thumb'});
        if(image){thumb.style.backgroundImage='url('+image.src+')';
          thumb.style.backgroundSize=(image.columns*48)+'px '+(image.rows*48)+'px';
          thumb.style.backgroundPosition=(-(idx%image.columns)*48)+'px '+(-Math.floor(idx/image.columns)*48)+'px';}
        const b=h('button',{type:'button',className:'thumb-button',onclick:()=>{settings.material=ref;app.render();}},thumb,h('span',{},m.name));
        b.setAttribute('aria-pressed',String(settings.material===ref));return b;}))),
        h('p',{className:'muted'},'Desenhe livremente: bordas e cantos se resolvem sozinhos. Botão direito apaga.'));
    }else{
      const props=packs.flatMap(pack=>pack.props.map(d=>[pack.id+':'+d.id,d.name] as const));
      if(!settings.packProp)settings.packProp=props[0]?.[0]??'';
      options.push(h('div',{className:'thumb-grid'},...packs.flatMap(pack=>pack.props.map(d=>{
        const ref=pack.id+':'+d.id,image=pack.images.find(i=>i.id===d.image);
        const thumb=h('span',{className:'thumb thumb-prop'});
        if(image){const scale=Math.min(48/(d.w*48),48/(d.h*48));
          thumb.style.backgroundImage='url('+image.src+')';
          thumb.style.backgroundSize=(image.columns*48*scale)+'px '+(image.rows*48*scale)+'px';
          thumb.style.backgroundPosition=(-d.x*48*scale+(48-d.w*48*scale)/2)+'px '+(-d.y*48*scale+(48-d.h*48*scale)/2)+'px';}
        const b=h('button',{type:'button',className:'thumb-button',onclick:()=>{settings.packProp=ref;app.render();}},thumb,h('span',{},d.name));
        b.setAttribute('aria-pressed',String(settings.packProp===ref));return b;}))),
        h('p',{className:'muted'},'Clique onde o objeto fica em pé.'));
    }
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
      h('p',{className:'muted'},'Clique pontos no mapa para desenhar a curva. Enter ou clique duplo fecha, Backspace tira o último ponto, Esc cancela.'),
      iconButton('play','Fechar caminho',finishPath,{},true),
      (s.paths?.length?iconButton('trash','Apagar último caminho',()=>app.commit(d=>{scene(d.project).paths=(scene(d.project).paths??[]).slice(0,-1);}),{className:'danger'},true):null));
  }
  if(settings.tool==='auto')options.push(set?.autotiles.length?h('div',{},select((project.tilesets??[]).map(t=>[t.id,t.name] as const),set.id,v=>{selection.tileset=v;settings.auto=0;app.render();}),h('div',{className:'row'},...set.autotiles.map((a,i)=>{
    const c=h('canvas',{width:32,height:32});drawTile(c.getContext('2d')!,set,autotileIndex(a.index,set.columns,15),0,0,32);
    const b=h('button',{type:'button',onclick:()=>{settings.auto=i;app.render();}},c,h('span',{},a.name));b.setAttribute('aria-pressed',String(settings.auto===i));return b;}))):h('p',{className:'muted'},'Nenhum autotile neste tileset.'));
  if(settings.tool==='collision')options.push(h('p',{className:'muted'},'Arraste para pintar quartos de tile. Comece num quarto vermelho (ou botão direito) para apagar.'),
    h('div',{className:'row'},h('button',{type:'button',ariaPressed:String(!settings.whole),onclick:()=>{settings.whole=false;app.render();}},'Quarto'),h('button',{type:'button',ariaPressed:String(settings.whole),onclick:()=>{settings.whole=true;app.render();}},'Tile inteiro')));
  if(settings.tool==='entity')options.push(select([['','criar novo'],...s.entities.map(e=>[e.id,'mover '+e.name] as const)],settings.entity,v=>{settings.entity=v;app.render();}),
    settings.entity?null:h('input',{value:settings.name,ariaLabel:'Nome',onchange:e=>{settings.name=(e.target as HTMLInputElement).value.trim()||'Novo morador';}}),
    !settings.entity&&project.characters?.length?select([['','sem modelo'],...project.characters.map(c=>[c.id,'modelo: '+c.name] as const)],settings.model,v=>{settings.model=v;}):null);
  if(settings.tool==='object')options.push(doc.rules.objectTypes.length?select(doc.rules.objectTypes.map(t=>[t.id,t.label] as const),settings.objectType||doc.rules.objectTypes[0].id,v=>{settings.objectType=v;}):iconButton('gear','Criar tipo de objeto',()=>app.go('systems'),{},true));
  if(settings.tool==='region')options.push(h('label',{},'Nome da região',h('input',{value:settings.region,onchange:e=>{settings.region=(e.target as HTMLInputElement).value.trim();}})),h('label',{},'Ao entrar',select(events,settings.eventId,v=>{settings.eventId=v;})),eventPicker(app,settings.eventId,id=>{settings.eventId=id;app.render();}),h('p',{className:'muted'},'Arraste no mapa para marcar a área.'),
    ...(s.regions??[]).map(r=>h('div',{className:'item'},`${r.id} · ${r.eventId??'sem evento'}`,iconButton('trash','Remover região',()=>run({type:'region.remove',id:r.id})))));
  if(settings.tool==='link')options.push(h('label',{},'Vai para',select(maps(project).filter(m=>m.id!==s.id).map(m=>[m.id,m.id] as const),settings.toScene||maps(project).find(m=>m.id!==s.id)?.id||'',v=>{settings.toScene=v;})),
    h('div',{className:'row'},'Chegada X',number(settings.toX,'Chegada X',n=>settings.toX=n),'Y',number(settings.toY,'Chegada Y',n=>settings.toY=n)),h('p',{className:'muted'},'Clique na célula que leva ao outro mapa.'));
  if(settings.tool==='light'){
    const ambient=h('input',{type:'color',value:s.light?.ambient??'#ffffff',ariaLabel:'Luz ambiente',onchange:()=>run({type:'light.ambient',color:ambient.value})});
    const color=h('input',{type:'color',value:settings.light,ariaLabel:'Cor da luz',onchange:()=>{settings.light=color.value;}});
    options.push(h('label',{},'Luz ambiente (branco = dia)',ambient),h('label',{},'Cor da luz',color),h('label',{},'Alcance (0 apaga)',number(settings.radius,'Alcance',n=>settings.radius=n,0,32)));
  }
  const width=number(s.width,'Largura',()=>{},1),height=number(s.height,'Altura',()=>{},1);
  const mapMenu=(e:MouseEvent,m:{id:string})=>{
    e.preventDefault();document.querySelector('.context-menu')?.remove();
    const menu=h('div',{className:'context-menu'});menu.style.left=e.clientX+'px';menu.style.top=e.clientY+'px';
    const close=()=>menu.remove();
    const rename=h('button',{type:'button',onclick:()=>{close();const name=prompt('Renomear mapa',m.id)?.trim();
      if(!name||name===m.id)return;
      if(!/^[a-z][a-z0-9_-]*$/.test(name)){app.message('Use letras minúsculas, números, - ou _.');return;}
      if(maps(project).some(x=>x.id===name)){app.message('Já existe um mapa com esse nome.');return;}
      openMap(name);
      app.commit(d=>{for(const x of maps(d.project))if(x.id===m.id)x.id=name;
        for(const x of maps(d.project))for(const l of x.links??[])if(l.toScene===m.id)l.toScene=name;});}},'Renomear');
    const del=h('button',{type:'button',className:'danger',onclick:()=>{close();
      if(maps(project).length<2){app.message('O jogo precisa de pelo menos um mapa.');return;}
      if(!confirm('Apagar o mapa "'+m.id+'"? Dá para desfazer com Ctrl+Z.'))return;
      const rest=maps(project).filter(x=>x.id!==m.id);openMap(rest[0].id);
      app.commit(d=>{const all=maps(d.project).filter(x=>x.id!==m.id);
        d.project.scene=all[0];d.project.maps=all.slice(1);});}},'Apagar mapa');
    menu.append(rename,del);document.body.append(menu);
    setTimeout(()=>document.addEventListener('click',close,{once:true}),0);
  };
  const addMap=()=>{const id=nextId('mapa',maps(project).map(m=>m.id));openMap(id);
    app.commit(d=>{d.project.maps=[...d.project.maps??[],{id,width:s.width,height:s.height,tileSize:s.tileSize,tiles:Array(s.width*s.height).fill(''),blocked:[],entities:[]}];});};
  const layerRows=()=>{
    const order=s.layerOrder??['terreno','detalhes','objetos','acima'];
    const names:Record<string,string>={terreno:'Terreno',detalhes:'Detalhes',objetos:'Objetos',acima:'Acima'};
    const paintId:Record<string,string>={terreno:'tiles',detalhes:'details',acima:'above'};
    return [...order].reverse().map(id=>{
      const custom=(s.customLayers??[]).find(l=>l.id===id);
      const label=names[id]??custom?.name??id,hidden=(s.hiddenLayers??[]).includes(id);
      const move=(dir:number)=>app.commit(d=>{const m=scene(d.project);const o=[...(m.layerOrder??order)];const i=o.indexOf(id),j=i+dir;
        if(i<=0||j<=0||j>=o.length)return;[o[i],o[j]]=[o[j],o[i]];m.layerOrder=o;});
      const row=h('div',{className:'layer-row'+(id==='terreno'?' locked':''),draggable:id!=='terreno',
        ondragstart:(e:DragEvent)=>{e.dataTransfer?.setData('text/plain',id);},
        ondragover:(e:DragEvent)=>{if(id!=='terreno')e.preventDefault();},
        ondrop:(e:DragEvent)=>{e.preventDefault();const from=e.dataTransfer?.getData('text/plain');if(!from||from===id)return;
          app.commit(d=>{const m=scene(d.project);const o=[...(m.layerOrder??order)].filter(x=>x!==from);
            o.splice(Math.max(1,o.indexOf(id)),0,from);m.layerOrder=o;});}},
        h('button',{type:'button',className:'layer-name',ariaPressed:String(settings.layer===(paintId[id]??id)),
          title:id==='terreno'?'Terreno fica sempre embaixo':'Clique direito: renomear ou apagar',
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
            setTimeout(()=>document.addEventListener('click',()=>menu.remove(),{once:true}),0);}},label),
        iconButton(hidden?'eyeoff':'eye',hidden?'Mostrar camada':'Esconder camada',()=>app.commit(d=>{const m=scene(d.project);
          m.hiddenLayers=hidden?(m.hiddenLayers??[]).filter(x=>x!==id):[...(m.hiddenLayers??[]),id];})),
        );
      return row;
    });
  };
  const left=h('div',{className:'panel side'},h('h3',{},'Mapas'),
    ...maps(project).map(m=>h('button',{type:'button',title:'Clique direito: renomear ou apagar',ariaPressed:String(m.id===s.id),onclick:()=>{openMap(m.id);app.render();},oncontextmenu:(e:MouseEvent)=>mapMenu(e,m)},m.id+(m===project.scene?' (início)':''))),
    iconButton('new','Novo mapa',addMap),
    h('h3',{},'Camadas'),...layerRows(),iconButton('new','Nova camada',()=>{
      const id=nextId('camada',[...(s.customLayers??[]).map(l=>l.id),'terreno','detalhes','objetos','acima']);
      settings.layer=id;
      app.commit(d=>{const m=scene(d.project);m.customLayers=[...(m.customLayers??[]),{id,name:'Camada '+id.split('-')[1],tiles:Array(m.width*m.height).fill('')}];
        m.layerOrder=[...(m.layerOrder??['terreno','detalhes','objetos','acima']),id];});
    },{},true),
    h('h3',{},'Efeitos iniciais'),h('p',{},s.startEffectsId??'Nenhum'),iconButton('light','Efeitos no cenário',()=>app.go('effects'),{},true),s.startEffectsId?iconButton('trash','Desvincular efeitos',()=>run({type:'scene.effects.set',recipeId:null})):null,
    h('h3',{},'Tamanho'),h('div',{className:'row'},width,'×',height,iconButton('save','Redimensionar',()=>run({type:'scene.resize',width:Number(width.value),height:Number(height.value),fill:''}))));
  const toolButton=([id,i,label]:typeof tools[number])=>{const b=iconButton(i,label,()=>pick(id));b.setAttribute('aria-pressed',String(settings.tool===id));return b;};
  const zoomLabel=h('span',{className:'zoom-label'},Math.round(settings.zoom*100)+'%');
  const zoomBy=(factor:number)=>{zoom(factor);document.querySelectorAll('.zoom-label').forEach(el=>el.textContent=Math.round(settings.zoom*100)+'%');};
  const bar=h('div',{className:'row tools'},

    ...tools.filter(([id])=>(modes[settings.mode] as readonly string[]).includes(id)).map(toolButton),
    h('span',{className:'spacer'}),
    iconButton('zoomout','Afastar (Ctrl + roda)',()=>zoomBy(1/1.25)),zoomLabel,iconButton('zoomin','Aproximar (Ctrl + roda)',()=>zoomBy(1.25)));
  const layerName=({tiles:'Terreno',details:'Detalhes',above:'Acima'} as Record<string,string>)[settings.layer]??(s.customLayers??[]).find(l=>l.id===settings.layer)?.name??settings.layer;
  const status=h('div',{className:'statusbar slim'},
    h('span',{className:'spacer'}),
    h('label',{className:'row'},h('input',{type:'checkbox',checked:settings.ruler,onchange:()=>{settings.ruler=!settings.ruler;localStorage.setItem('freedom:ruler',settings.ruler?'on':'off');paintRulers();}}),'Régua'),
    h('label',{className:'row'},h('input',{type:'checkbox',checked:settings.show,onchange:()=>{settings.show=!settings.show;app.render();}}),'Regiões e passagens'));
  const rail=h('div',{className:'mode-rail'},...([['chao','map','Terreno'],['objetos','stamp','Objetos'],['eventos','book','Eventos']] as const).map(([id,i,label])=>{
    const b=h('button',{type:'button',className:'mode-button',title:label,onclick:()=>{settings.mode=id;settings.tool=modes[id][1] as Tool;app.render();}},icon(i),h('span',{},label));
    b.setAttribute('aria-pressed',String(settings.mode===id));return b;}));
  return [left,h('div',{className:'stage'},bar,h('div',{className:'map-area'},rail,viewport),status),h('div',{className:'panel inspector'},...options.filter((n):n is Node=>!!n))];
}
