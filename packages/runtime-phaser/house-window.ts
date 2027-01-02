/** The house screens: its look, the room inside, and the bar used to decorate the yard on the map.
 *  Everything placed comes from the house items the player holds. */
import {button,div,el,icon,span,windowBox} from './ui-kit.ts';
import {yardPicture,roomPicture,roomView,piece,turned,rugArt,paintArt,hasArt,artVersion} from './house-art.ts';
import {COLORS,EXTRAS,FREE_COLORS,LEVELS,ROOMS,itemOf,modelFile,placeProblem,furnitureAt,roomAt,wallRoom,paintAt} from '../core/houses.ts';
import type {House,HouseAction,HouseCatalog,Item,Surface} from '../core/houses.ts';
import {isHomeBin,homeBinContent} from '../core/waste.ts';
import {t as tx,tf} from '../core/strings.ts';
export type HouseOccupant={id:string;name:string;asleep?:boolean;portrait?:string;sprite?:{image:string;width:number;height:number;frame:{x:number;y:number;w:number;h:number};flip?:boolean}};
export type HouseHost={/** House models with this game's prices. */ catalog:()=>HouseCatalog;view:(id:string)=>{house:House;stock:Record<string,number>;unlocked:string[];occupants?:HouseOccupant[]};act:(id:string,action:HouseAction)=>void;
  /** Keeps the house as it is; the returned call brings it back. */ snapshot:(id:string)=>()=>void;
  /** House items the shop sells today (rarity rotation); absent: the whole unlocked catalog. */ forSale?:()=>HouseCatalog['items'];
  /** House items held, by id. */ stock:()=>Record<string,number>;buy:(item:string)=>void;demolish:(id:string)=>void;
  coins:()=>number;pickResident?:(id:string)=>void;people:()=>{id:string;name:string}[];/** Who already has a house. */ housed:()=>string[];/** In the lower half of the map, where the decoration bar would cover it. */ low:(id:string)=>boolean;
  /** Whether the player has already got this material at least once: models made of it only show up then. */ knows?:(item:string)=>boolean};
