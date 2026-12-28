/** Collapsible map list with folders: click to open, drag onto a folder, right click or ⋯ for actions. */
import {addFolder,cleanFolder,folderList,moveMap,parentFolder,renameFolder} from '../core/map-folders.ts';
import {openMap,maps} from './store.ts';
import {h,iconButton} from './dom.ts';
import {icon} from './icons.ts';
import type {Project,Scene} from '../core/model.ts';
import type {App} from './main.ts';

const OPEN='freedom:maps-open',CLOSED='freedom:maps-closed-folders';
let search='';
const closedFolders=():Set<string>=>{try{return new Set(JSON.parse(localStorage.getItem(CLOSED)??'[]') as string[]);}catch{return new Set();}};
const setClosed=(path:string,closed:boolean)=>{const set=closedFolders();if(closed)set.add(path);else set.delete(path);localStorage.setItem(CLOSED,JSON.stringify([...set]));};

type Entry=[label:string,run:()=>void,cls?:string];
function menu(e:MouseEvent,entries:Entry[]){
  e.preventDefault();e.stopPropagation();document.querySelector('.context-menu')?.remove();
  const box=h('div',{className:'context-menu'},...entries.map(([label,run,cls])=>h('button',{type:'button',className:cls??'',onclick:()=>{box.remove();run();}},label)));
  box.style.left=e.clientX+'px';box.style.top=e.clientY+'px';document.body.append(box);
  // Keep it on screen when opened near the bottom.
  box.style.top=Math.max(8,Math.min(e.clientY,innerHeight-box.offsetHeight-8))+'px';
  setTimeout(()=>document.addEventListener('click',()=>box.remove(),{once:true}),0);
}

