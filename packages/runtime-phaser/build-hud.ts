/** Construction screens of the HUD: the build menu, choosing the spot, who builds, and what each
 * site shows on the map. Plain DOM; every rule comes from the host. */
import {button,div,el,face,icon,off,span} from './ui-kit.ts';
import {BUILD_RATES,BUILD_SKILL} from '../core/construction.ts';
import type {Building} from '../core/construction.ts';
import {iconNode,iconVersion} from './icon-resolver.ts';
import './build-hud.css';
import {t as tx,tf} from '../core/strings.ts';

type Cell={x:number;y:number};
export type BuildSite=Cell&{id:string;w:number;h:number;building:Building;done:boolean;paid:boolean;progress:number;team:string[];hoursLeft:number;missing:Record<string,number>};
export type BuildPerson={id:string;name:string;portrait?:string;activity:string;progress?:number;skills:{id:string;level:number}[];inventory?:Record<string,number>;bag?:{id:string;count:number}[]};
/** Drawn by the game view on the map, under the characters. */
export type Zone=Cell&{w:number;h:number;kind:'ok'|'bad'|'site';icon:string;
  /** The building itself, shown faded where it would go. */
  image?:string;/** Worksite presentation only; other map zones keep their original style. */
  construction?:'placement'|'site';id?:string;progress?:number;paid?:boolean;siteImage?:string};
/** A fence or gate: paid in materials, placed cell by cell. */
export type BuildPiece={id:string;name:string;
  /** Built once per choice, listed under Produção. */
  single?:boolean;
  /** Which tab lists it, when the shape alone does not say. */
  tab?:'fabricacao'|'estruturas'|'decoracao';cost:{item:string;count:number}[];
  /** Cell of the piece's sheet shown on its card. */
  art?:{src:string;x:number;y:number;w?:number;h?:number;columns:number;rows:number}};
export type BuildHost={
  pieces?:()=>BuildPiece[];
  checkPiece?:(piece:string,at:Cell)=>string;placePiece?:(piece:string,at:Cell)=>void;
  pieceAt?:(at:Cell)=>boolean;removePiece?:(at:Cell)=>void;
  /** How much of a material the player can spend; `carried` also counts what the characters hold. */
  stock?:(item:string,carried:boolean)=>number;
  buildings:()=>Building[];sites:()=>BuildSite[];
  check:(building:string,at:Cell)=>string;place:(building:string,at:Cell)=>string;
  assign:(site:string,ids:string[])=>void;
  /** Time paused: placing stays the player's, calling builders waits. */
  paused?:()=>boolean;
  item:(id:string)=>{name:string;icon:string;image?:string};
  /** Picture of the finished building, when it has one of its own. */
  art?:(building:Building)=>string|undefined;
  /** Top left of the map and the cell size, inside the HUD's parent; plus the map size. */
  origin:()=>{x:number;y:number;cell:number;width:number;height:number}|undefined;
};
type Deps={root:HTMLElement;host:BuildHost;people:()=>BuildPerson[];anchor:(id:string)=>{x:number;y:number;cell:number}|undefined;
  /** Closes other HUD screens and releases the picked character. */
  clear:()=>void;error:(e:unknown)=>void;scale:()=>number;
  /** Whether the button of an action is being held. */
  held?:(action:string)=>boolean;discover?:()=>string|undefined};
const CATEGORIES=[['casas',tx('construir.edificios'),'bed'],['producao',tx('construir.producao'),'sprout'],['fabricacao',tx('construir.fabricacao'),'hammer'],['estruturas',tx('construir.cercas_e_caminhos'),'flag'],['decoracao',tx('construir.decoracao'),'happy']] as const;
export const hoursText=(h:number)=>h<1?Math.max(1,Math.ceil(h*60))+' min':(Math.ceil(h*10)/10).toLocaleString('pt-BR')+' h';

