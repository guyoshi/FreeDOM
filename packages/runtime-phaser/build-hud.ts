/** Construction screens of the HUD: the build menu, choosing the spot, who builds, and what each
 * site shows on the map. Plain DOM; every rule comes from the host. */
import {baseOf} from '../core/construction.ts';
import {button,div,el,face,icon,off,span} from './ui-kit.ts';
import {BUILD_RATES,BUILD_SKILL} from '../core/construction.ts';
import type {Building} from '../core/construction.ts';
import './build-hud.css';

type Cell={x:number;y:number};
export type BuildSite=Cell&{id:string;w:number;h:number;building:Building;done:boolean;paid:boolean;progress:number;team:string[];hoursLeft:number;missing:Record<string,number>};
export type BuildPerson={id:string;name:string;portrait?:string;activity:string;progress?:number;skills:{id:string;level:number}[];inventory?:Record<string,number>;bag?:{id:string;count:number}[]};
/** Drawn by the game view on the map, under the characters. */
export type Zone=Cell&{w:number;h:number;kind:'ok'|'bad'|'site';icon:string;
  /** The building itself, shown faded where it would go. */
  image?:string};
/** A fence or gate: paid in materials, placed cell by cell. */
export type BuildPiece={id:string;name:string;cost:{item:string;count:number}[];
  /** Cell of the piece's sheet shown on its card. */
  art?:{src:string;x:number;y:number;columns:number;rows:number}};
export type BuildHost={
  pieces?:()=>BuildPiece[];
  checkPiece?:(piece:string,at:Cell)=>string;placePiece?:(piece:string,at:Cell)=>void;
  pieceAt?:(at:Cell)=>boolean;removePiece?:(at:Cell)=>void;
  buildings:()=>Building[];sites:()=>BuildSite[];
  check:(building:string,at:Cell)=>string;place:(building:string,at:Cell)=>string;
  assign:(site:string,ids:string[])=>void;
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
  held?:(action:string)=>boolean};
const CATEGORIES=[['casas','Casas'],['producao','Produção'],['fabricacao','Fabricação'],['decoracao','Decoração'],['cercas','Cercas']] as const;
export const hoursText=(h:number)=>h<1?Math.max(1,Math.ceil(h*60))+' min':(Math.ceil(h*10)/10).toLocaleString('pt-BR')+' h';