export function mapsPanel(app:App,project:Project,current:Scene):HTMLElement{
  const body=h('div',{className:'maps-body'}),tree=h('div',{className:'maps-tree'});
  const isOpen=()=>localStorage.getItem(OPEN)==='on';
  const show=(map:Scene)=>{openMap(map.id);app.render();};
  const addMap=(folder='')=>{
    let n=1;const taken=new Set(maps(project).map(m=>m.id));while(taken.has('mapa-'+n))n++;const id='mapa-'+n;
    if(folder)setClosed(folder,false);openMap(id);
    app.commit(d=>{const s=current;d.project.maps=[...d.project.maps??[],{id,width:s.width,height:s.height,tileSize:s.tileSize,tiles:Array(s.width*s.height).fill(''),blocked:[],entities:[],...(folder?{folder}:{})}];});
  };
  const addSubfolder=(parent:string)=>{
    const name=cleanFolder(prompt(parent?'Nova pasta dentro de "'+parent+'"':'Nome da pasta')??'');if(!name)return;
    if(parent)setClosed(parent,false);
    app.commit(d=>addFolder(d.project,cleanFolder(parent+'/'+name)));
  };
  const renameMap=(map:Scene)=>{
    const name=prompt('Renomear mapa',map.id)?.trim();if(!name||name===map.id)return;
    if(!/^[a-z][a-z0-9_-]*$/.test(name)){app.message('Use letras minúsculas, números, - ou _.');return;}
    if(maps(project).some(x=>x.id===name)){app.message('Já existe um mapa com esse nome.');return;}
    if(map.id===current.id)openMap(name);
    app.commit(d=>{for(const x of maps(d.project))if(x.id===map.id)x.id=name;
      for(const x of maps(d.project))for(const l of x.links??[])if(l.toScene===map.id)l.toScene=name;});
  };
  const deleteMap=(map:Scene)=>{
    if(maps(project).length<2){app.message('O jogo precisa de pelo menos um mapa.');return;}
    if(!confirm('Apagar o mapa "'+map.id+'"? Dá para desfazer com Ctrl+Z.'))return;
    if(map.id===current.id)openMap(maps(project).find(x=>x.id!==map.id)!.id);
    app.commit(d=>{const rest=maps(d.project).filter(x=>x.id!==map.id);d.project.scene=rest[0];d.project.maps=rest.slice(1);});
  };
  const duplicateMap=(map:Scene)=>{
    let id=map.id+'-copia',n=2;const taken=new Set(maps(project).map(m=>m.id));
    while(taken.has(id))id=map.id+'-copia-'+n++;
    openMap(id);
    app.commit(d=>{const copy=structuredClone(maps(d.project).find(x=>x.id===map.id)!);copy.id=id;
      d.project.maps=[...d.project.maps??[],copy];});
  };
  const move=(id:string,folder:string)=>{if(folder)setClosed(folder,false);app.commit(d=>moveMap(d.project,id,folder));};
  const mapActions=(e:MouseEvent,map:Scene)=>menu(e,[
    ['Renomear',()=>renameMap(map)],
    ['Duplicar mapa',()=>duplicateMap(map)],
    ...folderList(project).filter(f=>f!==(map.folder??'')).map((f):Entry=>['Mover para '+f,()=>move(map.id,f)]),
    ...(map.folder?[['Tirar da pasta',()=>move(map.id,'')] as Entry]:[]),
    ['Mover para nova pasta…',()=>{const f=cleanFolder(prompt('Nome da pasta')??'');if(f)move(map.id,f);}],
    ['Apagar mapa',()=>deleteMap(map),'danger']]);
  const folderActions=(e:MouseEvent,path:string)=>menu(e,[
    ['Novo mapa aqui',()=>addMap(path)],
    ['Nova subpasta',()=>addSubfolder(path)],
    ['Renomear pasta',()=>{const name=cleanFolder(prompt('Renomear pasta',path.split('/').pop())??'').replaceAll('/','-');if(!name)return;
      app.commit(d=>renameFolder(d.project,path,cleanFolder(parentFolder(path)+'/'+name)));}],
    ['Apagar pasta (mantém os mapas)',()=>app.commit(d=>renameFolder(d.project,path,'')),'danger']]);

  /** Drop target: a folder, or the top level with path ''. */
  const target=(el:HTMLElement,path:string)=>{
    el.ondragover=e=>{e.preventDefault();e.stopPropagation();el.classList.add('drop');};
    el.ondragleave=()=>el.classList.remove('drop');
    el.ondrop=e=>{e.preventDefault();e.stopPropagation();el.classList.remove('drop');
      const id=e.dataTransfer?.getData('application/x-freedom-map');if(id)move(id,path);};
  };
  const row=(depth:number,main:HTMLElement,actions:(e:MouseEvent)=>void)=>{
    const more=h('button',{type:'button',className:'maps-more',title:'Opções',onclick:actions},'⋯');
    const el=h('div',{className:'maps-row',oncontextmenu:actions},main,more);el.style.paddingLeft=depth*14+'px';return el;
  };
  const mapRow=(map:Scene,depth:number)=>{
    const main=h('button',{type:'button',className:'maps-item',ariaPressed:String(map.id===current.id),draggable:true,onclick:()=>show(map),
      ondragstart:(e:DragEvent)=>e.dataTransfer?.setData('application/x-freedom-map',map.id)},
      icon('map',16),h('span',{},map.id+(map===project.scene?' (início)':'')));
    const el=row(depth,main,e=>mapActions(e,map));target(el,map.folder??'');return el;
  };
  const draw=()=>{
    const all=maps(project),query=search.trim().toLowerCase();
    if(query){
      const found=all.filter(m=>(m.id+' '+(m.folder??'')).toLowerCase().includes(query));
      tree.replaceChildren(...found.length?found.map(m=>mapRow(m,0)):[h('p',{className:'muted'},'Nenhum mapa encontrado.')]);return;
    }
    const closed=closedFolders(),folders=folderList(project);
    const level=(parent:string,depth:number):HTMLElement[]=>[
      ...folders.filter(f=>parentFolder(f)===parent).flatMap(path=>{
        const shut=closed.has(path),count=all.filter(m=>m.folder===path||m.folder?.startsWith(path+'/')).length;
        const main=h('button',{type:'button',className:'maps-item folder',ariaExpanded:String(!shut),onclick:()=>{setClosed(path,!shut);draw();}},
          h('span',{className:'chevron'},shut?'▸':'▾'),icon('open',16),h('span',{},path.split('/').pop()!),h('small',{},String(count)));
        const el=row(depth,main,e=>folderActions(e,path));target(el,path);
        return [el,...shut?[]:level(path,depth+1)];
      }),
      ...all.filter(m=>(m.folder??'')===parent).map(m=>mapRow(m,depth))];
    tree.replaceChildren(...level('',0));
  };
  target(tree,'');

  const toggle=h('button',{type:'button',className:'maps-toggle',title:'Ver os mapas',onclick:()=>{localStorage.setItem(OPEN,isOpen()?'off':'on');paint();}});
  const paint=()=>{
    const open=isOpen();
    toggle.setAttribute('aria-expanded',String(open));
    toggle.replaceChildren(icon('map',18),h('span',{},current.id+(current===project.scene?' (início)':'')),h('small',{},String(maps(project).length)),h('span',{className:'chevron'},open?'▴':'▾'));
    body.hidden=!open;if(open)draw();
  };
  body.append(
    h('input',{type:'search',value:search,placeholder:'Buscar mapa',ariaLabel:'Buscar mapa',oninput:e=>{search=(e.target as HTMLInputElement).value;draw();}}),
    tree,
    h('div',{className:'maps-actions'},iconButton('new','Novo mapa',()=>addMap(current.folder??''),{},true),iconButton('open','Nova pasta',()=>addSubfolder(''),{},true)));
  paint();
  return h('div',{className:'maps-panel'},h('h3',{},'Mapas'),toggle,body);
}
