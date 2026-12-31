/** Salvar / Carregar: the three islands and their slots, in the game's
 *  glass menus. Load shows the island cards over the selected island's
 *  three slots; save shows the current island and its manual slots, with
 *  the autosave present but protected. Confirmations and the autosave
 *  toast live here too, so title and pause share one screen. The mockup
 *  is Tidepaws-save-mockup.html; the rules are in docs/SAVE.md. */
import {h} from './dom.ts';
import {icon} from '../runtime-phaser/ui-kit.ts';
import {applyMenuQuality} from '../runtime-phaser/prefs.ts';
import {dayHour,playTime,savedDate,slotLabel,SLOT_KINDS,
  type IslandView, type SaveSlots, type SlotKind, type SlotMeta} from './save-slots.ts';
import './save-screen.css';

export type CurrentIsland={island:number;name:string;day:number;hour:number;
  residents:number;playMs:number;thumb?:string};
export type SaveScreenHost={
  slots:SaveSlots;
  mode:'load'|'save';
  /** Playing right now: loading asks before discarding unsaved changes. */
  inGame?:boolean;
  hasUnsavedChanges?:()=>boolean;
  current?:CurrentIsland;
  onLoad:(island:number,kind:SlotKind)=>void;
  onSaveManual?:(kind:SlotKind)=>Promise<boolean>;
  onNewIsland?:(island:number)=>void;
  onClose:()=>void;
};

const residents=(n:number)=>n+(n===1?' morador':' moradores');
const thumb=(meta:SlotMeta|undefined,className:string)=>{
  const box=h('span',{className:className+(meta?.thumb?'':' empty')},meta?.thumb?null:'+');
  if(meta?.thumb)box.style.backgroundImage=`url("${meta.thumb}")`;
  return box;
};

/** One confirmation in the glass style: title, one short line, Cancelar
 *  and the action. Resolves true only on the action button. */
export function confirmDialog(parent:HTMLElement,
    ask:{title:string;text:string;confirm:string}):Promise<boolean>{
  return new Promise(resolve=>{
    const done=(ok:boolean)=>{root.remove();resolve(ok);};
    const cancel=h('button',{type:'button',className:'gh-pill',onclick:()=>done(false)},'Cancelar');
    const confirm=h('button',{type:'button',className:'gh-pill yellow',onclick:()=>done(true)},ask.confirm);
    const root=h('div',{className:'gh save-confirm'},
      h('div',{className:'save-confirm-box',role:'alertdialog',ariaLabel:ask.title},
        h('h3',{},ask.title),h('p',{},ask.text),
        h('div',{className:'save-confirm-buttons'},cancel,confirm)));
    root.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();done(false);}});
    parent.append(root);applyMenuQuality(root);cancel.focus();
  });
}

/** The autosave toast, bottom right: spinning while it writes, then
 *  "Jogo salvo" or "Não foi possível salvar", and gone by itself. */
export function mountSaveToast(parent:HTMLElement){
  const root=h('div',{className:'gh save-toast',role:'status',hidden:true});
  parent.append(root);applyMenuQuality(root);
  let token=0,timer=0;
  const show=(state:'saving'|'saved'|'error'|'manual')=>{
    const mine=++token;clearTimeout(timer);
    root.hidden=false;
    root.className='gh save-toast '+state;
    const glyph=state==='saving'?'sync':state==='error'?'alert':'check';
    const text=state==='saving'?'Salvando automaticamente…'
      :state==='error'?'Não foi possível salvar'
      :state==='manual'?'Partida salva':'Jogo salvo';
    root.replaceChildren(h('span',{className:'save-toast-circle'},icon(glyph,23)),
      h('span',{},text));
    if(state!=='saving')timer=window.setTimeout(()=>{
      if(token===mine)root.hidden=true;},state==='error'?3600:2200);
  };
  return {root,show,dispose:()=>{token++;clearTimeout(timer);root.remove();}};
}

