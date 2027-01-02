/** Salvar / Carregar: the three islands and their slots, in the game's
 *  opaque cream menus. Load shows the island cards over the selected island's
 *  three slots; save shows the current island and its manual slots, with
 *  the autosave present but protected. Opened from the title (Carregar
 *  or Novo jogo), each occupied island and slot also carries a discreet
 *  trash action that deletes it after a confirmation naming what goes;
 *  mid-partida screens never offer it, so the partida in progress is
 *  untouchable. Confirmations and the autosave toast live here too, so
 *  title and pause share one screen. The rules are in docs/SAVE.md. */
import {h} from './dom.ts';
import {icon} from '../runtime-phaser/ui-kit.ts';
import {cleanIslandName,dayHour,ISLAND_NAME_MAX,playTime,savedDate,slotLabel,SLOT_KINDS,
  type IslandView, type SaveSlots, type SlotKind, type SlotMeta} from './save-slots.ts';
import './save-screen.css';
import {t as tx} from '../core/strings.ts';

export type CurrentIsland={island:number;name:string;day:number;hour:number;
  residents:number;playMs:number;thumb?:string};
export type SaveScreenHost={
  slots:SaveSlots;
  mode:'load'|'save'|'new';
  /** Playing right now: loading asks before discarding unsaved changes. */
  inGame?:boolean;
  hasUnsavedChanges?:()=>boolean;
  current?:CurrentIsland;
  onLoad:(island:number,kind:SlotKind)=>void;
  onSaveManual?:(kind:SlotKind)=>Promise<boolean>;
  onNewIsland?:(island:number,name:string)=>void;
  onClose:()=>void;
};

const residents=(n:number)=>n+(n===1?' morador':' moradores');
const thumb=(meta:SlotMeta|undefined,className:string)=>{
  const box=h('span',{className:className+(meta?.thumb?'':' empty')},meta?.thumb?null:'+');
  if(meta?.thumb)box.style.backgroundImage=`url("${meta.thumb}")`;
  return box;
};

/** One confirmation in the menu style: title, one short line, Cancelar
 *  and the action. Resolves true only on the action button. A destructive
 *  action (`danger`) gets the red button instead of the yellow one, so
 *  Apagar never looks like the safe way out; Cancelar keeps the focus. */
export function confirmDialog(parent:HTMLElement,
    ask:{title:string;text:string;confirm:string;danger?:boolean}):Promise<boolean>{
  return new Promise(resolve=>{
    const done=(ok:boolean)=>{root.remove();resolve(ok);};
    const cancel=h('button',{type:'button',className:'gh-pill',onclick:()=>done(false)},tx('salvar.cancelar'));
    const confirm=h('button',{type:'button',
      className:'gh-pill '+(ask.danger?'save-danger':'yellow'),
      onclick:()=>done(true)},ask.confirm);
    const root=h('div',{className:'gh save-confirm'},
      h('div',{className:'save-confirm-box',role:'alertdialog',ariaLabel:ask.title},
        h('h3',{},ask.title),h('p',{},ask.text),
        h('div',{className:'save-confirm-buttons'},cancel,confirm)));
    root.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();done(false);}});
    parent.append(root);cancel.focus();
  });
}

/** The autosave toast, bottom right: spinning while it writes, then
 *  "Jogo salvo" or "Não foi possível salvar", and gone by itself. The
 *  save screens open through it too ("Abrindo…" the moment a title or
 *  pause button is clicked, over whichever screen is up), so a click
 *  waiting on the storage is never silent; `hide` takes it down when
 *  the screen itself arrives. */
