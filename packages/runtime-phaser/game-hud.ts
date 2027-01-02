import {bottleScene,type BookView,type BottleScene} from './bottle-ui.ts';
/** On-screen HUD for life/management games: money, clock, characters, inventory and warehouse.
 * Plain DOM over the game view. It only reads and calls the host; rules stay in core. */
import type {Controls,Control} from '../core/input.ts';
import {t,t as tx,tf} from '../core/strings.ts';
import {Input} from './input.ts';
import {mediaUrl} from './game-media.ts';
import {iconNode,iconVersion,weatherNode,type SkyStateInput} from './icon-resolver.ts';
import type {Counts,Economy,Shop,ShopOffer,Side,Store} from '../core/storage.ts';
import {discoveryPresentation,missingToolGuide} from './discovery-ui.ts';
import type {DiscoveryHint} from '../core/first-steps.ts';
import type {MilestonesView} from '../core/milestones.ts';
import type {NotificationHistoryItem} from '../core/notifications.ts';
import {collectionNumber,ITEM_GROUPS,NATURE_GROUPS,type CollectionEntry,type CollectionTab} from '../core/collection.ts';
import type {ShelfOffer} from '../core/shelf.ts';
import {itemDescription,slotsUsed,transfer} from '../core/storage.ts';
import {boxAt,dropFrom,dragged,isDrag} from '../core/drag-drop.ts';

import {applyColors,bar,button,chip,div,el,face,fitStage,hint,icon,icons,off,span,tabs as tabBar,windowBox as kitWindow} from './ui-kit.ts';
import type {Colors} from './ui-kit.ts';
import './game-hud.css';
import {createGatheringUi} from './gathering-ui.ts';
import type {GatheringHost,GatheringSpot} from './gathering-ui.ts';
import {createBuildUi} from './build-hud.ts';
import {handLeft} from './hand.ts';
import type {BuildHost} from './build-hud.ts';
import {pauseWindow,settingsWindow,settingsState,resetSettings} from './game-menus.ts';
import {houseWindow,houseState,openHouse,askOwner,roomWindow,decorBar,decorClick,heldItem,itemThumb} from './house-window.ts';
import {hasArt,artVersion} from './house-art.ts';
import type {HouseHost} from './house-window.ts';
import {keysWindow,keysState,switchTab,cancelRebind,resetKeys,rebinding} from './keys-window.ts';
import {KEY_ACTIONS,bindingOf} from '../core/key-bindings.ts';
import type {MenuHost} from './game-menus.ts';
import {playerPrefs} from './prefs.ts';
import {transitionLock} from './transition-lock.ts';
import {mountDevPanel,type DevHost} from './dev-panel.ts';
import {createPour,trainingColumn} from './training-view.ts';
import type {HudTraining} from './training-view.ts';
import {MAP_KINDS,mapView,mapWindow} from './map-window.ts';
import type {MapHost} from './map-window.ts';
export type HudPerson={night?:{wake:number;sleep:number;late:number;now:number};id:string;name:string;portrait?:string;activity:string;progress?:number;/** Points waiting to be spent. */ points?:number;
  /** Shown as a ring beside the name, in place of the talk balloon, until the work is done. */
  work?:{progress:number;icon:string;image?:string};talks:boolean;important?:boolean;/** Already had today's present. */ gifted?:boolean;
  /** Coins of their own, given by the player, and their way with money. */ purse?:number;purseProfile?:string;
  /** What it is asking the player for. */ request?:{text:string;reward:string;have:number;ready:boolean;item?:string;count?:number;prize?:string;prizeCount?:number;money?:number};
  /** What the character carries: nine spaces. */
  bag?:{id:string;name:string;icon:string;image?:string;count:number;locked?:number;/** Tools: 0 new, 1 worn out. */ wear?:number}[];
  inventory?:Counts;skills:{id:string;name:string;level:number;xp:number}[];needs:{name:string;value:number;max:number}[];
  /** Projects with needs on: shares from 0 to 1. */
  condition?:{energy:number;food:number;mood:number;trust:number;hungry:boolean;tired:boolean;starving:boolean;exhausted:boolean;resting:boolean;/** What is weighing on the mood, or lifting it. */ why?:string[]};
  /** Names of what the character lacks for its task. */
  missing?:string[];missingItems?:string[];
  /** What the player asked for, first to last, and how many fit. */
  tasks?:HudTask[];slots?:number;/** Bag spaces, with abilities. */ bagSlots?:number;
  /** Letting it stop to eat or rest: worth offering now, or already on. */
  pause?:{ready:boolean;on:boolean}};
export type HudTask={id:number;name:string;/** Item whose picture stands for it, or a drawn icon. */ item?:string;glyph?:keyof typeof icons;
  /** Pieces left; absent in an open-ended job. */ left?:number;progress:number;stuck?:'bag'|'food'|'sleep'|'missing';resting?:boolean};
const STUCK={bag:['🎒',tx('hud.mochila_cheia')],food:['🍞',tx('hud.com_fome')],sleep:['💤',tx('hud.precisa_descansar')],missing:['❗',tx('hud.falta_algo')]} as const;
export type HudHost={
  discovery?:()=> (DiscoveryHint&{ordering:boolean;hasTarget?:boolean})|undefined;
  novelties?:()=>{build:string[];shop:string[]};
  /** Scheduled gatherings; without it there are none. */
  gatherings?:GatheringHost;
  /** Residents' houses: what each one looks like and holds. */
  houses?:HouseHost;
  /** A tent or other one-resident shelter: its picture inside. */
  shelter?:(id:string)=>{name:string;inside:string;owner?:string;occupants?:{id:string;name:string;asleep?:boolean;portrait?:string;sprite?:{image:string;width:number;height:number;frame:{x:number;y:number;w:number;h:number};flip?:boolean}}[]}|undefined;
  /** The camera going along with one resident, switched on their card. */
  follow?:{on:(id:string)=>boolean;toggle:(id:string)=>void};
  /** A window opened or closed. */
  menuSound?:(open:boolean)=>void;
  /** The player stepped inside a house or shelter, or back out: sound follows. */
  interior?:(inside:boolean)=>void;
  /** Project settings: colors, what the characters are called and which skills the sheet lists. */
  colors?:Colors;peopleLabel?:string;skills:{id:string;name:string;icon?:string}[];
  economy:Economy;store:()=>Store;
  /** What the shop sells at this moment, and the story milestones. */
  shopNow?:(shop:Shop)=>Shop;
  milestones?:{view:()=>MilestonesView|undefined;open:(all:boolean)=>void;seen:()=>void;hint?:()=>{icon:string;text:string}|undefined;note?:(id:string)=>void;
    /** Latest central notifications, for the bell in the milestones screen. */ history?:()=>readonly NotificationHistoryItem[];
    journey?:()=>{timeline:{key:string;tab:string;name:string;icon:string;image?:string;day:number;isNew:boolean;source?:string}[];collection:{known:number;total:number;newCount:number;groups:{tab:string;group:string;known:number;total:number}[]}};
    seenCollection?:()=>void};
  shelf?:{offers:()=>ShelfOffer[];buy:(id:string)=>void};
  /** The recipe book, to read at any time. */
  recipes?:()=>BookView|undefined;
  /** The collection book: items, recipes and nature, found or still a silhouette. */
  collection?:()=>CollectionEntry[];collectionStamp?:()=>string;
  /** The pending treasure map, when there is one: opens it again. */
  bottleMap?:()=>(()=>void)|undefined;
  transfer:(from:Side,moves:Counts)=>void;sell:(from:Side,item:string,count:number)=>void;
  /** How many the shop still takes of an item today, what its purse has left and whether it is the last one kept. */
  shopRoom?:(item:string)=>{left:number;till?:number;daily?:number;last?:boolean};
  buy:(currency:string,offer:ShopOffer,to:Side)=>void;
  /** Passes items between a character's bag and the player's inventory. */
  /** A currency went up or down: the HUD animates it and the host plays its sound. */
  money?:(currency:string,delta:number)=>void;
  exchange?:(id:string,from:'bag'|'inventory',moves:Counts,gift?:boolean)=>void;
  /** Hands a resident some of the player's coins: money of their own. */
  giveMoney?:(id:string,amount:number)=>void;
  /** Hands over what was asked for, or says no. */ request?:(id:string,deliver:boolean)=>void;
  lock?:(id:string,item:string,on:boolean)=>void;
  /** Tools can only go into a bag, never be given away. */
  tools?:string[];
  eat?:(id:string,item:string)=>void;
  /** A building that recycles: what goes in, what waits and what it is working on; and putting items in. */
  recycling?:{view:(site:string)=>RecycleView|undefined;put:(site:string,item:string,count:number)=>void};
  /** A market residents shop at: its shelf, and stocking or emptying it. */
  market?:{view:(site:string)=>MarketView|undefined;stock:(site:string,item:string,count:number)=>void;unstock:(site:string,item:string,count:number)=>void};
  /** Where an item is used, if anywhere. */
  usedIn:(item:string)=>string[];
  /** Construction; without it the hammer button stays off. */
  build?:BuildHost;
  /** The island map; without it the map button stays off. */
  map?:MapHost;
  /** Enable the shared map-placement mode. */
  canPlace?:boolean;
  people:()=>HudPerson[];
  /** The tasks of a character: do one first, move it, cancel it, let the character stop for a while, and show where one is. */
  tasks?:{move:(who:string,task:number,to:number)=>void;cancel:(who:string,task:number)=>void;pause:(who:string,on:boolean)=>void;/** Free until told to go on. */ release:(who:string)=>void;show:(who:string,task:number|undefined)=>void};
  /** Top left of the cell a character is drawn on, and the cell size, inside the HUD's parent. */
  anchor:(id:string)=>{x:number;y:number;cell:number}|undefined;
  clock:()=>{day:number;hour:number;/** Sky state the game knows; the clock draws its picture, never an emoji. */sky?:SkyStateInput;/** Date on the game's calendar, and a line more about it (season, year). */ date?:string;dateHint?:string};
  /** Hurries through the night. Ready only while everyone sleeps; asking again while it runs stops it. */
  night?:{ready:()=>boolean;running:()=>boolean;toggle:()=>void};
  /** Camera: one step closer or further, and go to a resident. */
  zoom?:(step:number)=>void;focus?:(id:string)=>void;
  paused:()=>boolean;togglePause:()=>void;speed:()=>number;setSpeed:(index:number)=>void;
  /** The character picked on the map, if any. */
  selected:()=>string|undefined;/** Character under the pointer. */
  hovered?:()=>string|undefined;
  /** Who the character is and what the player already found out about their tastes. */
  /** Experience, points and trades of a resident, and pouring points into one; returns how many went. */
  training?:(id:string)=>HudTraining|undefined;train?:(id:string,trade:string,amount:number)=>number;
  /** Confirms a permanent ability choice. */ chooseAbility?:(id:string,trade:string,level:2|4,ability:string)=>boolean;
  profile?:(id:string)=>{about?:string;traits?:string[];ways?:string[];tastes:{item:string;taste:'favorite'|'liked'|'neutral'|'disliked'}[]};
  bond?:(from:string,to:string)=>string;friendHearts?:(from:string,to:string)=>number;
  /** A present was just handed over. */
  reacted?:(id:string,item:string)=>void;/** Coins were just handed over to a resident. */ gaveMoney?:(id:string,amount:number)=>void;rename?:(id:string,name:string)=>void;select:(id:string,quiet?:boolean)=>void;release:()=>void;talk:(id:string)=>void;
  openMenu:()=>void;error:(e:unknown)=>void;
  /** Where the marked cells are on screen, to put the choices beside them. */
  areaBox?:()=>{x:number;y:number;w:number;h:number}|undefined;
  /** Something else (a dialogue, a menu) has the screen. */
  blocked:()=>boolean;
  /** Pause and settings; without it those screens are not offered. */
  menu?:MenuHost;
  /** Modo DEV panel host; shown only while Configurações has it on. */
  dev?:DevHost;
};
export type MarketView={name:string;currency?:string;coins:number;open:boolean;bestSellers?:{item:string;count:number}[];products:{item:string;price:number;cost?:number;use:string;capacity:number;stock:number;have:number;promo?:number;listPrice?:number}[]};
export type RecycleView={items:{item:string;gives:{item:string;count:number}[];money?:{currency:string;amount:number};have:number;waiting:number}[];now?:string;progress:number;full:boolean};
type BagSide='bag'|'inventory';
/** A choice for the marked spot. With a tool picture or a glyph it becomes a round button; the
 * label is then only its hint. Without either it stays a written button. */
export type OrderOption={label:string;run:()=>void;tool?:string;glyph?:'basket'|'pin'|'stop'|'hammer'|'water'|'remove-plant';count?:number;loop?:boolean;discovery?:boolean};
/** The recipe book a cooking station opens: known recipes, and "?" up to the number of places. */
export type CookBook={title?:string;verb?:string;slots:number;recipes:{id:string;label:string;icon:string;image?:string;needs:{name:string;icon:string;image?:string;have:number;count:number}[];run:(times:number)=>void;/** Tab of the book it sits in. */ section?:string;/** Whose favourite it is. */ loved?:string[]}[];
  sections?:{id:string;label:string;icon:string}[];
  /** Recipes of this station still to be found out. */ hidden?:number;
  /** Choosing the ingredients freely; without it the station only has its book. */
  pot?:{max:number;items:{id:string;name:string;icon:string;image?:string;have:number}[];
    mix:(items:string[])=>{/** Absent while the player has never made it. */ dish?:{name:string;icon:string;image?:string;count:number};needs:CookBook['recipes'][number]['needs'];run:(times:number)=>void}|undefined};
  /** The book as it stands after an order; with it the screen stays open while the resident has room for another task. */ next?:()=>CookBook};
type Seed={name:string;icon:string;image?:string;count:number;run:()=>void};
type Screen='jornada'|'room'|'house'|'keys'|'shelter'|'plant'|'cook'|'inventory'|'warehouse'|'people'|'person'|'bag'|'shop'|'pause'|'settings'|'rest'|'map'|'recycle'|'market'|'gathering'|'recipes';
const categories:[string,string][]=[['all',tx('hud.tudo')],['crop',tx('hud.colheitas')],['material',tx('hud.materiais')],['crafted',tx('hud.fabricados')],['seed',tx('hud.sementes')],['home',tx('hud.casa')]];
const SHORTCUTS=['people','map','shop','build','collection'];
function hudControls():Controls{
  const c=(id:string,...bindings:string[]):Control=>({id,name:id,bindings}),mine=playerPrefs().bindings;
  // Directions come before the shortcuts that share the d-pad, so opening a screen does not also move in it.
  return {clickToMove:false,actions:[
    c('up','pad:b12','key:ArrowUp'),c('down','pad:b13','key:ArrowDown'),
    c('left','pad:b14','key:ArrowLeft'),c('right','pad:b15','key:ArrowRight'),
    // The left stick steers menus; over the map it is the controller's cursor.
    c('stick-up','pad:a1-'),c('stick-down','pad:a1+'),c('stick-left','pad:a0-'),c('stick-right','pad:a0+'),
    ...KEY_ACTIONS.map(a=>c(a.id,bindingOf(mine,a.id,'pad'),bindingOf(mine,a.id,'key'),...(a.id==='back'?['mouse:2']:[])))
  ]};
}
/** The speech balloon; important talk gets a small red dot. */
const talkBadge=(p:HudPerson,size:number,cls='')=>span('gh-badge'+cls+(p.important?' important':''),icon('chat',size));
/** The causes of the mood, as little pictures beside it. */
const WHY:Record<string,[keyof typeof icons,string]>={cold:['snow',tx('hud.com_frio')],rain:['rain',tx('hud.chuva')],overwork:['hammer',tx('hud.trabalho_demais')],bed:['bed',tx('hud.sem_cama')],talent:['star',tx('hud.talento')],fire:['flame',tx('hud.fogueira')],lonely:['lonely',tx('hud.solidao')],sad:['broken-heart',tx('hud.triste')],heat:['sun',tx('hud.calor')],decor:['heart',tx('hud.casa_decorada')]};
const whyIcon=(p:HudPerson,size=22)=>{const hit=(p.condition?.why??[]).map(k=>WHY[k]).find(Boolean);if(!hit)return null;const n=span('gh-why',icon(hit[0],size));n.title=hit[1];return n;};
const mood=(p:HudPerson)=>{const m=p.condition?.mood??(p.needs.some(n=>n.value/n.max<.25)?.35:.6);return m>=.75?'great' as const:m>=.5?'happy' as const:m>=.3?'meh' as const:'sad' as const;};
const moodIcon=(p:HudPerson,size=24)=>{const m=mood(p),n=span('gh-mood',icon(m,size));n.title={great:tx('hud.humor_otimo'),happy:tx('hud.humor_bem'),meh:tx('hud.humor_mais_ou_menos'),sad:tx('hud.humor_mal')}[m];return n;};