export function createBuildUi(d:Deps){
  const host=d.host;
  const layer=div('bh'),panels=div('bh-panels'),map=div('bh-map');layer.append(map,panels);d.root.append(layer);
  /** `stroke`: last cell of the line being painted with the button down. */
  let piece='',stroke:Cell|undefined;
  let mode:'none'|'menu'|'placing'|'piece'|'assign'='none',tab:Building['category']='producao',selected='',chosen='',cursor:Cell={x:0,y:0},assigning='',picked:string[]=[],focus='',notice='',drawn='',cards='';
  /** Missing-material balloons, kept by who so each can crumple away. */
  const balloons=new Map<string,{el:HTMLElement;bubble:HTMLElement;sign:string;want:string;missing:Record<string,number>;timer?:ReturnType<typeof setTimeout>}>();
  const art=(item:string)=>{const i=host.item(item);return i.image?el('img',{className:'bh-item',src:i.image,alt:i.name}):iconNode(i.icon,{className:'bh-emoji',label:i.name});};
  const cost=(list:Record<string,number>)=>Object.entries(list).map(([id,n])=>{const s=span('bh-cost',art(id),String(n));s.title=host.item(id).name;return s;});
  const def=()=>host.buildings().find(b=>b.id===chosen);
  const site=(id:string)=>host.sites().find(s=>s.id===id);
  /** The footprint follows the pointer by its middle. */
  const corner=(b:Building)=>({x:cursor.x-Math.floor(b.w/2),y:cursor.y-Math.floor(b.h/2)});
  const close=()=>{mode='none';notice='';drawn='';stroke=undefined;panels.replaceChildren();};
  const pieceDef=()=>host.pieces?.().find(p=>p.id===piece);
  const centre=()=>{const o=host.origin();if(o&&(cursor.x<=0||cursor.x>=o.width))cursor={x:Math.floor(o.width/2),y:Math.floor(o.height/2)};};
  const choosePiece=(p:BuildPiece)=>{piece=p.id;centre();mode='piece';notice='';drawn='';render();};
  /** `painting`: crossing a piece already built is not worth a warning. */
  const lay=(at:Cell,painting=false)=>{
    // Crossing what is already there; a path may still go under a fence.
    if(painting&&host.pieceAt?.(at)&&host.checkPiece!(piece,at))return;
    try{const problem=host.checkPiece!(piece,at);if(problem)throw Error(problem);host.placePiece!(piece,at);notice='';}
    catch(e){notice=e instanceof Error?e.message:String(e);drawn='';render();return;}
    if(pieceDef()?.single){close();return;}
    drawn='';render();
  };
  const demolish=()=>{
    if(!host.pieceAt?.(cursor))return;
    try{host.removePiece!(cursor);notice='';}catch(e){notice=e instanceof Error?e.message:String(e);}
    drawn='';render();
  };
  const pieceArt=(p:BuildPiece)=>{const a=p.art;if(!a)return span('bh-big',iconNode('🚧',{label:tx('construir.sem_arte_ainda')}));const s=span('bh-piece');
    // A tall or wide piece covers more than one cell of its sheet: show all of it, in its own proportion.
    const w=a.w??1,h=a.h??1,at=(v:number,all:number)=>all>0?v/all*100:0;
    s.setAttribute('style',`background-image:url(${a.src});background-size:${a.columns/w*100}% ${a.rows/h*100}%;background-position:${at(a.x,a.columns-w)}% ${at(a.y,a.rows-h)}%${w===h?'':`;width:auto;aspect-ratio:${w}/${h}`}`);return s;};
  const openMenu=()=>{d.clear();mode='menu';notice='';drawn='';
    // Open on a tab that has something to build.
    const wanted=d.discover?.(),suggested=host.buildings().find(b=>b.id===wanted);if(suggested){tab=suggested.category;selected='b:'+suggested.id;}
    if(!entries(tab).length)tab=CATEGORIES.find(([id])=>entries(id).length)?.[0]??tab;
    render();};
  const choose=(b:Building)=>{chosen=b.id;const o=host.origin();if(o&&(cursor.x<=0||cursor.x>=o.width))cursor={x:Math.floor(o.width/2),y:Math.floor(o.height/2)};mode='placing';notice='';drawn='';render();};
  const openAssign=(id:string)=>{const s=site(id);if(!s||s.done)return;d.clear();assigning=focus=id;picked=[...s.team];mode='assign';notice='';drawn='';render();};
  const confirmPlace=()=>{
    const b=def();if(!b)return;
    try{const id=host.place(b.id,corner(b));close();openAssign(id);}
    catch(e){notice=e instanceof Error?e.message:String(e);drawn='';render();}
  };
  const start=()=>{
    if(!picked.length||host.paused?.())return;
    try{host.assign(assigning,picked);close();}catch(e){notice=e instanceof Error?e.message:String(e);drawn='';render();}
  };
  const toggle=(id:string)=>{
    const s=site(assigning);if(!s)return;
    if(picked.includes(id))picked=picked.filter(x=>x!==id);
    else if(picked.length<s.building.builders)picked.push(id);
    else notice=tf('construir.no_maximo',{n:s.building.builders});
    drawn='';render();
  };
  const pill=(label:string,key:string,glyph:'check'|'close',fn:()=>void)=>button('bh-ok',label,fn,span('gh-key light pad-only',key),icon(glyph,24,'#fff'));
  type Entry={key:string;name:string;description:string;w:number;h:number;time:string;builders:string;built:boolean;
    cost:{item:string;count:number}[];picture:(big:boolean)=>HTMLElement;
    /** A piece is paid on the spot; a building is paid by whoever goes to work on it. */
    paidNow:boolean;go:()=>void};
  const buildingDescription=(b:Building)=>b.description??(
    b.house?tx('construir.um_abrigo_permanente_para_um_morador'):
    b.opens==='warehouse'||b.slots?tx('construir.guarde_recursos_da_comunidade_em_um_so_lugar'):
    b.market?tx('construir.moradores_compram_aqui_o_que_precisam'):
    b.recycle?tx('construir.transforma_itens_em_outros_recursos'):
    b.category==='fabricacao'?tx('construir.transforma_recursos_em_itens_novos'):
    b.category==='producao'?tx('construir.produz_recursos_para_a_comunidade'):
    b.category==='decoracao'?tx('construir.decora_e_deixa_o_lugar_mais_agradavel'):
    b.category==='estruturas'?tx('construir.organiza_caminhos_e_limites_do_lugar'):
    tx('construir.uma_nova_estrutura_para_desenvolver_o_lugar'));
  const entries=(at:Building['category']):Entry[]=>[
    ...(host.pieces?.()??[]).filter(p=>at===(p.tab??(p.single?'fabricacao':'estruturas'))).map(p=>({key:'p:'+p.id,name:p.name,
      description:tx('construir.colocado_na_hora_pago_com_o_que_voce_ja_tem'),w:1,h:1,time:tx('construir.na_hora'),builders:'—',built:false,
      cost:p.cost,paidNow:true,go:()=>choosePiece(p),picture:()=>pieceArt(p)})),
    ...host.buildings().filter(b=>b.category===at&&!b.shelter).map(b=>({key:'b:'+b.id,name:b.name,description:buildingDescription(b),
      w:b.w,h:b.h,time:hoursText(b.hours),builders:b.minBuilders&&b.minBuilders>1?`${b.minBuilders}–${b.builders}`:String(b.builders),
      built:host.sites().some(site=>site.building.id===b.id&&site.done),
      cost:b.cost,paidNow:false,go:()=>choose(b),
      picture:()=>host.art?.(b)?el('img',{className:'bh-art',src:host.art(b)!,alt:''}):span('bh-big',iconNode(b.icon,{label:b.name}))}))];
  /** A piece is paid from the inventory and warehouse; a building also from the builders' bags. */
  const owned=(item:string,e:Entry)=>host.stock?.(item,!e.paidNow)??0;
  const missing=(e:Entry)=>e.cost.some(c=>owned(c.item,e)<c.count);
  const status=(e:Entry)=>e.built?tx('construir.construido'):missing(e)?tx('construir.faltam_materiais'):tx('construir.materiais_disponiveis');
  const details=(e:Entry)=>{
    const materials=[...e.cost].sort((a,b)=>a.item.localeCompare(b.item)).map(c=>{
      const have=owned(c.item,e),name=host.item(c.item).name;
      const row=div('bh-material'+(have>=c.count?' enough':''),art(c.item),el('b',{},`${have} / ${c.count}`));
      row.title=`${name}: ${have} de ${c.count}`;row.setAttribute('aria-label',row.title);return row;
    });
    const lack=e.paidNow&&missing(e);
    const go=button('bh-start'+(e.key==='b:'+d.discover?.()?' gh-discovery':''),tx('construir.construir'),e.go,
      ...(lack?[tx('construir.faltam_materiais')]:[icon('hammer',18),tx('construir.construir')]));
    const spec=(label:string,value:string)=>{const cell=div('bh-spec',el('strong',{},value));
      cell.title=label;cell.setAttribute('aria-label',label);return cell;};
    return [
      div('bh-recipe-hero',div('bh-hero-art',e.picture(true)),span('bh-title',e.name)),
      div('bh-specs',spec(tx('construir.espaco'),`${e.w} × ${e.h}`),spec(tx('construir.tempo'),e.time),spec(tx('construir.moradores_necessarios'),e.builders)),
      div('bh-materials-title',tx('construir.materiais')),
      div('bh-materials',...(materials.length?materials:[div('bh-muted',tx('construir.sem_materiais'))])),
      lack?off(go):go,
      el('details',{className:'bh-bio'},el('summary',{},tx('construir.sobre_o_projeto')),
        el('p',{className:'bh-description'},e.description))];
  };
  const menu=()=>{
    const list=entries(tab);
    if(!list.some(e=>e.key===selected))selected=list[0]?.key??'';
    const detail=div('bh-detail');
    /** Updates in place: rebuilding the menu here would swallow the click that is under way. */
    const select=(e:Entry)=>{
      if(selected===e.key&&detail.childElementCount)return;
      selected=e.key;detail.replaceChildren(...details(e));
      for(const tile of tiles)tile.classList.toggle('on',tile.dataset.key===selected);
    };
    const tiles:HTMLButtonElement[]=list.map(e=>{
      const tile=button('bh-card'+(e.key===selected?' on':'')+(missing(e)?' lack':'')+(e.key==='b:'+d.discover?.()?' gh-discovery':''),e.name,()=>{
        select(e);
        // On a controller A on the tile builds; with a mouse, the first click only shows it.
        if(document.body.dataset.device==='pad'&&!(e.paidNow&&missing(e)))e.go();
      },div('bh-thumb',e.picture(false)),span('bh-name',e.name),
        span('bh-status'+(e.built?' built':missing(e)?' lack':' ready'),e.built||!missing(e)?icon('check',12):'!'));
      tile.title=`${e.name} — ${status(e)}`;tile.dataset.key=e.key;tile.onfocus=()=>select(e);tile.ondblclick=()=>{if(!(e.paidNow&&missing(e)))e.go();};
      return tile;
    });
    const current=list.find(e=>e.key===selected);if(current)detail.append(...details(current));
    return [div('bh-build',
      div('bh-build-head',span('bh-window-title',tx('construir.construir')),button('bh-x',tx('construir.fechar'),close,icon('close',18))),
      div('bh-tabs',span('gh-key pad-only','L'),...CATEGORIES.map(([id,name,glyph])=>
        button('bh-tab'+(id===tab?' on':''),name,()=>{tab=id;drawn='';render();},icon(glyph,20),...(id===tab?[name]:[]))),span('gh-key pad-only','R')),
      div('bh-build-layout',
        div('bh-projects',
          div('bh-cards',...(tiles.length?tiles:[span('bh-empty',tx('construir.nenhum_projeto_disponivel'))]))),
        current?detail:div('bh-detail bh-empty',tx('construir.escolha_outra_categoria'))))];
  };
  const placing=()=>{
    const b=def()!,problem=notice||host.check(b.id,corner(b));
    return [div('bh-banner'+(problem?' bad':'')+(cursor.y<(host.origin()?.height??0)*.45?' low':''),iconNode(b.icon,{className:'bh-emoji'}),`${b.name} · ${b.w}×${b.h}`,span('bh-why',problem||tx('construir.escolha_onde_construir')),...cost(Object.fromEntries(b.cost.map(c=>[c.item,c.count]))),button('bh-x',tx('construir.cancelar'),close,icon('close',16))),
      div('bh-confirm pad-only',pill(tx('construir.construir_aqui'),'A','check',confirmPlace),pill(tx('construir.cancelar'),'B','close',close))];
  };
  const laying=()=>{
    const p=pieceDef()!;
    return [div('bh-banner'+(notice?' bad':'')+(cursor.y<(host.origin()?.height??0)*.45?' low':''),pieceArt(p),p.name,span('bh-why',notice||(p.single?tx('construir.clique_para_construir_y_remove_botao_direito_cancela'):tx('construir.clique_ou_arraste_para_construir_y_remove_botao_direito_cancela'))),...cost(Object.fromEntries(p.cost.map(c=>[c.item,c.count]))),button('bh-x',tx('construir.cancelar'),close,icon('close',16))),
      div('bh-confirm pad-only',pill(tx('construir.construir'),'A','check',()=>lay(cursor)),button('bh-ok',tx('construir.remover'),demolish,span('gh-key light','Y'),tx('construir.remover')),pill(tx('construir.cancelar'),'B','close',close))];
  };
  const bagHas=(p:BuildPerson,item:string)=>p.bag?p.bag.find(i=>i.id===item)?.count??0:p.inventory?.[item]??0;
  const assign=()=>{
    const s=site(assigning);if(!s){close();return [];}
    const all=d.people(),free=(p:BuildPerson)=>!(p.progress!==undefined&&p.progress>0)&&!/^Indo/.test(p.activity);
    const list=[...all].sort((a,b)=>Number(free(b))-Number(free(a)));
    const rate=picked.slice(0,s.building.builders).reduce((n,_,i)=>n+BUILD_RATES[i],0);
    const left=(1-s.progress)*s.building.hours,team=all.filter(p=>picked.includes(p.id));
    const lack=s.paid?{}:Object.fromEntries(s.building.cost.map(c=>[c.item,c.count-team.reduce((n,p)=>n+bagHas(p,c.item),0)] as const).filter(x=>x[1]>0));
    const go=button('bh-start',tx('construir.comecar_obra'),start,tx('construir.comecar_obra'));
    return [div('bh-assign',
      div('bh-head',iconNode(s.building.icon,{className:'bh-emoji'}),span('bh-title',s.building.name),button('bh-x',tx('construir.fechar'),close,icon('close',18))),
      div('bh-team',...team.map(p=>face(p,44)),...(picked.length<s.building.builders?[span('bh-plus',icon('plus',20))]:[])),
      div('bh-estimate',iconNode('🕒',{size:18,label:tx('construir.tempo_estimado')}),span('bh-hours',hoursText(rate?left/rate:left)),rate>1?el('s',{},hoursText(left)):null),
      Object.keys(lack).length&&picked.length?div('bh-lack',tx('construir.falta_na_mochila'),...cost(lack)):null,
      div('bh-list',...list.map(p=>{
        const on=picked.includes(p.id),row=button('bh-row'+(on?' on':''),p.name,()=>toggle(p.id),face(p,40),
          div('bh-who',span('bh-name',p.name),span('bh-act',free(p)?tx('construir.livre'):p.activity)),
          span('bh-skill',icon('hammer',18,'var(--gk-good-dark)'),String(p.skills.find(k=>k.id===BUILD_SKILL)?.level??0)),span('bh-check',on?icon('check',16):''));
        row.dataset.key=p.id;return row;})),
      notice?div('bh-lack',notice):null,
      picked.length?off(go,host.paused?.()):off(go)),
      div('bh-confirm pad-only',off(pill(tx('construir.comecar_obra'),'A','check',start),host.paused?.()),pill(tx('construir.fechar'),'B','close',close))];
  };
  const render=()=>{
    
    layer.dataset.mode=mode;
    if(mode==='none'){if(drawn){drawn='';panels.replaceChildren();}return;}
    const b=def();
    const state=JSON.stringify([mode,tab,chosen,piece,cursor.y<(host.origin()?.height??0)*.45,assigning,picked,notice,mode==='placing'&&b?host.check(b.id,corner(b)):'',host.paused?.(),mode==='assign'?d.people().map(p=>[p.id,p.activity,p.progress,p.bag,p.inventory]):0,mode==='menu'?[d.discover?.(),entries(tab).map(e=>e.cost.map(c=>owned(c.item,e)))]:0,iconVersion()]);
    if(state===drawn)return;drawn=state;
    const active=document.activeElement as HTMLElement|null,key=active&&panels.contains(active)?active.dataset.key??active.getAttribute('aria-label'):'';
    panels.replaceChildren(...(mode==='menu'?menu():mode==='placing'?placing():mode==='piece'?laying():assign()));
    if(mode==='menu'||mode==='assign'){
      const all=Array.from(panels.querySelectorAll<HTMLElement>('button:not(:disabled)'));
      (all.find(x=>(x.dataset.key??x.getAttribute('aria-label'))===key)??panels.querySelector<HTMLElement>('.bh-card,.bh-row')??all[0])?.focus({preventScroll:true});
    }
  };
  /** Cards beside the unfinished site in focus, and what waiting builders lack. */
  const onMap=()=>{
    const o=host.origin(),people=d.people();
    const current=host.sites().find(s=>!s.done&&s.id===focus);
    const show=o&&mode==='none'?current:undefined;
    const waiting=host.sites().filter(s=>Object.keys(s.missing).length).flatMap(s=>s.team.filter(id=>people.find(p=>p.id===id)?.activity==='Sem material').map(id=>({id,missing:s.missing})));
    const state=JSON.stringify([show&&[show.id,show.progress,show.team,show.hoursLeft,show.missing],waiting,iconVersion()]);
    if(state!==cards){
      cards=state;
      map.querySelector('.bh-site')?.remove();
      if(show){
        const team=people.filter(p=>show.team.includes(p.id)),rates=BUILD_RATES.slice(0,team.length).reduce((a,b)=>a+b,0),next=BUILD_RATES[team.length];
        const card=div('bh-site',div('bh-head',span('bh-title',show.building.name),span('',iconNode('🕒',{size:16}),' '+hoursText(show.hoursLeft))),
          el('div',{className:'gh-work bh-ring',style:`--p:${show.progress}`},iconNode('🔨',{size:24})),
          div('bh-team',...team.map(p=>face(p,32)),button('bh-plus',tx('construir.chamar_construtores'),()=>openAssign(show.id),icon('plus',20))),
          Object.keys(show.missing).length?div('bh-lack',tx('construir.falta'),...cost(show.missing)):null,
          next&&team.length<show.building.builders&&team.length?span('bh-small',`+1 ajudante: ${hoursText(show.hoursLeft*rates/(rates+next))}`):team.length?null:span('bh-small',tx('construir.ninguem_construindo')));
        card.dataset.site=show.id;map.append(card);
      }
      /* Balloons rise uncrumpling and crumple away before they go, or
         before a changed one takes their place. */
      const still=typeof matchMedia!=='undefined'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
      const fill=(b:HTMLElement,missing:Record<string,number>)=>b.replaceChildren(
        ...Object.keys(missing).map(id=>span('bh-cost',art(id),String(missing[id]))));
      const desired=new Map(waiting.map(w=>[w.id,w.missing]));
      for(const [id,missing] of desired){
        const sign=JSON.stringify(missing);let held=balloons.get(id);
        if(!held){
          const bubble=div('bh-bubble rising'),el2=div('bh-balloon',bubble);
          el2.dataset.who=id;el2.title=tx('construir.falta_material');fill(bubble,missing);map.append(el2);
          balloons.set(id,held={el:el2,bubble,sign,want:sign,missing});
          continue;
        }
        held.want=sign;held.missing=missing;
        if(held.timer){clearTimeout(held.timer);held.timer=undefined;}
        if(sign===held.sign&&held.bubble.classList.contains('leaving')){
          held.bubble.classList.remove('leaving');
          held.bubble.classList.remove('rising');void held.bubble.offsetWidth;held.bubble.classList.add('rising');
        }else if(sign!==held.sign){
          if(still){held.sign=sign;fill(held.bubble,missing);}
          else{
            held.bubble.classList.remove('rising');held.bubble.classList.add('leaving');
            held.timer=setTimeout(()=>{held!.timer=undefined;held!.sign=held!.want;
              fill(held!.bubble,held!.missing);held!.bubble.classList.remove('leaving');
              held!.bubble.classList.remove('rising');void held!.bubble.offsetWidth;held!.bubble.classList.add('rising');},240);
          }
        }
      }
      for(const [id,held] of balloons){
        if(desired.has(id))continue;
        held.want='';
        if(still){held.el.remove();balloons.delete(id);continue;}
        if(!held.timer){
          held.bubble.classList.remove('rising');held.bubble.classList.add('leaving');
          held.timer=setTimeout(()=>{held.el.remove();balloons.delete(id);},240);
        }
      }
    }
    const k=d.scale()||1;layer.style.setProperty('--k',String(k));
    for(const n of Array.from(map.children) as HTMLElement[]){
      if(n.dataset.who){const at=d.anchor(n.dataset.who);n.hidden=!at;if(at)n.style.transform=`translate(${at.x+at.cell/2}px,${at.y-at.cell*1.5}px) scale(${k}) translate(-50%,-100%)`;}
      else if(show&&o){
        const right=o.x+(show.x+show.w)*o.cell+10,width=250*k,wide=d.root.clientWidth;
        const x=right+width>wide-8?o.x+show.x*o.cell-10-width:right,height=n.offsetHeight*k,y=Math.max(96*k,Math.min(d.root.clientHeight-110*k-height,o.y+show.y*o.cell-20));
        n.style.transform=`translate(${x}px,${y}px) scale(${k})`;
      }
    }
  };
  const steer=(dx:number,dy:number)=>{
    const all=Array.from(panels.querySelectorAll<HTMLElement>('button:not(:disabled)')),from=document.activeElement as HTMLElement;
    if(!all.includes(from)){all[0]?.focus();return;}
    const mid=(n:HTMLElement)=>{const r=n.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2];},[x,y]=mid(from);
    all.map(n=>{const [a,b]=mid(n),along=(a-x)*dx+(b-y)*dy;return {n,along,score:along+(Math.abs((a-x)*dy)+Math.abs((b-y)*dx))*2};}).filter(c=>c.along>4).sort((a,b)=>a.score-b.score)[0]?.n.focus();
  };
  const DIR:Record<string,[number,number]>={up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]};
  return {
    open:openMenu,close,assign:openAssign,render,
    /** `covered`: a full screen is open over the island, so nothing floats on top of it. */
    frame(covered=false){render();onMap();map.hidden=covered;},
    /** The menu or the builder window is up: the island waits. */
    busy:()=>mode==='menu'||mode==='assign',
    placing:()=>mode==='placing'||mode==='piece',
    /** The building cannot go where the pointer is. */
    invalid:()=>mode==='piece'?!host.pieceAt?.(cursor)&&!!host.checkPiece!(piece,cursor):mode==='placing'&&!!(notice||host.check(def()!.id,corner(def()!))),
    active:()=>mode!=='none',
    /** The site under the pointer shows its card; anywhere else hides it. */
    focus(id:string){focus=id;},
    hover(at:Cell){if((mode==='placing'||mode==='piece')&&(at.x!==cursor.x||at.y!==cursor.y)){cursor=at;notice='';if(mode==='piece'&&d.held?.('alt'))demolish();render();}},
    click(at:Cell){cursor=at;if(mode==='piece'){stroke=at;lay(at);}else confirmPlace();},
    /** The pointer moved with its button down: build along the way, one side-by-side cell at a time. */
    drag(at:Cell){
      if(mode!=='piece'||!stroke)return;
      const step={...stroke};
      while(step.x!==at.x||step.y!==at.y){
        const dx=at.x-step.x,dy=at.y-step.y;
        if(Math.abs(dx)>=Math.abs(dy))step.x+=Math.sign(dx);else step.y+=Math.sign(dy);
        cursor={...step};lay(cursor,true);
      }
      stroke={...at};
    },
    endDrag(){stroke=undefined;},
    zones():Zone[]{
      const list:Zone[]=host.sites().filter(s=>!s.done).map(s=>({x:s.x,y:s.y,w:s.w,h:s.h,kind:'site',icon:'',construction:'site',id:s.id,progress:s.progress,paid:s.paid,siteImage:s.building.siteImage,image:s.progress>=.75?host.art?.(s.building):undefined}));
      const b=def();
      if(mode==='piece')list.push({x:cursor.x,y:cursor.y,w:1,h:1,kind:host.pieceAt?.(cursor)||!host.checkPiece!(piece,cursor)?'ok':'bad',icon:'',construction:'placement',id:'piece'});
      if(mode==='placing'&&b){const at=corner(b);list.push({...at,w:b.w,h:b.h,kind:host.check(b.id,at)?'bad':'ok',icon:b.icon,image:host.art?.(b),construction:'placement',id:b.id});}
      return list;
    },
    /** A controller or key action while a build screen is up. True when it was used. */
    press(action:string,keyboard:boolean){
      if(mode==='none')return false;
      if(action==='back'){close();return true;}
      if(mode==='piece'){
        if(action==='select'){lay(cursor);return true;}
        if(action==='alt'){demolish();return true;}
        const dir=DIR[action];if(dir){const o=host.origin();if(o){cursor={x:Math.max(0,Math.min(o.width-1,cursor.x+dir[0])),y:Math.max(0,Math.min(o.height-1,cursor.y+dir[1]))};notice='';
          if(d.held?.('alt'))demolish();else if(d.held?.('select'))lay(cursor,true);drawn='';render();}}
        return true;
      }
      if(mode==='placing'){
        if(action==='select'){confirmPlace();return true;}
        const dir=DIR[action];if(dir){const o=host.origin();if(o)cursor={x:Math.max(0,Math.min(o.width-1,cursor.x+dir[0])),y:Math.max(0,Math.min(o.height-1,cursor.y+dir[1]))};notice='';render();return true;}
        return true;
      }
      if(mode==='menu'&&(action==='prev'||action==='next')){const at=CATEGORIES.findIndex(c=>c[0]===tab);tab=CATEGORIES[(at+(action==='next'?1:-1)+CATEGORIES.length)%CATEGORIES.length][0];drawn='';render();return true;}
      if(action==='select'){if(!keyboard)(document.activeElement as HTMLElement|null)?.click();return true;}
      const dir=DIR[action];if(dir)steer(...dir);
      return true;
    },
    dispose(){layer.remove();}
  };
}
export type BuildUi=ReturnType<typeof createBuildUi>;