export function mountSaveToast(parent:HTMLElement){
  const root=h('div',{className:'gh save-toast',role:'status',hidden:true});
  parent.append(root);
  let token=0,timer=0;
  const show=(state:'saving'|'saved'|'error'|'manual'|'opening'|'open-error')=>{
    const mine=++token;clearTimeout(timer);
    root.hidden=false;
    root.className='gh save-toast '+(state==='opening'?'saving'
      :state==='open-error'?'error':state);
    const glyph=state==='saving'||state==='opening'?'sync'
      :state==='error'||state==='open-error'?'alert':'check';
    const text=state==='saving'?tx('salvar.salvando_automaticamente')
      :state==='opening'?tx('salvar.abrindo')
      :state==='open-error'?tx('salvar.nao_foi_possivel_abrir_tente_de_novo')
      :state==='error'?tx('salvar.nao_foi_possivel_salvar')
      :state==='manual'?tx('salvar.partida_salva'):tx('salvar.jogo_salvo');
    root.replaceChildren(h('span',{className:'save-toast-circle'},icon(glyph,23)),
      h('span',{},text));
    if(state!=='saving'&&state!=='opening')timer=window.setTimeout(()=>{
      if(token===mine)root.hidden=true;},
      state==='error'||state==='open-error'?3600:2200);
  };
  const hide=()=>{token++;clearTimeout(timer);root.hidden=true;};
  return {root,show,hide,dispose:()=>{token++;clearTimeout(timer);root.remove();}};
}

