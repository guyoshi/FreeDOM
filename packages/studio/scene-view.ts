import {editScene} from '../core/scene-editor.ts';
import type {SceneCommand} from '../core/scene-editor.ts';
import type {Point,Project} from '../core/model.ts';
import {history} from './store.ts';
import {h,button,select} from './dom.ts';
import {drawScene,cellAt,tileColor} from './canvas.ts';
import type {App} from './main.ts';
const tools=[['paint','Pincel'],['fill','Preencher'],['block','Colisão'],['free','Liberar'],['entity','Personagem'],['object','Objeto'],['region','Região'],['erase','Apagar']] as const;
const settings={tool:'paint' as typeof tools[number][0],tile:'grass',objectType:'',entity:'',name:'Novo morador',region:'area-1',eventId:''};
export function nextId(prefix:string,used:readonly string[]){let n=1;while(used.includes(`${prefix}-${n}`))n++;return `${prefix}-${n}`;}
export function sceneView(app:App):Node[]{
  const doc=history.current,s=doc.project.scene;
  const canvas=h('canvas');
  let preview:Project=doc.project,start:Point|null=null,last='';
  const draw=()=>drawScene(canvas,preview,{collision:true,regions:true});
  const commandAt=(p:Point):SceneCommand|null=>{
    switch(settings.tool){
      case 'paint':return {type:'tile.paint',...p,tile:settings.tile};
      case 'fill':return {type:'tile.fill',...p,tile:settings.tile};
      case 'block':case 'free':return {type:'collision.set',...p,blocked:settings.tool==='block'};
      case 'erase':return {type:'erase',...p};
      case 'entity':{
        const existing=preview.scene.entities.find(e=>e.id===settings.entity);
        return {type:'entity.place',...p,id:existing?.id??nextId('resident',preview.scene.entities.map(e=>e.id)),name:existing?.name??settings.name};
      }
      case 'object':{
        const type=settings.objectType||doc.rules.objectTypes[0]?.id;
        if(!type)throw Error('Defina um tipo de objeto nas regras');
        return {type:'object.place',...p,id:nextId(type,(preview.scene.objects??[]).map(o=>o.id)),objectType:type};
      }
      case 'region':{
        const a=start!;
        return {type:'region.set',id:settings.region,x:Math.min(a.x,p.x),y:Math.min(a.y,p.y),width:Math.abs(a.x-p.x)+1,height:Math.abs(a.y-p.y)+1,...(settings.eventId?{eventId:settings.eventId}:{})};
      }
    }
  };
  const stroke=(p:Point)=>{
    const k=`${p.x},${p.y}`;if(k===last)return;last=k;
    try{const c=commandAt(p);if(c){preview=editScene(settings.tool==='region'?doc.project:preview,[c]);app.message('');draw();}}
    catch(e){app.message(e);}
  };
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);start=cellAt(canvas,e,doc.project);last='';stroke(start);};
  canvas.onpointermove=e=>{if(start&&['paint','block','free','erase','region'].includes(settings.tool))stroke(cellAt(canvas,e,doc.project));};
  canvas.onpointerup=canvas.onpointercancel=()=>{if(!start)return;start=null;app.commit(d=>{d.project=preview;});};
  draw();
  const run=(c:SceneCommand)=>app.commit(d=>{d.project=editScene(d.project,[c]);});
  const tiles=[...new Set(['grass','sand','water','path','tree','stone',...s.tiles])];
  const events=[['','sem evento'],...doc.recipes.map(r=>[r.id,r.id])] as [string,string][];
  const panel:(Node|null)[]=[h('div',{className:'row'},...tools.map(([id,text])=>button(text,()=>{settings.tool=id;app.render();},{ariaPressed:String(settings.tool===id)})))];
  if(settings.tool==='paint'||settings.tool==='fill'){
    panel.push(h('div',{className:'row'},...tiles.map(t=>{const b=button(t,()=>{settings.tile=t;app.render();},{ariaPressed:String(settings.tile===t)});b.style.borderLeft=`14px solid ${tileColor(t)}`;return b;})),
      h('div',{className:'row'},h('input',{placeholder:'novo terreno (id)',onchange:e=>{const v=(e.target as HTMLInputElement).value.trim();if(/^[a-z][a-z0-9_-]*$/.test(v)){settings.tile=v;app.message(`Terreno "${v}" selecionado.`);}else app.message('ID inválido.');}})));
  }
  if(settings.tool==='entity')panel.push(h('div',{className:'row'},
    select([['','criar novo'],...s.entities.map(e=>[e.id,'mover '+e.name] as const)],settings.entity,v=>{settings.entity=v;app.render();}),
    settings.entity?null:h('input',{value:settings.name,ariaLabel:'Nome',onchange:e=>{settings.name=(e.target as HTMLInputElement).value.trim()||'Novo morador';}})));
  if(settings.tool==='object')panel.push(h('div',{className:'row'},select(doc.rules.objectTypes.map(t=>[t.id,t.label] as const),settings.objectType||doc.rules.objectTypes[0]?.id||'',v=>{settings.objectType=v;})));
  if(settings.tool==='region')panel.push(h('div',{className:'row'},'ID',h('input',{value:settings.region,onchange:e=>{settings.region=(e.target as HTMLInputElement).value.trim();}}),'Ao entrar',select(events,settings.eventId,v=>{settings.eventId=v;})),h('div',{},'Arraste no mapa para marcar a área.'));
  const width=h('input',{type:'number',min:'1',value:String(s.width),ariaLabel:'Largura'}),height=h('input',{type:'number',min:'1',value:String(s.height),ariaLabel:'Altura'});
  width.style.width=height.style.width='72px';
  panel.push(h('h2',{},'Tamanho do mapa'),h('div',{className:'row'},width,'×',height,button('Redimensionar',()=>run({type:'scene.resize',width:Number(width.value),height:Number(height.value),fill:settings.tile}))),
    h('h2',{},'Regiões'),h('ul',{},...(s.regions??[]).map(r=>h('li',{},`${r.id} · ${r.width}×${r.height} · ${r.eventId??'sem evento'} `,button('Remover',()=>run({type:'region.remove',id:r.id}))))));
  return [h('div',{className:'stage'},canvas),h('div',{className:'panel'},...panel.filter((n):n is Node=>!!n))];
}