export function mountSaveScreen(parent:HTMLElement,host:SaveScreenHost){
  const root=h('div',{className:'gh save-screen'});
  let selected=host.mode==='save'&&host.current?host.current.island:host.slots.lastIsland;
  let busy=false;

  const islandCard=(view:IslandView)=>{
    const newest=view.newest;
    const card=h('button',{type:'button',
      className:'save-island'+(view.island===selected?' selected':'')+(view.empty?' empty':''),
      onclick:()=>{selected=view.island;render();}},
      thumb(newest,'save-island-thumb'),
      view.lastPlayed?h('span',{className:'save-badge'},'Última partida'):null,
      h('span',{className:'save-island-info'},
        h('strong',{},view.name),
        h('small',{},view.empty?'Espaço livre'
          :dayHour(newest!.day,newest!.hour)+' · '+residents(newest!.residents))));
    card.setAttribute('aria-pressed',String(view.island===selected));
    return card;
  };

  const slotRow=(view:IslandView,kind:SlotKind)=>{
    const meta=view.slots[SLOT_KINDS.indexOf(kind)];
    const saving=host.mode==='save';
    const action=h('button',{type:'button',className:'gh-pill save-action'+
      ((kind==='auto'&&!saving)||(saving&&!meta)?' yellow':'')},
      saving?kind==='auto'?'Automático':meta?'Sobrescrever':'Salvar'
        :meta?'Carregar':'Vazio') as HTMLButtonElement;
    if(saving&&kind==='auto')action.disabled=true;
    if(!saving&&!meta)action.disabled=true;
    action.onclick=async()=>{
      if(busy)return;
      if(!saving){
        if(host.inGame&&host.hasUnsavedChanges?.()){
          const ok=await confirmDialog(root,{title:'Carregar esta partida?',
            text:'Você voltará ao estado selecionado. Mudanças ainda não salvas serão descartadas.',
            confirm:'Carregar'});
          if(!ok)return;
        }
        host.onLoad(view.island,kind);return;
      }
      if(meta){
        const ok=await confirmDialog(root,{title:'Sobrescrever este save?',
          text:'Apenas este ponto manual será substituído. O automático e o outro save permanecem.',
          confirm:'Sobrescrever'});
        if(!ok)return;
      }
      busy=true;action.disabled=true;
      try{await host.onSaveManual?.(kind);}finally{busy=false;render();}
    };
    return h('div',{className:'save-slot'+(meta?'':' empty')+(saving&&kind==='auto'?' protected':'')},
      thumb(meta,'save-slot-thumb'),
      h('div',{className:'save-slot-meta'},
        h('span',{className:'save-slot-name'},slotLabel(kind),
          kind==='auto'?h('span',{className:'save-tag'},'Protegido'):null),
        h('div',{className:'save-slot-data'},meta
          ?dayHour(meta.day,meta.hour)+' · '+residents(meta.residents)+' · '+savedDate(meta.savedAt)
          :'Espaço livre')),
      action);
  };

  const render=()=>{
    const islands=host.slots.islands();
    const view=islands[selected];
    const saving=host.mode==='save';
    const head=h('div',{className:'gh-head'},
      h('div',{className:'gh-title'},saving?'Salvar jogo':'Carregar jogo'),
      h('button',{type:'button',className:'gh-x',title:'Voltar',onclick:host.onClose},icon('close',22)));
    const body:Node[]=[head];
    if(saving&&host.current){
      const current=host.current;
      const photo=h('span',{className:'save-head-photo'+(current.thumb?'':' empty')},
        current.thumb?null:'+');
      if(current.thumb)photo.style.backgroundImage=`url("${current.thumb}")`;
      body.push(h('div',{className:'save-head'},photo,
        h('div',{},h('strong',{},current.name),
          h('small',{},dayHour(current.day,current.hour)+' · '+residents(current.residents)
            +' · '+playTime(current.playMs)+' de jogo'))));
      body.push(h('div',{className:'save-slot-list'},
        ...SLOT_KINDS.map(kind=>slotRow(islands[current.island],kind))));
    }else{
      body.push(h('div',{className:'save-islands'},...islands.map(islandCard)));
      if(view.empty){
        body.push(h('div',{className:'save-subhead'},h('h3',{},'Espaço livre')));
        const create=h('button',{type:'button',className:'gh-pill yellow save-create',
          onclick:()=>host.onNewIsland?.(view.island)},icon('play',20),'Criar nova ilha');
        if(!host.onNewIsland)create.disabled=true;
        body.push(create);
      }else{
        body.push(h('div',{className:'save-subhead'},h('h3',{},view.name),
          h('small',{},playTime(view.newest?.playMs??0)+' de jogo')));
        body.push(h('div',{className:'save-slot-list'},
          ...SLOT_KINDS.map(kind=>slotRow(view,kind))));
      }
    }
    body.push(h('div',{className:'save-footer'},
      h('button',{type:'button',className:'gh-pill save-back',onclick:host.onClose},
        icon('left',18),'Voltar')));
    const box=h('div',{className:'gh-window save-window',role:'dialog',
      ariaLabel:saving?'Salvar jogo':'Carregar jogo'},...body);
    root.replaceChildren(box);
    applyMenuQuality(root);
  };
  root.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!root.querySelector('.save-confirm')){
      e.stopPropagation();host.onClose();}
  });
  parent.append(root);render();
  root.querySelector<HTMLButtonElement>('.save-island.selected,.save-action:not(:disabled)')
    ?.focus({preventScroll:true});
  return {root,refresh:render,dispose:()=>root.remove()};
}