let part:'wall'|'roof'|'door'|'window'|'yard'='wall',holding='',note='',ask:''|'who'|'demolish'='',chosen='';
export const houseState=(host:HouseHost,id:string)=>{const v=host.view(id);return JSON.stringify([part,holding,note,ask,chosen,!!restore,tab,filter,tool,chosenPaint,holdDir,picked,moving,artVersion,host.coins(),v.house,v.stock,v.unlocked,(v.occupants??[]).map(o=>[o.name,o.sprite?.frame,o.sprite?.flip])]);};
export const openHouse=()=>{part='wall';holding='';note='';ask='';chosen='';restore=undefined;tab='items';filter='Todos';tool='brush';holdDir=0;picked=-1;moving=-1;};
/** Opens straight on the question "give it to this resident?". */
export const askOwner=(id:string)=>{openHouse();ask='who';chosen=id;};
export const heldItem=()=>holding;
const PARTS=[['wall',tx('casa.parede')],['roof',tx('casa.telhado')],['door',tx('casa.porta')],['window',tx('casa.janela')],['yard',tx('casa.chao')]] as const;
const keyed=(b:HTMLButtonElement,key:string)=>{b.dataset.key=key;return b;};
const opt=(key:string,label:string,on:boolean,run:()=>void,...body:(Node|string)[])=>keyed(button('gh-opt'+(on?' on':''),label,run,...(body.length?body:[label])),key);
const attempt=(run:()=>void)=>{try{run();note='';}catch(e){note=e instanceof Error?e.message:String(e);}};
export function itemThumb(id:string,dir=0,rug=false){
  const thumb=document.createElement('canvas');thumb.width=thumb.height=48;
  // A rug shows as four joined cells.
  if(rug){const g=thumb.getContext('2d')!;for(const x of [0,1])for(const y of [0,1])g.drawImage(rugArt(id,(dx,dy)=>x+dx>=0&&x+dx<2&&y+dy>=0&&y+dy<2),x*24,y*24,24,24);return thumb;}
  const art=dir?turned(id,dir):piece(id);
  const k=48/Math.max(art.width,art.height);thumb.getContext('2d')!.drawImage(art,(48-art.width*k)/2,(48-art.height*k)/2,art.width*k,art.height*k);
  return thumb;
}
/** The house items held that go in one of these places. */
function held(host:HouseHost,fits:(i:Item)=>boolean,redraw:()=>void){
  const stock=host.stock(),list=host.catalog().items.filter(i=>fits(i)&&stock[i.id]>0);
  if(holding&&!list.some(i=>i.id===holding))holding='';
  if(!list.length)return div('gh-house-items',span('gh-house-note',tx('casa.nada_guardado_compre_na_loja_aba_casa')));
  return div('gh-house-items',...list.map(i=>keyed(button('gh-house-item'+(holding===i.id?' on':''),i.name,()=>{holding=holding===i.id?'':i.id;note='';redraw();},itemThumb(i.id,0,i.place==='rug'),span('',i.name),span('gh-house-price','x'+stock[i.id])),'item'+i.id)));
}
export function houseWindow(host:HouseHost,id:string,close:()=>void,redraw:()=>void,go:(where:'room'|'yard')=>void){
  const catalog=host.catalog(),{house,unlocked}=host.view(id),people=host.people(),owner=people.find(p=>p.id===house.owner);
  const act=(a:HouseAction)=>{attempt(()=>host.act(id,a));redraw();};
  const back=()=>{ask='';chosen='';redraw();};
  let panel:Node[];
  if(ask==='who'){
    const moving=host.housed().includes(chosen),name=people.find(p=>p.id===chosen)?.name;
    panel=chosen?[span('gh-name',moving?tf('casa.mudar_para_ca',{nome:name}):tf('casa.dar_a_casa',{nome:name})),span('gh-house-note',moving?'A casa antiga fica vazia.':tx('casa.uma_casa_vazia_pode_receber_outro_morador')),
        div('gh-opts',opt('yes',tx('casa.confirmar'),true,()=>{attempt(()=>host.act(id,{type:'owner',owner:chosen}));back();}),opt('no',tx('casa.cancelar'),false,back))]
      :[span('gh-name',tx('casa.quem_vai_morar_aqui')),div('gh-opts',...people.map(p=>opt('who'+p.id,p.name+(host.housed().includes(p.id)?' (muda)':''),false,()=>{chosen=p.id;redraw();}))),
        people.length?null:span('gh-house-note',tx('casa.ainda_nao_ha_moradores')),div('gh-opts',opt('no',tx('casa.cancelar'),false,back))].filter(Boolean) as Node[];
  }else if(ask==='demolish'){
    panel=[span('gh-name',tx('casa.demolir_esta_casa')),span('gh-house-note',tx('casa.demolir_aviso')+(owner?` ${owner.name} fica sem casa.`:'')),
      div('gh-opts',opt('yes',tx('casa.demolir'),true,()=>{attempt(()=>host.demolish(id));ask='';close();}),opt('no',tx('casa.cancelar'),false,back))];
  }else{
    const colorPart=part==='yard'?undefined:(part+tx('casa.color')) as 'wallColor'|'roofColor'|'doorColor'|'windowColor';
    const swatch=(name:string,hex:string,at:number)=>{
      const locked=catalog.colorPrice>0&&at>=FREE_COLORS&&!['amarelo','vermelho'].includes(name)&&!unlocked.includes('color:'+name);
      const b=opt('color'+name,tf('casa.cor',{nome:name})+(locked?tf('casa.cor_preco',{n:catalog.colorPrice}):''),house[colorPart!]===name,()=>act({type:'color',part:colorPart!,id:name}),locked?icon('lock',18):'');
      b.classList.add('gh-swatch');b.style.background=hex;return b;
    };
    const extraList=EXTRAS.filter(e=>hasArt(e.id));
    panel=[
      div('gh-opts',...PARTS.map(([k,label])=>opt('part'+k,label,part===k,()=>{part=k;note='';redraw();}))),
      ...(extraList.length?[div('gh-opts',...extraList.map(e=>opt('extra'+e.id,e.name,(house.extras??[]).includes(e.id),()=>act({type:'extra',id:e.id}))))]:[]),
      div('gh-opts',...catalog.choices[part].filter(c=>(!c.needsArt||hasArt(modelFile(part,c.id)))&&!(c.uses&&host.knows&&!host.knows(c.uses.item))).map(c=>{const cost=c.uses?` · ${c.uses.count} ${c.uses.item}`:c.price&&!unlocked.includes(part+':'+c.id)?` · ${c.price} moedas`:'';
        return opt(part+c.id,c.name+cost,house[part]===c.id,()=>act({type:'choose',part,id:c.id}));})),
      ...(colorPart?[div('gh-opts',...COLORS.map(([n,h],at)=>swatch(n,h,at))),...(catalog.colorPrice?[span('gh-house-note',tf('casa.cor_com_cadeado',{n:catalog.colorPrice}))]:[])]:[]),
      div('gh-house-go',opt('enter',tx('casa.entrar'),true,()=>go('room')),opt('yard',tx('casa.decorar_fora'),true,()=>go('yard')))];
  }
  const next=catalog.upgrade(house.level);
  const cost=next?[next.coins?`${next.coins} moedas`:'',next.uses?`${next.uses.count} ${next.uses.item}`:'',next.trust?tf('casa.coracoes_de_confianca',{n:next.trust}):''].filter(Boolean).join(' e '):'';
  const picture=yardPicture(house);picture.className='gh-house-view';
  const win=windowBox(owner?tf('casa.casa_de',{nome:owner.name}):tx('casa.casa_sem_morador'),close,note,
    div('gh-house',picture,div('gh-house-panel',...panel)),
    div('gh-house-foot',
      owner?span('gh-house-note',tf('casa.morador',{nome:owner.name})):ask==='who'?span(''):opt('owner',tx('casa.escolher_morador'),false,()=>{ask='who';chosen='';redraw();}),
      next?opt('upgrade',tx('casa.melhorar_casa'),false,()=>act({type:'upgrade'}),cost?tf('casa.melhorar_custo',{custo:cost}):tx('casa.melhorar')):span('gh-house-note',tx('casa.nivel_maximo')),
      opt('demolish',tx('casa.demolir'),false,()=>{ask='demolish';redraw();})));
  win.classList.add('gh-config','gh-housewin');return win;
}
/** Inside the house: looking by default; decorating shows the furniture held, the papers and the floors.
 * Buttons are icons, with their names as tooltips. */
