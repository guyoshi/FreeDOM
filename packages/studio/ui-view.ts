/** Screens gallery: every screen of the game previewed without playing. Screens are built by AI/CLI;
 * the widget editor stays available as an advanced mode. */
import {dateOf} from '../core/calendar.ts';
import {anchors,animations,editUi,themes,uiOf,defaultUi,messagesOf,stylesOf,lookOf,defaultStyles,confirmIcons} from '../core/ui.ts';
import {fitUi,viewports} from '../core/ui-fit.ts';
import {translatorFor} from '../core/localization-screen.ts';
import type {Look,MessageStyle} from '../core/ui.ts';
import {voices} from '../core/characters.ts';
import {previewMessages} from './preview.ts';
import type {Group,UiCommand,Widget} from '../core/ui.ts';
import {controlsOf} from '../core/input.ts';
import {mobileEnabled} from '../core/model.ts';
import {renderScreen,applyTheme} from '../runtime-phaser/ui.ts';
import type {UiData} from '../runtime-phaser/ui.ts';
import '../runtime-phaser/ui.css';
import {mountHud} from '../runtime-phaser/game-hud.ts';
import {setMediaGame} from '../runtime-phaser/game-media.ts';
import {loadProjectIcons} from '../runtime-phaser/icon-resolver.ts';
import {newStore,sell,buy,transfer,itemDescription} from '../core/storage.ts';
import {history} from './store.ts';
import {h,iconButton,select} from './dom.ts';
import {uniqueId} from './systems-view.ts';
import type {App} from './main.ts';
let current='hud',editing='',advanced=false,dialogs=false;
/** Screens written in the engine itself (game-hud.ts). */
const fixedScreens=[
  ['hud','HUD (jogo)','Sempre visível durante o jogo.'],
  ['inventory','Inventário','Botão da mochila · tecla I · X no controle.'],
  ['warehouse','Armazém','Abre pelo Inventário · tecla Y · Y no controle.'],
  ['people','Moradores','Botão de pessoas na HUD.'],
  ['person','Ficha do morador','Pela lista de Moradores ou pelo cartão do personagem.'],
  ['shop','Loja','Abre por um evento, com o comando de loja.'],
  ['pause','Pausa','Esc, botão + do controle, ou ao sair da janela.'],
  ['settings','Configurações','Pelo menu de Pausa.']
] as const;
let hud:ReturnType<typeof mountHud>|undefined;
export function stopUiView(){hud?.dispose();hud=undefined;}
/** A HUD over sample data: nothing here touches the project or a save. */
function hudPreview(app:App,which:string):HTMLElement{
  const {project,rules}=history.current,economy=project.economy!,settings=project.hud??{};
  const box=h('div',{className:'ui-frame ui-hud'});
  requestAnimationFrame(()=>{
    if(!box.isConnected)return;
    stopUiView();
    let store=newStore(economy),speed=0,paused=false,selected:string|undefined;
    const people=(project.characters??[]).map((c,i)=>({id:c.id,name:c.name,portrait:c.portrait,activity:i?'Descansando':'Regando a horta',progress:i?undefined:.6,talks:i===1,important:false,
      skills:[],needs:rules.attributes.map(a=>({name:a.id,value:a.initial,max:a.max}))}));
    setMediaGame(project.id);void loadProjectIcons(project);
    const mounted=mountHud(box,{economy,colors:settings.colors,peopleLabel:settings.peopleLabel,skills:settings.skills??[],store:()=>store,
      transfer:(from,moves)=>{store=transfer(store,economy,from,moves);},sell:(from,item,count)=>{store=sell(store,economy,from,item,count);},
      buy:(currency,offer,to)=>{store=buy(store,economy,currency,offer,to);},usedIn:()=>[],people:()=>people,anchor:()=>undefined,
      clock:()=>({day:1,hour:8,sky:{weather:'clear' as const},date:project.settings?.calendar&&dateOf(project.settings.calendar,1).label}),paused:()=>paused,togglePause:()=>{paused=!paused;},speed:()=>speed,setSpeed:i=>{speed=i;},
      selected:()=>selected,select:id=>{selected=id;},release:()=>{selected=undefined;},talk:()=>app.message('No jogo, começa a conversa.'),
      openMenu:()=>{},error:e=>app.message(e),blocked:()=>false,
      menu:{save:()=>app.message('No jogo, salva a partida.'),resume:()=>{},exit:{label:'Sair para o início',run:()=>app.message('No jogo, sai da partida.')}}});
    hud=mounted;
    if(which==='shop'){
      const currency=economy.currencies[0]?.id;
      const offers=economy.items.filter(i=>i.price).slice(0,6).map(i=>({item:i.id,name:i.name,price:i.price!,count:1}));
      if(currency&&offers.length)void mounted.openShop({title:'Loja (exemplo)',currency,offers});else app.message('Sem itens com preço para mostrar a loja.');
    }else if(which==='person')mounted.show('person',people[0]?.id??'');
    else if(which!=='hud')mounted.show(which as 'inventory');
  });
  return box;
}
const anchorNames=['topo esquerdo','topo','topo direito','esquerda','centro','direita','baixo esquerdo','baixo','baixo direito'];
const animationNames=['nenhuma','entrar deslizando','surgir','aparecer','pulsar','tremer'];
export function uiView(app:App):Node[]{
  const {project,rules,recipes}=history.current,ui=uiOf(project),mobile=mobileEnabled(project);
  const run=(...commands:UiCommand[])=>app.commit(d=>{d.project.ui=editUi(uiOf(d.project),commands);});
  const fixed=project.economy?fixedScreens.find(s=>'hud:'+s[0]===current):undefined;
  const screen=(fixed?undefined:ui.screens.find(s=>s.id===current)??ui.screens[0]) as (typeof ui.screens)[number];if(!fixed)current=screen?.id??'';
  // Sample data only: the catalogue of the project with a few items in the bag, so a window
  // (list, filters, detail) can be seen and clicked here without playing. No save is read or written.
  const catalogue=project.economy?.items??[];
  const sampleInventory=Object.fromEntries(catalogue.slice(0,8).map((item,i)=>[item.id,i%3+1]));
  const keptGroups=new Map<string,number>();
  for(const item of catalogue)if(item.keep)keptGroups.set(item.keep,(keptGroups.get(item.keep)??0)+(sampleInventory[item.id]??0));
  const sample:UiData={name:project.scene.entities[0]?.name??'Jogador',map:project.scene.id,title:project.title,
    attributes:rules.attributes.map((a,i)=>({id:a.id,value:Math.round(a.max*(.8-i*.3%.6)),max:a.max})),
    inventory:catalogue.length?sampleInventory:{fruta:3,chave:1},
    items:catalogue.map(item=>({id:item.id,name:item.name,category:item.category,description:itemDescription(item),price:item.price,keep:item.keep})),
    kept:Object.fromEntries(keptGroups)};
  const frame=(label:string,className:string)=>{
    const box=h('div',{className:'ui-frame '+className});
    if(screen){const view=renderScreen(ui,screen,a=>{if(a.kind==='screen'){current=a.target;app.render();}else app.message('No jogo, este botão: '+a.kind);},translatorFor(project));view.update(sample);box.append(view.root);}
    return h('figure',{},box,h('figcaption',{className:'muted'},label));
  };
  const color=(key:'panel'|'border'|'text'|'accent'|'button',label:string)=>h('label',{className:'row'},h('input',{type:'color',value:ui.theme[key],onchange:e=>run({type:'theme.set',theme:{[key]:(e.target as HTMLInputElement).value}})}),label);
  const theme=h('div',{className:'panel'},h('h2',{},'Plataformas'),
    h('label',{className:'switch'},h('input',{type:'checkbox',checked:mobile,onchange:()=>app.commit(d=>{d.project.platforms={mobile:!mobile};})}),h('strong',{},'Versão mobile'),h('small',{},mobile?'prévia de celular ligada':'só PC; sem prévia de celular')),
    ...(project.economy?[h('h2',{},'Telas fixas da engine'),
      ...fixedScreens.map(([id,name])=>h('button',{type:'button',className:'item',textContent:name,ariaPressed:String('hud:'+id===current),onclick:()=>{current='hud:'+id;app.render();}}))]:[]),
    h('h2',{},'Telas do projeto'),
    ...ui.screens.map(s=>h('button',{type:'button',className:'item',textContent:s.name,ariaPressed:String(s.id===screen?.id),onclick:()=>{current=s.id;app.render();}})),
    ...(screen?[(()=>{
      const fits=fitUi({screens:[screen]},{bars:Math.max(1,rules.attributes.length),borderWidth:ui.theme.borderWidth}),bad=fits.filter(f=>f.problems.length);
      return h('p',{className:'muted'},bad.length?`Não cabe: ${bad[0]!.problems[0]!.text}`:`Cabe em ${viewports.map(v=>v.id.replace('x','×')).join(' · ')}`);
    })()]:[]),
    h('h2',{},'Tema'),h('div',{className:'row'},...Object.entries(themes).map(([name,t])=>h('button',{type:'button',textContent:name,onclick:()=>run({type:'theme.set',theme:t})}))),
    color('panel','Painel'),color('border','Borda'),color('text','Texto'),color('accent','Destaque'),color('button','Botão'),
    h('label',{className:'row'},'Cantos',h('input',{type:'range',min:'0',max:'32',value:String(ui.theme.radius),onchange:e=>run({type:'theme.set',theme:{radius:Number((e.target as HTMLInputElement).value)}})})),
    h('label',{className:'row'},'Letra',select([['system','padrão'],['mono','pixel/mono'],['serif','serifada']],ui.theme.font,v=>run({type:'theme.set',theme:{font:v as 'mono'}}))));
  const ids=screen?screen.groups.flatMap(g=>[g.id,...g.widgets.map(w=>w.id)]):[];
  /** Lists of this screen: filters, details and the discard button all work on one of them. */
  const screenLists=screen?screen.groups.flatMap(g=>g.widgets).filter(w=>w.type==='list').map(w=>w.id):[];
  const widgetRow=(g:Group,w:Widget)=>{
    const put=(widget:Widget)=>run({type:'widget.put',screen:screen.id,group:g.id,widget});
    const field=(value:string,set:(v:string)=>Widget)=>h('input',{value,ariaLabel:'Texto',onchange:e=>{const v=(e.target as HTMLInputElement).value;if(v.trim())put(set(v));}});
    const listPick=(of:string)=>select(screenLists.map(l=>[l,l] as const),of,v=>put({...w,of:v} as Widget));
    const body=w.type==='text'?field(w.text,text=>({...w,text})):w.type==='button'?field(w.label,label=>({...w,label}))
      :w.type==='inventory'?h('input',{type:'number',min:'1',max:'60',value:String(w.slots),ariaLabel:'Espaços',onchange:e=>put({...w,slots:Math.max(1,Math.min(60,Math.trunc(Number((e.target as HTMLInputElement).value)||1)))})})
      :w.type==='list'?h('span',{className:'muted'},'lista de itens')
      :w.type==='detail'||w.type==='filters'?listPick(w.of)
      :h('span',{className:'muted'},w.type==='bars'?'barras de necessidades':'retrato');
    const event=w.type==='button'&&w.action.kind==='event'?select(recipes.map(r=>[r.id,r.id] as const),w.action.target,target=>put({...w,action:{kind:'event',target}} as Widget)):null;
    return h('div',{className:'row widget'},body,event,
      iconButton('up','Subir',()=>run({type:'widget.move',screen:screen.id,widget:w.id,by:-1})),
      iconButton('down','Descer',()=>run({type:'widget.move',screen:screen.id,widget:w.id,by:1})),
      iconButton('trash','Remover',()=>run({type:'widget.remove',screen:screen.id,widget:w.id})));
  };
  const add=(g:Group,type:string)=>{
    const id=uniqueId(type,ids),first=screenLists[0];
    const widget:Widget|undefined=type==='text'?{id,type,text:'Texto'}:type==='bars'?{id,type}:type==='portrait'?{id,type}:type==='inventory'?{id,type,slots:4}
      :type==='list'?{id,type,bind:'inventory'}:first&&type==='detail'?{id,type,of:first}:first&&type==='filters'?{id,type,of:first,tabs:[{id:'todos',label:'Todos'}]}
      :first&&type==='discard'?{id,type:'button',label:'Descartar',action:{kind:'discard',of:first,ask:true}}
      :type==='button'?{id,type,label:'Continuar',action:{kind:'resume'}}
      :type==='event'&&recipes[0]?{id,type:'button',label:'Evento',action:{kind:'event',target:recipes[0].id}}:undefined;
    if(widget)run({type:'widget.put',screen:screen.id,group:g.id,widget});
    else app.message(first?'Crie antes um evento em Eventos.':'Crie antes uma lista nesta tela.');
  };
  const groups=(screen?.groups??[]).map(g=>{
    const put=(group:Group)=>run({type:'group.put',screen:screen.id,group});
    return h('div',{className:'step'},
      h('div',{className:'row'},select(anchors.map((a,i)=>[a,anchorNames[i]] as const),g.anchor,v=>put({...g,anchor:v as Group['anchor']})),
        select(animations.map((a,i)=>[a,animationNames[i]] as const),g.animation.name,v=>put({...g,animation:{...g.animation,name:v as 'pop'}})),
        h('input',{type:'number',className:'short',min:'0',max:'5000',step:'50',ariaLabel:'Duração (ms)',title:'Duração (ms)',value:String(g.animation.durationMs),onchange:e=>put({...g,animation:{...g.animation,durationMs:Math.max(0,Math.min(5000,Math.trunc(Number((e.target as HTMLInputElement).value)||0)))}})}),
        iconButton('trash','Remover grupo',()=>run({type:'group.remove',screen:screen.id,group:g.id}))),
      ...g.widgets.map(w=>widgetRow(g,w)),
      select([['','+ componente'],['text','Texto'],['portrait','Retrato'],['bars','Barras'],['inventory','Inventário'],['list','Lista de itens'],['filters','Filtros'],['detail','Detalhe do item'],['discard','Botão descartar'],['button','Botão continuar'],['event','Botão de evento']],'',v=>add(g,v)));
  });
  const openers=controlsOf(project).actions.filter(a=>a.id==='menu'||!['up','down','left','right','interact','cancel','run'].includes(a.id));
  if(fixed)return [theme,h('div',{className:'stage ui-editor'},h('div',{},h('h3',{},fixed[1]),h('p',{className:'muted'},fixed[2]),hudPreview(app,fixed[0]),
    h('p',{className:'muted'},'Tela fixa, com dados de exemplo: dá para clicar sem alterar o projeto. Para mudar o visual, peça à IA. O tema ao lado vale só para as telas do projeto.')))];
  const editor=h('div',{},h('div',{className:'ui-previews'},frame('PC','ui-pc'),mobile?frame('Celular','ui-phone'):null),
    h('div',{className:'row'},iconButton('restart','Rever animações',()=>app.render(),{},true),
      screen?.kind==='menu'?h('label',{className:'row'},'Abre com',select([['','só por botão'],...openers.map(a=>[a.id,a.name] as const)],screen.openWith??'',v=>{const next={...screen};if(v)next.openWith=v;else delete next.openWith;run({type:'screen.put',screen:next});})):null,
      h('button',{type:'button',textContent:'Restaurar telas padrão',onclick:()=>{if(confirm('Trocar tema e telas pelo padrão? (Desfazer recupera)'))app.commit(d=>{d.project.ui=defaultUi();});}})),
    h('details',{open:advanced,ontoggle:e=>{advanced=(e.target as HTMLDetailsElement).open;}},h('summary',{},'Modo avançado: editar componentes'),
      ...groups,
      screen?h('button',{type:'button',textContent:'+ Grupo',onclick:()=>run({type:'group.put',screen:screen.id,group:{id:uniqueId('grupo',ids),anchor:'bottom',direction:'column',panel:true,animation:{name:'fade',durationMs:260,delayMs:0},widgets:[]}})}):null));
  const m=messagesOf(ui);
  const set=(patch:Partial<typeof m>)=>run({type:'messages.set',messages:patch});
  const speaker=()=>{const box=editor.querySelector('.ui-pc')?.getBoundingClientRect();return box&&{x:box.left+box.width/2,y:box.top+box.height*.6};};
  // Either the project's own look or one named style is being edited.
  const styles=stylesOf(m),chosen=styles.find(s=>s.id===editing),look=lookOf(m,chosen?.id);
  if(!chosen)editing='';
  const saveStyle=(style:MessageStyle)=>set({styles:[...(m.styles??[]).filter(s=>s.id!==style.id),style]});
  const change=(patch:Partial<Look>)=>chosen?saveStyle({...chosen,...patch}):set(patch);
  const pick=<K extends keyof Look>(label:string,key:K,options:readonly (readonly [string,string])[])=>h('label',{className:'row'},label,select(options,String(look[key]),v=>change({[key]:v} as Partial<Look>)));
  const yes=(label:string,key:'showName'|'italic'|'dashed')=>h('label',{className:'row'},h('input',{type:'checkbox',checked:look[key],onchange:()=>change({[key]:!look[key]})}),label);
  const num=(label:string,value:number,min:number,max:number,apply:(n:number)=>void)=>h('label',{className:'row'},label,h('input',{type:'number',className:'short',min:String(min),max:String(max),value:String(value),onchange:e=>apply(Math.max(min,Math.min(max,Math.trunc(Number((e.target as HTMLInputElement).value)||min))))}));
  const paint=(label:string,key:'background'|'textColor'|'borderColor',fallback:string)=>h('label',{className:'row'},h('input',{type:'color',value:look[key]??fallback,onchange:e=>change({[key]:(e.target as HTMLInputElement).value})}),label,
    look[key]?h('button',{type:'button',textContent:'do tema',onclick:()=>change({[key]:undefined})}):h('small',{},'(do tema)'));
  const test=(kind:'fala'|'escolha'|'confirmação'|'alerta')=>h('button',{type:'button',textContent:'Testar '+kind,onclick:async()=>{
    const {dialogue,toasts}=previewMessages(speaker,ui),variant={look:chosen?.id};
    try{
      if(kind==='fala')await dialogue.show(sample.name,'Olá! O texto vai surgindo aos poucos. Clique ou aperte a tecla de interação para completar.',undefined,undefined,variant);
      else if(kind==='escolha')await dialogue.choose(sample.name,'Pode me ajudar na horta?',[{id:'sim',text:'Claro'},{id:'nao',text:'Agora não'}],undefined,undefined,variant);
      else if(kind==='confirmação')await dialogue.confirm('Dormir?','O dia vai terminar.','Sim','Não');
      else toasts.show('+1 fruta','success');
    }catch(e){app.message(e);}
  }});
  const messages=h('details',{className:'step',open:dialogs,ontoggle:e=>{dialogs=(e.target as HTMLDetailsElement).open;}},h('summary',{},'Diálogos e alertas'),h('h3',{},'Diálogos'),
    h('label',{className:'row'},'Editando',select([['','padrão do projeto'],...styles.map(s=>[s.id,'estilo: '+s.name] as const)],editing,v=>{editing=v;app.render();}),
      h('button',{type:'button',textContent:'+ Estilo',onclick:()=>{const name=prompt('Nome do novo estilo')?.trim();if(!name)return;const id=uniqueId('estilo',styles.map(s=>s.id));editing=id;saveStyle({id,name:name.slice(0,40)});}}),
      chosen&&m.styles?.some(s=>s.id===chosen.id)?h('button',{type:'button',textContent:defaultStyles.some(s=>s.id===chosen.id)?'Restaurar':'Excluir',onclick:()=>{set({styles:m.styles!.filter(s=>s.id!==chosen.id)});}}):null),
    pick('Onde aparece','style',[['balloon','balão sobre o personagem'],['box','caixa de texto']]),
    pick('Posição da caixa','boxPosition',[['center','centro'],['top','em cima'],['bottom','embaixo'],['auto','automática (longe de quem fala)']]),
    pick('Foto de quem fala','face',[['left','à esquerda'],['right','à direita'],['none','sem foto']]),
    yes('Mostrar o nome','showName'),
    pick('Ícone de confirmação','confirm',Object.entries(confirmIcons)),
    pick('Som das letras','sound',voices.map((v,i)=>[v,['sem som','suave','blip','retrô','máquina de escrever'][i]] as const)),
    num('Letras por segundo (0 = tudo de uma vez)',look.speed,0,200,speed=>change({speed})),
    pick('Entrada','animation',[['pop','surgir'],['fade','aparecer'],['slide','deslizar'],['shake','tremer'],['none','nenhuma']]),
    pick('Fonte','font',[['theme','a do tema'],['system','padrão'],['serif','serifada'],['mono','pixel/mono'],['round','arredondada'],['hand','manuscrita']]),
    num('Tamanho da letra',look.fontSize,10,32,fontSize=>change({fontSize})),
    paint('Fundo','background',ui.theme.panel),paint('Texto','textColor',ui.theme.text),paint('Borda','borderColor',ui.theme.border),
    yes('Itálico','italic'),yes('Borda tracejada','dashed'),
    h('div',{className:'row'},test('fala'),test('escolha'),test('confirmação'),test('alerta')),
    h('h3',{},'Alertas'),
    h('label',{className:'row'},'Posição',select([['top','topo'],['top-left','topo esquerdo'],['top-right','topo direito']],m.toastPosition,v=>set({toastPosition:v as 'top'}))),
    num('Duração (ms)',m.toastMs,500,15000,toastMs=>set({toastMs})));
  editor.querySelector('.ui-previews')!.after(messages);
  applyTheme(editor,ui.theme);
  return [theme,h('div',{className:'stage ui-editor'},editor)];
}
