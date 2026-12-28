/** Art and sound: tileset pages (one PNG each), per-tile collision/layer and autotile blocks. */
import {tilesetSchema} from '../core/tileset.ts';
import {BASE_TILESET_ID} from '../core/base-tileset.ts';
import {history,maps} from './store.ts';
import {h,iconButton,select} from './dom.ts';
import {drawTile,imageOf} from './canvas.ts';
import {parseRef} from '../core/tileset.ts';
import {packFromFiles,describePack} from '../core/tileset-pack.ts';
import type {Project} from '../core/model.ts';
import type {Tileset,TileProps} from '../core/tileset.ts';
import type {App} from './main.ts';
/** Block picked in a tileset page; shared with the world editor. */
export const selection={tileset:'',index:0,w:1,h:1};
export function tilePicker(app:App,project:Project,picked:()=>void,active=true,showMask=true):HTMLElement{
  const set=project.tilesets!.find(t=>t.id===selection.tileset)??project.tilesets![0];
  const size=32,canvas=h('canvas',{className:'sheet',width:set.columns*size,height:set.rows*size});
  const paint=()=>{
    const g=canvas.getContext('2d')!;g.imageSmoothingEnabled=false;g.clearRect(0,0,canvas.width,canvas.height);
    for(let i=0;i<set.columns*set.rows;i++){
      const x=(i%set.columns)*size,y=Math.floor(i/set.columns)*size;drawTile(g,set,i,x,y,size);
      const p=set.tiles[String(i)];
      if(showMask&&p?.mask){g.fillStyle='#e0304f99';for(let b=0;b<16;b++)if(p.mask&(1<<b))g.fillRect(x+(b%4)*8,y+Math.floor(b/4)*8,8,8);}
      if(showMask&&p?.over){g.fillStyle='#7ee0ff';g.fillRect(x+2,y+2,8,4);}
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
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);start=cell(e);drag(e);};
  canvas.onpointermove=drag;
  canvas.onpointerup=()=>{if(!start)return;start=null;picked();app.render();};
  return h('div',{},h('div',{className:'row pages'},h('span',{className:'muted'},'Tileset:'),...project.tilesets!.map(t=>{
    const b=h('button',{type:'button',onclick:()=>{selection.tileset=t.id;selection.index=0;selection.w=selection.h=1;app.render();}},t.name);b.setAttribute('aria-pressed',String(t.id===set.id));return b;})),
    h('div',{className:'sheetbox'},canvas));
}
let importSize=32;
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
  const size=select([['16','16 px'],['24','24 px'],['32','32 px'],['48','48 px'],['64','64 px']],String(importSize),v=>{importSize=Number(v);});
  const add=h('div',{className:'panel'},h('h2',{},'Tilesets'),
    h('h3',{},'Pacote pronto (feito pela IA)'),h('p',{className:'muted'},'Selecione o tileset.json e todos os PNG: chão, caminhos, enfeites e objetos já entram configurados.'),
    iconButton('import','Importar pacote',()=>packInput.click(),{className:'go'},true),packInput,
    ...(project.packs??[]).map(p=>h('div',{className:'row'},h('span',{},p.name+': '+describePack(p)),
      h('button',{type:'button',className:'danger',onclick:()=>{if(confirm('Remover o tileset "'+p.name+'" do projeto? Mapas que usam ele perdem esses materiais/objetos. Ctrl+Z desfaz.'))
        app.commit(d=>{d.project.packs=(d.project.packs??[]).filter(x=>x.id!==p.id);});}},'Remover'))),
    h('h3',{},'PNG solto (configurar à mão)'),h('p',{className:'muted'},'Projeto sem pacote já vem com a Base do FreeDOM. Importe quantos PNG quiser e escolha qual usar na hora de pintar.'),
    h('label',{},'Tamanho do tile',size),iconButton('import','Importar tileset(s) PNG',()=>input.click(),{className:'go'},true),input,
    h('p',{className:'muted'},'Sprites e efeitos ficam nas abas próprias do Studio.'));

  // Bulk passability, RPG Maker style: click cycles X (blocks) -> O (walk over) -> star (above, walk behind).
  const bulkPanel=h('div',{className:'panel'},
    h('h3',{},'Passagem em massa'),
    h('div',{className:'bulk-grid'},...(project.packs??[]).flatMap(pack=>pack.props.map(def=>{
      const mode=def.collision??(def.ground||def.solid===false?'none':'base');
      const symbol=mode==='none'?'O':mode==='pass'||def.over?'☆':'X';
      const image=pack.images.find(im=>im.id===def.image);
      const thumb=h('span',{className:'thumb'});
      if(image){const scale=Math.min(48/(def.w*pack.tileSize),48/(def.h*pack.tileSize));
        thumb.style.backgroundImage='url('+image.src+')';
        thumb.style.backgroundSize=(image.columns*pack.tileSize*scale)+'px auto';
        thumb.style.backgroundPosition=(-def.x*pack.tileSize*scale+(48-def.w*pack.tileSize*scale)/2)+'px '+(-def.y*pack.tileSize*scale+(48-def.h*pack.tileSize*scale)/2)+'px';}
      const setMode=(id:string)=>app.commit(d=>{const dd=d.project.packs!.find(p=>p.id===pack.id)!.props.find(x=>x.id===def.id)!;
        dd.collision=id as typeof dd.collision;dd.over=id==='pass';dd.mask=undefined;});
      return h('div',{className:'bulk-cell'},
        h('button',{type:'button',className:'bulk-main',title:def.name,
          onclick:()=>setMode(symbol==='X'?'none':symbol==='O'?'pass':'base')},
          thumb,h('span',{className:'bulk-symbol'},symbol),h('span',{},def.name)),
        h('div',{className:'row bulk-modes'},...([['base','Base'],['full','Inteiro'],['none','Nenhuma'],['pass','Libera']] as const).map(([id,label])=>
          h('button',{type:'button','aria-pressed':String(mode===id),onclick:()=>setMode(id)},label))));
    }))));
  // Object collision, defined once on the prop: mode + optional manual 4x4 mask.
  const propPanels=(project.packs??[]).flatMap(pack=>pack.props.map(def=>{
    const mode=def.collision??(def.ground||def.solid===false?'none':'base');
    const shape=def.mask??(mode==='full'||mode==='pass'?0xffff:mode==='base'?0xff00:0);
    const setProp=(fn:(d:typeof def)=>void)=>app.commit(d=>{const dd=d.project.packs!.find(p=>p.id===pack.id)!.props.find(x=>x.id===def.id)!;fn(dd);});
    const modes=[['base','Base'],['full','Inteiro'],['none','Nenhuma'],['pass','Libera']] as const;
    const grid=h('div',{className:'mask-grid'},...Array.from({length:16},(_,b)=>{
      const on=!!(shape&(1<<b));
      return h('button',{type:'button',className:on?'mask-on':'',title:'Quadradinho '+(b+1),
        onclick:()=>setProp(d=>{d.mask=on?shape&~(1<<b):shape|(1<<b);if(d.collision===undefined)d.collision=mode;})});
    }));
    return h('div',{className:'panel prop-collision'},
      h('h3',{},def.name),
      h('div',{className:'row'},...modes.map(([id,label])=>h('button',{type:'button','aria-pressed':String(mode===id),
        onclick:()=>setProp(d=>{d.collision=id;d.mask=undefined;})},label))),
      h('details',{},h('summary',{},'Máscara manual 4×4'),grid));
  }));
  if(!set)return [add,bulkPanel,h('div',{className:'stage'},h('p',{},'Sem tilesets.'))];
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
  const used=()=>maps(project).some(m=>[m.tiles,m.details,m.above].some(l=>l?.some(r=>parseRef(r)?.tileset===set.id))||m.props?.some(p=>p.tileset===set.id));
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
  const stage=h('div',{className:'stage'},h('div',{className:'row'},h('input',{value:set.name,ariaLabel:'Nome da página',onchange:e=>{const name=(e.target as HTMLInputElement).value.trim();if(name)change(t=>{t.name=name;});}}),
    iconButton('trash','Remover página',()=>{if(set.id===BASE_TILESET_ID){app.message('A Base do FreeDOM faz parte do projeto e não é removida.');return;}if(used()){app.message('A página está em uso em algum mapa.');return;}app.commit(d=>{d.project.tilesets=d.project.tilesets!.filter(t=>t.id!==set.id);});})),
    tilePicker(app,project,()=>{}));
  return [add,bulkPanel,stage,side];
}