export function mountSaveScreen(parent:HTMLElement,host:SaveScreenHost){
  const root=h('div',{className:'gh save-screen'});
  let mode=host.mode;
  /* Novo jogo starts on the first free square, lit; occupied squares stay
     visible but cannot be picked, so a partida is never overwritten. */
  let selected=mode==='save'&&host.current?host.current.island
    :mode==='new'?host.slots.freeIsland()??host.slots.lastIsland
    :host.slots.lastIsland;
  let busy=false;
  let islandName=host.slots.islandName(selected);
  let nameTouched=false;
  /* A deletion that failed says so inside the window and nothing on
     screen pretends it worked. */
  let error='';
  /* Deleting belongs to the title screen: Carregar and Novo jogo opened
     from there. Salvar, and any screen over a partida in progress,
     offer no trash at all. */
  const canDelete=()=>!host.inGame&&mode!=='save';

  const deleteButton=(label:string,run:()=>void)=>{
    const button=h('button',{type:'button',className:'save-delete',title:label,
      ariaLabel:label,onclick:run},icon('trash',18)) as HTMLButtonElement;
    button.disabled=busy;
    return button;
  };

  /* Nothing deletes on one click: the confirmation names the island or
     slot, its day and its residents, and only the red button goes
     through. The screen re-renders from the slots afterwards, so a
     freed square, an emptied slot and a moved Continuar show at once. */
  const askDeleteIsland=async(view:IslandView)=>{
    if(busy||view.empty)return;
    const newest=view.newest!;
    const filled=SLOT_KINDS.filter((_,at)=>view.slots[at]);
    const ok=await confirmDialog(root,{title:`Apagar a ilha ${view.name}?`,
      text:`${dayHour(newest.day,newest.hour)} · ${residents(newest.residents)}. `
        +`Serão apagados todos os saves desta ilha (${filled.map(slotLabel).join(', ')}). `
        +tx('salvar.isso_nao_tem_volta'),
      confirm:tx('salvar.apagar_ilha'),danger:true});
    if(!ok||busy)return;
    /* A free square already chosen (maybe with a name typed) keeps the
       selection; only a player with no free square lands on the freed
       one, lit, with its default name ready to edit. */
    const keepSelection=mode==='new'&&host.slots.islands()[selected].empty;
    busy=true;error='';render();
    try{
      await host.slots.deleteIsland(view.island);
      if(mode==='new'&&!keepSelection){selected=view.island;
        islandName=host.slots.islandName(selected);nameTouched=false;}
    }catch{error=tx('salvar.nao_foi_possivel_apagar_tente_de_novo');}
    finally{busy=false;render();
      if(!error&&mode==='new')root.querySelector<HTMLInputElement>('.save-island-name')
        ?.focus({preventScroll:true});}
  };
  const askDeleteSlot=async(view:IslandView,kind:SlotKind,meta:SlotMeta)=>{
    if(busy)return;
    const ok=await confirmDialog(root,{title:`Apagar ${slotLabel(kind)}?`,
      text:`${meta.name} · ${dayHour(meta.day,meta.hour)} · ${residents(meta.residents)}. `
        +tx('salvar.so_este_save_sera_apagado_os_outros_permanecem_isso_nao_tem_volta'),
      confirm:tx('salvar.apagar'),danger:true});
    if(!ok||busy)return;
    busy=true;error='';render();
    try{await host.slots.deleteSlot(view.island,kind);}
    catch{error=tx('salvar.nao_foi_possivel_apagar_tente_de_novo');}
    finally{busy=false;render();
      root.querySelector<HTMLButtonElement>('.save-island.selected')
        ?.focus({preventScroll:true});}
  };
  /* Closing mid-deletion would leave the title describing saves that
     are still going away; the wait is one storage removal. */
  const close=()=>{if(!busy)host.onClose();};

  const islandCard=(view:IslandView)=>{
    const newest=view.newest;
    const card=h('button',{type:'button',
      className:'save-island'+(view.island===selected?' selected':'')+(view.empty?' empty':''),
      disabled:mode==='new'&&!view.empty,
      onclick:()=>{selected=view.island;error='';
        if(mode==='new'&&!nameTouched)islandName=host.slots.islandName(selected);
        render();}},
      thumb(newest,'save-island-thumb'),
      view.lastPlayed?h('span',{className:'save-badge'},tx('salvar.ultima_partida')):null,
      h('span',{className:'save-island-info'},
        h('strong',{},view.name),
        h('small',{},view.empty?tx('salvar.espaco_livre')
          :dayHour(newest!.day,newest!.hour)+' · '+residents(newest!.residents))));
    card.setAttribute('aria-pressed',String(view.island===selected));
    /* The trash is the card's sibling, never nested in it: an occupied
       square is disabled in Novo jogo, and its delete must stay live. */
    return h('div',{className:'save-island-wrap'},card,
      canDelete()&&!view.empty
        ?deleteButton(`Apagar ilha ${view.name}`,()=>{void askDeleteIsland(view);})
        :null);
  };

  const slotRow=(view:IslandView,kind:SlotKind)=>{
    const meta=view.slots[SLOT_KINDS.indexOf(kind)];
    const saving=host.mode==='save';
    const action=h('button',{type:'button',className:'gh-pill save-action'+
      ((kind==='auto'&&!saving)||(saving&&!meta)?' yellow':'')},
      saving?kind==='auto'?tx('salvar.automatico'):meta?tx('salvar.sobrescrever'):tx('salvar.salvar')
        :meta?tx('salvar.carregar'):tx('salvar.vazio')) as HTMLButtonElement;
    if(saving&&kind==='auto')action.disabled=true;
    if(!saving&&!meta)action.disabled=true;
    action.onclick=async()=>{
      if(busy)return;
      if(!saving){
        if(host.inGame&&host.hasUnsavedChanges?.()){
          const ok=await confirmDialog(root,{title:tx('salvar.carregar_esta_partida'),
            text:'Você voltará ao estado selecionado. Mudanças ainda não salvas serão descartadas.',
            confirm:tx('salvar.carregar')});
          if(!ok)return;
        }
        host.onLoad(view.island,kind);return;
      }
      if(meta){
        const ok=await confirmDialog(root,{title:tx('salvar.sobrescrever_este_save'),
          text:'Apenas este ponto manual será substituído. O automático e o outro save permanecem.',
          confirm:tx('salvar.sobrescrever')});
        if(!ok)return;
      }
      busy=true;action.disabled=true;
      try{await host.onSaveManual?.(kind);}finally{busy=false;render();}
    };
    return h('div',{className:'save-slot'+(meta?'':' empty')+(saving&&kind==='auto'?' protected':'')},
      thumb(meta,'save-slot-thumb'),
      h('div',{className:'save-slot-meta'},
        h('span',{className:'save-slot-name'},slotLabel(kind),
          kind==='auto'?h('span',{className:'save-tag'},tx('salvar.protegido')):null),
        h('div',{className:'save-slot-data'},meta
          ?dayHour(meta.day,meta.hour)+' · '+residents(meta.residents)+' · '+savedDate(meta.savedAt)
          :tx('salvar.espaco_livre'))),
      h('div',{className:'save-slot-actions'},action,
        canDelete()&&meta
          ?deleteButton(`Apagar ${slotLabel(kind)} de ${meta.name}`,
            ()=>{void askDeleteSlot(view,kind,meta);})
          :null));
  };

  const render=()=>{
    const islands=host.slots.islands();
    const view=islands[selected];
    const saving=mode==='save',creating=mode==='new';
    const head=h('div',{className:'gh-head'},
      h('div',{className:'gh-title'},saving?tx('salvar.salvar_jogo'):creating?tx('salvar.novo_jogo'):tx('salvar.carregar_jogo')),
      h('button',{type:'button',className:'gh-x',title:tx('salvar.voltar'),onclick:close},icon('close',22)));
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
      if(creating){
        if(view.empty){
          const start=h('button',{type:'button',className:'gh-pill yellow save-create',
            onclick:()=>{const clean=cleanIslandName(islandName);
              if(clean)host.onNewIsland?.(selected,clean);}},
            icon('play',20),tx('salvar.comecar')) as HTMLButtonElement;
          const sync=()=>{start.disabled=!host.onNewIsland||!cleanIslandName(islandName);};
          const input=h('input',{type:'text',className:'save-island-name',
            value:islandName,maxLength:ISLAND_NAME_MAX,ariaLabel:tx('salvar.nome_da_ilha'),
            placeholder:tx('salvar.nome_da_ilha'),
            oninput:e=>{islandName=(e.target as HTMLInputElement).value;
              nameTouched=true;sync();},
            onkeydown:e=>{if(e.key==='Enter'&&!start.disabled)start.click();}});
          sync();
          body.push(h('label',{className:'save-name-field'},
            h('span',{},tx('salvar.nome_da_ilha')),input));
          body.push(start);
        }else{
          body.push(h('div',{className:'save-subhead'},
            h('h3',{},tx('salvar.todas_as_ilhas_estao_ocupadas'))));
        }
      }else if(view.empty){
        body.push(h('div',{className:'save-subhead'},h('h3',{},tx('salvar.espaco_livre'))));
        const create=h('button',{type:'button',className:'gh-pill yellow save-create',
          onclick:()=>{mode='new';selected=view.island;
            islandName=host.slots.islandName(selected);nameTouched=false;render();
            root.querySelector<HTMLInputElement>('.save-island-name')
              ?.focus({preventScroll:true});}},
          icon('play',20),tx('salvar.criar_nova_ilha'));
        if(!host.onNewIsland)create.disabled=true;
        body.push(create);
      }else{
        body.push(h('div',{className:'save-subhead'},h('h3',{},view.name),
          h('small',{},playTime(view.newest?.playMs??0)+' de jogo')));
        body.push(h('div',{className:'save-slot-list'},
          ...SLOT_KINDS.map(kind=>slotRow(view,kind))));
      }
    }
    if(error)body.push(h('div',{className:'save-error',role:'alert'},error));
    body.push(h('div',{className:'save-footer'},
      h('button',{type:'button',className:'gh-pill save-back',onclick:close},
        icon('left',18),tx('salvar.voltar'))));
    const box=h('div',{className:'gh-window save-window',role:'dialog',
      ariaLabel:saving?tx('salvar.salvar_jogo'):creating?tx('salvar.novo_jogo'):tx('salvar.carregar_jogo')},...body);
    root.replaceChildren(box);
    
  };
  root.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!root.querySelector('.save-confirm')){
      e.stopPropagation();close();}
  });
  /* A mount that throws halfway leaves no empty overlay over the title:
     the root comes back out and the caller shows the failure. */
  try{
    parent.append(root);render();
    if(mode==='new')root.querySelector<HTMLInputElement>('.save-island-name')
      ?.focus({preventScroll:true});
    else root.querySelector<HTMLButtonElement>('.save-island.selected,.save-action:not(:disabled)')
      ?.focus({preventScroll:true});
  }catch(e){root.remove();throw e;}
  return {root,refresh:render,dispose:()=>root.remove()};
}