const svg=(d:string)=>'<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+d+'</svg>';
const ICONS={
  edit:'<path d="M4 20l4-1L20 7l-3-3L5 16zM14 7l3 3"/>',ok:'<path d="M4 12l5 6L20 6"/>',cancel:'<path d="M5 5l14 14M19 5L5 19"/>',
  empty:'<path d="M3 6h18M8 6V3h8v3M5 6l1 14h12l1-14M10 10v7M14 10v7"/>',
  turn:'<path d="M21 12a9 9 0 11-3-6.7M21 3v6h-6"/>',move:'<path d="M12 2v20M2 12h20M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3M19 9l3 3-3 3"/>',store:'<path d="M3 8h18v13H3zM2 3h20v5H2zM10 12h4"/>',
  items:'<path d="M5 11V7a3 3 0 013-3h8a3 3 0 013 3v4M3 11h3v4h12v-4h3v7H3zM6 18v3M18 18v3"/>',wall:'<path d="M3 4h18v16H3zM3 9h18M3 15h18M9 4v5M15 9v6M9 15v5"/>',floor:'<path d="M2 18L7 6h10l5 12zM12 6v12M4.5 12h15"/>',
  brush:'<path d="M14 3l7 7-8 8-4-4zM8 15c-3 0-4 2-4 5-1 1-2 1-2 1 4 2 9 1 9-3z"/>',bucket:'<path d="M11 2l9 9-8 8a2 2 0 01-3 0l-6-6a2 2 0 010-3l6-6-2-2zM6 11h11l-6-6zM20 14s3 3 3 5a3 3 0 01-6 0c0-2 3-5 3-5z"/>',pick:'<path d="M20 2a3 3 0 00-4 0l-3 3-2-2-2 2 2 2-8 8v3l-2 3 1 1 3-2h3l8-8 2 2 2-2-2-2 3-3a3 3 0 000-4z"/>',trim:'<path d="M3 4h18v16H3zM12 4v16M15 8h3M15 12h3M15 16h3"/>',
  Todos:'<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z"/>',Quarto:'<path d="M3 20V6M3 16h18v4M3 12h18v4M7 12V9h6v3"/>',Sala:'<path d="M7 3h10l3 8H4zM12 11v9M8 21h8"/>',Cozinha:'<path d="M4 10h16v7a3 3 0 01-3 3H7a3 3 0 01-3-3zM2 10h20M9 3v3M15 3v3"/>',Banheiro:'<path d="M3 12h18v3a5 5 0 01-5 5H8a5 5 0 01-5-5zM6 12V5a2 2 0 014 0M7 20l-1 2M17 20l1 2"/>',Enfeites:'<path d="M3 3h18v18H3zM3 17l5-5 4 4 3-3 6 6M15 8h.01"/>'
};
const FILTERS=['Todos','Quarto','Sala','Cozinha','Banheiro','Enfeites'] as const;
/** O rótulo de cada filtro: o nome do filtro também é o ícone, então a tradução mora à parte (D7). */
const FILTER_LABELS:Record<typeof FILTERS[number],string>={Todos:tx('casa.todos'),Quarto:tx('casa.quarto'),Sala:tx('casa.sala'),Cozinha:tx('casa.cozinha'),Banheiro:tx('casa.banheiro'),Enfeites:tx('casa.enfeites')};
function iconButton(key:string,name:keyof typeof ICONS,label:string,on:boolean,run:()=>void){
  const b=keyed(button('gh-icon-btn'+(on?' on':''),label,run),key);b.innerHTML=svg(ICONS[name]);return b;
}
/** What is being done while decorating. `restore` undoes everything since it started. */
let restore:(()=>void)|undefined,tab:'items'|'wall'|'floor'='items',filter:typeof FILTERS[number]='Todos',tool:'brush'|'bucket'|'pick'='brush';
const chosenPaint={wall:'liso',floor:'madeira'};
let holdDir=0,picked=-1,moving=-1,drag:{index:number;x:number;y:number}|undefined;
const drop=()=>{holding='';holdDir=0;picked=-1;moving=-1;drag=undefined;note='';};
export function roomWindow(host:HouseHost,id:string,back:()=>void,redraw:()=>void){
  const {house,unlocked,occupants}=host.view(id),catalog=host.catalog(),items=catalog.items,level=LEVELS[house.level-1],view=roomView(house),editing=!!restore;
  const act=(a:HouseAction,done?:()=>void)=>{attempt(()=>{host.act(id,a);done?.();});redraw();};
  const painting=editing&&tab!=='items';
  const paintCell=(x:number,y:number)=>{
    const surface=tab as Surface,room=surface==='wall'?wallRoom(house.level,x,y):roomAt(house.level,{x,y});
    if(!room){note=surface==='wall'?tx('casa.clique_numa_parede'):tx('casa.clique_no_chao');redraw();return;}
    if(tool==='pick'){chosenPaint[surface]=paintAt(house,surface,x,surface==='wall'?ROOMS[room].y-1:y,room);tool='brush';note='';redraw();return;}
    if(tool==='brush'&&paintAt(house,surface,x,surface==='wall'?ROOMS[room].y-1:y,room)===chosenPaint[surface])return;
    act({type:'paint',surface,material:chosenPaint[surface],x,y,all:tool==='bucket'});
  };
  const carried=moving>=0?house.furniture[moving]?.item??'':holding;
  const clickCell=(x:number,y:number)=>{
    if(!editing)return;
    if(painting){paintCell(x,y);return;}
    if(moving>=0){act({type:'move',index:moving,x,y},()=>{moving=-1;});return;}
    if(holding){act({type:'place',item:holding,x,y,dir:holdDir},()=>{if(!host.stock()[holding])holding='';});return;}
    const found=furnitureAt(house,x,y,items);picked=found===picked?-1:found;note='';redraw();
  };
  const grid=div('gh-house-grid',...Array.from({length:view.w*view.h},(_,n)=>{
    const x=view.x+n%view.w,y=view.y+Math.floor(n/view.w),inside=!!roomAt(house.level,{x,y})||!!wallRoom(house.level,x,y);
    const state=editing&&!painting&&carried&&inside?placeProblem(house,carried,x,y,moving,items)?' bad':' ok':'';
    const cell=keyed(button('gh-house-cell'+(inside?'':' out')+state,tf('casa.quadrado',{x:x+1,y:y+1}),()=>clickCell(x,y),''),'cell'+n);
    cell.onpointerdown=e=>{
      // Lets the cells under a held button hear it, for brushing with a finger too.
      cell.releasePointerCapture?.(e.pointerId);
      if(painting&&tool==='brush')paintCell(x,y);
      else if(editing&&!painting&&!carried){const index=furnitureAt(house,x,y,items);drag=index<0?undefined:{index,x,y};if(drag)grid.parentElement?.querySelector('.gh-house-menu')?.setAttribute('hidden','');}
    };
    cell.onpointerenter=e=>{if(painting&&tool==='brush'&&e.buttons&1)paintCell(x,y);};
    cell.onpointerup=()=>{
      const from=drag;drag=undefined;if(!from||from.x===x&&from.y===y)return;
      const s=house.furniture[from.index];picked=-1;if(s)act({type:'move',index:from.index,x:s.x+x-from.x,y:s.y+y-from.y});
    };
    return cell;
  }));
  grid.style.gridTemplate=`repeat(${view.h},1fr)/repeat(${view.w},1fr)`;
  const picture=roomPicture(house,-1,items,editing&&!painting?(moving>=0?moving:picked):-1);picture.className='gh-house-picture';
  const scale=Math.min(980/(view.w*48),(editing?360:500)/(view.h*48),1.9),board=div('gh-house-board',picture,grid);
  board.style.width=view.w*48*scale+'px';board.style.height=view.h*48*scale+'px';
  // Whoever is really inside the house stands in the room, like in a tent;
  // leaving takes them out on the next render, back to the world outside.
  (occupants??[]).forEach((o,i,all)=>{
    const left=`calc(50% + ${(i-(all.length-1)/2)*64}px)`,pick=()=>host.pickResident?.(o.id);
    if(o.sprite){const f=o.sprite.frame,h=o.asleep?72:88,w=Math.max(36,Math.round(h*f.w/f.h)),k=h/f.h;
      const b=button('gh-shelter-occupant'+(o.asleep?' asleep':''),o.name,pick,el('span',{className:'gh-occupant-art',style:`width:${w}px;height:${h}px;background-image:url(${o.sprite.image});background-size:${o.sprite.width*k}px ${o.sprite.height*k}px;background-position:${-f.x*k}px ${-f.y*k}px;transform:${o.sprite.flip?'scaleX(-1)':'none'}`}));b.style.left=left;board.append(b);}
    else{const b=button('gh-shelter-occupant'+(o.asleep?' asleep':''),o.name,pick,o.portrait?el('img',{src:o.portrait,alt:o.name,className:'gh-occupant-art portrait'}):span('',o.name));b.style.left=left;board.append(b);}
  });
  const chosen=editing&&!painting&&!carried?house.furniture[picked]:undefined,chosenItem=chosen&&itemOf(chosen.item,items);
  if(chosen&&chosenItem){
    const it=chosenItem,filled=isHomeBin(chosen.item)?homeBinContent(house,chosen.x,chosen.y):0,menu=div('gh-house-menu',
      ...(filled?[iconButton('empty','empty',tf('casa.retirar_saco',{n:filled}),false,()=>act({type:'emptyBin',index:picked}))]:[]),
      ...(it.turns?[iconButton('turn','turn',tx('casa.girar'),false,()=>act({type:'turn',index:picked}))]:[]),
      iconButton('move','move',tx('casa.mover'),false,()=>{moving=picked;picked=-1;redraw();}),
      iconButton('store','store',tx('casa.guardar'),false,()=>act({type:'store',index:picked},()=>{picked=-1;})));
    menu.style.left=Math.min(88,Math.max(12,(chosen.x+it.w/2-view.x)/view.w*100))+'%';
    menu.style.top=Math.max(9,(chosen.y-view.y)/view.h*100)+'%';
    board.append(menu);
  }
  const actions=div('gh-house-bar',...(editing?[
      iconButton('tab-items','items',tx('casa.moveis'),tab==='items',()=>{tab='items';drop();redraw();}),
      iconButton('tab-wall','wall',tx('casa.paredes'),tab==='wall',()=>{tab='wall';drop();redraw();}),
      iconButton('tab-floor','floor',tx('casa.pisos'),tab==='floor',()=>{tab='floor';drop();redraw();}),
      span('gh-house-gap'),
      iconButton('cancel','cancel',tx('casa.cancelar'),false,()=>{restore?.();restore=undefined;drop();redraw();}),
      iconButton('ok','ok',tx('casa.confirmar'),false,()=>{restore=undefined;drop();redraw();})
    ]:[iconButton('edit','edit',tx('casa.decorar'),false,()=>{restore=host.snapshot(id);drop();redraw();})]));
  const rows:HTMLElement[]=[actions];
  if(editing&&tab==='items'){
    const turns=itemOf(holding,items)?.turns;
    rows.push(div('gh-house-bar',...FILTERS.map(f=>iconButton('f'+f,f,FILTER_LABELS[f],filter===f,()=>{filter=f;drop();redraw();})),
      ...(turns?[span('gh-house-gap'),iconButton('turnhold','turn',tx('casa.girar_tecla_r'),false,()=>{holdDir=(holdDir+4/turns)%4;redraw();})]:[])));
    const stock=host.stock(),list=items.filter(i=>i.place!=='yard'&&stock[i.id]>0&&(filter===tx('casa.todos')||i.groups?.includes(filter)));
    rows.push(div('gh-house-items',...(list.length?list.map(i=>keyed(button('gh-house-item'+(holding===i.id?' on':''),i.name,()=>{const same=holding===i.id;drop();holding=same?'':i.id;redraw();},itemThumb(i.id,holding===i.id?holdDir:0,i.place==='rug'),span('gh-house-price','x'+stock[i.id])),'item'+i.id)):[span('gh-house-note',tx('casa.nada_guardado_compre_na_loja_aba_casa'))])));
  }else if(editing){
    const surface=tab as Surface;
    rows.push(div('gh-house-bar',
      iconButton('brush','brush','Pincel: bloco a bloco',tool==='brush',()=>{tool='brush';redraw();}),
      iconButton('bucket','bucket',tx('casa.balde_comodo_todo'),tool==='bucket',()=>{tool='bucket';redraw();}),
      iconButton('pick','pick','Conta-gotas',tool==='pick',()=>{tool='pick';redraw();}),
      ...(surface==='wall'?[span('gh-house-gap'),iconButton('trim','trim',house.trim===false?'Friso entre cores: desligado':'Friso entre cores: ligado',house.trim!==false,()=>act({type:'trim'}))]:[])));
    rows.push(div('gh-house-items',...catalog.paints[surface].filter(p=>!p.needsArt||hasArt(p.file)).map(p=>{
      const art=paintArt(surface,p.id),thumb=document.createElement('canvas');thumb.width=thumb.height=48;
      thumb.getContext('2d')!.drawImage(art,0,surface==='wall'?art.height-48:0,48,48,0,0,48,48);
      // A texture not bought yet shows its price; the click buys it.
      const price=unlocked.includes('paint:'+surface+':'+p.id)?0:catalog.paintPrice(surface,p.id);
      const choose=()=>{chosenPaint[surface]=p.id;if(tool==='pick')tool='brush';};
      return keyed(button('gh-house-item'+(chosenPaint[surface]===p.id?' on':''),price?`${p.name}, ${price} moedas`:p.name,()=>{
        if(price)act({type:'buyPaint',surface,material:p.id},choose);else{choose();note='';redraw();}
      },thumb,...(price?[span('gh-house-price',icon('lock',14),' '+price)]:[])),'paint'+p.id);
    })));
  }
  if(editing)actions.append(span('gh-house-note',`${house.furniture.filter(s=>itemOf(s.item,items)?.place!=='rug').length}/${level.inside}`));
  const owner=host.people().find(p=>p.id===house.owner);
  const win=windowBox(owner?tf('casa.casa_de',{nome:owner.name}):tx('casa.casa_sem_morador'),()=>{restore=undefined;drop();back();},note,board,...rows);
  win.onkeydown=e=>{const turns=itemOf(holding,items)?.turns;if((e.key==='r'||e.key==='R')&&turns){holdDir=(holdDir+4/turns)%4;redraw();}};
  win.classList.add('gh-config','gh-housewin','gh-room','gh-interiorwin');if(editing)win.classList.add('gh-editing');return win;
}
/** Decorating the yard: the map stays visible and the bar holds the things that go outside. */
export function decorBar(host:HouseHost,id:string,done:()=>void,redraw:()=>void){
  const {house}=host.view(id),items=held(host,i=>i.place==='yard',redraw);
  return [div('gh-decor-head',span('',tf('casa.enfeites_total',{n:house.decor.length,total:LEVELS[house.level-1].yard})),
    span('gh-house-note'+(note?' bad':''),note||(holding?tx('casa.clique_no_terreno_da_casa'):tx('casa.clique_num_enfeite_para_guardar'))),button('gh-pill yellow',tx('casa.pronto'),done)),items];
}
export function decorClick(host:HouseHost,id:string,x:number,y:number){
  attempt(()=>host.act(id,holding?{type:'place',item:holding,x,y}:{type:'remove',inside:false,x,y}));
}
