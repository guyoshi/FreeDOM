/** Art and sound: tileset pages (one PNG each), per-tile collision/layer and autotile blocks. */
import {tilesetSchema} from '../core/tileset.ts';
import {history} from './store.ts';
import {isDefaultTileset,tilesetUses,removeTileset} from '../core/tileset-remove.ts';
import {ILHA_BASE_ID,ILHA_BASE_PACK} from '../core/island-base-pack.ts';
import {h,iconButton,select} from './dom.ts';
import {drawTile,imageOf} from './canvas.ts';
import {parseRef} from '../core/tileset.ts';
import {packFromFiles,describePack,blobVariant} from '../core/tileset-pack.ts';
import type {Project} from '../core/model.ts';
import type {Tileset,TileProps} from '../core/tileset.ts';
import type {App} from './main.ts';
import {TILE_TAGS,propTags} from '../core/tags.ts';
import type {TileTag} from '../core/tags.ts';
/** Right-click menu with the tags of a tile or object. `reset` goes back to the automatic ones. */
function tagMenu(e:MouseEvent,title:string,current:readonly TileTag[],save:(tags:TileTag[]|undefined)=>void){
  e.preventDefault();document.querySelector('.tag-menu')?.remove();
  const on=new Set(current);
  const away=(ev:Event)=>{if(!menu.contains(ev.target as Node))close();};
  const close=()=>{menu.remove();document.removeEventListener('pointerdown',away,true);};
  const menu=h('div',{className:'tag-menu'},h('strong',{},title),
    ...TILE_TAGS.map(t=>h('label',{},h('input',{type:'checkbox',checked:on.has(t.id),onchange:ev=>{
      if((ev.target as HTMLInputElement).checked)on.add(t.id);else on.delete(t.id);
      save(TILE_TAGS.map(x=>x.id).filter(id=>on.has(id)));}}),t.label+' ('+t.verb.toLowerCase()+')')),
    h('button',{type:'button',onclick:()=>{close();save(undefined);}},'Automático'));
  document.body.append(menu);
  menu.style.left=Math.min(e.clientX,innerWidth-menu.offsetWidth-8)+'px';menu.style.top=Math.min(e.clientY,innerHeight-menu.offsetHeight-8)+'px';
  document.addEventListener('pointerdown',away,true);
}
const tagNames=(tags:readonly TileTag[])=>TILE_TAGS.filter(t=>tags.includes(t.id)).map(t=>t.label).join(', ');
/** Block picked in a tileset page; shared with the world editor. */
export const selection={tileset:'',index:0,w:1,h:1};
export function tilePicker(app:App,project:Project,picked:()=>void,active=true,showMask=true,menu?:(e:MouseEvent,index:number)=>void):HTMLElement{
  const set=project.tilesets!.find(t=>t.id===selection.tileset)??project.tilesets![0];
  const size=32,canvas=h('canvas',{className:'sheet',width:set.columns*size,height:set.rows*size});
  const paint=()=>{
    const g=canvas.getContext('2d')!;g.imageSmoothingEnabled=false;g.clearRect(0,0,canvas.width,canvas.height);
    for(let i=0;i<set.columns*set.rows;i++){
      const x=(i%set.columns)*size,y=Math.floor(i/set.columns)*size;drawTile(g,set,i,x,y,size);
      const p=set.tiles[String(i)];
      if(showMask&&p?.mask){g.fillStyle='#e0304f99';for(let b=0;b<16;b++)if(p.mask&(1<<b))g.fillRect(x+(b%4)*8,y+Math.floor(b/4)*8,8,8);}
      if(showMask&&p?.over){g.fillStyle='#7ee0ff';g.fillRect(x+2,y+2,8,4);}
      if(showMask&&p?.tags?.length){g.fillStyle='#ffc94d';g.beginPath();g.arc(x+size-6,y+6,4,0,Math.PI*2);g.fill();}
    }
    g.strokeStyle='#ffffff30';for(let i=0;i<=set.columns;i++){g.beginPath();g.moveTo(i*size,0);g.lineTo(i*size,canvas.height);g.stroke();}
    for(let i=0;i<=set.rows;i++){g.beginPath();g.moveTo(0,i*size);g.lineTo(canvas.width,i*size);g.stroke();}
    if(active){g.strokeStyle='#ffc94d';g.lineWidth=3;g.strokeRect((selection.index%set.columns)*size+1,Math.floor(selection.index/set.columns)*size+1,selection.w*size-2,selection.h*size-2);g.lineWidth=1;}
  };
  imageOf(set).addEventListener('load',paint);paint();
  let start:{x:number;y:number}|null=null;
  const cell=(e:PointerEvent)=>{const b=canvas.getBoundingClientRect(),clamp=(v:number,m:number)=>Math.max(0,Math.min(m-1,Math.floor(v)));return {x:clamp((e.clientX-b.left)/b.width*set.columns,set.columns),y:clamp((e.clientY-b.top)/b.height*set.rows,set.rows)};};
  const drag=(e:PointerEvent)=>{
    if(!start)return;const p=cell(e);
    selection.tileset=set.id;selection.index=Math.min(start.y,p.y)*set.columns+Math.min(start.x,p.x);
    selection.w=Math.abs(start.x-p.x)+1;selection.h=Math.abs(start.y-p.y)+1;active=true;paint();
  };
  if(menu)canvas.oncontextmenu=e=>{const p=cell(e as PointerEvent);menu(e,p.y*set.columns+p.x);};
  canvas.onpointerdown=e=>{if(e.button!==0)return;canvas.setPointerCapture(e.pointerId);start=cell(e);drag(e);};
  canvas.onpointermove=drag;
  canvas.onpointerup=()=>{if(!start)return;start=null;picked();app.render();};
  return h('div',{},h('div',{className:'row pages'},h('span',{className:'muted'},'Tileset:'),...project.tilesets!.map(t=>{
    const b=h('button',{type:'button',onclick:()=>{selection.tileset=t.id;selection.index=0;selection.w=selection.h=1;app.render();}},t.name);b.setAttribute('aria-pressed',String(t.id===set.id));return b;})),
    h('div',{className:'sheetbox'},canvas));
}
let importSize=32;
/** Small confirmation window; resolves true on the main button. */
function ask(title:string,body:Node[],yes:string,danger=false):Promise<boolean>{
  return new Promise(resolve=>{
    const d=h('dialog',{className:'ask-box'});let ok=false;
    d.append(h('h3',{},title),...body,h('div',{className:'row'},h('button',{type:'button',className:danger?'danger':'go',textContent:yes,onclick:()=>{ok=true;d.close();}}),h('button',{type:'button',textContent:'Cancelar',onclick:()=>d.close()})));
    d.onclose=()=>{d.remove();resolve(ok);};document.body.append(d);d.showModal();
  });
}
async function dropTileset(app:App,id:string,name:string){
  const uses=tilesetUses(history.current.project,id);
  if(uses&&!await ask('Tem certeza?',[h('p',{},'"'+name+'" está em uso ('+uses+(uses>1?' tiles e objetos':' tile ou objeto')+' nos mapas). Remover apaga todos eles. Dá para desfazer com Ctrl+Z.')],'Remover e apagar',true))return;
  if(selection.tileset===id)selection.tileset='';
  if(app.commit(d=>removeTileset(d.project,id)))app.message('"'+name+'" removido.');
}
function readImage(file:File):Promise<{url:string;width:number;height:number}>{
  return new Promise((resolve,reject)=>{
    if(!/^image\/(png|webp)$/.test(file.type))return reject(Error('Use uma imagem PNG ou WebP.'));
    if(file.size>2_000_000)return reject(Error('Imagem acima de 2 MB. Divida em mais páginas.'));
    const reader=new FileReader();
    reader.onerror=()=>reject(Error('Não foi possível ler a imagem.'));
    reader.onload=()=>{const url=String(reader.result),img=new Image();img.onload=()=>resolve({url,width:img.naturalWidth,height:img.naturalHeight});img.onerror=()=>reject(Error('Imagem inválida.'));img.src=url;};
    reader.readAsDataURL(file);
  });
}
export function artView(app:App):Node[]{
  const project=history.current.project,sets=project.tilesets??[];
  const set=sets.find(t=>t.id===selection.tileset)??sets[0];
  if(set)selection.tileset=set.id;
  const input=h('input',{type:'file',accept:'image/png,image/webp',multiple:true,hidden:true});
  input.onchange=async()=>{
    const files=Array.from(input.files??[]);input.value='';if(!files.length)return;
    const size=select([['16','16 px'],['24','24 px'],['32','32 px'],['48','48 px'],['64','64 px']],String(importSize),v=>{importSize=Number(v);});
    if(!await ask('Importar PNG',[h('label',{},'Tamanho do tile',size)],'Importar'))return;
    try{
      const imported:Tileset[]=[];let n=1;
      for(const file of files){
        const image=await readImage(file);
        if(image.width<importSize||image.height<importSize)throw Error(file.name+' é menor que um tile.');
        while([...sets,...imported].some(t=>t.id===`page${n}`))n++;
        imported.push(tilesetSchema.parse({id:`page${n}`,name:file.name.replace(/\.\w+$/,'').slice(0,60)||`Página ${n}`,image:image.url,tileSize:importSize,columns:Math.floor(image.width/importSize),rows:Math.floor(image.height/importSize)}));
      }
      selection.tileset=imported[0].id;selection.index=0;selection.w=selection.h=1;
      app.commit(d=>{d.project.tilesets=[...d.project.tilesets??[],...imported];});
      app.message(imported.length+' tileset(s) importado(s). Escolha qual usar na hora de pintar.');
    }catch(e){app.message(e);}
  };
  const packInput=h('input',{type:'file',accept:'.json,image/png,image/webp',multiple:true,hidden:true});
  packInput.onchange=async()=>{
    const files=Array.from(packInput.files??[]);packInput.value='';if(!files.length)return;
    try{
      const manifests=files.filter(f=>/\.json$/i.test(f.name));
      if(manifests.length!==1)throw Error('Selecione um tileset.json junto com os PNG dele.');
      const images=new Map<string,string>();
      for(const file of files)if(file!==manifests[0])images.set(file.name.toLowerCase(),(await readImage(file)).url);
      const pack=packFromFiles(JSON.parse(await manifests[0].text()),images);
      app.commit(d=>{d.project.packs=[...(d.project.packs??[]).filter(p=>p.id!==pack.id),pack];});
      app.message('"'+pack.name+'" importado: '+describePack(pack)+'.');
    }catch(e){app.message(e);}
  };
  const listed=[...(project.packs??[]).map(p=>({id:p.id,name:p.id===ILHA_BASE_ID?ILHA_BASE_PACK.name:p.name,info:describePack(p)})),
    ...sets.map(t=>({id:t.id,name:t.name,info:'PNG · '+t.columns*t.rows+' tiles de '+t.tileSize+' px'}))]
    .sort((a,b)=>Number(isDefaultTileset(b.id))-Number(isDefaultTileset(a.id)));
  const add=h('div',{className:'panel'},h('h2',{},'Tilesets'),
    h('div',{className:'row tileset-import'},iconButton('import','Importar pacote',()=>packInput.click(),{className:'go'},true),iconButton('import','Importar PNG',()=>input.click(),{className:'go'},true)),
    packInput,input,
    ...listed.map(t=>h('div',{className:'tileset-item'},h('div',{},h('strong',{},t.name),h('small',{className:'muted'},(isDefaultTileset(t.id)?'padrão · ':'')+t.info)),
      isDefaultTileset(t.id)?null:h('button',{type:'button',className:'tileset-x',title:'Remover '+t.name,ariaLabel:'Remover '+t.name,textContent:'✕',onclick:()=>dropTileset(app,t.id,t.name)}))));

  // Left: every object tile, name + mode icons; click an icon, it lights up.
  const modes=[['base','▄','Base'],['full','■','Inteiro'],['none','○','Nenhuma'],['pass','☆','Libera']] as const;
  const leftPanel=h('div',{className:'panel art-left'},h('h3',{},'Objetos'),h('p',{className:'muted'},'Botão direito: etiquetas (cortar, minerar, coletar).'),
    ...(project.packs??[]).flatMap(pack=>pack.props.map(def=>{
      const mode=def.collision??(def.ground||def.solid===false?'none':'base');
      const setMode=(id:string)=>app.commit(d=>{const dd=d.project.packs!.find(p=>p.id===pack.id)!.props.find(x=>x.id===def.id)!;
        dd.collision=id as typeof dd.collision;dd.over=id==='pass';dd.ground=id==='none';dd.solid=id==='base'||id==='full';dd.mask=undefined;});
      const image=pack.images.find(im=>im.id===def.image);
      const thumb=h('span',{className:'thumb bulk-obj'});
      if(image){const scale=Math.min(36/(def.w*pack.tileSize),36/(def.h*pack.tileSize));
        thumb.style.width=Math.round(def.w*pack.tileSize*scale)+'px';
        thumb.style.height=Math.round(def.h*pack.tileSize*scale)+'px';
        thumb.style.margin='0 '+Math.round((36-def.w*pack.tileSize*scale)/2)+'px';
        thumb.style.backgroundImage='url('+image.src+')';
        thumb.style.backgroundSize=Math.round(image.columns*pack.tileSize*scale)+'px auto';
        thumb.style.backgroundPosition=Math.round(-def.x*pack.tileSize*scale)+'px '+Math.round(-def.y*pack.tileSize*scale)+'px';}
      return h('div',{className:'bulk-row',title:'Botão direito: etiquetas'+(propTags(def).length?' ('+tagNames(propTags(def))+')':''),
        oncontextmenu:(e:MouseEvent)=>tagMenu(e,def.name,propTags(def),tags=>app.commit(d=>{
          const dd=d.project.packs!.find(p=>p.id===pack.id)!.props.find(x=>x.id===def.id)!;if(tags)dd.tags=tags;else delete dd.tags;}))},thumb,
        h('input',{className:'bulk-name bulk-edit',value:def.name,title:'Nome do objeto',
          onchange:e=>{const name=(e.target as HTMLInputElement).value.trim();if(name)app.commit(d=>{d.project.packs!.find(p=>p.id===pack.id)!.props.find(x=>x.id===def.id)!.name=name;});}}),
        h('div',{className:'bulk-modes'},...modes.map(([id,glyph,label])=>
          h('button',{type:'button',title:label,className:mode===id?'on':'',onclick:()=>setMode(id)},glyph))));
    })));
  // Middle: ground/path tiles with X or O over the art, name below.
  const middlePanel=h('div',{className:'panel art-middle'},h('h3',{},'Chão e caminhos'),
    h('div',{className:'bulk-grid'},...(project.packs??[]).flatMap(pack=>pack.materials.map(def=>{
      const mode=def.void?'void':def.blocked?'blocked':def.slow?'slow':'pass';
      const symbol=mode==='void'?'∅':mode==='blocked'?'X':mode==='slow'?'~':'O';
      const image=pack.images.find(im=>im.id===def.image);
      const thumb=h('span',{className:'thumb bulk-ground'});
      if(image){const idx=def.variants+blobVariant(def.overlay?0:255),scale=40/pack.tileSize;
        thumb.style.backgroundImage='url('+image.src+')';
        thumb.style.backgroundSize=(image.columns*pack.tileSize*scale)+'px auto';
        thumb.style.backgroundPosition=(-(idx%image.columns)*pack.tileSize*scale)+'px '+(-Math.floor(idx/image.columns)*pack.tileSize*scale)+'px';}
      const setMode=(id:string)=>app.commit(d=>{const dd=d.project.packs!.find(p=>p.id===pack.id)!.materials.find(x=>x.id===def.id)!;
        dd.blocked=id==='blocked'||id==='void';dd.slow=id==='slow';dd.void=id==='void';});
      return h('div',{className:'bulk-cell'},
        h('button',{type:'button',className:'bulk-main',title:def.name,
          onclick:()=>setMode(mode==='pass'?'blocked':mode==='blocked'?'slow':mode==='slow'?'void':'pass')},
          h('span',{className:'bulk-art'},thumb,h('span',{className:'bulk-symbol bulk-over'},symbol))),
        h('input',{className:'bulk-edit bulk-center',value:def.name,title:'Nome do tile',
          onchange:e=>{const name=(e.target as HTMLInputElement).value.trim();if(name)app.commit(d=>{d.project.packs!.find(p=>p.id===pack.id)!.materials.find(x=>x.id===def.id)!.name=name;});}}),
        h('div',{className:'row bulk-modes'},...([['pass','O','Passa'],['blocked','X','Bloqueia'],['slow','~','Lento'],['void','∅','Nada']] as const).map(([id,glyph,label])=>
          h('button',{type:'button',title:label,className:mode===id?'on':'',onclick:()=>setMode(id)},glyph))));
    }))));
  if(!set)return [h('div',{className:'art-layout'},leftPanel,middlePanel,add)];
  const change=(fn:(t:Tileset)=>void)=>app.commit(d=>{fn(d.project.tilesets!.find(t=>t.id===set.id)!);});
  const block=()=>Array.from({length:selection.w*selection.h},(_,i)=>selection.index+Math.floor(i/selection.w)*set.columns+i%selection.w);
  const props:TileProps=set.tiles[String(selection.index)]??{};
  const update=(fn:(p:TileProps)=>TileProps)=>change(t=>{for(const i of block()){
    const next=fn({...t.tiles[String(i)]});
    for(const k of Object.keys(next) as (keyof TileProps)[])if(!next[k])delete next[k];
    if(Object.keys(next).length)t.tiles[String(i)]=next;else delete t.tiles[String(i)];
  }});
  const toggle=(label:string,on:boolean,fn:()=>void)=>{const b=h('button',{type:'button',onclick:fn},label);b.setAttribute('aria-pressed',String(on));return b;};
  const grid=h('div',{className:'mask'},...Array.from({length:16},(_,b)=>{
    const on=!!((props.mask??0)&(1<<b));
    const q=h('button',{type:'button',onclick:()=>update(p=>({...p,mask:on?(props.mask??0)&~(1<<b):(props.mask??0)|(1<<b)}))});
    q.setAttribute('aria-pressed',String(on));q.setAttribute('aria-label',`Quarto ${b+1} ${on?'bloqueado':'livre'}`);return q;}));
  const big=h('canvas',{width:128,height:128,className:'preview'});const bg=big.getContext('2d')!;bg.imageSmoothingEnabled=false;
  const drawBig=()=>drawTile(bg,set,selection.index,0,0,128);imageOf(set).addEventListener('load',drawBig);drawBig();
  const presets:[string,number][]=[['Livre',0],['Bloqueado',0xffff],['Metade de baixo',0xff00],['Metade de cima',0x00ff],['Diagonal ◣',0xf731],['Diagonal ◢',0xfec8]];
  const side=h('div',{className:'panel'},h('h2',{},`Tile ${selection.index}`+(selection.w*selection.h>1?` (+${selection.w*selection.h-1})`:'')),
    h('div',{className:'maskbox'},big,grid),
    h('div',{className:'row'},...presets.map(([label,mask])=>toggle(label,(props.mask??0)===mask,()=>update(p=>({...p,mask}))))),
    h('h3',{},'Bloquear passagem pelo lado'),h('div',{className:'row'},...([['Norte',1],['Leste',2],['Sul',4],['Oeste',8]] as const).map(([label,bit])=>toggle(label,!!((props.edges??0)&bit),()=>update(p=>({...p,edges:(props.edges??0)^bit}))))),
    h('h3',{},'Comportamento'),h('div',{className:'row'},toggle('Sempre acima do personagem',!!props.over,()=>update(p=>({...p,over:!props.over}))),toggle('Terreno lento',props.tag==='slow',()=>update(p=>({...p,tag:props.tag?undefined:'slow'})))),
    h('h3',{},'Autotile'),h('p',{className:'muted'},'Selecione um bloco 4×4: a peça é escolhida pelos vizinhos (norte 1, leste 2, sul 4, oeste 8, na ordem das células).'),
    iconButton('region','Usar seleção como autotile',()=>{
      if(selection.w!==4||selection.h!==4){app.message('Selecione exatamente um bloco 4×4.');return;}
      change(t=>{t.autotiles.push({name:`Auto ${t.autotiles.length+1}`,index:selection.index});});
    },{},true),
    ...set.autotiles.map((a,i)=>h('div',{className:'item'},h('input',{value:a.name,ariaLabel:'Nome do autotile',onchange:e=>{const name=(e.target as HTMLInputElement).value.trim();if(name)change(t=>{t.autotiles[i].name=name;});}}),iconButton('trash','Remover autotile',()=>change(t=>{t.autotiles.splice(i,1);})))));
  const stage=h('div',{className:'stage'},h('div',{className:'row'},h('input',{value:set.name,ariaLabel:'Nome da página',onchange:e=>{const name=(e.target as HTMLInputElement).value.trim();if(name)change(t=>{t.name=name;});}})),
    tilePicker(app,project,()=>{},true,true,(e,index)=>{
      // Right-clicking inside the selected block tags the whole block.
      const chosen=block().includes(index)?block():[index];
      tagMenu(e,chosen.length>1?chosen.length+' tiles':'Tile '+index,set.tiles[String(index)]?.tags??[],tags=>change(t=>{
        for(const i of chosen){const next={...t.tiles[String(i)],tags:tags?.length?tags:undefined};
          if(!next.tags)delete next.tags;
          if(Object.keys(next).length)t.tiles[String(i)]=next;else delete t.tiles[String(i)];}
      }));
    }),h('p',{className:'muted'},'Botão direito num tile: etiquetas (o que dá para fazer com ele).'));
  return [h('div',{className:'art-layout'},leftPanel,middlePanel,add),stage,side];
}