export function createBuildUi(d:Deps){
  const host=d.host;
  const layer=div('bh'),panels=div('bh-panels'),map=div('bh-map');layer.append(map,panels);d.root.append(layer);
  /** `stroke`: last cell of the line being painted with the button down. */
  let piece='',stroke:Cell|undefined;
  let mode:'none'|'menu'|'placing'|'piece'|'assign'='none',tab:Building['category']|'cercas'='producao',chosen='',cursor:Cell={x:0,y:0},assigning='',picked:string[]=[],focus='',notice='',drawn='',cards='';
  const art=(item:string)=>{const i=host.item(item);return i.image?el('img',{className:'bh-item',src:i.image,alt:i.name}):span('bh-emoji',i.icon);};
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
    if(painting&&host.pieceAt?.(at))return;
    try{const problem=host.checkPiece!(piece,at);if(problem)throw Error(problem);host.placePiece!(piece,at);notice='';}
    catch(e){notice=e instanceof Error?e.message:String(e);}
    drawn='';render();
  };
  const demolish=()=>{
    if(!host.pieceAt?.(cursor))return;
    try{host.removePiece!(cursor);notice='';}catch(e){notice=e instanceof Error?e.message:String(e);}
    drawn='';render();
  };
  const pieceArt=(p:BuildPiece)=>{const a=p.art;if(!a)return span('bh-big','🚧');const s=span('bh-piece');
    s.setAttribute('style',`background-image:url(${a.src});background-size:${a.columns*100}% ${a.rows*100}%;background-position:${a.x/(a.columns-1)*100}% ${a.y/(a.rows-1)*100}%`);return s;};
  const openMenu=()=>{d.clear();mode='menu';notice='';drawn='';render();};
  const choose=(b:Building)=>{chosen=b.id;const o=host.origin();if(o&&(cursor.x<=0||cursor.x>=o.width))cursor={x:Math.floor(o.width/2),y:Math.floor(o.height/2)};mode='placing';notice='';drawn='';render();};
  const openAssign=(id:string)=>{const s=site(id);if(!s||s.done)return;d.clear();assigning=focus=id;picked=[...s.team];mode='assign';notice='';drawn='';render();};
  const confirmPlace=()=>{
    const b=def();if(!b)return;
    try{const id=host.place(b.id,corner(b));close();openAssign(id);}
    catch(e){notice=e instanceof Error?e.message:String(e);drawn='';render();}
  };
  const start=()=>{
    if(!picked.length)return;
    try{host.assign(assigning,picked);close();}catch(e){notice=e instanceof Error?e.message:String(e);drawn='';render();}
  };
  const toggle=(id:string)=>{
    const s=site(assigning);if(!s)return;
    if(picked.includes(id))picked=picked.filter(x=>x!==id);
    else if(picked.length<s.building.builders)picked.push(id);
    else notice=`No máximo ${s.building.builders} por obra.`;
    drawn='';render();
  };
  const pill=(label:string,key:string,glyph:'check'|'close',fn:()=>void)=>button('bh-ok',label,fn,span('gh-key light pad-only',key),icon(glyph,24,'#fff'));
  const menu=()=>{
    const list=host.buildings().filter(b=>b.category===tab),pieces=tab==='cercas'?host.pieces?.()??[]:[];
    const cards=tab==='cercas'?pieces.map(p=>button('bh-card',p.name,()=>choosePiece(p),
      pieceArt(p),span('bh-name',p.name),div('bh-costs',...cost(Object.fromEntries(p.cost.map(c=>[c.item,c.count])))))):list.map(b=>button('bh-card',`${b.name}, ${b.w}×${b.h}`,()=>choose(b),
        host.art?.(b)?el('img',{className:'bh-art',src:host.art(b)!,alt:''}):span('bh-big',b.icon),span('bh-name',b.name),span('bh-size',`Espaço ${b.w}×${b.h}`),
        div('bh-costs',...cost(Object.fromEntries(b.cost.map(c=>[c.item,c.count])))),span('bh-time','🕒 '+hoursText(b.hours))));
    return [div('bh-build',
      div('bh-tabs',div('bh-tabrow',span('gh-key pad-only','L'),...CATEGORIES.map(([id,name])=>button('bh-tab'+(id===tab?' on':''),name,()=>{tab=id;drawn='';render();},name)),span('gh-key pad-only','R')),
        button('bh-x','Fechar',close,icon('close',18))),
      div('bh-cards',...(cards.length?cards:[span('bh-empty','Nada nesta categoria ainda.')])))];
  };
  const placing=()=>{
    const b=def()!,problem=notice||host.check(b.id,corner(b));
    return [div('bh-banner'+(problem?' bad':'')+(cursor.y<(host.origin()?.height??0)*.45?' low':''),span('bh-emoji',b.icon),`${b.name} · ${b.w}×${b.h}`,span('bh-why',problem||'Escolha onde construir'),...cost(Object.fromEntries(b.cost.map(c=>[c.item,c.count]))),button('bh-x','Cancelar',close,'✕')),
      div('bh-confirm pad-only',pill('Construir aqui','A','check',confirmPlace),pill('Cancelar','B','close',close))];
  };
  const laying=()=>{
    const p=pieceDef()!;
    return [div('bh-banner'+(notice?' bad':'')+(cursor.y<(host.origin()?.height??0)*.45?' low':''),pieceArt(p),p.name,span('bh-why',notice||'Clique ou arraste para construir · Y remove · botão direito cancela'),...cost(Object.fromEntries(p.cost.map(c=>[c.item,c.count]))),button('bh-x','Cancelar',close,'✕')),
      div('bh-confirm pad-only',pill('Construir','A','check',()=>lay(cursor)),button('bh-ok','Remover',demolish,span('gh-key light','Y'),'Remover'),pill('Cancelar','B','close',close))];
  };
  const bagHas=(p:BuildPerson,item:string)=>p.bag?p.bag.find(i=>i.id===item)?.count??0:p.inventory?.[item]??0;
  const assign=()=>{
    const s=site(assigning);if(!s){close();return [];}
    const all=d.people(),free=(p:BuildPerson)=>!(p.progress!==undefined&&p.progress>0)&&!/^Indo/.test(p.activity);
    const list=[...all].sort((a,b)=>Number(free(b))-Number(free(a)));
    const rate=picked.slice(0,s.building.builders).reduce((n,_,i)=>n+BUILD_RATES[i],0);
    const left=(1-s.progress)*s.building.hours,team=all.filter(p=>picked.includes(p.id));
    const lack=s.paid?{}:Object.fromEntries(s.building.cost.map(c=>[c.item,c.count-team.reduce((n,p)=>n+bagHas(p,c.item),0)] as const).filter(x=>x[1]>0));
    const go=button('bh-start','Começar obra',start,'Começar obra');
    return [div('bh-assign',
      div('bh-head',span('bh-emoji',s.building.icon),span('bh-title',s.building.name),button('bh-x','Fechar',close,icon('close',18))),
      div('bh-team',...team.map(p=>face(p,44)),...(picked.length<s.building.builders?[span('bh-plus','+')]:[])),
      div('bh-estimate','🕒 ',span('bh-hours',hoursText(rate?left/rate:left)),rate>1?el('s',{},hoursText(left)):null),
      Object.keys(lack).length&&picked.length?div('bh-lack','Falta na mochila:',...cost(lack)):null,
      div('bh-list',...list.map(p=>{
        const on=picked.includes(p.id),row=button('bh-row'+(on?' on':''),p.name,()=>toggle(p.id),face(p,40),
          div('bh-who',span('bh-name',p.name),span('bh-act',free(p)?'Livre':p.activity)),
          span('bh-skill',icon('hammer',18,'var(--gk-good-dark)'),String(p.skills.find(k=>k.id===BUILD_SKILL)?.level??0)),span('bh-check',on?'✓':''));
        row.dataset.key=p.id;return row;})),
      notice?div('bh-lack',notice):null,
      picked.length?go:off(go)),
      div('bh-confirm pad-only',pill('Começar obra','A','check',start),pill('Fechar','B','close',close))];
  };
  const render=()=>{
    layer.dataset.mode=mode;
    if(mode==='none'){if(drawn){drawn='';panels.replaceChildren();}return;}
    const b=def();
    const state=JSON.stringify([mode,tab,chosen,piece,cursor.y<(host.origin()?.height??0)*.45,assigning,picked,notice,mode==='placing'&&b?host.check(b.id,corner(b)):'',mode==='assign'?d.people().map(p=>[p.id,p.activity,p.progress,p.bag,p.inventory]):0]);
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
    const state=JSON.stringify([show&&[show.id,show.progress,show.team,show.hoursLeft,show.missing],waiting]);
    if(state!==cards){
      cards=state;map.replaceChildren();
      if(show){
        const team=people.filter(p=>show.team.includes(p.id)),rates=BUILD_RATES.slice(0,team.length).reduce((a,b)=>a+b,0),next=BUILD_RATES[team.length];
        const card=div('bh-site',div('bh-head',span('bh-title',show.building.name),span('','🕒 '+hoursText(show.hoursLeft))),
          el('div',{className:'gh-work bh-ring',style:`--p:${show.progress}`},'🔨'),
          div('bh-team',...team.map(p=>face(p,32)),button('bh-plus','Chamar construtores',()=>openAssign(show.id),'+')),
          Object.keys(show.missing).length?div('bh-lack','Falta:',...cost(show.missing)):null,
          next&&team.length<show.building.builders&&team.length?span('bh-small',`+1 ajudante: ${hoursText(show.hoursLeft*rates/(rates+next))}`):team.length?null:span('bh-small','Ninguém construindo'));
        card.dataset.site=show.id;map.append(card);
      }
      for(const w of waiting){const balloon=div('bh-balloon',div('bh-bubble',...Object.keys(w.missing).map(id=>span('bh-cost',art(id),String(w.missing[id])))));balloon.dataset.who=w.id;balloon.title='Falta material';map.append(balloon);}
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
      const list:Zone[]=host.sites().filter(s=>!s.done).map(s=>({x:s.x,y:s.y,w:s.w,h:s.h,kind:'site',icon:s.team.length?'':'🏗️',image:s.building.siteImage}));
      const b=def();
      if(mode==='piece')list.push({x:cursor.x,y:cursor.y,w:1,h:1,kind:host.pieceAt?.(cursor)||!host.checkPiece!(piece,cursor)?'ok':'bad',icon:''});
      if(mode==='placing'&&b){const at=corner(b);list.push({...baseOf({...at,w:b.w,h:b.h}),kind:host.check(b.id,at)?'bad':'ok',icon:b.icon,image:host.art?.(b)});}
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
