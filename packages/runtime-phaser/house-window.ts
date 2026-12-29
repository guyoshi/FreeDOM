/** The house screens: its look, the room inside, and the bar used to decorate the yard on the map.
 *  Everything placed comes from the house items the player holds. */
import {button,div,span,windowBox} from './ui-kit.ts';
import {yardPicture,roomPicture,piece,artVersion} from './house-art.ts';
import {COLORS,FREE_COLORS,ITEMS,LEVELS,itemOf,placeProblem} from '../core/houses.ts';
import type {House,HouseAction,HouseCatalog,Item} from '../core/houses.ts';
export type HouseHost={/** House models with this game's prices. */ catalog:()=>HouseCatalog;view:(id:string)=>{house:House;stock:Record<string,number>;unlocked:string[]};act:(id:string,action:HouseAction)=>void;
  /** House items held, by id. */ stock:()=>Record<string,number>;buy:(item:string)=>void;demolish:(id:string)=>void;
  coins:()=>number;people:()=>{id:string;name:string}[];/** Who already has a house. */ housed:()=>string[];/** In the lower half of the map, where the decoration bar would cover it. */ low:(id:string)=>boolean};
let part:'wall'|'roof'|'door'|'window'|'yard'='wall',holding='',note='',ask:''|'who'|'demolish'='',chosen='';
export const houseState=(host:HouseHost,id:string)=>JSON.stringify([part,holding,note,ask,chosen,artVersion,host.coins(),host.view(id)]);
export const openHouse=()=>{part='wall';holding='';note='';ask='';chosen='';};
/** Opens straight on the question "give it to this resident?". */
export const askOwner=(id:string)=>{openHouse();ask='who';chosen=id;};
export const heldItem=()=>holding;
const PARTS=[['wall','Parede'],['roof','Telhado'],['door','Porta'],['window','Janela'],['yard','Chão']] as const;
const keyed=(b:HTMLButtonElement,key:string)=>{b.dataset.key=key;return b;};
const opt=(key:string,label:string,on:boolean,run:()=>void,...body:(Node|string)[])=>keyed(button('gh-opt'+(on?' on':''),label,run,...(body.length?body:[label])),key);
const attempt=(run:()=>void)=>{try{run();note='';}catch(e){note=e instanceof Error?e.message:String(e);}};
export function itemThumb(id:string){
  const art=piece(id),thumb=document.createElement('canvas');thumb.width=thumb.height=48;
  const k=48/Math.max(art.width,art.height);thumb.getContext('2d')!.drawImage(art,(48-art.width*k)/2,(48-art.height*k)/2,art.width*k,art.height*k);
  return thumb;
}
/** The house items held that go in one of these places. */
function held(host:HouseHost,fits:(i:Item)=>boolean,redraw:()=>void){
  const stock=host.stock(),list=ITEMS.filter(i=>fits(i)&&stock[i.id]>0);
  if(holding&&!list.some(i=>i.id===holding))holding='';
  if(!list.length)return div('gh-house-items',span('gh-house-note','Nada guardado. Compre na Loja, aba Casa.'));
  return div('gh-house-items',...list.map(i=>keyed(button('gh-house-item'+(holding===i.id?' on':''),i.name,()=>{holding=holding===i.id?'':i.id;note='';redraw();},itemThumb(i.id),span('',i.name),span('gh-house-price','x'+stock[i.id])),'item'+i.id)));
}
export function houseWindow(host:HouseHost,id:string,close:()=>void,redraw:()=>void,go:(where:'room'|'yard')=>void){
  const catalog=host.catalog(),{house,unlocked}=host.view(id),people=host.people(),owner=people.find(p=>p.id===house.owner);
  const act=(a:HouseAction)=>{attempt(()=>host.act(id,a));redraw();};
  const back=()=>{ask='';chosen='';redraw();};
  let panel:Node[];
  if(ask==='who'){
    const moving=host.housed().includes(chosen),name=people.find(p=>p.id===chosen)?.name;
    panel=chosen?[span('gh-name',moving?`Mudar ${name} para cá?`:`Dar a casa para ${name}?`),span('gh-house-note',moving?'A casa antiga fica vazia.':'Uma casa vazia pode receber outro morador.'),
        div('gh-opts',opt('yes','Confirmar',true,()=>{attempt(()=>host.act(id,{type:'owner',owner:chosen}));back();}),opt('no','Cancelar',false,back))]
      :[span('gh-name','Quem vai morar aqui?'),div('gh-opts',...people.map(p=>opt('who'+p.id,p.name+(host.housed().includes(p.id)?' (muda)':''),false,()=>{chosen=p.id;redraw();}))),
        people.length?null:span('gh-house-note','Ainda não há moradores.'),div('gh-opts',opt('no','Cancelar',false,back))].filter(Boolean) as Node[];
  }else if(ask==='demolish'){
    panel=[span('gh-name','Demolir esta casa?'),span('gh-house-note','Móveis e enfeites voltam para o inventário. Metade dos materiais da obra volta.'+(owner?` ${owner.name} fica sem casa.`:'')),
      div('gh-opts',opt('yes','Demolir',true,()=>{attempt(()=>host.demolish(id));ask='';close();}),opt('no','Cancelar',false,back))];
  }else{
    const colorPart=part==='yard'?undefined:(part+'Color') as 'wallColor'|'roofColor'|'doorColor'|'windowColor';
    const swatch=(name:string,hex:string,at:number)=>{
      const locked=catalog.colorPrice>0&&at>=FREE_COLORS&&!['amarelo','vermelho'].includes(name)&&!unlocked.includes('color:'+name);
      const b=opt('color'+name,`Cor ${name}${locked?`, ${catalog.colorPrice} moedas`:''}`,house[colorPart!]===name,()=>act({type:'color',part:colorPart!,id:name}),locked?'🔒':'');
      b.classList.add('gh-swatch');b.style.background=hex;return b;
    };
    panel=[
      div('gh-opts',...PARTS.map(([k,label])=>opt('part'+k,label,part===k,()=>{part=k;note='';redraw();}))),
      div('gh-opts',...catalog.choices[part].map(c=>{const cost=c.uses?` · ${c.uses.count} ${c.uses.item}`:c.price&&!unlocked.includes(part+':'+c.id)?` · ${c.price} moedas`:'';
        return opt(part+c.id,c.name+cost,house[part]===c.id,()=>act({type:'choose',part,id:c.id}));})),
      ...(colorPart?[div('gh-opts',...COLORS.map(([n,h],at)=>swatch(n,h,at))),...(catalog.colorPrice?[span('gh-house-note',`Cor com cadeado: ${catalog.colorPrice} moedas, uma vez só.`)]:[])]:[]),
      div('gh-house-go',opt('enter','Entrar',true,()=>go('room')),opt('yard','Decorar fora',true,()=>go('yard')))];
  }
  const next=catalog.upgrade(house.level);
  const cost=next?[next.coins?`${next.coins} moedas`:'',next.uses?`${next.uses.count} ${next.uses.item}`:''].filter(Boolean).join(' e '):'';
  const picture=yardPicture(house);picture.className='gh-house-view';
  const win=windowBox(owner?'Casa de '+owner.name:'Casa sem morador',close,note,
    div('gh-house',picture,div('gh-house-panel',...panel)),
    div('gh-house-foot',
      owner?span('gh-house-note','Morador: '+owner.name):ask==='who'?span(''):opt('owner','Escolher morador',false,()=>{ask='who';chosen='';redraw();}),
      next?opt('upgrade','Melhorar casa',false,()=>act({type:'upgrade'}),cost?'Melhorar · '+cost:'Melhorar'):span('gh-house-note','Nível máximo'),
      opt('demolish','Demolir',false,()=>{ask='demolish';redraw();})));
  win.classList.add('gh-config','gh-housewin');return win;
}
/** Inside the house: the room fills the screen and the furniture held waits in the bar below. */
export function roomWindow(host:HouseHost,id:string,back:()=>void,redraw:()=>void){
  const {house}=host.view(id),level=LEVELS[house.level-1],cols=level.w,rows=level.h+1;
  const items=held(host,i=>i.place!=='yard',redraw);
  const picture=roomPicture(house);picture.className='gh-house-picture';
  const grid=div('gh-house-grid',...Array.from({length:cols*rows},(_,n)=>{
    const x=n%cols,y=Math.floor(n/cols),bad=holding?placeProblem(house,holding,x,y):'';
    return keyed(button('gh-house-cell'+(holding?bad?' bad':' ok':''),`Quadrado ${x+1}, ${y+1}`,()=>{
      attempt(()=>host.act(id,holding?{type:'place',item:holding,x,y}:{type:'remove',inside:true,x,y}));redraw();
    },''),'cell'+n);
  }));
  grid.style.gridTemplate=`repeat(${rows},1fr)/repeat(${cols},1fr)`;
  const scale=Math.min(960/(cols*48),440/(rows*48),1.9),board=div('gh-house-board',picture,grid);
  board.style.width=cols*48*scale+'px';board.style.height=rows*48*scale+'px';
  const win=windowBox(`Dentro da casa · móveis ${house.furniture.length}/${level.inside}`,back,note||(holding?'Escolha o quadrado para '+itemOf(holding)!.name+'.':'Sem item escolhido, clicar num móvel guarda no inventário.'),board,items);
  if(!note)win.querySelector('.gh-notice')!.classList.add('hint');
  win.classList.add('gh-config','gh-housewin','gh-room');return win;
}
/** Decorating the yard: the map stays visible and the bar holds the things that go outside. */
export function decorBar(host:HouseHost,id:string,done:()=>void,redraw:()=>void){
  const {house}=host.view(id),items=held(host,i=>i.place==='yard',redraw);
  return [div('gh-decor-head',span('',`Enfeites ${house.decor.length}/${LEVELS[house.level-1].yard}`),
    span('gh-house-note'+(note?' bad':''),note||(holding?'Clique no terreno da casa.':'Clique num enfeite para guardar.')),button('gh-pill yellow','Pronto',done)),items];
}
export function decorClick(host:HouseHost,id:string,x:number,y:number){
  attempt(()=>host.act(id,holding?{type:'place',item:holding,x,y}:{type:'remove',inside:false,x,y}));
}
