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
import {eventPicker} from './cast-view.ts';
import type {App} from './main.ts';
const tools=[['paint','brush','Pincel'],['fill','bucket','Preencher'],['auto','region','Autotile (bordas automáticas)'],['stamp','stamp','Carimbo (árvore, casa)'],['collision','collision','Colisão 4×4'],['entity','person','Personagem'],['object','inventory','Objeto'],['region','select','Região com evento'],['link','link','Passagem para outro mapa'],['light','light','Iluminação'],['shadow','light','Oclusor'],['unshadow','erase','Remover oclusor'],['erase','erase','Apagar']] as const;
type Tool=typeof tools[number][0];
const settings={tool:'paint' as Tool,layer:'tiles' as 'tiles'|'details'|'above',color:'grass',useTileset:true,auto:0,blocked:true,whole:false,entity:'',name:'Novo morador',model:'',objectType:'',region:'area-1',eventId:'',toScene:'',toX:1,toY:1,radius:3,light:'#ffd37a',zoom:1,show:true,ruler:localStorage.getItem('freedom:ruler')!=='off'};
export function nextId(prefix:string,used:readonly string[]){let n=1;while(used.includes(`${prefix}-${n}`))n++;return `${prefix}-${n}`;}
let fittedFor='';
export function sceneView(app:App):Node[]{
  const doc=history.current,project=doc.project,s=scene(project),set=project.tilesets?.find(t=>t.id===selection.tileset)??project.tilesets?.[0];
  if(set)selection.tileset=set.id;else settings.useTileset=false;
  if(fittedFor!==s.id){fittedFor=s.id;settings.zoom=Math.max(.4,Math.min(1.6,Math.min(900/(s.width*s.tileSize),620/(s.height*s.tileSize))));}
  const canvas=h('canvas');canvas.style.width=s.width*s.tileSize*settings.zoom+'px';
  let preview:Project=project,start:{x:number;y:number}|null=null,last='',painting=true;
  const current=()=>scene(preview);
  const draw=()=>drawScene(canvas,preview,current(),{collision:settings.tool==='collision',occluders:settings.tool==='shadow'||settings.tool==='unshadow',regions:settings.show,links:settings.show,grid:true,lights:settings.tool==='light'});
  app.repaint=draw;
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
    try{preview=editMap(settings.tool==='region'?project:preview,s.id,commands(p));app.message('');draw();}
    catch(e){app.message(e);}
  };
  canvas.onpointerdown=e=>{
    canvas.setPointerCapture(e.pointerId);const p=cellAt(canvas,e,s);start=p;last='';
    painting=e.button!==2&&!(collisionOf(preview,current()).mask(p.x,p.y)&(1<<(p.sy*4+p.sx)));
    stroke(p);
  };
  canvas.oncontextmenu=e=>e.preventDefault();
  canvas.onpointermove=e=>{if(start&&['paint','auto','collision','erase','region','shadow','unshadow'].includes(settings.tool))stroke(cellAt(canvas,e,s));};
  canvas.onpointerup=canvas.onpointercancel=()=>{if(!start)return;start=null;if(preview!==project)app.commit(d=>{d.project=preview;});};
  draw();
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
  viewport.onwheel=e=>{if(e.ctrlKey){e.preventDefault();zoom(e.deltaY<0?1.15:1/1.15);}};
  const pan=(e:PointerEvent)=>{if(e.button!==1)return;e.preventDefault();const x=e.clientX+viewport.scrollLeft,y=e.clientY+viewport.scrollTop;const move=(m:PointerEvent)=>{viewport.scrollLeft=x-m.clientX;viewport.scrollTop=y-m.clientY;};const up=()=>{removeEventListener('pointermove',move);removeEventListener('pointerup',up);};addEventListener('pointermove',move);addEventListener('pointerup',up);start=null;};
  viewport.addEventListener('pointerdown',pan,true);
  const events=[['','sem evento'],...doc.recipes.map(r=>[r.id,r.id])] as [string,string][];
  const number=(value:number,label:string,set:(n:number)=>void,min=0,max=1000)=>{const i=h('input',{type:'number',min:String(min),max:String(max),value:String(value),ariaLabel:label,className:'short',onchange:()=>set(Math.max(min,Math.min(max,Math.trunc(Number(i.value)||0))))});return i;};
  // Contextual options of the active tool.
  const options:(Node|null)[]=[h('h3',{},tools.find(t=>t[0]===settings.tool)![2])];
  if(['paint','fill','stamp'].includes(settings.tool)){
    if(set)options.push(h('h3',{},'Pintar com o tileset'),tilePicker(app,project,()=>{settings.useTileset=true;},true),
      iconButton('import','Importar outro tileset',()=>app.go('art'),{},true));
    else options.push(h('p',{className:'muted'},'Sem tilesets ainda.'),iconButton('art','Adicionar tileset',()=>app.go('art'),{},true));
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
  const addMap=()=>{const id=nextId('mapa',maps(project).map(m=>m.id));openMap(id);
    app.commit(d=>{d.project.maps=[...d.project.maps??[],{id,width:s.width,height:s.height,tileSize:s.tileSize,tiles:Array(s.width*s.height).fill('ts-base-0'),blocked:[],entities:[]}];});};
  const left=h('div',{className:'panel side'},h('h3',{},'Mapas'),
    ...maps(project).map(m=>h('button',{type:'button',ariaPressed:String(m.id===s.id),onclick:()=>{openMap(m.id);app.render();}},m.id+(m===project.scene?' (início)':''))),
    iconButton('new','Novo mapa',addMap),
    h('h3',{},'Camada'),...([['tiles','Chão'],['details','Detalhes'],['above','Acima']] as const).map(([id,label])=>h('button',{type:'button',ariaPressed:String(settings.layer===id),onclick:()=>{settings.layer=id;app.render();}},label)),
    h('h3',{},'Efeitos iniciais'),h('p',{},s.startEffectsId??'Nenhum'),iconButton('light','Efeitos no cenário',()=>app.go('effects'),{},true),s.startEffectsId?iconButton('trash','Desvincular efeitos',()=>run({type:'scene.effects.set',recipeId:null})):null,
    h('h3',{},'Tamanho'),h('div',{className:'row'},width,'×',height,iconButton('save','Redimensionar',()=>run({type:'scene.resize',width:Number(width.value),height:Number(height.value),fill:'ts-base-0'}))));
  const toolButton=([id,i,label]:typeof tools[number])=>{const b=iconButton(i,label,()=>pick(id));b.setAttribute('aria-pressed',String(settings.tool===id));return b;};
  const zoomLabel=h('span',{className:'zoom-label'},Math.round(settings.zoom*100)+'%');
  const zoomBy=(factor:number)=>{zoom(factor);document.querySelectorAll('.zoom-label').forEach(el=>el.textContent=Math.round(settings.zoom*100)+'%');};
  const bar=h('div',{className:'row tools'},
    ...tools.slice(0,4).map(toolButton),h('span',{className:'tool-sep'}),
    ...tools.slice(4,9).map(toolButton),h('span',{className:'tool-sep'}),
    ...tools.slice(9).map(toolButton),h('span',{className:'spacer'}),
    iconButton('zoomout','Afastar (Ctrl + roda)',()=>zoomBy(1/1.25)),zoomLabel,iconButton('zoomin','Aproximar (Ctrl + roda)',()=>zoomBy(1.25)));
  const layerName={tiles:'Chão',details:'Detalhes',above:'Acima'}[settings.layer];
  const status=h('div',{className:'statusbar'},
    h('span',{},s.id+(s===project.scene?' (início)':'')),h('span',{},s.width+' × '+s.height+' tiles'),
    h('span',{},'Camada: '+layerName),h('span',{},tools.find(x=>x[0]===settings.tool)![2]),
    h('span',{className:'spacer'}),
    h('label',{className:'row'},h('input',{type:'checkbox',checked:settings.ruler,onchange:()=>{settings.ruler=!settings.ruler;localStorage.setItem('freedom:ruler',settings.ruler?'on':'off');paintRulers();}}),'Régua'),
    h('label',{className:'row'},h('input',{type:'checkbox',checked:settings.show,onchange:()=>{settings.show=!settings.show;app.render();}}),'Regiões e passagens'),
    iconButton('zoomout','Afastar',()=>zoomBy(1/1.25)),h('span',{className:'zoom-label'},Math.round(settings.zoom*100)+'%'),iconButton('zoomin','Aproximar',()=>zoomBy(1.25)));
  return [left,h('div',{className:'stage'},bar,viewport,status),h('div',{className:'panel inspector'},...options.filter((n):n is Node=>!!n))];
}