export function mountHud(parent:HTMLElement,host:HudHost){
  const askRename=(id:string,current:string)=>{if(!host.rename)return;const next=prompt(tx('hud.nome_do_morador'),current);if(next!==null){host.rename(id,next);drawn='';render();}};
  const root=div('gh'),stage=div('gh-stage');root.append(stage);parent.append(root);
  const top=div('gh-top'),queue=div('gh-queue'),bars=div('gh-bars'),card=div('gh-card'),banner=div('gh-banner'),confirm=div('gh-confirm'),layer=div('gh-layer'),veil=div('gh-fade'),cue=div('gh-cue');
  cue.hidden=true;cue.setAttribute('role','status');cue.setAttribute('aria-live','polite');
  stage.append(top,queue,card,banner,confirm,bars,cue,layer,veil);
  let devPanel:ReturnType<typeof mountDevPanel>|undefined,devAt=0;
  const syncDev=()=>{
    const want=playerPrefs().devMode&&!!host.dev;
    if(want&&!devPanel)devPanel=mountDevPanel(stage,host.dev!);
    else if(!want&&devPanel){devPanel.dispose();devPanel=undefined;}
    else if(devPanel&&performance.now()-devAt>500){devAt=performance.now();devPanel.update();}
  };
  applyColors(root,host.colors);
  const people_=host.peopleLabel??tx('hud.personagens');
  const TRADE_ICON:Record<string,keyof typeof icons>={agricultura:'sprout',coleta:'basket',lenhador:'axe',mineracao:'pick',pesca:'fish',culinaria:'pot',construir:'hammer',caminhada:'boot'};
  const trades=host.skills.map(k=>[k.id,k.name,(k.icon&&k.icon in icons?k.icon:TRADE_ICON[k.id]??'sprout') as keyof typeof icons] as const);
  let screen:Screen|undefined,person='',tab='all',sheetTab='profile',friendPick='',filter='all',side:Side='warehouse',bagSide:BagSide='bag',marked:Counts={},picked='',ordering='',focusKey='',notice='',scale=1;
  let marcoPick=-1,marcoHistory=false,jornadaTab:'marcos'|'descobertas'|'colecoes'='marcos';
  /** An item held out, waiting for the player to click who gets it. */
  let giving='',giveAmount=1,gift=false,wrapNext=false;
  /** Presenting from a resident's sheet: who receives it, and the item awaiting the check. */
  let giftTo='',giftPick='';
  /** How many units the next sale moves in the shop; starts at 1 for each new choice. */
  let qty=1,qtyKey='';
  const units=(key:string,max:number)=>{if(key!==qtyKey){qtyKey=key;qty=1;}return qty=Math.max(1,Math.min(qty,max));};
  let repeat=0;
  const still=()=>{clearTimeout(repeat);repeat=0;};
  const stepper=(key:string,max:number)=>{
    if(max<2)return null;
    const n=units(key,max),go=(to:number)=>{const next=Math.max(1,Math.min(to,max));if(next===qty)return false;qty=next;drawn='';render();return true;};
    const step=(glyph:'minus'|'plus',name:string,by:number)=>{
      const b=button('gh-qtybtn',name,()=>{go(qty+by);},icon(glyph,18));b.dataset.key='qty:'+name;b.disabled=by<0?n<=1:n>=max;
      b.addEventListener('pointerdown',()=>{still();let wait=350;const tick=()=>{if(go(qty+by)){wait=Math.max(40,wait*.6);repeat=window.setTimeout(tick,wait);}};repeat=window.setTimeout(tick,wait);});
      return b;};
    const all=button('gh-qtybtn',tx('hud.tudo'),()=>{go(max);},tx('hud.tudo'));all.dataset.key='qty:Tudo';all.disabled=n>=max;
    return div('gh-qty',step('minus',tx('hud.menos_um'),-1),span('gh-qtyn',String(n)),step('plus',tx('hud.mais_um'),1),all);
  };
  /** Presenting is always this small round button with the parcel icon. */
  const giftButton=(onclick:()=>void,cls='')=>button('gh-giftbtn'+cls,tx('hud.presentear'),onclick,icon('gift',22));
  /** Coins and shells are monochrome line SVGs, in the same pattern as the
   *  HUD buttons — never coloured project art. Other currencies keep theirs. */
  const coinOf=(c:{id:string;name:string;icon:string;image?:string}|undefined)=>{const mark=span('gh-cur');
    if(c?.id==='shells')mark.append(icon('shell',22));
    else if(c?.id==='coins')mark.append(icon('coin',22));
    else if(c?.image){const img=el('img',{src:c.image,alt:c.name,draggable:false,className:'gh-cur-art'});
      img.onerror=()=>{mark.replaceChildren(iconNode(c.icon,{size:22}));};
      mark.append(img);}
    else if(c?.icon)mark.append(iconNode(c.icon,{size:22}));
    return mark;};
  /** A price shows the coin it is paid in. */
  const money=(value:number)=>{const s=span('gh-price');s.append(coinOf(host.economy.currencies[0]),String(value));return s;};
  /** Coins of their own, beside the resident: the picture says what it is. */
  const purseTag=(p:HudPerson)=>{if(p.purse===undefined)return null;const n=span('gh-why gh-purse',coinOf(host.economy.currencies[0]),String(p.purse));
    n.title=(p.purseProfile?p.purseProfile+' · ':'')+tf('hud.dinheiro_dele',{n:p.purse});return n;};
  const sellButton=(id:string,count:number,price:number)=>{
    const room=host.shopRoom?.(id),most=room?Math.min(count,room.left):count;
    if(most<1){const why=room?.last?tx('hud.e_a_ultima'):room?.daily===0?tx('hud.limite_de_hoje'):tx('hud.loja_sem_moedas_hoje'),b=button('gh-pill yellow gh-sellbtn',why,()=>{},...(room?.last?[icon('lock',18)]:[]),why);b.disabled=true;return b;}
    const n=units('item:'+id,most);
    return button('gh-pill yellow gh-sellbtn',tf('hud.vender_por',{preco:n*price}),()=>guard(()=>{host.sell('inventory',id,n);qtyKey='';}),'Vender ',money(n*price));
  };
  // Money counts up or down to its new value while a "+50" or "−50" goes to or from the counter.
  type Purse={shown:number;from:number;value:number;start:number;text?:Text;pill?:HTMLElement;float?:HTMLElement;delta:number};
  const purses=new Map<string,Purse>(),COUNT=700,TRAVEL=450;
  const purse=(id:string,value:number)=>{
    let p=purses.get(id);
    if(!p){p={shown:value,from:value,value,start:0,delta:0};purses.set(id,p);return p;}
    if(value===p.value)return p;
    const delta=value-p.value,now=performance.now();
    // Several sales in a row add up in one label.
    p.delta=p.float?.isConnected&&Math.sign(p.delta)===Math.sign(delta)?p.delta+delta:delta;
    p.from=p.shown;p.value=value;p.start=now+(delta>0?TRAVEL*.8:0);
    p.float?.remove();
    const float=span('gh-delta '+(delta>0?'up':'down'),(p.delta>0?'+':'−')+Math.abs(p.delta));
    float.onanimationend=()=>float.remove();p.float=float;
    host.money?.(id,delta);
    return p;
  };
  /** Where the player last pressed: coins earned leave from there. */
  let pressed={x:0,y:0};
  addEventListener('pointerdown',e=>{pressed={x:e.clientX,y:e.clientY};},true);
  const flyCoins=(pill:HTMLElement,delta:number)=>{
    const mark=pill.firstElementChild;if(delta<=0||!mark||!playerPrefs().motion||!pressed.x)return;
    const box=stage.getBoundingClientRect(),k=stage.offsetWidth/(box.width||1),to=mark.getBoundingClientRect();
    const x=(pressed.x-box.left)*k,y=(pressed.y-box.top)*k,dx=(to.left-box.left)*k-x,dy=(to.top-box.top)*k-y;
    for(let i=0;i<Math.min(8,2+Math.floor(delta/50));i++){
      const coin=span('gh-fly-coin',mark.cloneNode(true) as HTMLElement);coin.style.left=x+'px';coin.style.top=y+'px';stage.append(coin);
      const sx=(Math.random()-.5)*90,sy=-30-Math.random()*60;
      coin.animate([{translate:'0 0',opacity:0},{translate:`${sx}px ${sy}px`,opacity:1,offset:.3},{translate:`${dx}px ${dy}px`,opacity:1}],{duration:TRAVEL+i*45,easing:'ease-in',fill:'backwards'}).onfinish=()=>coin.remove();
      window.setTimeout(()=>coin.remove(),TRAVEL+i*45+200);
    }
  };
  const countMoney=()=>{
    const now=performance.now();
    for(const p of purses.values()){
      // The label hangs from the counter, which is rebuilt on every render.
      if(p.float&&p.pill&&!p.float.isConnected&&p.float.dataset.hung!=='1'){p.float.dataset.hung='1';stage.append(p.float);flyCoins(p.pill,p.delta);
        const at=p.pill.getBoundingClientRect(),box=stage.getBoundingClientRect(),k=stage.offsetWidth/(box.width||1);
        p.float.style.left=(at.left-box.left)*k+'px';p.float.style.top=(at.bottom-box.top)*k+4+'px';}
      if(p.shown===p.value||now<p.start)continue;
      const t=Math.min(1,(now-p.start)/COUNT);
      p.shown=t===1?p.value:Math.round(p.from+(p.value-p.from)*t);
      if(p.text)p.text.data=String(p.shown);
      p.pill?.classList.toggle('counting',t<1);
    }
  };
  /** Holds the item out: a gift goes wrapped. */
  const holdOut=(id:string,wrapped:boolean)=>{giving=id;gift=wrapped||wrapNext;wrapNext=false;giveAmount=qtyKey==='item:'+id?qty:1;qtyKey='';placing='';screen=undefined;ordering='';host.release();render();};
  let placing='',orderOptions:OrderOption[]=[],orderStatus='';
  /** Puts the held item away: right click, Esc, or the slot itself. */
  const clearHand=()=>{giving='';placing='';gift=false;giveAmount=1;};
  let restPick:(id:string)=>void=()=>{},restText={title:tx('hud.quem_vai_descansar'),verb:tx('hud.descansar')};
  /** The house whose yard is being decorated on the map. */
  let decorating='';
  const decor=div('gh-decor');decor.hidden=true;stage.append(decor);
  const endDecor=()=>{decorating='';openHouse();render();};
  const inHand=div('gh-hand');stage.append(inHand);
  /* The held item also sits fixed at the left, above the bottom-left buttons,
     with how many the player still has; clicking it puts the item away. */
  const handSlot=button('gh-hand-slot',tx('hud.item_na_mao'),()=>{clearHand();render();});handSlot.hidden=true;stage.append(handSlot);
  parent.addEventListener('pointermove',e=>{const box=stage.getBoundingClientRect();if(!box.width)return;
    const k=stage.offsetWidth/box.width;inHand.style.left=(e.clientX-box.left)*k+'px';inHand.style.top=(e.clientY-box.top)*k+'px';});
  let shop:Shop|undefined,shopTab='buy',chosen=0,leftShop:(()=>void)|undefined;
  const endShop=()=>{const done=leftShop;leftShop=undefined;shop=undefined;done?.();};
  /** The shop is opened by a running event, so it does not count as blocking itself. */
  const free=()=>screen==='shop'||!host.blocked();
  const item=(id:string)=>host.economy.items.find(i=>i.id===id)??{id,name:id,icon:'📦',category:'other' as const,price:undefined,image:undefined,placement:undefined,eat:undefined};
  const itemArt=(id:string,big=false)=>{const it=item(id);return it.image?el('img',{className:'gh-item-art'+(big?' big':''),src:it.image,alt:it.name}):iconNode(it.icon,{className:'gh-emoji'+(big?' big':''),label:it.name});};
  /** A token (emoji or semantic id) as project art / kit / emoji, in that order. */
  const glyph=(token:string,size?:number,variant?:'art'|'control')=>iconNode(token,{size,variant});
  /** Tab glyphs are controls: monochrome kit first, project art behind it. */
  const tabGlyph=(token:string)=>iconNode(token,{size:22,variant:'control'});
  let activeToolCue:ReturnType<typeof missingToolGuide>;
  const toolIds=new Set(host.economy.items.filter(i=>i.category==='tool').map(i=>i.id));
  const orderButton=(o:OrderOption)=>{
    const glow=o.discovery&&!activeToolCue&&playerPrefs().discoveryHints?' gh-discovery':'';
    if(!o.tool&&!o.glyph){const b=button('gh-pill yellow'+glow,o.label,()=>guard(o.run),o.label);b.disabled=host.paused();return b;}
    const hint=o.count?`${o.label} (${o.count})`:o.label;
    const b=button('gh-tool'+glow,hint,()=>guard(o.run),o.tool?itemArt(o.tool):icon(o.glyph!,28,o.glyph==='water'?'#2470a0':o.glyph==='remove-plant'?'#c0392b':'var(--gk-ink)'),
      ...(o.count?[span('gh-badge',String(o.count))]:[]),...(o.loop?[span('gh-badge loop',iconNode('↻',{size:16,label:tx('hud.repete')}))]:[]));
    b.removeAttribute('title');b.dataset.hint=hint;b.disabled=host.paused();return b;
  };
  /** The choices sit against what was marked: below it, or above when there is no room. */
  const placeTools=()=>{
    const box=!confirm.hidden&&ordering&&orderOptions.length?host.areaBox?.():undefined;
    confirm.classList.toggle('at',!!box);
    if(!box){confirm.style.left=confirm.style.top='';return;}
    const w=confirm.offsetWidth,h=confirm.offsetHeight,wide=stage.offsetWidth,tall=stage.offsetHeight;
    const below=(box.y+box.h)/scale+12,above=box.y/scale-h-12;
    confirm.style.left=Math.max(10,Math.min(wide-w-10,(box.x+box.w/2)/scale-w/2))+'px';
    confirm.style.top=Math.max(10,Math.min(tall-h-10,below+h<=tall-10?below:above))+'px';
  };
  /** A refused item for a full Inventory also shakes its button, when it is on screen. */
  const full=(e:unknown)=>{if(!/invent[aá]rio est[aá] cheio/i.test(e instanceof Error?e.message:String(e)))return;
    root.querySelector<HTMLElement>('[aria-label="Inventário"]')?.animate([0,-7,7,-6,6,-3,0].map(x=>({translate:x+'px 0',background:x?'#f6c6c0':''})),{duration:600});};
  const guard=(fn:()=>void)=>{let failed:unknown;try{notice='';fn();}catch(e){failed=e;notice=e instanceof Error?e.message:String(e);}render();if(failed)full(failed);};
  const builder=host.build?createBuildUi({root,host:host.build,people:()=>host.people(),anchor:id=>host.anchor(id),error:e=>host.error(e),scale:()=>scale,held:a=>input.isDown(a),discover:()=>{const h=host.discovery?.();return playerPrefs().discoveryHints&&h?.kind==='build'&&!h.site?h.building:undefined;},
    clear:()=>{if(screen)close();clearHand();ordering='';orderOptions=[];orderStatus='';host.release();render();}}):undefined;
  /** Inside a house or shelter: dark all round, nothing of the outside showing. */
  const indoors=(s:Screen|undefined)=>s==='house'||s==='room'||s==='shelter';
  let fading=false;
  /** Fade out, swap what is on screen under the black, fade back in. */
  const fadeSwap=(swap:()=>void)=>{if(fading)return;if(!playerPrefs().motion){swap();return;}fading=true;
    /* Controls stay dead for the whole fade: no ESC, no pause, no clicks. */
    const release=transitionLock.begin();veil.classList.add('on');
    window.setTimeout(()=>{try{swap();}finally{veil.classList.remove('on');
      window.setTimeout(()=>{fading=false;release();},360);}},360);};
  const gather=host.gatherings&&createGatheringUi(host.gatherings,()=>{drawn='';render();});
  const openNow=(next:Screen,id='')=>{if(next!=='inventory'){giftTo='';giftPick='';}if(next==='bag'||next==='inventory')host.milestones?.note?.('N03');if(next==='jornada'&&jornadaTab==='marcos')host.milestones?.note?.('N08');gather?.close();if(next==='pause')host.menu?.pause?.();if(next==='house')openHouse();decorating='';builder?.close();screen=next;person=id;tab='all';sheetTab='profile';friendPick='';filter='all';marked={};bagSide='bag';picked='';notice='';focusKey='';ordering='';clearHand();orderOptions=[];orderStatus='';host.interior?.(indoors(next));render();};
  const open=(next:Screen,id='')=>{if(indoors(next)&&!indoors(screen))fadeSwap(()=>openNow(next,id));else openNow(next,id);};
  /** The window leaving the screen slides away on its own, already out of reach. */
  const leaveWindow=()=>{const box=layer.querySelector<HTMLElement>(':scope>.gh-window');if(!box||!playerPrefs().motion||indoors(screen))return;
    const ghost=div('gh-ghost',box);ghost.inert=true;stage.append(ghost);window.setTimeout(()=>ghost.remove(),180);};
  /** The screen already on show: only a new one comes in with the slide. */
  let shown:Screen|undefined;
  /* The interior name ("Tenda de X", "Casa de X") shows once on entering, at
     the top, then fades away. Redraws keep the same clock, so it never
     restarts; reduced motion shows it plainly for the same few seconds. */
  let interiorName={key:'',at:0};
  const nameInterior=(box:HTMLElement,key:string)=>{
    if(interiorName.key!==key)interiorName={key,at:performance.now()};
    const title=box.querySelector<HTMLElement>('.gh-title');if(!title)return;
    const elapsed=performance.now()-interiorName.at;
    if(elapsed>=4500){title.classList.add('gh-name-done');return;}
    if(playerPrefs().motion)title.style.animationDelay=(-elapsed/1000)+'s';
    else window.setTimeout(()=>title.classList.add('gh-name-done'),4500-elapsed);
  };
  const closeNow=()=>{
    leaveWindow();if(screen)host.menuSound?.(false);
    // A window closed in the middle of a drag leaves nothing following the mouse.
    itemDrag?.ghost?.remove();itemDrag=undefined;markDropBox(undefined);
    gather?.close();giftTo='';giftPick='';const paused=screen==='pause';screen=undefined;notice='';host.interior?.(false);render();endShop();if(paused)host.menu?.resume();
  };
  const close=()=>{
    // Settings goes back to the pause menu; leaving the pause menu lets the game run again.
    if(screen==='settings'){open('pause');return;}
    // Leaving an interior fades back out to where the player was.
    if(indoors(screen)){fadeSwap(closeNow);return;}
    closeNow();
  };
  /* Time paused: looking, buying and entering houses stay free; giving a
     resident a new order waits until time runs again. */
  const order=(id:string)=>{if(host.paused())return;clearHand();host.select(id,true);screen=undefined;ordering=id;render();};
  /** Stopping choosing tasks goes back to nothing picked: no character card either. */
  const stopOrdering=()=>{ordering='';orderOptions=[];orderStatus='';taskPick=0;host.tasks?.show('',undefined);host.release();render();};
  const back=()=>{
    if(fading)return true;
    if(story){endStory();return true;}
    if(screen==='keys'){cancelRebind();open('settings');return true;}
    // Leaving the cooking screen also stops choosing tasks; what is queued stays.
    if(screen==='cook'){screen=undefined;notice='';stopOrdering();return true;}
    if(screen==='map'&&(mapView.marking||mapView.draft||mapView.editing)){mapView.marking=false;mapView.draft=undefined;mapView.draftName='';mapView.editing='';drawn='';render();return true;}
    if(screen){close();return true;}
    if(giving||placing){clearHand();render();return true;}
    if(decorating){endDecor();return true;}
    /* Right click / Esc while choosing tasks stops choosing and closes the
       card in one go, tasks already queued stay. It must not fall into the
       follow toggle first: picking a resident follows them now, so that
       branch swallowed every right click and the card never closed. */
    if(ordering){stopOrdering();return true;}
    if(host.selected()){host.release();render();return true;}
    return false;
  };
  const windowBox=(title:string,...body:(Node|null)[])=>kitWindow(title,close,notice,...body);
  /** A scene over everything; while it is up the game takes no clicks. */
  let story:HTMLElement|undefined;const stories:BottleScene[]=[];
  const endStory=()=>{story?.remove();story=undefined;const next=stories.shift();if(next)tell(next);};
  const tell=(scene:BottleScene)=>{if(story){stories.push(scene);return;}story=bottleScene(scene,endStory);stage.append(story);};
  let bookSection='';
  const bookWindow=()=>{
    const view=host.recipes!()!,shown=view.recipes.filter(r=>!bookSection||(bookSection==='loved'?r.loved.length:r.section===bookSection));
    const tab=(key:string,label:string,glyph:string)=>{const t=button('gh-pill gh-tab'+(bookSection===key?' on':''),label,()=>{bookSection=key;drawn='';render();},tabGlyph(glyph));t.dataset.key='book:'+key;return t;};
    return windowBox(tf('hud.livro_de_receitas',{conhecidas:view.recipes.filter(r=>r.known).length,total:view.recipes.length}),
      div('gh-tabs',tab('',tx('hud.todas'),'📖'),tab('loved',tx('hud.favoritas'),'❤️'),...view.sections.map(s=>tab(s.id,s.label,s.icon))),
      div('gh-book',...shown.map(r=>div('gh-book-entry'+(r.known?'':' unknown'),r.known?art(r):span('gh-potslot','?'),
        div('gh-book-text',span('gh-name',r.known?r.label:'???'),
          ...(r.known?[div('gh-book-needs',...r.needs.map(n=>{const x=span('',art(n),'×'+n.count);x.title=n.name;return x;}))]:[]),
          ...(r.loved.length?[span('gh-loved',glyph('❤️',16),' '+r.loved.join(', '))]:[]))))));
  };

  let collectionTab:CollectionTab='items',collectionGroup='all',collectionPick='';
  const collectionView=()=>{
    const all=host.collection!(),known=all.filter(e=>e.known).length;
    const groups=collectionTab==='items'?ITEM_GROUPS:collectionTab==='nature'?NATURE_GROUPS:[['all',tx('hud.todas')]] as [string,string][];
    const shown=all.filter(e=>e.tab===collectionTab&&(collectionGroup==='all'||e.group===collectionGroup));
    const picked=shown.find(e=>e.key===collectionPick)??shown.find(e=>e.known)??shown[0];
    const tab=(id:CollectionTab,label:string,glyph:string)=>{const t=button('gh-pill gh-tab'+(collectionTab===id?' on':''),label,
      ()=>{collectionTab=id;collectionGroup='all';collectionPick='';drawn='';render();},tabGlyph(glyph));t.dataset.key='collection:'+id;return t;};
    const filter=(id:string,label:string)=>{const t=button('gh-pill gh-tab small'+(collectionGroup===id?' on':''),label,
      ()=>{collectionGroup=id;collectionPick='';drawn='';render();},label);t.dataset.key='collection-group:'+id;return t;};
    const artOf=(e:CollectionEntry,big=false)=>span('gh-collection-art'+(big?' big':'')+(e.known?'':' unknown'),
      e.image?el('img',{src:e.image,alt:''}):iconNode(e.icon,{className:'gh-emoji'}),...(e.known?[]:[span('gh-collection-q','?')]));
    return div('gh-jornada-pane',
      div('gh-collection-progress',span('',`${known} de ${all.length} descobertos`),bar(all.length?known/all.length:0,10)),
      div('gh-tabs',tab('items',tx('hud.itens'),'🎒'),tab('recipes',tx('hud.receitas'),'📖'),tab('nature',tx('hud.natureza'),'🌿')),
      groups.length>1?div('gh-tabs',...groups.filter(([id])=>id==='all'||all.some(e=>e.tab===collectionTab&&e.group===id)).map(([id,label])=>filter(id,label))):null,
      div('gh-split gh-collection',
        div('gh-collection-grid',...shown.map(e=>{const b=button('gh-collection-cell'+(picked?.key===e.key?' picked':'')+(e.known?'':' unknown'),
          e.known?e.name:'???',()=>{collectionPick=e.key;drawn='';render();},artOf(e),span('gh-collection-num',collectionNumber(e.number)),...(e.isNew?[span('gh-new-dot')]:[]));b.dataset.key='collection-entry:'+e.key;return b;}),
          ...(shown.length?[]:[div('gh-line',tx('hud.nada_aqui_ainda'))])),
        div('gh-detail gh-collection-detail',...(picked?[artOf(picked,true),
          span('gh-name',picked.known?picked.name:'???'),span('gh-collection-type',tf('hud.colecao_numero',{n:collectionNumber(picked.number),tipo:picked.type})),
          div('gh-line small',picked.known?picked.description:tx('hud.ainda_nao_descoberto')),
          picked.known?div('gh-line small',tf('hud.descoberto_no_dia',{dia:picked.day??0,fonte:picked.source??''})):div('gh-line small',picked.hint??''),
          picked.isNew?span('gh-tag green',tx('hud.novo')):null,
          ...(picked.known&&picked.needs?.length?[div('gh-book-needs',...picked.needs.map(n=>{const x=span('',art(n),'×'+n.count);x.title=n.name;return x;}))]:[])]
          :[span('gh-line',tx('hud.nada_aqui_ainda'))]))));
  };
  const tabs=(list:[string,string][],current:string,set:(id:string)=>void)=>tabBar(list,current,id=>{set(id);render();});
  const cell=(from:Side,id:string,count:number,onclick:()=>void,cls:string,tag?:Node|string)=>{
    const b=button('gh-cell'+cls,`${item(id).name} × ${count}`,onclick,itemArt(id),span('gh-n',String(count)),...(tag?[span('gh-mark',tag)]:[]));
    b.dataset.key=from+':'+id;return b;
  };
  const entries=(from:Side)=>Object.entries(host.store()[from]).filter(([id])=>tab==='all'||item(id).category===tab);
  const grid=(from:Side,cells:HTMLElement[],gap:number)=>{
    // At least four rows, as drawn; more free spaces scroll.
    const free=Math.max(0,host.economy[from].slots-slotsUsed(host.store()[from])),empty=Math.min(free,Math.max(0,24-cells.length));
    return el('div',{className:'gh-grid',style:`gap:${gap}px`},...cells,...Array.from({length:empty},()=>span('gh-cell empty')));
  };
  const usage=(s:Side)=>`${slotsUsed(host.store()[s])}/${host.economy[s].slots}`;
  /** First click picks an item and shows what can be done with it; a second click takes it in hand. */
  const inventory=()=>{
    const recipient=giftTo?host.people().find(p=>p.id===giftTo):undefined;
    if(giftTo&&!recipient){giftTo='';giftPick='';}
    const list=entries('inventory');
    const coin=host.economy.currencies[0],coins=host.store().money[coin?.id??'']??0;
    const homeStock=host.houses?.stock()??{},homeItems=tab==='all'||tab==='home'?(host.houses?.catalog().items??[]).filter(i=>homeStock[i.id]>0):[];
    const homePick=homeItems.find(i=>'home:'+i.id===picked);
    const homeCells=homeItems.map(i=>{const b=button('gh-cell'+(picked==='home:'+i.id?' picked':''),`${i.name} × ${homeStock[i.id]}`,()=>{picked='home:'+i.id;render();},itemThumb(i.id,0,i.place==='rug'),span('gh-n',String(homeStock[i.id])));b.dataset.key='home:'+i.id;return b;});
    if(!list.some(([id])=>id===picked)&&!picked.startsWith('home:'))picked='';
    // Money goes as a present too: one tile, with the coins the player has.
    const moneyCell=recipient&&host.giveMoney&&coin?button('gh-cell'+(giftPick==='money'?' picked':''),tx('hud.dinheiro'),()=>{picked='';giftPick='money';render();},coinOf(coin),span('gh-n',String(coins))):null;
    const it=picked?item(picked):undefined,count=host.store().inventory[picked]??0,used=it?host.usedIn(it.id):[];
    const box=windowBox(recipient?`${t('janela.presentear')} ${recipient.name}`:t('janela.inventario'),
      tabs(categories,tab,id=>{tab=id;picked='';giftPick='';}),
      div('gh-split',
        div('gh-left',div('gh-between',span('',tx('hud.espacos')),span(slotsUsed(host.store().inventory)>=host.economy.inventory.slots?'gh-full':'',usage('inventory'))),bar(slotsUsed(host.store().inventory)/host.economy.inventory.slots),
          grid('inventory',[...(moneyCell?[moneyCell]:[]),...list.map(([id,n])=>cell('inventory',id,n,()=>{if(recipient){picked=id;giftPick=id;render();return;}if(picked===id){holdOut(id,false);return;}picked=id;render();},id===picked?' picked':'')),...(recipient?[]:homeCells)],10)),
        div('gh-detail',...(recipient&&it&&giftPick===it.id?[itemArt(it.id,true),span('gh-name',it.name),
          div('gh-line',tf('hud.presentear_com_isso',{nome:recipient.name})),
          div('gh-row2',button('gh-pill yellow gh-grow',tf('hud.presentear_com_item',{nome:recipient.name,item:it.name}),()=>{const to=recipient.id,held=it.id;guard(()=>{host.exchange!(to,'inventory',{[held]:1},true);host.reacted?.(to,held);giftTo='';giftPick='';open('person',to);});},icon('check',20),' Sim'),
            button('gh-pill gh-grow',tx('hud.cancelar'),()=>{giftPick='';render();},icon('close',20),' Cancelar'))]
          :recipient&&giftPick==='money'&&host.giveMoney?(()=>{
            if(!coin||coins<1)return [span('gh-coins-big',coinOf(coin)),span('gh-name',coin?.name??tx('hud.moedas')),div('gh-line',tx('hud.sem_moedas_para_dar'))];
            const n=units('money:'+recipient.id,coins);
            return [span('gh-coins-big',coinOf(coin)),span('gh-name',coin.name),div('gh-line',tf('hud.dar_quanto_a',{nome:recipient.name})),stepper('money:'+recipient.id,coins),
              div('gh-row2',button('gh-pill yellow gh-grow',tf('hud.dar',{n}),()=>{const to=recipient.id;guard(()=>{host.giveMoney!(to,n);host.gaveMoney?.(to,n);giftTo='';giftPick='';open('person',to);});},icon('check',20),' '+tf('hud.dar',{n})),
                button('gh-pill gh-grow',tx('hud.cancelar'),()=>{giftPick='';render();},icon('close',20),' Cancelar'))];
          })()
          :recipient?[span('gh-line',list.length?tx('hud.escolha_um_presente'):tx('hud.nada_aqui_ainda'))]
          :homePick?[itemThumb(homePick.id,0,homePick.place==='rug'),span('gh-name',homePick.name),div('gh-line',`${homeStock[homePick.id]} unidades`),
          div('gh-line small',homePick.place==='yard'?'Para usar: clique numa casa, Decorar fora.':'Para usar: clique numa casa, Entrar.')]:it?[itemArt(it.id,true),span('gh-name',it.name),
          div('gh-line',`${count} unidades`),
          stepper('item:'+it.id,count),
          div('gh-detail-actions',(()=>{const g=giftButton(()=>holdOut(it.id,true));if(!host.exchange)g.disabled=true;return g;})(),
            it.price?sellButton(it.id,count,it.price):off(button('gh-pill yellow gh-sellbtn',tx('hud.vender'),()=>{},tx('hud.vender')))),
          div('gh-item-desc',itemDescription(it)),
          activeToolCue?.item===it.id?button('gh-pill yellow gh-discovery',tx('hud.pegar_na_mao'),()=>holdOut(it.id,false),icon('bag',20),tx('hud.pegar_na_mao_2')):null,
          host.canPlace&&it.placement?button('gh-pill yellow',tx('hud.colocar_no_chao'),()=>{placing=it.id;giving=it.id;gift=false;giveAmount=1;screen=undefined;ordering='';host.release();render();},icon('sprout',20),tx('hud.colocar_no_chao')):null,
          used.length?div('gh-line small',tf('hud.usado_em',{lista:used.join(', ')})):null]:[span('gh-line',list.length?tx('hud.escolha_um_item'):tx('hud.nada_aqui_ainda'))]))),
      div('gh-center',button('gh-link',tx('hud.ir_ao_armazem'),()=>open('warehouse'),hint('Y',tx('hud.ir_ao_armazem')))));
    box.classList.add('gh-inventorywin');return box;
  };
  /* Arrastar um item de uma caixa para a outra (Armazém/Inventário, Mochila/Inventário).
     A mão só vira arrasto depois de andar: um clique torto continua marcando o item como sempre. */
  type ItemDrag={from:string;id:string;n:number;x:number;y:number;moved:boolean;el:HTMLElement;ghost?:HTMLElement;over?:string};
  let itemDrag:ItemDrag|undefined,swallowClick=false;
  const dropBoxes=()=>Array.from(root.querySelectorAll<HTMLElement>('.gh-box[data-box]')).map(n=>{
    const r=n.getBoundingClientRect();return {id:n.dataset.box!,left:r.left,top:r.top,right:r.right,bottom:r.bottom};
  });
  const markDropBox=(id:string|undefined)=>{for(const n of Array.from(root.querySelectorAll<HTMLElement>('.gh-box[data-box]')))n.classList.toggle('drop',n.dataset.box===id);};
  /** Torna a casa do item arrastável até a outra caixa; o clique continua fazendo o que fazia. */
  const draggable=<T extends HTMLElement>(tile:T,from:string,id:string,n:number):T=>{
    tile.classList.add('gh-drag');
    tile.addEventListener('pointerdown',e=>{
      if(e.button||(e.target as HTMLElement).closest('.gh-lock'))return;
      itemDrag={from,id,n,x:e.clientX,y:e.clientY,moved:false,el:tile};swallowClick=false;
    });
    return tile;
  };
  /** Solta o item na outra caixa: é a mesma transferência das setas, só que com a mão. */
  const dropItem=(d:ItemDrag)=>{
    const moves:Counts={[d.id]:d.n};
    if(screen==='warehouse')guard(()=>host.transfer(d.from as Side,moves));
    else if(screen==='bag'&&host.exchange)guard(()=>host.exchange!(person,d.from as BagSide,moves));
    else return;
    // O item mudou de caixa: a marca e a escolha dele não valem mais deste lado.
    delete marked[d.id];picked='';notice='';drawn='';render();
  };
  const mark=(from:Side,id:string)=>{
    if(side!==from){marked={};side=from;}
    if(marked[id])delete marked[id];else marked[id]=host.store()[from][id];
    picked=id;notice='';render();
  };
  const step=(delta:number)=>{
    if(screen==='bag'&&marked[picked]){marked[picked]=Math.max(1,Math.min(bagCounts(person)[bagSide][picked]??1,marked[picked]+delta));render();return;}
    if(screen!=='warehouse'||!marked[picked])return;
    marked[picked]=Math.max(1,Math.min(host.store()[side][picked]??1,marked[picked]+delta));render();
  };
  const move=(from:Side=side)=>guard(()=>{
    if(from!==side||!Object.keys(marked).length)throw Error('Marque pelo menos um item.');
    host.transfer(side,marked);marked={};
  });
  const markAll=()=>{marked=Object.fromEntries(entries(side));render();};
  const warehouse=()=>{
    const store=host.store();
    // Preview of how the slots will look after moving what is marked.
    let preview:Store|undefined;
    if(Object.keys(marked).length)try{preview=transfer(store,host.economy,side,marked);}catch(e){notice=(e as Error).message;}
    const column=(s:Side,emoji:string,title:string)=>{
      const after=preview&&slotsUsed(preview[s])>slotsUsed(store[s])?slotsUsed(preview[s]):0;
      const box=div('gh-box',div('gh-boxhead',iconNode(emoji,{className:'gh-emoji small'}),span('gh-boxtitle',title),span('gh-count',usage(s),after?span('gh-after',` → ${after}`):null)),
        bar(slotsUsed(store[s])/Math.max(1,host.economy[s].slots)),
        grid(s,entries(s).map(([id,n])=>{const on=side===s&&!!marked[id];
          // A mão leva o item para a outra caixa; um clique torto ainda só marca.
          return draggable(cell(s,id,n,()=>{if(swallowClick)return;mark(s,id);},(on?' on':'')+(on&&picked===id?' picked':''),on?span('',icon('check',12),String(marked[id])):''),s,id,dragged({marked,side,from:s,id,have:n}));}),6));
      box.dataset.box=s;return box;
    };
    const total=Object.values(marked).reduce((a,b)=>a+b,0);
    const arrow=(from:Side,name:'right'|'left')=>button('gh-arrow'+(side===from&&total?' on':''),from==='warehouse'?tx('hud.levar_para_o_inventario'):tx('hud.guardar_no_armazem'),()=>move(from),icon(name,22));
    const box=windowBox(t('janela.armazem'),
      tabs(categories,tab,id=>{tab=id;marked={};}),
      host.economy.warehouse.slots?null:div('gh-line',tx('hud.construa_um_bau_para_guardar_coisas')),
      div('gh-columns',column('warehouse','📦',t('janela.armazem')),div('gh-arrows',arrow('warehouse','right'),span('gh-total',total?String(total):''),arrow('inventory','left')),column('inventory','🎒',t('janela.inventario'))),
      amount(host.store()[side][picked]??0),
      div('gh-iconbar',iconBtn(tx('hud.marcar_tudo'),'check',markAll,entries(side).length>0),
        iconBtn(tx('hud.transferir'),'sync',()=>move(),total>0)));
    box.classList.add('gh-columns-win');return box;
  };
  const people=()=>{
    const all=host.people(),busy=(p:HudPerson)=>p.progress!==undefined&&p.progress>0;
    const list=all.filter(p=>filter==='all'||(filter==='busy')===busy(p)),paused=(p:HudPerson)=>!!p.pause?.on;
    const working=all.filter(p=>p.tasks?.length&&!paused(p)),waiting=all.filter(p=>p.tasks?.length&&paused(p));
    // One that cannot go on yet does not keep the others from it.
    const each=(who:HudPerson[],run:(id:string)=>void)=>guard(()=>{let failed:unknown;for(const p of who)try{run(p.id);}catch(e){failed=e;}if(failed)throw failed;});
    const allButton=(name:string,glyph:'pause'|'play',who:HudPerson[],run:(id:string)=>void)=>{const b=button('gh-square',name,()=>each(who,run),icon(glyph,22));b.disabled=!who.length||host.paused();return b;};
    const need=(emoji:string,name:string,value:number)=>{const n=span('gh-mini',iconNode(emoji,{size:18,label:name}),bar(value,7));n.title=name+' '+Math.round(value*100)+'%';n.classList.toggle('low',value<.25);return n;};
    return windowBox(`${people_} · ${all.length}`,
      tabs([['all',tx('hud.todos')],['busy',tx('hud.trabalhando')],['free',tx('hud.livres')]],filter,id=>{filter=id;}),
      host.tasks?div('gh-all',allButton(tx('hud.liberar_todos'),'pause',working,id=>host.tasks!.release(id)),allButton(tx('hud.todos_continuam_as_tarefas'),'play',waiting,id=>host.tasks!.pause(id,false))):null,
      div('gh-list',...list.map(p=>{
        const row=div('gh-row',face(p),span('gh-who',p.name,moodIcon(p,20),whyIcon(p,18),p.talks?talkBadge(p,14):null,p.gifted?span('gh-why',icon('gift',18)):null,p.request?span('gh-why gh-alert','!'):null,purseTag(p)),icon(busy(p)?'sprout':'moon',24,'var(--gk-good-dark)'),
          div('gh-doing',span('',p.activity),p.condition?div('gh-needs',need('🍞',tx('hud.fome'),p.condition.food),need('💤',tx('hud.energia'),p.condition.energy)):null),
          !host.tasks||!p.tasks?.length?null:paused(p)?off(button('gh-square on',tf('hud.continuar_tarefas_de',{nome:p.name}),()=>guard(()=>host.tasks!.pause(p.id,false)),icon('play',22)),host.paused()):off(button('gh-square',tf('hud.liberar',{nome:p.name}),()=>guard(()=>host.tasks!.release(p.id)),icon('pause',22)),host.paused()),
          button('gh-square',tx('hud.ver_no_mapa'),()=>{screen=undefined;host.select(p.id);render();},icon('pin',22)),
          off(button('gh-square',tx('hud.dar_ordem'),()=>order(p.id),icon('flag',22)),host.paused()));
        const sheetButton=row.firstElementChild as HTMLElement;sheetButton.setAttribute('role','button');sheetButton.tabIndex=0;sheetButton.onclick=()=>open('person',p.id);
        return row;})));
  };
  // The character's bag on the left, the player's inventory on the right, like the warehouse.
  const bagCounts=(who:string):Record<BagSide,Counts>=>({bag:Object.fromEntries((host.people().find(p=>p.id===who)?.bag??[]).map(i=>[i.id,i.count])),inventory:host.store().inventory});
  const bagMark=(from:BagSide,id:string)=>{
    if(bagSide!==from){marked={};bagSide=from;}
    if(marked[id])delete marked[id];else marked[id]=bagCounts(person)[from][id];
    picked=id;notice='';render();
  };
  const bagMove=(from:BagSide=bagSide)=>guard(()=>{
    if(from!==bagSide||!Object.keys(marked).length)throw Error('Marque pelo menos um item.');
    host.exchange!(person,from,marked);marked={};
  });
  const bagAll=()=>{marked={...bagCounts(person)[bagSide]};render();};
  /** Right click, or Y on a controller, over an item in a character's bag. */
  const toggleLock=(id:string)=>{const own=host.people().find(x=>x.id===person)?.bag?.find(i=>i.id===id);host.lock!(person,id,!own?.locked);drawn='';render();};
  const bag=()=>{
    const p=host.people().find(x=>x.id===person);if(!p)return people();
    const counts=bagCounts(person),slots={bag:p.bagSlots??9,inventory:host.economy.inventory.slots};
    const column=(s:BagSide,emoji:string,title:string,columns:number)=>{
      const mine=Object.entries(counts[s]).filter(([,n])=>n>0);
      const cells=mine.map(([id,n])=>{
        const on=bagSide===s&&!!marked[id],own=p.bag?.find(i=>i.id===id);
        const art=own?.image?el('img',{className:'gh-item-art',src:own.image,alt:own.name}):itemArt(id);
        const b=button('gh-cell'+(on?' on':'')+(on&&picked===id?' picked':''),`${own?.name??item(id).name} × ${n}`,()=>{if(swallowClick)return;bagMark(s,id);},art,span('gh-n',String(n)),...(own?.wear?[bar(1-own.wear,5)]:[]),...(on?[span('gh-mark',icon('check',12),String(marked[id]))]:[]),...(s==='bag'&&host.lock&&item(id).eat?[span('gh-lock'+(own?.locked?'':' off'),icon(own?.locked?'lock':'unlock',14),own?.locked&&own.locked<n?String(own.locked):'')]:[]));
        // The padlock on the item itself switches it; the rest of the cell selects for transfer.
        const toggle=(e:Event)=>{e.preventDefault();e.stopPropagation();toggleLock(id);};
        if(b.querySelector('.gh-lock')){b.querySelector<HTMLElement>('.gh-lock')!.addEventListener('click',toggle);b.addEventListener('contextmenu',toggle);}
        b.dataset.key=s+':'+id;return draggable(b,s,id,dragged({marked,side:bagSide,from:s,id,have:n}));
      });
      const empty=Math.max(0,Math.min(slots[s],s==='bag'?slots.bag:24)-cells.length);
      const box=div('gh-box gh-box-'+s,div('gh-boxhead',iconNode(emoji,{className:'gh-emoji small'}),span('gh-boxtitle',title),span('gh-count'+(mine.length>=slots[s]?' full':''),`${mine.length}/${slots[s]}`)),
        bar(mine.length/slots[s]),
        el('div',{className:'gh-grid',style:`gap:6px;grid-template-columns:repeat(${columns},56px);justify-content:center`},...cells,...Array.from({length:empty},()=>span('gh-cell empty'))));
      box.dataset.box=s;return box;
    };
    const total=Object.values(marked).reduce((a,b)=>a+b,0);
    const arrow=(from:BagSide,name:'right'|'left')=>button('gh-arrow'+(bagSide===from&&total?' on':''),from==='bag'?tx('hud.passar_para_o_meu_inventario'):tf('hud.entregar_para',{nome:p.name}),()=>bagMove(from),icon(name,22));
    const own=p.bag?.find(i=>i.id===picked),canLock=bagSide==='bag'&&!!marked[picked]&&!!item(picked).eat&&!!host.lock;
    const box=windowBox(tf('hud.mochila_de',{nome:p.name}),
      div('gh-columns',column('bag','🎒',p.name,3),div('gh-arrows',arrow('bag','right'),span('gh-total',total?String(total):''),arrow('inventory','left')),column('inventory','📦',tx('hud.meu_inventario'),6)),
      amount(counts[bagSide][picked]??0),
      div('gh-iconbar',
        iconBtn(own?.locked?tx('hud.destrancar'):tx('hud.trancar'),own?.locked?'unlock':'lock',()=>{host.lock!(person,picked,!own?.locked);drawn='';render();},canLock,!!own?.locked),
        iconBtn(tx('hud.marcar_tudo'),'check',bagAll,Object.keys(counts[bagSide]).length>0),
        iconBtn(tx('hud.transferir'),'sync',()=>bagMove(),total>0),
        iconBtn(tx('hud.comer'),'bread',()=>{try{host.eat!(person,picked);marked={};screen=undefined;host.release();render();}catch(e){notice=(e as Error).message;render();}},bagSide==='bag'&&!!marked[picked]&&!!item(picked).eat&&!!host.eat)));
    box.classList.add('gh-columns-win','gh-bagwin');return box;
  };
  // Opened by clicking a free bench with nobody picked; the most tired come first.
  const shelterView=()=>{const s=host.shelter?.(person);
    // Small in the middle of the dark, at a size the picture stays sharp at.
    // Whoever is really inside stands in the picture; leaving takes them out
    // on the next render, back to the world outside.
    const occupant=(o:NonNullable<NonNullable<typeof s>['occupants']>[number],i:number,all:number)=>{
      const left=`calc(50% + ${(i-(all-1)/2)*64}px)`,pick=()=>{host.select(o.id);drawn='';render();};
      // In proportion to the bed, and lying on it when asleep; awake, standing by the door side.
      if(o.sprite){const f=o.sprite.frame,h=o.asleep?72:88,w=Math.max(36,Math.round(h*f.w/f.h)),k=h/f.h;
        const b=button('gh-shelter-occupant'+(o.asleep?' asleep':''),o.name,pick,el('span',{className:'gh-occupant-art',style:`width:${w}px;height:${h}px;background-image:url(${o.sprite.image});background-size:${o.sprite.width*k}px ${o.sprite.height*k}px;background-position:${-f.x*k}px ${-f.y*k}px;transform:${o.sprite.flip?'scaleX(-1)':'none'}`}));b.style.left=left;return b;}
      const b=button('gh-shelter-occupant'+(o.asleep?' asleep':''),o.name,pick,o.portrait?el('img',{src:o.portrait,alt:o.name,className:'gh-occupant-art portrait'}):span('',o.name));b.style.left=left;return b;
    };
    const box=windowBox(s?(s.owner?tf('hud.abrigo_de',{nome:s.name,dono:s.owner}):s.name):tx('hud.abrigo'),div('gh-col gh-shelter',...(s?[div('gh-shelter-stage',el('img',{src:s.inside,alt:tf('hud.interior_de',{nome:s.name}),className:'gh-shelter-pic'}),
        ...(s.occupants??[]).map((o,i,all)=>occupant(o,i,all.length)))]:[])));
    box.classList.add('gh-interior','gh-interiorwin','gh-shelterwin');return box;};
  const rest=()=>windowBox(restText.title,
    div('gh-list',...[...host.people()].sort((a,b)=>(a.condition?.energy??1)-(b.condition?.energy??1)).map(p=>
      div('gh-row',face(p),span('gh-who',p.name,moodIcon(p,20),whyIcon(p,18)),div('gh-doing',span('',p.activity),bar(p.condition?.energy??1,8)),
        off(button('gh-pill yellow',tf('hud.mandar',{nome:p.name}),()=>{close();guard(()=>restPick(p.id));},restText.verb),host.paused())))));
  const hearts=(n:number)=>span('gh-hearts',...Array.from({length:5},(_,i)=>span(i<n?'full':'',icon('heart',16))));
  const asking=(p:HudPerson)=>{const r=p.request;if(!r||!host.request)return[];
    const side=(id:string|undefined,count:number|undefined,label:string,have?:number)=>{const n=div('gh-ask-side',id?itemArt(id,true):iconNode('🪙',{className:'gh-emoji big',label:tx('hud.moedas')}),span('gh-ask-n',String(count??1)),have!==undefined?span('gh-ask-have'+(have>=(count??1)?' ok':''),`${have}/${count??1}`):null);n.title=label;return n;};
    return [div('gh-ask',side(r.item,r.count,r.text,r.have),icon('right',30,'#3fa85a'),side(r.prize,r.prizeCount??r.money,r.reward)),
    div('gh-row2',(b=>r.ready?b:off(b))(button('gh-pill yellow gh-grow',tx('hud.entregar'),()=>guard(()=>host.request!(p.id,true)),tx('hud.entregar'))),button('gh-pill gh-grow',tx('hud.recusar'),()=>guard(()=>host.request!(p.id,false)),tx('hud.recusar')))];};
  /** The day as a strip: dark is sleep, no words. */
  const nightStrip=(n:NonNullable<HudPerson['night']>)=>{
    const at=(h:number)=>(h%24)/24*100+'%';
    const band=(from:number,to:number,cls:string):HTMLElement[]=>{if(from===to)return [];if(to<from)return [...band(from,24,cls),...band(0,to,cls)];
      const b=el('i',{className:cls});b.style.left=from/24*100+'%';b.style.width=(to-from)/24*100+'%';return [b];};
    const mark=(h:number,draw:'sun'|'moon',color:string)=>{const m=span('mark',icon(draw,15,color));m.style.left=at(h);return m;};
    const now=span('now','');now.style.left=at(n.now);
    const hhmm=(h:number)=>Math.floor(h)+'h'+(h%1?'30':'');
    const strip=div('gh-night',...band(n.sleep,n.wake,''),...(n.late?band(n.sleep,(n.sleep+n.late)%24,'late'):[]),mark(n.wake,'sun','#e08a00'),mark(n.sleep,'moon','#5b6ee1'),now);
    strip.title=tf('hud.acorda_dorme',{acorda:hhmm(n.wake),dorme:hhmm(n.sleep)});return strip;
  };
  const sheet=()=>{
    const all=host.people(),p=all.find(x=>x.id===person);if(!p)return people();
    const about=host.profile?.(p.id);
    const likes=()=>{
      const found=about?.tastes??[],mark={favorite:()=>iconNode('★',{variant:'control',size:14}),liked:()=>iconNode('♥',{variant:'control',size:14}),disliked:()=>iconNode('✕',{variant:'control',size:14}),neutral:()=>'–'};
      return Array.from({length:Math.max(4,found.length)},(_,i)=>{const t=found[i];if(!t)return span('gh-like','?');
        const known=item(t.item),slot=span('gh-like',known.image?el('img',{src:known.image,alt:known.name}):iconNode(known.icon??'?',{label:known.name}),span('gh-taste '+t.taste,mark[t.taste]()));
        slot.title=`${known.name}: ${{favorite:'favorito',liked:'gosta',disliked:'não gosta',neutral:'tanto faz'}[t.taste]}`;return slot;});
    };
    const learnt=host.training?.(p.id);
    const giftWide=(who:HudPerson)=>{const b=button('gh-pill yellow gh-icon-btn',tf('hud.presentear_nome',{nome:who.name}),()=>{giftTo=who.id;giftPick='';open('inventory');},icon('gift',20));
      return host.exchange&&!who.gifted?b:off(b);};
    const bio=(who:HudPerson,text?:string)=>text?el('details',{className:'gh-bio'},el('summary',{},tf('hud.sobre_nome',{nome:who.name})),el('p',{className:'gh-about'},text)):null;
    const hhmm=(h:number)=>String(Math.floor(h)%24).padStart(2,'0')+':'+(h%1?'30':'00');
    const profile=()=>div('gh-two gh-profile-layout',
      learnt?trainingColumn(p.id,learnt,pour,host.chooseAbility,()=>{drawn='';render();},Object.fromEntries(trades.map(([id,,draw])=>[id,draw]))):div('gh-block gh-training',div('gh-between',span('gh-sub',tx('hud.habilidades')),span('gh-tag',iconNode('★',{variant:'control',size:16,label:'Pontos: 0'}),'0')),div('gh-skills',...trades.map(([id,label,draw])=>{
        const skill=p.skills.find(s=>s.id===id);
        const cell=div('gh-skill'+(skill?.level?' star':''),div('gh-skill-title',icon(draw,20,'var(--gk-good-dark)'),span('',label),skill?.level?iconNode('★',{variant:'control',size:14,label:label+tx('hud.com_nivel')}):null),bar(((skill?.xp??0)%5)/5,8));
        cell.title=tf('hud.nivel',{nome:label,nivel:skill?.level??0});return cell;}))),
      div('gh-stack',
        div('gh-block',div('gh-between',span('gh-sub',tx('hud.gostos')),giftWide(p)),div('gh-likes',...likes()),
          ...(p.gifted?[div('gh-line small',tx('hud.ja_ganhou_presente_hoje'))]:[]),...asking(p)),
        div('gh-block',div('gh-sub',tx('hud.personalidade')),div('gh-likes',...(about?.traits??['?']).map(t=>span('gh-tag',t)),...(about?.ways??[]).map(t=>span('gh-tag',t))),
          ...(p.night?[div('gh-between gh-sleep-row',span('gh-line',icon('moon',18,'#5b6ee1'),tx('hud.sono')),el('strong',{},`${hhmm(p.night.sleep)} – ${hhmm(p.night.wake)}`)),nightStrip(p.night)]:[]),
          bio(p,about?.about))));
    const friends=()=>{
      const others=all.filter(x=>x.id!==p.id);
      if(!others.some(x=>x.id===friendPick))friendPick=others[0]?.id??'';
      const x=others.find(y=>y.id===friendPick),xAbout=x?host.profile?.(x.id):undefined;
      const label=x?host.bond?.(p.id,x.id)??tx('hud.conhecido'):'',n=x?host.friendHearts?.(p.id,x.id)??0:0;
      const list=div('gh-block gh-rel-list',div('gh-between',span('gh-sub',people_),span('gh-tag',String(others.length))),
        div('gh-list friends',...others.map(y=>{
          // Points stay internal: the player sees the label and the hearts only.
          const yLabel=host.bond?.(p.id,y.id)??tx('hud.conhecido'),yN=host.friendHearts?.(p.id,y.id)??0;
          const row=button('gh-resident'+(y.id===friendPick?' on':''),tf('hud.relacao',{nome:y.name,rotulo:yLabel,n:yN}),()=>{friendPick=y.id;drawn='';render();},
            face(y,38),span('gh-resident-name gh-grow',y.name),hearts(yN));
          row.dataset.key='friend:'+y.id;row.setAttribute('aria-pressed',String(y.id===friendPick));return row;})));
      const detail=x?div('gh-block gh-rel-detail',
        div('gh-rel-hero',face(x,65),div('gh-grow',span('gh-name',x.name),span('gh-tag green',label),span('gh-rel-hearts',hearts(n))),
          div('gh-rel-actions',
            button('gh-pill yellow gh-icon-btn',tf('hud.ver_no_mapa_nome',{nome:x.name}),()=>{mapView.kind='resident';mapView.filters.add('resident');mapView.pick=x.id;screen='map';drawn='';render();},icon('pin',20)),
            giftWide(x))),
        div('gh-likes',...(xAbout?.traits??['?']).map(t=>span('gh-tag',t)),...(xAbout?.ways??[]).map(t=>span('gh-tag',t))),
        bio(x,xAbout?.about)):div('gh-block gh-rel-detail',div('gh-line',tx('hud.nenhum_outro_morador_ainda')));
      return div('gh-rel-layout',list,detail);
    };
    /* No inventory tab here: the bag window already shows the resident's
       squares, and this one duplicated the player's inventory instead. */
    const box=windowBox('',
      tabs([['profile',tx('hud.perfil')],['friends',tx('hud.relacionamentos')]],sheetTab==='friends'?'friends':'profile',id=>{sheetTab=id;}),
      sheetTab==='friends'?friends():profile());
    box.classList.add('gh-sheet');
    box.querySelectorAll('.gh-tab').forEach((b,i)=>b.prepend(icon(i?'people':'user',20)));
    const moodLabel={great:tx('hud.otimo_humor'),happy:tx('hud.bom_humor'),meh:tx('hud.humor_mais_ou_menos'),sad:tx('hud.humor_mal')}[mood(p)];
    const portrait=face(p,64);portrait.classList.add('gh-sheet-face');
    box.querySelector('.gh-title')!.replaceChildren(portrait,div('gh-id',
      div('gh-nameline',p.name,host.rename?button('gh-rename',tx('hud.renomear'),()=>askRename(p.id,p.name),icon('pencil',18)):null),
      div('gh-id-tags',span('gh-tag green',icon('sprout',17,'var(--gk-good-dark)'),p.activity),span('gh-tag',moodIcon(p,19),moodLabel),whyIcon(p,19),
        span('gh-tag',coinOf(host.economy.currencies[0]),String(p.purse??0),p.purseProfile?span('gh-muted',' · '+p.purseProfile):null)),
      div('gh-line small',tx('hud.confianca'),hearts(Math.round((p.condition?.trust??0)*5)))));
    return box;
  };
  /** The story milestones, after the mockup: summary with progress and the
   *  notification bell, selectable list on the left, detail on the right. */
  /** The core masks secret milestones; request only art for a revealed one. */
  const marcoArt=(s:{icon?:string;image?:string;secret?:boolean},cls:string)=>{
    const token=s.icon??'🏁',node=span(cls,s.secret?'?':iconNode(token));
    if(!s.secret&&s.image){
      const img=el('img',{src:mediaUrl(s.image),alt:'',decoding:'async'});
      img.addEventListener('error',()=>node.replaceChildren(iconNode(token)),{once:true});
      node.replaceChildren(img);
    }
    return node;
  };
  const marcosView=()=>{
    const m=host.milestones!,view=m.view()!,hint=m.hint?.();
    const total=view.list.length;
    if(marcoPick<0||marcoPick>=total)marcoPick=Math.min(view.reached,Math.max(0,total-1));
    const pick=view.list[marcoPick];
    const stateOf=(s:typeof pick,i:number)=>s.secret?tx('hud.por_descobrir'):s.done?tx('hud.alcancado'):s.soon?tx('hud.em_breve'):i===view.reached?tx('hud.proximo'):tx('hud.futuro');
    const when=(s:typeof pick)=>s.done||s.soon?'':s.day>view.day?`a partir do dia ${s.day}`:'';
    const goalRow=(g:typeof pick.goals[number])=>{
      const done=g.have>=g.count;
      return div('gh-marco-goal'+(done?' done':''),
        span('gh-marco-check',done?icon('check',18):icon('lock',16)),
        g.icon?iconNode(g.icon,{className:'gh-emoji'}):null,
        span('gh-marco-goal-label',g.label),
        span('gh-count',`${g.have}/${g.count}`),
        bar(g.count?g.have/g.count:0));
    };
    const required=pick.goals.filter(g=>g.required),optional=pick.goals.filter(g=>!g.required);
    const optionalDone=optional.filter(g=>g.have>=g.count).length;
    const detail=div('gh-marco-detail',
      div('gh-marco-hero',
        marcoArt(pick,'gh-marco-hero-art'),
        div('gh-marco-hero-copy',span('gh-marco-name',pick.name),
          span('gh-tag '+(pick.done?'green':''),stateOf(pick,marcoPick)+(when(pick)?' · '+when(pick):'')))),
      hint?div('gh-box',div('gh-boxhead',iconNode(hint.icon,{className:'gh-emoji'}),span('gh-boxtitle',hint.text))):null,
      required.length?div('gh-marco-section',span('gh-marco-section-title',tx('hud.obrigatorio')),...required.map(goalRow)):null,
      optional.length?div('gh-marco-section',
        div('gh-between',span('gh-marco-section-title',pick.choose!==undefined?tf('hud.escolha_o_que_conta',{n:pick.choose}):tx('hud.tambem_conta')),
          span('gh-count',`${optionalDone}/${pick.choose??optional.length}`)),
        ...optional.map(goalRow)):null,
      pick.unlocks.length?div('gh-marco-section',
        span('gh-marco-section-title',pick.done?tx('hud.liberado'):tx('hud.desbloqueia')),
        div('gh-marco-chips',...pick.unlocks.flatMap(u=>u.items.map(item=>span('gh-marco-chip',item)))),
        ...pick.unlocks.map(u=>div('gh-line small',`${u.label}: ${u.items.join(', ')}`))):null);
    const history=m.history?.()??[];
    const bell=button('gh-iconbtn gh-marco-bell'+(marcoHistory?' picked':''),tx('hud.historico_de_avisos'),
      ()=>{marcoHistory=!marcoHistory;drawn='';render();},icon('bell',24));
    const box=div('gh-jornada-pane',
      div('gh-marco-summary',
        span('gh-line',tf('hud.dia_da_ilha',{n:view.day})),
        bar(total?view.reached/total:0),
        span('gh-count',`${view.reached}/${total}`),
        bell),
      marcoHistory?div('gh-marco-history',
        ...(history.length?history.map(n=>div('gh-marco-history-row',
          n.image?el('img',{className:'gh-marco-history-art',src:n.image,alt:''})
            :span('gh-marco-history-art',iconNode(n.icon??'🔔')),
          div('gh-marco-history-copy',span('',n.title),n.detail?span('gh-muted',n.detail):null)))
          :[div('gh-line small',tx('hud.nenhum_aviso_ainda'))])):null,
      div('gh-marco-split',
        div('gh-marco-list',...view.list.map((s,i)=>{
          const b=button('gh-marco-row'+(i===marcoPick?' picked':'')+(s.done?' done':''),
            `${i+1}. ${s.name}`,()=>{marcoPick=i;drawn='';render();},
            marcoArt(s,'gh-marco-row-art'),
            div('gh-marco-row-copy',span('',s.name),span('gh-muted',stateOf(s,i)+(when(s)?' · '+when(s):''))),
            ...(s.done?[icon('check',20)]:[]));
          b.dataset.key='marco:'+i;return b;
        })),
        detail));
    return box;
  };
  const jornadaView=()=>{
    const journey=host.milestones?.journey?.();
    const newCollection=journey?.collection.newCount??0;
    const tab=(id:typeof jornadaTab,label:string,glyph:string,dot=false)=>{
      const t=button('gh-pill gh-tab'+(jornadaTab===id?' on':''),label,()=>{
        jornadaTab=id;drawn='';
        if(id==='marcos')host.milestones?.note?.('N08');
        if(id==='colecoes'||id==='descobertas')host.milestones?.seenCollection?.();
        render();},tabGlyph(glyph),...(dot?[span('gh-new-dot')]:[]));
      t.dataset.key='jornada:'+id;return t;};
    const discoveries=div('gh-jornada-pane gh-discovery-list',
      ...(journey?.timeline.length?journey.timeline.map(d=>div('gh-discovery-row',
        d.tab==='milestones'?marcoArt(d,'gh-marco-history-art'):d.image?el('img',{className:'gh-marco-history-art',src:d.image,alt:''}):span('gh-marco-history-art',iconNode(d.icon)),
        div('gh-marco-history-copy',span('',d.name),span('gh-muted',tf('hud.dia_fonte',{n:d.day,fonte:d.source?' · '+d.source:''}))),
        ...(d.tab==='achievements'?[span('gh-tag',tx('hud.conquista'))]:d.tab==='discoveries'?[span('gh-tag',tx('hud.descoberta'))]:[]),
        ...(d.isNew?[span('gh-tag green',tx('hud.novo'))]:[])))
        :[div('gh-line small',tx('hud.nada_descoberto_ainda'))]));
    const box=windowBox(t('janela.jornada'),
      div('gh-tabs',tab('marcos',tx('hud.marcos'),'🏁',!!host.milestones?.view()?.news),
        tab('descobertas',tx('hud.descobertas'),'🔭',newCollection>0),
        tab('colecoes',tx('hud.colecoes'),'📖',newCollection>0)),
      jornadaTab==='marcos'&&host.milestones?marcosView()
        :jornadaTab==='descobertas'?discoveries
        :host.collection?collectionView():div('gh-line',tx('hud.nada_aqui_ainda')));
    box.classList.add('gh-marcoswin','gh-jornadawin');return box;
  };
  const shopView=()=>{
    const store=host.store(),deal=host.shopNow?.(shop!)??shop!,currency=host.economy.currencies.find(c=>c.id===deal.currency)!;
    // Selling pays the first currency, so only shops that deal in it buy from the player.
    const buysToo=host.economy.currencies[0].id===deal.currency;
    if(!buysToo)shopTab='buy';
    const shelf=host.shelf?.offers()??[];
    const tabList:[string,string][]=[['buy',tx('hud.comprar')],['sell',tx('hud.vender')],...(host.houses?[['home',tx('hud.casa')] as [string,string]]:[]),...(shelf.length?[['shells',tx('hud.conchas')] as [string,string]]:[])];
    if(shopTab==='shells'&&shelf.length){
      const rare=host.economy.currencies.find(c=>c.id===host.economy.shop?.shelf?.currency)??currency,have=store.money[rare.id]??0;
      chosen=Math.max(0,Math.min(chosen,shelf.length-1));const pick=shelf[chosen],pay=button('gh-pill yellow',tx('hud.comprar'),()=>guard(()=>host.shelf!.buy(pick.id)));
      const art=(o:ShelfOffer)=>o.item?itemThumb(o.item,0,host.houses?.catalog().items.find(i=>i.id===o.item)?.place==='rug'):o.gives&&item(o.gives).image?el('img',{className:'gh-item-art',src:item(o.gives).image!,alt:''}):iconNode(o.icon??'🎒',{className:'gh-emoji'});
      return windowBox(deal.title,tabs(tabList,shopTab,id=>{shopTab=id;chosen=0;notice='';}),
        div('gh-split',
          div('gh-left',div('gh-between',span('',rare.name),span('gh-price',coinOf(rare),String(have))),
            el('div',{className:'gh-grid',style:'gap:10px'},...shelf.map((o,n)=>{const b=button('gh-cell'+(n===chosen?' picked':''),`${o.name}${o.markText?' ('+o.markText+')':''} — ${o.price}`,()=>{chosen=n;notice='';render();},art(o),span('gh-n',...(o.mark?[iconNode(o.mark,{size:13,label:o.markText})]:[]),String(o.price)));b.dataset.key='shelf:'+o.id;return b;}))),
          div('gh-detail',art(pick),span('gh-name',pick.name),...(pick.mark?[div('gh-line small',iconNode(pick.mark,{size:15,label:pick.markText}),pick.markText??'')]:[]),div('gh-line small',pick.detail),div('gh-line',coinOf(rare),`${pick.price} ${rare.name}`),
            pick.off||have<pick.price?off(pay):pay,pick.off?div('gh-line small',pick.off):have<pick.price?div('gh-line small',rare.name+' insuficientes'):null)));
    }
    if(shopTab==='shells')shopTab='buy';
    if(shopTab==='home'&&host.houses){
      const houses=host.houses,forSale=(houses.forSale?houses.forSale():houses.catalog().items).filter(i=>!i.locked&&(!i.needsArt||hasArt(i.id)));
      if(!forSale.length)return windowBox(deal.title,tabs(tabList,shopTab,id=>{shopTab=id;chosen=0;notice='';}),div('gh-line','Nada da Casa à venda hoje: volte noutro dia.'));
      const pick=forSale[Math.max(0,Math.min(chosen,forSale.length-1))],have=houses.stock()[pick.id]??0;
      const paidIn=host.economy.currencies.find(c=>c.id===pick.currency)??currency,coins=store.money[paidIn.id]??0;
      const pay=button('gh-pill yellow',tx('hud.comprar'),()=>guard(()=>houses.buy(pick.id)));
      return windowBox(deal.title,
        tabs(tabList,shopTab,id=>{shopTab=id;chosen=0;notice='';}),
        div('gh-split',
          div('gh-left',div('gh-between',span('',paidIn.name),span('gh-price',coinOf(paidIn),String(coins))),
            el('div',{className:'gh-grid',style:'gap:10px;overflow-y:auto'},...forSale.map((i,n)=>{const b=button('gh-cell'+(i===pick?' picked':''),`${i.name} — ${i.price}`,()=>{chosen=n;notice='';render();},itemThumb(i.id,0,i.place==='rug'),span('gh-n',...(i.currency?[coinOf(host.economy.currencies.find(c=>c.id===i.currency))]:[]),String(i.price)));b.dataset.key='home:'+i.id;return b;}))),
          div('gh-detail',itemThumb(pick.id,0,pick.place==='rug'),span('gh-name',pick.name),div('gh-line',coinOf(paidIn),`${pick.price} ${paidIn.name}`),coins<pick.price?off(pay):pay,
            div('gh-line small',coins<pick.price?(pick.currency?paidIn.name+' insuficientes':tx('hud.dinheiro_insuficiente')):tf('hud.voce_tem_no_inventario',{n:have})))));
    }
    const money=store.money[deal.currency]??0,selling=shopTab==='sell';
    const mine=Object.entries(store.inventory).filter(([id])=>item(id).price);
    const total=selling?mine.length:deal.offers.length;chosen=Math.max(0,Math.min(chosen,total-1));
    const cells=selling?mine.map(([id,n],i)=>cell('inventory',id,n,()=>{chosen=i;notice='';render();},i===chosen?' picked':''))
      :deal.offers.map((o,i)=>{const b=button('gh-cell'+(i===chosen?' picked':''),`${o.name}${o.markText?' ('+o.markText+')':''} — ${o.price}`,()=>{chosen=i;notice='';render();},itemArt(o.item),span('gh-n',...(o.mark?[iconNode(o.mark,{size:13,label:o.markText})]:[]),String(o.price)));b.dataset.key='offer:'+i;return b;});
    const detail=():Node[]=>{
      if(!total)return [span('gh-line',tx('hud.nada_para_vender'))];
      if(selling){
        const [id,n]=mine[chosen],it=item(id);
        const room=host.shopRoom?.(id),most=room?Math.min(n,room.left):n;
        const notes=[room?.last?tx('hud.a_ultima_nao_se_vende'):'',room?.daily!==undefined?tf('hud.loja_compra_hoje',{n:room.daily}):'',room?.till!==undefined?tf('hud.caixa_da_loja',{n:room.till}):''].filter(Boolean);
        return [itemArt(it.id,true),span('gh-name',it.name),div('gh-item-desc',itemDescription(it)),div('gh-line',`${n} unidades · `,coinOf(currency),String(it.price)),
          div('gh-sell',most>0?stepper('item:'+id,most):null,sellButton(id,n,it.price!)),...notes.map(t=>div('gh-line small',t))];
      }
      const offer=deal.offers[chosen],it=item(offer.item),fits=(s:Side)=>(store[s][offer.item]??0)>0||slotsUsed(store[s])<host.economy[s].slots;
      const to:Side=fits('inventory')?'inventory':'warehouse';
      const pay=button('gh-pill yellow',to==='inventory'?tx('hud.comprar'):tx('hud.comprar_para_o_armazem'),()=>guard(()=>host.buy(deal.currency,offer,to)));
      return [itemArt(it.id,true),span('gh-name',offer.name+(offer.count>1?' ×'+offer.count:'')),
        ...(offer.mark?[div('gh-line small',iconNode(offer.mark,{size:15,label:offer.markText}),offer.markText??'')]:[]),
        div('gh-item-desc',itemDescription(it)),
        div('gh-line',coinOf(currency),`${offer.price} ${currency.name}`),
        money<offer.price||!fits(to)?off(pay):pay,
        div('gh-line small',money<offer.price?tx('hud.dinheiro_insuficiente'):tf('hud.voce_tem_no_inventario',{n:store.inventory[offer.item]??0}))];
    };
    return windowBox(deal.title,
      buysToo?tabs(tabList,shopTab,id=>{shopTab=id;chosen=0;notice='';}):null,
      div('gh-split',
        div('gh-left',div('gh-between',span('',currency.name),span('gh-price',coinOf(currency),String(money))),
          el('div',{className:'gh-grid',style:'gap:10px'},...cells,...Array.from({length:Math.max(0,24-cells.length)},()=>span('gh-cell empty')))),
        div('gh-detail',...detail())));
  };
  let seenBuild=new Set<string>(),seenShop=new Set<string>(),initialNews=false;
  const seeNews=(kind:'build'|'shop')=>{const n=host.novelties?.();if(n){if(kind==='build')seenBuild=new Set(n.build);else seenShop=new Set(n.shop);}};
  const roundButton=(name:keyof typeof icons,label:string,onclick:(()=>void)|undefined,badge='',extra='')=>{
    const b=button('gh-round'+(badge?' wide':'')+(extra?' '+extra:''),label,onclick??(()=>{}),icon(name,name==='people'?24:30),...(badge?[badge]:[]),span('gh-round-tip',label.replace(/ \([A-Z]\)$/,'')));
    b.dataset.action=name;b.removeAttribute('title');
    const out=onclick?b:off(b);out.removeAttribute('title');return out;
  };
  let book:CookBook|undefined,cookTab:'pot'|'book'='pot',section='',inPot:string[]=[],recipeId='',seeds:Seed[]=[];
  /** How many of the picked item go: by one, or with the shortcuts. */
  const amount=(have:number)=>{
    const shown=picked&&have>0?item(picked):undefined,active=!!shown&&!!marked[picked],now=active?marked[picked]:0;
    const set=(n:number)=>()=>{if(!active)return;marked[picked]=Math.max(1,Math.min(have,n));drawn='';render();};
    const ctl=(label:string,to:number,text:string|'minus'|'plus',enabled:boolean)=>{const b=button('gh-pill',label,set(to),text==='minus'||text==='plus'?icon(text,18):text);b.disabled=!enabled;return b;};
    return div('gh-amount-wrap',
      div('gh-itemline'+(shown?'':' idle'),shown?itemArt(shown.id):span('gh-itemline-art'),
        div('gh-itemline-text',span('gh-itemline-name',shown?shown.name:'—'),
          span('gh-itemline-desc',shown?itemDescription(shown):tx('hud.escolha_um_item')))),
      div('gh-amount',ctl(tx('hud.menos_um'),now-1,'minus',active&&now>1),span('gh-qty',active?`${now} de ${have}`:'0 de 0'),
        ctl(tx('hud.mais_um'),now+1,'plus',active&&now<have),ctl(tx('hud.so_um'),1,'1',active&&now!==1),
        ctl(tx('hud.metade'),Math.ceil(have/2),tx('hud.metade'),active&&now!==Math.ceil(have/2)),ctl(tx('hud.tudo'),have,tx('hud.tudo'),active&&now!==have)));
  };
  /** A permanent action icon: grey and dead when it cannot be used, lit when on. */
  const iconBtn=(label:string,glyph:keyof typeof icons,onclick:()=>void,enabled:boolean,on=false)=>{
    const b=button('gh-iconbtn'+(on?' on':''),label,onclick,icon(glyph,22));b.disabled=!enabled;return b;
  };
  const plantView=()=>windowBox(t('janela.plantar'),div('gh-recipes plant',...seeds.map(s=>{
    const b=button('gh-recipe',s.name,()=>{screen=undefined;try{s.run();}catch(e){host.error(e);}render();},art(s),span('',`${s.name} × ${s.count}`));
    b.dataset.key='seed:'+s.name;return b;
  })));
  const art=(x:{icon:string;image?:string},cls='')=>x.image?el('img',{className:'gh-item-art'+cls,src:x.image,alt:''}):iconNode(x.icon,{className:'gh-emoji'+cls});
  /** The resident's three places at the top of the cooking screen: what was asked, each with its ×, and the free ones. */
  const cookQueue=(b:CookBook)=>{
    const who=host.people().find(p=>p.id===ordering);if(!who||!b.next)return null;
    const list=who.tasks??[];
    return div('gh-cook-queue',face(who,36),...list.map((t,i)=>div('gh-queue-task'+(i?'':' now')+(t.stuck&&!i?' stuck':''),
      span('gh-queue-art',t.item?itemArt(t.item):icon(t.glyph??'check',24,'var(--gk-good-dark)')),...(t.left&&t.left>1?[span('gh-queue-n',String(t.left))]:[]),
      button('gh-queue-x',tf('hud.cancelar_tarefa_nome',{nome:t.name}),()=>guard(()=>{host.tasks!.cancel(who.id,t.id);book=b.next!();drawn='';}),icon('close',12,'#c0392b')))),
      ...Array.from({length:Math.max(0,(who.slots??3)-list.length)},()=>span('gh-queue-task free')));
  };
  const cookView=()=>{
    const b=book!,again=()=>{drawn='';render();},ready=(r:CookBook['recipes'][number])=>r.needs.every(n=>n.have>=n.count);
    const shown=b.recipes.filter(r=>!section||(section==='ready'?ready(r):r.section===section)),picked=shown.find(r=>r.id===recipeId)??shown[0];
    const needs=(list:CookBook['recipes'][number]['needs'],times=1,named=true)=>list.map(n=>span('gh-need'+(n.have<n.count*times?' short':''),art(n),`${named?n.name+' ':''}${Math.min(n.have,n.count*times)}/${n.count*times}`));
    const most=(list:CookBook['recipes'][number]['needs'])=>list.length?Math.max(1,Math.min(99,...list.map(n=>Math.floor(n.have/n.count)))):1;
    const tab=(key:string,label:string,glyph:string,on:boolean,go:()=>void)=>{const t=button('gh-pill gh-tab'+(on?' on':''),label,()=>{go();again();},tabGlyph(glyph));t.dataset.key='cook:'+key;return t;};
    const pages=b.pot?div('gh-tabs',tab('pot',tx('hud.panela'),'🍲',cookTab==='pot',()=>{cookTab='pot';}),tab('book',tx('hud.receitas'),'📖',cookTab==='book',()=>{cookTab='book';})):null;
    /** As tall as what is in it; the tabs and the queue share one row. */
    const cookBox=(title:string,...body:(Node|null)[])=>{const line=[pages,cookQueue(b)].filter(n=>!!n),box=windowBox(title,line.length?div('gh-cook-top',...line):null,...body);box.classList.add('gh-cook');return box;};
    // While there is room in the queue the next one is chosen right here, with what is left.
    const run=(fn:(times:number)=>void,times:number)=>()=>{
      try{notice='';fn(times);qtyKey='';if(ordering&&b.next){book=b.next();inPot=[];}else screen=undefined;}
      catch(e){if(b.next)notice=e instanceof Error?e.message:String(e);else{screen=undefined;host.error(e);}}
      again();
    };
    if(b.pot&&cookTab==='pot'){
      const pot=b.pot,chosen=inPot.map(id=>pot.items.find(i=>i.id===id)).filter(i=>!!i),made=chosen.length?pot.mix(chosen.map(i=>i.id)):undefined;
      const key='pot:'+chosen.map(i=>i.id).join('+'),max=made?most(made.needs):1,times=made?units(key,max):1;
      const toggle=(id:string)=>()=>{inPot=inPot.includes(id)?inPot.filter(i=>i!==id):inPot.length<pot.max?[...inPot,id]:inPot;again();};
      return cookBox(b.verb??tx('hud.cozinhar'),
        pot.items.length?div('gh-recipes wide',...pot.items.map(i=>{
          const c=button('gh-recipe'+(inPot.includes(i.id)?' picked':''),i.name,toggle(i.id),art(i),span('',`${i.name} × ${i.have}`));c.dataset.key='pot:'+i.id;return c;
        })):div('gh-line',tx('hud.nao_ha_comida_na_mochila')),
        div('gh-recipe-detail',...Array.from({length:pot.max},(_,n)=>{const i=chosen[n];if(!i)return span('gh-potslot',icon('plus',20));const s=button('gh-potslot',tf('hud.tirar_item',{nome:i.name}),toggle(i.id),art(i));s.dataset.key='slot:'+i.id;return s;}),
          icon('right',22),made?.dish?span('gh-potslot out',art(made.dish),...(made.dish.count*times>1?[span('gh-n',String(made.dish.count*times))]:[])):span('gh-potslot out',made?'?':'')),
        div('gh-cook-do',...(made?[div('gh-cook-what',...(made.dish?[span('gh-name',made.dish.name)]:[]),...needs(made.needs,times,false)),stepper(key,max),off(button('gh-pill yellow',b.verb??tx('hud.cozinhar'),run(made.run,times),b.verb??tx('hud.cozinhar')),host.paused())]:[])));
    }
    const filters=b.sections?div('gh-tabs',tab('all',tx('hud.todas'),'📖',!section,()=>{section='';}),tab('ready',tx('hud.posso_fazer_agora'),'✅',section==='ready',()=>{section='ready';}),
      ...b.sections.filter(s=>b.recipes.some(r=>r.section===s.id)).map(s=>tab(s.id,s.label,s.icon,section===s.id,()=>{section=s.id;}))):null;
    const slots=Array.from({length:b.pot?shown.length:Math.max(b.slots,b.recipes.length)},(_,i)=>{
      const r=shown[i];
      if(!r)return span('gh-recipe unknown','?');
      const c=button('gh-recipe'+(r===picked?' picked':''),r.label,()=>{recipeId=r.id;drawn='';render();},art(r),span('',...(r.loved?.length?[glyph('❤️',14),' ']:[]),r.label));
      c.dataset.key='recipe:'+r.id;return c;
    });
    const key='recipe:'+(picked?.id??''),max=picked?most(picked.needs):1,times=picked?units(key,max):1;
    return cookBox(b.title??tx('hud.receitas'),filters,
      slots.length?div('gh-recipes'+(b.pot?' wide':''),...slots):div('gh-line',tx('hud.nada_aqui_por_enquanto')),
      b.hidden?div('gh-line',iconNode('❓',{size:18}),String(b.hidden)):null,
      div('gh-cook-do',...(picked?[div('gh-cook-what',span('gh-name',picked.label),...(picked.loved?.length?[span('gh-loved',glyph('❤️',16),' '+picked.loved.join(', '))]:[]),...needs(picked.needs,times)),stepper(key,max),
        off(button('gh-pill yellow',b.verb??tx('hud.cozinhar'),run(picked.run,times),b.verb??tx('hud.cozinhar')),host.paused())]:[])));
  };
  /** What can be recycled on the left; what the chosen one becomes on the right; what is going through at the bottom. */
  const recycleView=()=>{
    const v=host.recycling?.view(person);if(!v)return windowBox(t('janela.reciclagem'),div('gh-line',''));
    const mine=v.items.filter(i=>i.have>0),queue=v.items.filter(i=>i.waiting>0).sort((a,b)=>Number(b.item===v.now)-Number(a.item===v.now));
    if(!mine.some(i=>i.item===picked))picked=mine[0]?.item??'';
    const it=mine.find(i=>i.item===picked),n=it?units('recycle:'+it.item,it.have):0;
    const gives=(i:typeof v.items[number],times:number)=>[...i.gives.map(g=>span('gh-need',itemArt(g.item),'× '+g.count*times)),
      ...(i.money?[span('gh-need',coinOf(host.economy.currencies.find(c=>c.id===i.money!.currency)),'× '+i.money.amount*times)]:[])];
    return windowBox(t('janela.reciclagem'),
      div('gh-split',
        div('gh-left',el('div',{className:'gh-grid',style:'gap:10px'},...mine.map(i=>cell('inventory',i.item,i.have,()=>{picked=i.item;render();},i.item===picked?' picked':'')),
          ...Array.from({length:Math.max(0,12-mine.length)},()=>span('gh-cell empty')))),
        div('gh-detail',...(it?[itemArt(it.item,true),span('gh-name',item(it.item).name),stepper('recycle:'+it.item,it.have),div('gh-recipe-detail',icon('right',22),...gives(it,n)),
          button('gh-pill yellow',tx('hud.reciclar'),()=>guard(()=>{host.recycling!.put(person,it.item,n);qtyKey='';}),iconNode('♻️',{size:20}),tx('hud.reciclar'))]:[iconNode('♻️',{className:'gh-emoji big'}),span('gh-line',tx('hud.nada_para_reciclar'))]))),
      div('gh-recycling',...(queue.length?[...queue.slice(0,7).map(i=>span('gh-need',itemArt(i.item),'× '+i.waiting)),div('gh-grow',bar(v.progress,12)),
        ...(v.full?[span('gh-need short',tx('hud.armazem_cheio'))]:gives(queue[0],1))]:[div('gh-grow',bar(0,12))])));
  };
  /** The shelf on the left; the chosen product, its price and stocking on the right. */
  const marketView=()=>{
    const v=host.market?.view(person);if(!v)return windowBox(t('janela.mercado'),div('gh-line',''));
    if(!v.products.some(i=>i.item===picked))picked=v.products[0]?.item??'';
    const it=v.products.find(i=>i.item===picked),room=it?Math.max(0,it.capacity-it.stock):0;
    const n=it?units('market:'+it.item,Math.max(1,room)):0;
    const coin=coinOf(host.economy.currencies.find(c=>c.id===v.currency)??host.economy.currencies[0]);
    const bought=it?Math.max(0,n-it.have):0,spent=bought*(it?.cost??0);
    const promos=v.products.filter(i=>i.promo);
    const sold=v.bestSellers??[];
    return windowBox(v.name+(v.open?'':' · fechado'),
      div('gh-split',
        div('gh-left',...((promos.length||sold.length)?[span('gh-need','🔥 Em promoção hoje: '+(promos.length?promos.map(i=>item(i.item).name+' -'+i.promo+'%').join(', '):'nada por enquanto')),
          ...(sold.length?[span('gh-need','⭐ Mais vendidos: '+sold.map(b=>item(b.item).name+' ×'+b.count).join(', '))]:[])]:[]),
          el('div',{className:'gh-grid',style:'gap:10px'},...v.products.map(i=>cell('inventory',i.item,i.stock,()=>{picked=i.item;render();},i.item===picked?' picked':(i.promo?' promo':''))),
          ...Array.from({length:Math.max(0,12-v.products.length)},()=>span('gh-cell empty')))),
        div('gh-detail',...(it?[itemArt(it.item,true),span('gh-name',item(it.item).name),
          div('gh-recipe-detail',span('gh-need',coin,'× '+it.price),...(it.promo?[span('gh-need','🔥 -'+it.promo+'% (antes '+it.listPrice+')')]:[]),span('gh-need',tf('hud.na_prateleira',{n:it.stock})),
            ...((it as {available?:boolean}).available===false?[span('gh-need',tx('hud.fora_de_epoca_hoje'))]:[])),
          ...(room>0?[stepper('market:'+it.item,room),
            button('gh-pill yellow',tx('hud.abastecer'),()=>guard(()=>{host.market!.stock(person,it.item,n);qtyKey='';}),
              iconNode('🛍️',{size:20}),tx('hud.abastecer')+(spent?' · '+spent+' moedas':''))]:[span('gh-line',tx('hud.prateleira_cheia'))]),
          ...(it.stock>0?[button('gh-pill',tx('hud.tirar'),()=>guard(()=>{host.market!.unstock(person,it.item,Math.min(n,it.stock));qtyKey='';}),tx('hud.tirar_da_prateleira'))]:[])]
          :[iconNode('🛍️',{className:'gh-emoji big'})]))));
  };
  let drawn='',keyboard=false;
  const pour=createPour({train:(id,trade,n)=>host.train?.(id,trade,n)??0,training:id=>host.training?.(id),done:()=>{drawn='';render();}});
  /** The task whose buttons are open, and the one being pressed or dragged. */
  let taskPick=0,taskPress:{who:string;id:number;x:number;y:number;moved:boolean;el:HTMLElement}|undefined;
  /** Last queue size seen per resident: a new space gets a temporary mark on its button. */
  const slotSeen=new Map<string,number>();
  const pickTask=(who:string,id:number)=>{taskPick=id;host.tasks?.show(who,id||undefined);drawn='';render();};
  /** One task as a round (being done) or a square (waiting) with its picture. */
  const taskSlot=(who:string,t:HudTask,first:boolean,active:boolean)=>{
    const why=first&&t.stuck?STUCK[t.stuck]:undefined,
      mark=why??(t.resting&&first?['⏸',tx('hud.em_pausa')] as const:t.left===undefined?['↻',tx('hud.repete')] as const:undefined),
      count=!mark&&t.left&&t.left>1?String(t.left):'';
    const b=button('gh-task'+(first?' now':'')+(why?' stuck':'')+(taskPick===t.id&&active?' picked':''),t.name+(t.left&&t.left>1?` (${t.left})`:'')+(mark?': '+mark[1]:''),()=>{},
      span('gh-task-art',t.item?itemArt(t.item):icon(t.glyph??'check',26,'var(--gk-good-dark)')),...(mark||count?[span('gh-badge',mark?iconNode(mark[0],{size:16,label:mark[1]}):count)]:[]));
    b.dataset.task=String(t.id);if(first)b.style.setProperty('--p',String(t.progress));
    if(!active){b.disabled=true;return b;}
    // Enter or a controller; the pointer is followed below, since the card may be rebuilt under it.
    b.onclick=e=>{if(e.detail===0)pickTask(who,taskPick===t.id?0:t.id);};
    b.addEventListener('pointerdown',e=>{if(e.button)return;e.preventDefault();taskPress={who,id:t.id,x:e.clientX,y:e.clientY,moved:false,el:b};});
    return b;
  };
  const askMore=()=>{if(host.paused())return;const who=host.people().find(p=>p.id===host.selected());if(!who||(who.tasks?.length??0)>=(who.slots??3)){shake();return;}ordering=who.id;taskPick=0;render();};
  const shake=()=>{for(const n of Array.from(root.querySelectorAll('.gh-task')))n.animate([0,-5,5,-4,4,0].map(x=>({translate:x+'px 0'})),{duration:400});};
  const dropTask=(e:PointerEvent)=>{
    const press=taskPress;if(!press)return;taskPress=undefined;press.el.style.translate='';press.el.classList.remove('dragged');
    if(!press.moved){pickTask(press.who,taskPick===press.id?0:press.id);return;}
    const slots=Array.from(card.querySelectorAll<HTMLElement>('.gh-task[data-task]')),centre=(n:HTMLElement)=>{const r=n.getBoundingClientRect();return r.left+r.width/2;};
    const to=slots.filter(n=>n!==press.el&&centre(n)<e.clientX).length;
    guard(()=>host.tasks!.move(press.who,press.id,to));drawn='';render();
  };
  let cueKey='',cuePoll=0;
  const render=()=>{
    // A milestone just reached shows itself as soon as the screen is free.
    // A milestone never opens a modal on its own; its button receives a dot.
    if(taskPress)return;
    // While points are going in, the bar is redrawn in place: rebuilding the screen would let go of the button.
    if(pour.active())return;
    const {day,hour,sky,date,dateHint}=host.clock(),store=host.store(),list=host.people(),/* A dialogue has the screen: the character's card steps aside. */selected=host.blocked()&&screen!=='shop'?undefined:list.find(p=>p.id===host.selected());
    if(taskPick&&!selected?.tasks?.some(t=>t.id===taskPick)){taskPick=0;host.tasks?.show('',undefined);}
    if(ordering&&ordering!==selected?.id){ordering='';orderOptions=[];orderStatus='';}
    const time=`${String(Math.floor(hour)).padStart(2,'0')}:${String(Math.floor(hour%1*6)*10).padStart(2,'0')}`;
    // Rebuild only on change, so clicks and focus are not lost every turn.
    if((giving||placing)&&!store.inventory[giving||placing])clearHand();
    // The date card's pencil asks for the window; once it is saved there is nothing left to show.
    if(gather?.editing())screen='gathering';else if(screen==='gathering')screen=undefined;
    const guide=playerPrefs().discoveryHints?host.discovery?.():undefined,news=host.novelties?.();
    cueKey=JSON.stringify(guide??null);
    const presentation=guide?discoveryPresentation(guide,{selected:!!selected&&!host.follow?.on(selected.id),ordering:!!ordering,choices:orderOptions.some(o=>o.discovery),hasTarget:guide.hasTarget,queueFull:!!selected&&(selected.tasks?.length??0)>=(selected.slots??3),paused:host.paused(),placing:!!placing||!!giving,itemName:guide.item?item(guide.item).name:undefined,buildingName:guide.building?host.build?.buildings().find(b=>b.id===guide.building)?.name:undefined}):undefined;
    const tool=activeToolCue=playerPrefs().discoveryHints&&!host.blocked()?missingToolGuide(list,host.selected(),toolIds,store.inventory,giving):undefined,target=tool?(tool.holding?'recipient':'inventory'):presentation?.target;
    const cueText=tool?(tool.holding?tf('hud.clique_em_para_entregar',{nome:tool.name,item:item(tool.item).name}):tf('hud.precisa_de_abrir_inventario',{nome:tool.name,item:item(tool.item).name})):presentation?.text;
    cue.hidden=!!screen||!cueText||!!builder?.active()||host.blocked()||!!story;
    if(!cue.hidden&&cue.textContent!==cueText)cue.textContent=cueText??'';
    if(news&&!initialNews){seenBuild=new Set(news.build);seenShop=new Set(news.shop);initialNews=true;}
    if(screen==='shop')seeNews('shop');if(builder?.active())seeNews('build');
    const newBuild=!!news?.build.some(i=>!seenBuild.has(i)),newShop=!!news?.shop.some(i=>!seenShop.has(i)),newMilestone=!!host.milestones?.view()?.news;
    const state=JSON.stringify([guide,tool,newBuild,newShop,newMilestone,gather?.key(),!!host.bottleMap?.(),screen==='recipes'?bookSection:'',screen==='jornada'?[jornadaTab,collectionTab,collectionGroup,collectionPick,host.collectionStamp?.()]:'',screen==='shop'&&shopTab==='home'?artVersion:0,host.people().map(p=>p.points),person?host.training?.(person):0,screen==='map'?[[mapView.kind,mapView.pick,mapView.zoom,[...mapView.filters],mapView.marking,mapView.draft,mapView.editing],host.map?.places().map(p=>p.id+p.x+','+p.y+p.name+p.detail)]:0,shopTab,chosen,shop,screen,person,tab,sheetTab,friendPick,filter,side,marked,picked,bagSide,ordering,placing,orderOptions.map(o=>o.label),orderStatus,notice,store,day,date,time,sky,iconVersion(),host.night&&[host.night.ready(),host.night.running()],host.paused(),host.speed(),selected?.id,selected?.important,!!(selected&&host.follow?.on(selected.id)),selected?.activity,Math.round((selected?.progress??0)*20),selected?.missing,taskPick,selected?.pause,selected?.tasks?.map(t=>({...t,progress:Math.round(t.progress*20)})),selected?.condition&&[Math.round(selected.condition.food*50),Math.round(selected.condition.energy*50),selected.condition.hungry,selected.condition.tired,selected.condition.starving,selected.condition.exhausted],
      host.economy.currencies.map(c=>[c.id,c.image?.length??0]),screen==='settings'?settingsState():screen==='keys'?keysState():(screen==='house'||screen==='room'||decorating)&&host.houses?houseState(host.houses,person||decorating)+decorating:'',playerPrefs().uiScale,
      list.map(p=>[p.gifted,p.request,p.purse,p.night&&Math.floor(p.night.now)]),
      list.map(p=>[p.id,p.name,p.portrait,p.tasks?.map(t=>[t.id,t.name,t.item,t.glyph,t.left,Math.round(t.progress*20),t.stuck,t.resting])]),screen==='people'||screen==='person'?list.map(p=>[p.activity,p.progress,p.needs.map(n=>Math.round(n.value/50)),p.inventory,p.pause,p.tasks?.length]):list.length,screen==='bag'?list.find(p=>p.id===person)?.bag:0,screen==='cook'?recipeId:'',screen==='recycle'?[host.recycling?.view(person),qty]:screen==='market'?[host.market?.view(person),qty]:0,marked,picked,giving,gift,giveAmount,giftTo,giftPick,screen==='bag'?list.find(p=>p.id===person)?.bag?.map(i=>i.locked):0]);
    if(state===drawn)return;drawn=state;
    const active=document.activeElement as HTMLElement|null;
    if(active&&layer.contains(active))focusKey=active.dataset.key??active.getAttribute('aria-label')??'';
    const speedButton=(name:'pause'|'play'|'fast'|'fastest'|'moon',label:string,on:boolean,fn:()=>void)=>button('gh-speed'+(on?' on':'')+(name==='pause'&&target==='resume'?' gh-discovery':''),label,()=>{fn();render();},icon(name,18));
    // One button for the three speeds: it shows the speed in use and each
    // click steps to the next one, around again. Pause stays its own button,
    // and 1/2/3 still jump straight to a speed.
    const speeds=[['play',tx('hud.tempo_normal')],['fast',tx('hud.tempo_rapido')],['fastest',tx('hud.tempo_muito_rapido')]] as const;
    const rawSpeed=host.speed(),knownSpeed=rawSpeed>=0&&rawSpeed<speeds.length,atSpeed=knownSpeed?rawSpeed:0,nextSpeed=knownSpeed?(atSpeed+1)%speeds.length:0;
    const speedCycle=speedButton(speeds[atSpeed][0],`${knownSpeed?speeds[atSpeed][1]:'Tempo lento'} — clique para ${speeds[nextSpeed][1].toLowerCase()} (1, 2, 3)`,!host.paused()&&knownSpeed,()=>host.setSpeed(nextSpeed));
    // The label changes with the speed; a steady key keeps focus on the
    // button across redraws, so repeated clicks and Enter keep cycling.
    speedCycle.dataset.key='speed-cycle';
    top.replaceChildren(
      div('gh-money',...host.economy.currencies.map(c=>{const s=span('gh-coin');s.title=c.name;const mark=coinOf(c),p=purse(c.id,store.money[c.id]??0);p.text=document.createTextNode(String(p.shown));p.pill=s;s.append(mark,p.text);return s;})),
      div('gh-clock',(s=>{if(dateHint)s.title=dateHint;return s;})(span('',`${date??tf('hud.dia',{n:day})} · ${time}`)),sky?weatherNode(sky):null,
        host.night&&(host.night.ready()||host.night.running())?speedButton('moon',host.night.running()?tx('hud.parar_de_pular_a_noite'):tx('hud.pular_a_noite'),host.night.running(),()=>host.night!.toggle()):null,
        speedButton('pause',tx('hud.pausar_o_tempo_espaco'),host.paused(),()=>host.togglePause()),
        speedCycle));
    if(!screen&&gather)top.append(...gather.overlay());
    // Everyone's queue at a glance, under the money, in the same pill as the ordering
    // banner: portrait, name, then the task balls side by side, first task first.
    // Horizontal on purpose, so fifteen residents stack in short rows. A + after the
    // balls queues one more; with the queue full the + is gone. A resident with
    // nothing left to do leaves the menu and the rows below move up.
    const queued=list.filter(p=>p.tasks?.length&&p.id!==ordering);
    queue.hidden=!queued.length||!!screen||!!giving||!!placing;queue.classList.toggle('ordering',!!ordering);
    queue.replaceChildren(...queued.map(p=>div('gh-queue-row',
      button('gh-queue-face',tx('hud.ir_ate')+p.name,()=>{host.select(p.id);host.focus?.(p.id);render();},face(p,36)),span('gh-queue-name',p.name),
      div('gh-queue-balls',
        ...p.tasks!.map((t,i)=>div('gh-queue-task'+(i?'':' now')+(t.stuck&&!i?' stuck':''),
          span('gh-queue-art',t.item?itemArt(t.item):icon(t.glyph??'check',24,'var(--gk-good-dark)')),
          ...(t.left&&t.left>1?[span('gh-queue-n',String(t.left))]:[]),
          button('gh-queue-x',tf('hud.cancelar_tarefa_nome',{nome:t.name}),()=>guard(()=>host.tasks!.cancel(p.id,t.id)),icon('close',12,'#c0392b')))),
        ...(p.tasks!.length<(p.slots??3)?[off(button('gh-queue-add',tf('hud.nova_ordem_para',{nome:p.name}),()=>order(p.id),icon('plus',22)),host.paused())]:[])))));
    bars.className='gh-bars'+(ordering&&!tool?' dim':'');
    bars.replaceChildren(
      div('gh-group left',((b)=>{if(list.some(p=>p.points)){b.classList.add('gh-has-points');b.append(span('gh-points-badge',iconNode('★',{variant:'control',size:16,label:tx('hud.morador_com_pontos_para_gastar')})));}return b;})(roundButton('people',people_+' (N)',()=>open('people'),String(list.length))),roundButton('hud-bag',tx('hud.inventario_i'),()=>open('inventory')),roundButton('hud-map',tx('hud.mapa_m'),host.map?()=>open('map'):undefined),...(host.collection?[roundButton('hud-collection',tx('hud.jornada_da_ilha_colecoes_b'),()=>{jornadaTab='colecoes';host.milestones?.seenCollection?.();open('jornada');})]:[])),
      div('gh-group right',roundButton('hud-build',tx('hud.construir'),builder?()=>builder.open():undefined),roundButton('hud-shop',tx('hud.loja_l'),host.economy.shop?()=>{shop=host.economy.shop;shopTab='buy';chosen=0;open('shop');}:undefined),...((see=>see?[roundButton('hud-treasure',tx('hud.mapa_do_tesouro'),see)]:[])(host.bottleMap?.()))),
      ...(host.milestones?.view()?[roundButton('hud-milestones',tx('hud.jornada_da_ilha'),()=>{jornadaTab='marcos';open('jornada');},'','gh-marcos-btn')]:[]));
    const mark=(name:string,novel:boolean,pulse:boolean)=>{const b=bars.querySelector<HTMLElement>('[data-action='+name+']');if(b){b.classList.toggle('gh-new-dot',novel);b.classList.toggle('gh-discovery',pulse);}};
    mark('hud-build',newBuild,target==='build'||target==='site'||target==='craft');mark('hud-shop',newShop,target==='shop');mark('hud-milestones',newMilestone||(host.milestones?.journey?.().collection.newCount??0)>0,false);mark('hud-collection',(host.milestones?.journey?.().collection.newCount??0)>0,false);mark('hud-bag',false,target==='inventory');mark('people',false,target==='people');
    const indoorsCard=screen==='shelter'||screen==='room';card.hidden=!selected||!!ordering||!!giving||(!!screen&&!indoorsCard)||!!(selected&&host.follow?.on(selected.id));card.classList.toggle('inside',indoorsCard);
    inHand.hidden=!giving||gift&&giveAmount<2;inHand.classList.toggle('gift',gift);if(giving)inHand.replaceChildren(...(gift?[]:[itemArt(giving)]),...(giveAmount>1?[span('gh-n',String(giveAmount))]:[]));
    const held=giving||placing,heldCount=held?store.inventory[held]??0:0;
    handSlot.hidden=!held||!!screen||!heldCount;
    if(!handSlot.hidden){const label=tf('hud.na_mao',{item:item(held).name,n:heldCount});handSlot.title=label;handSlot.setAttribute('aria-label',label);
      handSlot.replaceChildren(itemArt(held),span('gh-hand-n',String(heldCount)));}
    if(selected){
      const busy=(selected.progress??0)>0,best=[...selected.skills].sort((a,b)=>b.xp-a.xp)[0];
      card.replaceChildren(
        div('gh-cardhead',span('gh-cardface',face(selected,58),selected.important?span('gh-alert-badge','!'):null),div('gh-cardid',span('gh-cardname',selected.name,host.rename?button('gh-rename',tx('hud.renomear'),()=>askRename(selected.id,selected.name),icon('pencil',17)):null),span('gh-cardmood',moodIcon(selected,24),whyIcon(selected,22))),div('gh-cardright',host.follow&&!indoorsCard?(on=>button('gh-rename gh-follow'+(on?' gh-following':''),on?tx('hud.mostrar_o_cartao'):tx('hud.assistir_sem_o_cartao'),()=>{host.follow!.toggle(selected.id);drawn='';render();},icon('target',20)))(host.follow.on(selected.id)):null,(n=>{n.title=(best?best.name+' · ':'')+'Nv '+(best?.level??0);return n;})(span('gh-level',icon('sprout',22,'var(--gk-good-dark)'),String(best?.level??0))))),
        ...(selected.tasks?.length?[div('gh-tasks',...selected.tasks.map((t,i)=>taskSlot(selected.id,t,!i,true)),
          ...Array.from({length:Math.max(0,(selected.slots??3)-selected.tasks.length)},(_,i)=>i?span('gh-task free'):off(button('gh-task add',tx('hud.nova_ordem'),askMore,icon('plus',24)),host.paused()||indoorsCard)),
          (()=>{const at=selected.tasks!.findIndex(t=>t.id===taskPick);if(at<0)return null;
            const run=(fn:()=>void)=>()=>{guard(fn);pickTask(selected.id,0);};
            const pop=div('gh-task-pop',at?button('gh-task-act go',tx('hud.fazer_agora'),run(()=>host.tasks!.move(selected.id,taskPick,0)),icon('bolt',22)):null,
              button('gh-task-act no',tx('hud.cancelar_tarefa'),run(()=>host.tasks!.cancel(selected.id,taskPick)),icon('close',22,'#c0392b')));
            pop.style.setProperty('--at',String(at));return pop;})())]:[div('gh-row2',div('gh-activity gh-grow',div('gh-row2',icon(busy?'sprout':'basket',30,'var(--gk-good-dark)'),span('gh-act',selected.activity)),bar(selected.progress??0)),off(button('gh-task add',tx('hud.nova_ordem'),askMore,icon('plus',24)),host.paused()||indoorsCard))]),
        ...(selected.condition?[
          div('gh-between gh-need',span('gh-need-icon',icon('bolt',20,'#d99a16')),div('gh-grow',bar(selected.condition.energy,8))),
          div('gh-between gh-need',span('gh-need-icon',icon('bread',20,'#b5793a')),div('gh-grow',bar(selected.condition.food,8)))]:[]),
        ...[...(selected.condition?.starving?[tx('hud.com_muita_fome_nao_trabalha')]:selected.condition?.hungry?[tx('hud.esta_com_fome')]:[]),
          ...(selected.condition?.exhausted?['Exausto: precisa descansar']:selected.condition?.tired?[tx('hud.esta_cansado')]:[]),
          ...(selected.missing?.length?[tf('hud.precisa_de_lista',{lista:selected.missing.join(', ')})]:[])].map(text=>div('gh-line small',text)),
        ...asking(selected),
        ...(selected.condition?.hungry&&host.exchange?[button('gh-pill yellow',tx('hud.dar_comida'),()=>open('inventory'),tx('hud.dar_comida'))]:[]),
        ...(selected.pause&&(selected.pause.on||selected.pause.ready)&&selected.tasks?.length?[(on=>{
          const hungry=selected.condition?.hungry,name=on?tx('hud.continuar_as_tarefas'):hungry?tx('hud.deixar_comer'):tx('hud.deixar_descansar');
          return off(button('gh-pill yellow',name,()=>guard(()=>host.tasks!.pause(selected.id,!on)),on?icon('play',18):iconNode(hungry?'🍞':'💤',{size:20}),name),host.paused());})(selected.pause.on)]:[]),
        div('gh-four',
          selected.talks?button('gh-act4'+(selected.important?' important':''),selected.important?tx('hud.conversar_importante'):tx('hud.conversar'),()=>{host.talk(selected.id);},icon('chat',26)):off(button('gh-act4',tx('hud.conversar'),()=>{},icon('chat',26))),
          button('gh-act4'+(selected.points?' important':''),selected.points?tx('hud.ficha_pontos_para_gastar'):tx('hud.ficha'),()=>open('person',selected.id),icon('card',26)),
          button('gh-act4',t('hud.mochila'),()=>open('bag',selected.id),icon('bag',26)),
          off(button('gh-act4',tx('hud.tarefas'),()=>{},icon('routines',26)))));
    }
    if(target==='order')card.querySelector('.gh-task.add:not(:disabled)')?.classList.add('gh-discovery');
    if(target==='bag')card.querySelector('[aria-label="Mochila"]')?.classList.add('gh-discovery');
    // A gained task space marks its "+" for a few seconds, once.
    if(selected){const had=slotSeen.get(selected.id),now=selected.slots??0;
      if(had===undefined)slotSeen.set(selected.id,now);
      else if(now>had){slotSeen.set(selected.id,now);const b=card.querySelector<HTMLElement>('.gh-task.add:not(:disabled),.gh-task.free');
        if(b){b.classList.add('gh-new-dot');setTimeout(()=>b.classList.remove('gh-new-dot'),6000);}}}
    banner.hidden=confirm.hidden=!placing&&!giving&&(!ordering||!selected);
    if(giving&&!placing)banner.hidden=true;
    if(placing){
      banner.replaceChildren(itemArt(placing),item(placing).name,span('',tx('hud.escolha_um_espaco_livre_no_chao')),button('gh-cancel keys-only',tx('hud.cancelar_colocacao'),()=>{clearHand();render();},icon('close',18)));
      confirm.replaceChildren(button('gh-ok',tx('hud.cancelar_colocacao'),()=>{clearHand();render();},icon('close',24,'#fff'),tx('hud.cancelar')));
    }else if(giving){
      confirm.replaceChildren(button('gh-ok',tx('hud.cancelar'),()=>{clearHand();render();},icon('close',24,'#fff'),tx('hud.cancelar')));
    }
    if(selected&&ordering){
      banner.replaceChildren(face(selected,40),selected.name,
        ...(selected.tasks??[]).map((t,i)=>taskSlot(selected.id,t,!i,false)),(o=>span('gh-task next',o?.tool?itemArt(o.tool):icon(o?.glyph??'plus',20)))(orderOptions.length===1?orderOptions[0]:undefined),button('gh-cancel keys-only',tx('hud.parar_de_escolher_tarefas'),stopOrdering,icon('close',18)));
      confirm.replaceChildren(...(orderOptions.length||orderStatus?[...(orderStatus?[span('gh-grow',orderStatus)]:[]),...orderOptions.map(orderButton)]:[span('gh-ok',span('gh-key light','A'),icon('check',24,'#fff'))]),button('gh-ok',tx('hud.parar_de_escolher_tarefas'),stopOrdering,span('gh-key light','B'),icon('close',24,'#fff')));
    }
    layer.hidden=!screen;layer.classList.toggle('frosted',screen==='pause'||screen==='settings'||screen==='keys');layer.classList.toggle('interior',indoors(screen));
    // A shelter keeps only the essential: no bars, money or clock. A house keeps its bars, for furniture.
    top.hidden=screen==='shelter';
    decor.hidden=!decorating||!!screen;decor.classList.toggle('top',!!decorating&&!!host.houses?.low(decorating));decor.replaceChildren(...(decorating&&!screen&&host.houses?decorBar(host.houses,decorating,endDecor,()=>{drawn='';render();}):[]));
    if(screen){
      const box=screen==='jornada'?jornadaView():screen==='recipes'&&host.recipes?.()?bookWindow():screen==='gathering'&&gather?gather.view(close,notice,guard):screen==='map'&&host.map?mapWindow(host.map,close,()=>{drawn='';render();},notice):screen==='pause'&&host.menu?pauseWindow({...host.menu,save:()=>{screen=undefined;render();host.menu!.save();},load:host.menu.load?()=>{screen=undefined;render();host.menu!.load!();}:undefined},close,()=>open('settings'),notice):screen==='settings'?settingsWindow(close,render,notice,()=>open('keys')):screen==='house'&&host.houses?houseWindow(host.houses,person,close,()=>{drawn='';render();},where=>{if(where==='room')fadeSwap(()=>{openHouse();screen='room';drawn='';render();});else fadeSwap(()=>{const id=person;openHouse();screen=undefined;decorating=id;host.interior?.(false);host.release();drawn='';render();});}):screen==='room'&&host.houses?roomWindow({...host.houses,pickResident:id=>{host.select(id,true);drawn='';render();}},person,()=>fadeSwap(()=>{openHouse();screen='house';drawn='';render();}),()=>{drawn='';render();}):screen==='shelter'?shelterView():screen==='keys'?keysWindow(()=>{cancelRebind();open('settings');},()=>{drawn='';render();},applyKeys):screen==='recycle'?recycleView():screen==='market'?marketView():screen==='plant'?plantView():screen==='cook'?cookView():screen==='shop'?shopView():screen==='inventory'?inventory():screen==='warehouse'?warehouse():screen==='people'?people():screen==='bag'?bag():screen==='rest'?rest():sheet();
      if(screen==='shelter'||screen==='room')nameInterior(box as HTMLElement,screen+':'+person);else interiorName.key='';
      if(screen!==shown)host.menuSound?.(true);
      if(screen!==shown&&playerPrefs().motion&&box)(box as HTMLElement).classList.add('gh-in');
      if(tool&&box&&!giftTo){
        if(screen==='inventory'&&picked!==tool.item)Array.from(box.querySelectorAll<HTMLElement>('[data-key]')).find(el=>el.dataset.key==='inventory:'+tool.item)?.classList.add('gh-discovery');
        if(screen==='bag'&&person===tool.person){
          if(bagSide==='inventory'&&marked[tool.item])Array.from(box.querySelectorAll<HTMLElement>('button')).find(b=>b.getAttribute('aria-label')===tf('hud.entregar_para',{nome:tool.name}))?.classList.add('gh-discovery');
          else Array.from(box.querySelectorAll<HTMLElement>('[data-key]')).find(el=>el.dataset.key==='inventory:'+tool.item)?.classList.add('gh-discovery');
        }
      }
      if(guide&&box&&!indoors(screen)){
        if(screen==='shop'&&guide.kind==='sell'&&shopTab!=='sell')box.querySelector('[aria-label="Vender"]')?.classList.add('gh-discovery');
        if(screen==='inventory'&&guide.kind==='plant'&&!giftTo&&!tool){const seed=host.economy.items.find(i=>i.category==='seed'&&(store.inventory[i.id]??0)>0);if(seed){if(picked&&item(picked).category==='seed')box.querySelector('[aria-label="Colocar no chão"]')?.classList.add('gh-discovery');else Array.from(box.querySelectorAll<HTMLElement>('[data-key]')).find(el=>el.dataset.key==='inventory:'+seed.id)?.classList.add('gh-discovery');}}
      }
      layer.replaceChildren(box,indoors(screen)?button('gh-leave',tx('hud.sair'),close,icon('close',20,'#fff'),tx('hud.sair')):button('gh-escape',tx('hud.voltar'),close,span('gh-key light','B'),icon('close',22,'#fff')));
      const all=Array.from(layer.querySelectorAll<HTMLElement>('button:not(:disabled)'));
      (all.find(b=>(b.dataset.key??b.getAttribute('aria-label'))===focusKey)??layer.querySelector<HTMLElement>('.gh-cell:not(.empty),.gh-face[role=button]')??all[0])?.focus({preventScroll:true,focusVisible:keyboard} as FocusOptions);
    }else layer.replaceChildren();
    shown=screen;const prefs=playerPrefs();root.classList.toggle('gh-motion',prefs.motion);
    frame();
  };
  /** Follows the selected character: called every drawn frame. */
  let wasBlocked=false;
  const frame=()=>{
    syncDev();
    countMoney();
    // A dialogue starting or ending changes what the HUD shows.
    if(host.blocked()!==wasBlocked){wasBlocked=!wasBlocked;render();return;}
    // The first visible frame after the intro (or after leaving a window) must not wait for a simulation tick.
    if(performance.now()>=cuePoll){cuePoll=performance.now()+400;const fresh=playerPrefs().discoveryHints?host.discovery?.():undefined;if(JSON.stringify(fresh??null)!==cueKey){render();return;}}
    // Everything is drawn on a 1280×800 design and scaled.
    const zoom=playerPrefs().uiScale/100,fit=fitStage(stage,parent,1280/zoom,800/zoom);if(!fit)return;
    scale=fit.scale;const w=fit.width*scale,h=fit.height*scale;
    placeTools();
    builder?.frame(!!screen);cue.hidden=!!screen||!!builder?.active()||!!story||host.blocked()||!cue.textContent||(cueKey==='null'&&!activeToolCue);bars.hidden=!!builder?.active()||!!decorating||screen==='shelter';if(builder?.active())card.hidden=true;
    const selected=host.selected(),at=selected&&!card.hidden?host.anchor(selected):undefined;
    if(at){
        // Measure the real card: it grew taller than the old fixed 320 guess, so
        // clamping by that guess pushed its bottom buttons off the screen.
        // Keep the whole card on stage, above the bottom HUD row (78px + margin).
        const x=(at.x+at.cell)/scale+44,y=at.y/scale-70,width=card.offsetWidth||300,height=card.offsetHeight||320;
        const stageW=w/scale,stageH=h/scale;
        card.style.left=Math.min(Math.max(12,x+width>stageW-12?at.x/scale-width-44:x),Math.max(12,stageW-width-12))+'px';
        card.style.top=Math.min(Math.max(84,y),Math.max(84,stageH-90-height))+'px';
    }
  };
  // Controller and arrows: jump to the nearest button in that direction.
  const steer=(dx:number,dy:number)=>{
    const all=Array.from(layer.querySelectorAll<HTMLElement>('button:not(:disabled)')),from=document.activeElement as HTMLElement;
    if(!all.includes(from)){all[0]?.focus();return;}
    const centre=(n:HTMLElement)=>{const r=n.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2];},[x,y]=centre(from);
    const next=all.map(n=>{const [a,b]=centre(n),along=(a-x)*dx+(b-y)*dy,across=Math.abs((a-x)*dy)+Math.abs((b-y)*dx);return {n,along,score:along+across*2};})
      .filter(c=>c.along>4).sort((a,b)=>a.score-b.score)[0];
    next?.n.focus();
  };
  const turnTab=(d:number)=>{
    if(screen==='keys'){switchTab();drawn='';render();return;}
    if(screen==='pause'||screen==='settings'||screen==='gathering')return;
    if(screen==='map'){const at=MAP_KINDS.findIndex(k=>k[0]===mapView.kind);mapView.kind=MAP_KINDS[(at+d+MAP_KINDS.length)%MAP_KINDS.length][0];mapView.filters.add(mapView.kind);mapView.pick='';drawn='';render();return;}
    if(screen==='jornada'&&jornadaTab==='colecoes'){const list:CollectionTab[]=['items','recipes','nature'],at=list.indexOf(collectionTab);collectionTab=list[(at+d+list.length)%list.length];collectionGroup='all';collectionPick='';drawn='';render();return;}
    if(screen==='shop'){shopTab=shopTab==='buy'?'sell':'buy';chosen=0;notice='';render();return;}
    if(screen==='inventory'||screen==='warehouse'){const at=categories.findIndex(c=>c[0]===tab);tab=categories[(at+d+categories.length)%categories.length][0];picked='';marked={};render();return;}
    if(screen==='bag')return;
    const list=host.people();if(!list.length)return;
    const id=screen==='person'?person:host.selected(),at=list.findIndex(p=>p.id===id),next=list[(at+d+list.length)%list.length].id;
    if(screen==='person'){person=next;render();}else if(!screen){host.select(next,true);host.focus?.(next);render();}
  };
  const press=(action:string)=>{
    if(transitionLock.active||rebinding||!free())return;
    // Time: pause, normal, fast, and around again.
    if(action==='speed'||action==='speed1'||action==='speed2'||action==='speed3'){
      if(screen==='pause'||screen==='settings'||screen==='keys')return;
      if(action==='speed')host.togglePause();else host.setSpeed(Number(action.slice(-1))-1);
      render();return;
    }
    if(action.startsWith('stick-')){if(!screen&&!builder?.active())return;action=action.slice(6);}
    if(builder?.press(action,keyboard))return;
    // Holding the confirm button on a trade fills it until it is let go.
    const trade=(document.activeElement as HTMLElement|null)?.dataset.pour;
    if(!keyboard&&trade&&(action==='select'||action==='interact')){pour.start(person,trade);return;}
    // The map key closes it too; the d-pad that opens it on a controller is still needed to move inside.
    if(screen==='map'){
      if(action==='map'&&keyboard){close();return;}
      if(action==='less'||action==='more'){mapView.zoom=Math.max(1,Math.min(4,mapView.zoom*(action==='more'?1.5:1/1.5)));drawn='';render();return;}
      if(action==='inventory'||action==='alt')return;
    }
    if(action==='pause'){if(screen==='settings'||screen==='keys')return;if(screen==='pause'){close();return;}open('pause');render();return;}
    if(SHORTCUTS.includes(action)){
      if(screen===action||screen==='shop'&&action==='shop'){close();return;}
      if(screen||ordering||giving||placing)return;
      if(action==='people')open('people');
      else if(action==='map'&&host.map)open('map');
      else if(action==='collection'&&host.collection){jornadaTab='colecoes';host.milestones?.seenCollection?.();open('jornada');}
      else if(action==='build')builder?.open();
      else if(action==='shop'&&host.economy.shop){shop=host.economy.shop;shopTab='buy';chosen=0;open('shop');}
      return;
    }
    if(action==='back'){back();return;}
    if((screen==='pause'||screen==='settings')&&(action==='inventory'||action==='alt')){
      if(screen==='settings'&&action==='alt'){resetSettings();applyKeys();render();}return;
    }
    if(screen==='keys'&&(action==='inventory'||action==='alt')){if(action==='alt'){resetKeys();applyKeys();drawn='';render();}return;}
    if(screen==='shop'&&(action==='inventory'||action==='alt'))return;
    if(action==='inventory'){if(screen==='bag')bagMove();else if(screen==='warehouse')move();else if(screen==='inventory')close();else open('inventory');return;}
    if(action==='alt'){
      if(screen==='bag'){
        const key=(document.activeElement as HTMLElement|null)?.dataset.key;
        if(host.lock&&key?.startsWith('bag:')&&item(key.slice(4)).eat)toggleLock(key.slice(4));else bagAll();
      }
      else if(screen==='inventory')open('warehouse');
      else if(screen==='warehouse')markAll();
      else if(!screen&&host.selected())askMore();
      return;
    }
    if(action==='prev'||action==='next'){turnTab(action==='next'?1:-1);return;}
    if(action==='less'||action==='more'){const by=action==='more'?1:-1;if(screen)step(by);else host.zoom?.(by);return;}
    if(!screen)return;
    // Enter already clicks the focused button; only the controller needs it here.
    if(action==='select'){if(!keyboard)(document.activeElement as HTMLElement|null)?.click();return;}
    if(action==='up')steer(0,-1);else if(action==='down')steer(0,1);else if(action==='left')steer(-1,0);else if(action==='right')steer(1,0);
  };
    const abort=new AbortController();
  addEventListener('pointermove',e=>{const p=taskPress;if(!p)return;const x=e.clientX-p.x;
    if(!p.moved&&Math.hypot(x,e.clientY-p.y)<8)return;p.moved=true;p.el.classList.add('dragged');p.el.style.translate=x/scale+'px 0';},{signal:abort.signal});
  addEventListener('pointerup',dropTask,{signal:abort.signal});
  addEventListener('pointercancel',()=>{if(!taskPress)return;taskPress.el.style.translate='';taskPress=undefined;drawn='';render();},{signal:abort.signal});
  addEventListener('pointerup',still,{signal:abort.signal});addEventListener('pointercancel',still,{signal:abort.signal});
  /* Arrastar um item entre as caixas: a peça segue a mão e a caixa de destino acende. */
  addEventListener('pointermove',e=>{
    const d=itemDrag;if(!d)return;
    if(!d.moved){
      if(!isDrag(d,e.clientX,e.clientY))return;
      d.moved=true;swallowClick=true;
      const g=d.el.cloneNode(true) as HTMLElement;g.className='gh-cell gh-drag-ghost';g.removeAttribute('data-key');
      g.style.width=d.el.offsetWidth+'px';g.style.height=d.el.offsetHeight+'px';root.append(g);d.ghost=g;
    }
    if(d.ghost){d.ghost.style.left=e.clientX+'px';d.ghost.style.top=e.clientY+'px';}
    const at=dropFrom(d.from,boxAt(dropBoxes(),e.clientX,e.clientY));
    if(at!==d.over){d.over=at;markDropBox(at);}
  },{signal:abort.signal});
  const endItemDrag=(e:PointerEvent|null)=>{
    const d=itemDrag;if(!d)return;itemDrag=undefined;
    d.ghost?.remove();markDropBox(undefined);
    if(!d.moved||!e||e.type!=='pointerup'){if(d.moved){drawn='';render();}return;}
    if(dropFrom(d.from,boxAt(dropBoxes(),e.clientX,e.clientY)))dropItem(d);
    else{drawn='';render();}
  };
  addEventListener('pointerup',endItemDrag,{signal:abort.signal});
  addEventListener('pointercancel',()=>endItemDrag(null),{signal:abort.signal});
  addEventListener('keydown',()=>{keyboard=true;},{signal:abort.signal,capture:true});
  // Right click puts down what is in hand, or gives up the placement or order being chosen.
  parent.addEventListener('contextmenu',e=>{
    e.preventDefault();if(fading)return;if(screen==='cook'){back();return;}if(screen)return;
    if(builder?.active())builder.close();else if(giving||placing||ordering||host.selected())back();
  },{signal:abort.signal});
  addEventListener('keyup',()=>{keyboard=false;},{signal:abort.signal});
  function release(action:string){if(action==='select'||action==='interact')pour.stop();}
  let controls=hudControls(),input=new Input(controls,{press,release,ignore:'input,select,textarea'});
  // The controller layout is only known once it connects.
  function applyKeys(){input.dispose();controls=hudControls();input=new Input(controls,{press,release,ignore:'input,select,textarea'});}
  addEventListener('gamepadconnected',applyKeys,{signal:abort.signal});
  render();
  return {
    update:render,frame,refused:full,
    /** Opens one of the fixed screens, or none (used by the Studio's previews). */
    show(next:Screen|undefined,id=''){if(next)open(next,id);else close();},
    /** A HUD screen is open: the game behind it waits. */
    busy:()=>fading||!!screen||!!story||!!builder?.busy(),
    story:tell,
    /** The shop screen is up, even when an event opened it and waits for it. */
    shopping:()=>screen==='shop',
    build:builder,
    /** Yard decoration on the map: which house, and what is in hand. */
    decorating:()=>decorating&&!screen?{house:decorating,holding:heldItem()}:undefined,
    decorClick(x:number,y:number){if(decorating&&host.houses){decorClick(host.houses,decorating,x,y);drawn='';render();}},
    placingItem:()=>placing||(giving&&!gift&&host.canPlace&&item(giving).placement?giving:undefined),
    giving:()=>giving||undefined,
    guidedRecipient:()=>activeToolCue?.holding?activeToolCue.person:undefined,
    /** One was just planted or set down: the rest stays in hand for the next click. */
    finishPlacement(){const held=placing||giving,left=held?handLeft(held,host.store().inventory,giveAmount):undefined;
      if(left)giveAmount=left.amount;else clearHand();render();},
    orderAgent:()=>ordering||undefined,
    /** Stop choosing tasks and close the card, keeping what is queued. */
    stopOrdering(){stopOrdering();},
    /** A window covers the map: nothing should float over it. */
    covering:()=>!!screen,
    /** Opens a resident's sheet, from the star beside them. */
    showPerson(id:string){open('person',id);},
    /** Missing tool balloon: player inventory beside the resident's bag, to hand it over. */
    showBag(id:string){open('bag',id);},
    /** Test door (a scene stop's `open`): shows a house's screen and, when asked, its room with the
     *  furniture — the same path as clicking the house and "Entrar". False when the house is not here.
     *  Abrir a casa já entra num fade (360 ms + 360 ms): o cômodo só é pedido depois dele, senão o
     *  pedido cairia no meio do fade e a janela ficaria na vista de fora. */
    showHouse(id:string,inside=false){
      try{if(!host.houses?.view(id))return false;}catch{return false;}
      open('house',id);
      if(inside){
        window.setTimeout(()=>{if(screen==='house'&&person===id)openNow('room',id);},900);
        /* A arte do cômodo chega do disco depois do primeiro desenho e, com a janela aberta, o quadro
           não se refaz sozinho: um segundo desenho depois de a arte chegar põe os móveis de verdade. */
        for(const at of [2600,5000])window.setTimeout(()=>{if(screen==='room'&&person===id){drawn='';render();}},at);
      }
      return true;
    },
    /** Ordering a resident onto an empty house: ask before giving it, since it cannot be undone. */
    offerHouse(site:string,agent:string){ordering='';orderOptions=[];orderStatus='';open('house',site);askOwner(agent);drawn='';render();},
    /** Sets or changes a gathering at this spot. */
    newGathering(spot:GatheringSpot){open('gathering');if(!gather?.start(spot))screen=undefined;drawn='';render();},
    chooseRest(run:(id:string)=>void){if(host.paused())return;restPick=run;restText={title:tx('hud.quem_vai_descansar'),verb:tx('hud.descansar')};open('rest');},
    /** Picks a resident for something clicked with nobody chosen. */
    choosePerson(title:string,verb:string,run:(id:string)=>void){if(host.paused())return;restPick=run;restText={title,verb};open('rest');},
    /** Starts giving an order to this resident, as the flag button does. */
    startOrder(id:string){order(id);},
    holding:()=>!!giving&&!screen,
    /** The item in the player's hand, and putting it away once something else took it. */
    givingItem:()=>screen?'':giving,
    emptyHand(){clearHand();render();},
    /** Takes an item in hand (a seed just chosen for a hole stays ready for the next ones). */
    holdItem(id:string){qtyKey='';if(handLeft(id,host.store().inventory))holdOut(id,false);else{clearHand();render();}},
    /** Something else consumed from the hand (a visitor's wish): the rest stays. */
    usedHand(){const left=giving?handLeft(giving,host.store().inventory,giveAmount):undefined;
      if(left)giveAmount=left.amount;else clearHand();render();},
    gifting:()=>!!giving&&!screen&&gift,
    offer(to:string){
      const held=giving,n=Math.max(1,Math.min(giveAmount,host.store().inventory[held]??0));
      host.exchange!(to,'inventory',{[held]:n},gift);if(gift)host.reacted?.(to,held);
      /* The rest stays in hand: the next click gives again, until it runs out. */
      const left=handLeft(held,host.store().inventory,giveAmount);
      if(left)giveAmount=left.amount;else clearHand();render();
    },
    plant(next:Seed[]){seeds=next;screen='plant';notice='';focusKey='';drawn='';render();},
    cook(next:CookBook){orderOptions=[];orderStatus='';book=next;section='';inPot=[];cookTab=next.pot?'pot':'book';recipeId=next.recipes[0]?.id??'';screen='cook';notice='';focusKey='';drawn='';render();},
    chooseOrderActions(options:OrderOption[],status=''){orderOptions=options;orderStatus=status;drawn='';render();},
    /** An order was just given: keep choosing places until the queue is full, so the next
     *  click queues the next task without pressing + again. Right click or Esc stops
     *  choosing and keeps what is already queued. */
    finishOrder(){
      const who=host.people().find(p=>p.id===ordering);
      if(!who||(who.tasks?.length??0)>=(who.slots??3))ordering='';else host.select(ordering,true);
      orderOptions=[];orderStatus='';render();
    },
    /** True when the game view should leave this action to the HUD. */
    takes:(action:string)=>fading&&action==='cancel'||free()&&(!!screen||!!builder?.active()||action==='cancel'&&(!!placing||!!ordering||!!host.selected())),
    /** Resolves when the player leaves the shop. */
    openShop(next:Shop,signal?:AbortSignal){
      endShop();
      return new Promise<void>(resolve=>{
        leftShop=resolve;shop=next;shopTab='buy';chosen=0;open('shop');
        signal?.addEventListener('abort',()=>{if(shop===next)close();},{once:true});
      });
    },
    dispose(){cancelRebind();builder?.dispose();devPanel?.dispose();endShop();abort.abort();input.dispose();root.remove();}
  };
}

