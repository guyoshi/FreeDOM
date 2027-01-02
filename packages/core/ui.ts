/** Game UI as data: theme, screens, anchored groups and ready-made widgets. No DOM here. */
import * as z from 'zod';
import {voices} from './characters.ts';
import {ITEM_CATEGORIES} from './storage.ts';
const id=z.string().regex(/^[a-z][a-z0-9_-]*$/);
const color=z.string().regex(/^#[0-9a-fA-F]{6}$/);
const text=z.string().max(200);
export const anchors=['top-left','top','top-right','left','center','right','bottom-left','bottom','bottom-right'] as const;
export const animations=['none','slide','pop','fade','pulse','shake'] as const;
export const themeSchema=z.strictObject({panel:color,border:color,text:color,accent:color,button:color,radius:z.number().int().min(0).max(32),borderWidth:z.number().int().min(0).max(8),font:z.enum(['system','mono','serif'])});
/** What the host (the game) answers about itself; the window only asks. */
export const hostActions=['sell','gift','take','place','open'] as const;
export const buttonActionSchema=z.discriminatedUnion('kind',[
  z.strictObject({kind:z.enum(['resume','save','load','restart'])}),
  z.strictObject({kind:z.enum(['event','screen']),target:id}),
  /** Throws away what is selected in the list `of`; `ask` confirms first (core/ui-window.ts). */
  z.strictObject({kind:z.literal('discard'),of:id,ask:z.boolean().optional()}),
  /** Something only the game knows whether it can do now: sell, gift, take in hand, put down,
   *  open the warehouse. The screen says where and what; the host answers "can do it?" and does it. */
  z.strictObject({kind:z.literal('host'),do:z.enum(hostActions),of:id,ask:z.boolean().optional()})
]);
/** Where a list gets its rows while playing. The engine fills the rows; the screen only says where. */
export const binds=['inventory'] as const;
/** One filter of a window: everything, or one item category. */
export const filterTabSchema=z.strictObject({id,label:z.string().min(1).max(24),category:z.enum(ITEM_CATEGORIES).optional()});
export const widgetSchema=z.discriminatedUnion('type',[
  /** {nome}, {mapa}, {titulo} and {attribute} are replaced while playing. */
  z.strictObject({id,type:z.literal('text'),text,size:z.enum(['small','normal','title']).optional()}),
  z.strictObject({id,type:z.literal('portrait')}),
  /** One bar per need; `attribute` limits it to one. */
  z.strictObject({id,type:z.literal('bars'),attribute:id.optional()}),
  z.strictObject({id,type:z.literal('inventory'),slots:z.number().int().min(1).max(60)}),
  /** Rows of a real source (the player's inventory), picked with the mouse/keyboard. */
  z.strictObject({id,type:z.literal('list'),bind:z.enum(binds),visible:z.number().int().min(1).max(40).optional(),empty:text.optional()}),
  /** Chips that narrow the list `of`; the first one is the default. */
  z.strictObject({id,type:z.literal('filters'),of:id,tabs:z.array(filterTabSchema).min(1).max(6)}),
  /** The selected row of the list `of`: name, how many and the item's own line. `amount` adds the
   *  quantity chooser (− plus +) that the buttons use instead of a single unit. */
  z.strictObject({id,type:z.literal('detail'),of:id,amount:z.boolean().optional()}),
  z.strictObject({id,type:z.literal('button'),label:z.string().min(1).max(40),action:buttonActionSchema})
]);
export const groupSchema=z.strictObject({id,anchor:z.enum(anchors),direction:z.enum(['column','row']),panel:z.boolean(),
  animation:z.strictObject({name:z.enum(animations),durationMs:z.number().int().min(0).max(5000),delayMs:z.number().int().min(0).max(5000)}),
  widgets:z.array(widgetSchema).max(40)});
export const screenSchema=z.strictObject({id,name:z.string().min(1).max(40),kind:z.enum(['hud','menu']),
  /** Control action that opens this menu (see core/input.ts). */
  openWith:id.optional(),groups:z.array(groupSchema).max(20)});
export const confirmIcons={down:'▼',right:'▶',dot:'●',star:'★',heart:'♥'} as const;
const look={
  style:z.enum(['balloon','box']),
  /** Letters per second; 0 shows the text at once. */
  speed:z.number().int().min(0).max(200),
  boxPosition:z.enum(['center','top','bottom','auto']),
  showName:z.boolean(),
  /** Photo of the speaker; the space is kept even without a picture. */
  face:z.enum(['left','right','none']),
  confirm:z.enum(Object.keys(confirmIcons) as [keyof typeof confirmIcons,...(keyof typeof confirmIcons)[]]),
  sound:z.enum(voices),
  animation:z.enum(['pop','fade','slide','shake','none']),
  font:z.enum(['theme','system','serif','mono','round','hand']),
  fontSize:z.number().int().min(10).max(32),
  /** Unset colours follow the theme. */
  background:color.optional(),textColor:color.optional(),borderColor:color.optional(),
  italic:z.boolean(),dashed:z.boolean()
};
export const lookSchema=z.strictObject(look);
export type Look=z.infer<typeof lookSchema>;
/** The spoken line reads at game distance: 24px by default. This inline
 *  size wins over the stylesheet, so it is the one that must stay large. */
export const defaultLook:Look={style:'balloon',speed:40,boxPosition:'center',showName:true,face:'left',confirm:'down',sound:'soft',animation:'pop',font:'theme',fontSize:24,italic:false,dashed:false};
/** A named variation: only what differs from the project's look. */
export const messageStyleSchema=lookSchema.partial().extend({id,name:z.string().min(1).max(40)});
export type MessageStyle=z.infer<typeof messageStyleSchema>;
export const defaultStyles:MessageStyle[]=[
  {id:'pensamento',name:'Pensamento',style:'balloon',italic:true,dashed:true,sound:'none',animation:'fade'},
  {id:'grito',name:'Grito',fontSize:28,animation:'shake',sound:'blip',speed:80},
  {id:'narrador',name:'Narrador',style:'box',boxPosition:'bottom',face:'none',showName:false,italic:true,animation:'fade'},
  {id:'placa',name:'Placa',style:'box',boxPosition:'center',face:'none',showName:false,font:'serif',speed:0,sound:'none',background:'#6b4a2b',textColor:'#fff3d6',borderColor:'#3b2718'}
];
/** How dialogues and alerts look in this project, plus the named styles a line may pick. */
export const messagesSchema=lookSchema.partial().extend({style:look.style,speed:look.speed,
  toastPosition:z.enum(['top','top-left','top-right']),toastMs:z.number().int().min(500).max(15000),
  styles:z.array(messageStyleSchema).max(20).optional()});
export type Messages=z.infer<typeof messagesSchema>;
export const defaultMessages:Messages={style:'balloon',speed:40,toastPosition:'top',toastMs:2600};
export const messagesOf=(ui:{messages?:Messages}):Messages=>({...defaultMessages,...ui.messages});
/** Built-in styles, replaced or extended by the project's own with the same id. */
export function stylesOf(m:Messages):MessageStyle[]{
  const own=m.styles??[];
  return [...defaultStyles.map(s=>own.find(o=>o.id===s.id)??s),...own.filter(o=>!defaultStyles.some(s=>s.id===o.id))];
}
/** The look of one line: defaults, then the project, then the style it names. */
export function lookOf(m:Messages,styleId?:string):Look{
  const {toastPosition,toastMs,styles,...project}=m,{id:_,name:__,...variation}=stylesOf(m).find(s=>s.id===styleId)??{id:'',name:''};
  return {...defaultLook,...project,...variation};
}
/** A picture for the speaker: a portrait, or a crop of the sprite sheet. */
export type Speaker={name:string;portrait?:string;sheet?:{image:string;width:number;height:number;x:number;y:number;size:number};voice?:Look['sound'];nameColor?:string};
type CharacterLike={id:string;portrait?:string;expressions?:{id:string;image:string}[];voice?:Look['sound'];nameColor?:string;
  sprite?:{image:string;width:number;height:number;frames:{x:number;y:number;w:number;h:number}[];animations:{id:string;frames:number[]}[]}};
type MapLike={entities:{id:string;name:string;model?:string}[]};
/** Who is talking, found by entity id or by name on any map. */
export function speakerOf(project:{scene:MapLike;maps?:MapLike[];characters?:CharacterLike[]},entityId:string|undefined,speaker:string,expression?:string):Speaker{
  const all=[project.scene,...project.maps??[]].flatMap(m=>m.entities);
  const who=all.find(e=>e.id===entityId)??all.find(e=>e.name===speaker);
  const model=project.characters?.find(c=>c.id===who?.model);
  const out:Speaker={name:speaker,voice:model?.voice,nameColor:model?.nameColor};
  out.portrait=model?.expressions?.find(e=>e.id===expression)?.image??model?.portrait;
  const sprite=model?.sprite,still=sprite&&sprite.frames[sprite.animations.find(a=>a.id==='idle-down')?.frames[0]??0];
  // Without a portrait, the head (top square) of the character facing the player.
  if(!out.portrait&&sprite&&still)out.sheet={image:sprite.image,width:sprite.width,height:sprite.height,x:still.x,y:still.y,size:still.w};
  return out;
}
/** What [icon=id] shows in a text: the item's picture, or its emoji when it has none. */
export type TextIcon={name:string;icon?:string;image?:string};
export function iconOf(project:{economy?:{items:readonly {id:string;name:string;icon?:string;image?:string}[]}},id:string):TextIcon|undefined{
  const item=project.economy?.items.find(i=>i.id===id);
  return item&&(item.image||item.icon)?{name:item.name,icon:item.icon,image:item.image}:undefined;
}
export const uiSchema=z.strictObject({theme:themeSchema,screens:z.array(screenSchema).max(30),messages:messagesSchema.optional()}).superRefine((ui,ctx)=>{
  const fail=(message:string)=>ctx.addIssue({code:'custom',message});
  if(new Set(ui.screens.map(s=>s.id)).size!==ui.screens.length)fail('Tela repetida');
  const styles=ui.messages?.styles??[];if(new Set(styles.map(s=>s.id)).size!==styles.length)fail('Estilo de diálogo repetido');
  for(const s of ui.screens){
    const ids=[...s.groups.map(g=>g.id),...s.groups.flatMap(g=>g.widgets.map(w=>w.id))];
    if(new Set(ids).size!==ids.length)fail('ID repetido na tela '+s.id);
    const widgets=s.groups.flatMap(g=>g.widgets),lists=widgets.filter(w=>w.type==='list').map(w=>w.id);
    for(const w of widgets){
      if(w.type==='button'&&w.action.kind==='screen'){const to=w.action.target;if(!ui.screens.some(x=>x.id===to&&x.kind==='menu'))fail('Tela inexistente: '+to);}
      if(w.type==='filters'&&new Set(w.tabs.map(t=>t.id)).size!==w.tabs.length)fail('Filtro repetido em '+w.id);
      // Filters, detail and the buttons (discard, host actions) all point at the list they work on.
      const wants=w.type==='filters'||w.type==='detail'?w.of:w.type==='button'&&(w.action.kind==='discard'||w.action.kind==='host')?w.action.of:undefined;
      if(wants!==undefined&&!lists.includes(wants))fail('Lista inexistente em '+s.id+': '+wants);
    }
  }
});
export type Theme=z.infer<typeof themeSchema>;
export type Widget=z.infer<typeof widgetSchema>;
export type Group=z.infer<typeof groupSchema>;
export type Screen=z.infer<typeof screenSchema>;
export type Ui=z.infer<typeof uiSchema>;
export const themes:Record<string,Theme>={
  Noite:{panel:'#2a2450',border:'#5b51a0',text:'#f4f1ff',accent:'#ffc94d',button:'#3d3672',radius:14,borderWidth:3,font:'system'},
  Pergaminho:{panel:'#f3e2bd',border:'#8a5a32',text:'#3b2718',accent:'#b4452f',button:'#e5c98f',radius:6,borderWidth:4,font:'serif'},
  Retrô:{panel:'#101820',border:'#8bd450',text:'#e8ffe0',accent:'#8bd450',button:'#1f3a2a',radius:0,borderWidth:4,font:'mono'}
};
export function defaultUi():Ui{
  const enter=(name:Group['animation']['name'])=>({name,durationMs:260,delayMs:0});
  const button=(widgetId:string,label:string,kind:'resume'|'save'|'load'|'restart'):Widget=>({id:widgetId,type:'button',label,action:{kind}});
  return {theme:{...themes.Noite},screens:[
    {id:'hud',name:'HUD',kind:'hud',groups:[
      {id:'status',anchor:'top-left',direction:'column',panel:true,animation:enter('slide'),widgets:[{id:'face',type:'portrait'},{id:'who',type:'text',text:'{nome}'},{id:'needs',type:'bars'}]}
    ]},
    {id:'pause',name:'Pausa',kind:'menu',openWith:'menu',groups:[
      {id:'main',anchor:'center',direction:'column',panel:true,animation:enter('pop'),widgets:[{id:'title',type:'text',text:'Pausa',size:'title'},button('resume','Continuar','resume'),
button('save','Salvar','save'),button('load','Carregar','load'),button('restart','Reiniciar','restart')]}
    ]}
  ]};
}
/** The screens the project declares (or the default set). Until 01/01/2027 this threw away a
 *  screen called `inventory`, an `inventory` widget and any button pointing at it: the declarative
 *  inventory could only draw a flat grid of slots and the real window lived (and still lives) in
 *  the game HUD. Now a window is built from a real list, filters and a detail (core/ui-window.ts),
 *  so nothing is silently dropped: what the author wrote is what the editor previews. */
export const uiOf=(project:{ui?:Ui}):Ui=>structuredClone(project.ui??defaultUi());
/** The validated operations used by the editor, the CLI and AI agents. */
export const uiCommandSchema=z.discriminatedUnion('type',[
  z.strictObject({type:z.literal('theme.set'),theme:themeSchema.partial()}),
  z.strictObject({type:z.literal('messages.set'),messages:messagesSchema.partial()}),
  z.strictObject({type:z.literal('screen.put'),screen:screenSchema}),
  z.strictObject({type:z.literal('screen.remove'),screen:id}),
  z.strictObject({type:z.literal('group.put'),screen:id,group:groupSchema}),
  z.strictObject({type:z.literal('group.remove'),screen:id,group:id}),
  z.strictObject({type:z.literal('widget.put'),screen:id,group:id,widget:widgetSchema}),
  z.strictObject({type:z.literal('widget.remove'),screen:id,widget:id}),
  z.strictObject({type:z.literal('widget.move'),screen:id,widget:id,by:z.number().int()})
]);
export type UiCommand=z.input<typeof uiCommandSchema>;
/** All or nothing: an invalid command or result changes nothing. */
export function editUi(ui:Ui,commands:readonly unknown[]):Ui{
  const next=structuredClone(ui);
  const put=<T extends {id:string}>(list:T[],item:T)=>{const i=list.findIndex(x=>x.id===item.id);if(i<0)list.push(item);else list[i]=item;};
  const screen=(screenId:string)=>{const s=next.screens.find(x=>x.id===screenId);if(!s)throw Error('Tela inexistente: '+screenId);return s;};
  const holder=(screenId:string,widgetId:string)=>{const g=screen(screenId).groups.find(x=>x.widgets.some(w=>w.id===widgetId));if(!g)throw Error('Componente inexistente: '+widgetId);return g;};
  for(const raw of commands){
    const c=uiCommandSchema.parse(raw);
    switch(c.type){
      case 'theme.set':next.theme=themeSchema.parse({...next.theme,...c.theme});break;
      case 'messages.set':next.messages=messagesSchema.parse({...messagesOf(next),...c.messages});break;
      case 'screen.put':put(next.screens,c.screen);break;
      case 'screen.remove':screen(c.screen);next.screens=next.screens.filter(s=>s.id!==c.screen);break;
      case 'group.put':put(screen(c.screen).groups,c.group);break;
      case 'group.remove':{const s=screen(c.screen);s.groups=s.groups.filter(g=>g.id!==c.group);break;}
      case 'widget.put':{const g=screen(c.screen).groups.find(x=>x.id===c.group);if(!g)throw Error('Grupo inexistente: '+c.group);put(g.widgets,c.widget);break;}
      case 'widget.remove':{const g=holder(c.screen,c.widget);g.widgets=g.widgets.filter(w=>w.id!==c.widget);break;}
      case 'widget.move':{const g=holder(c.screen,c.widget),i=g.widgets.findIndex(w=>w.id===c.widget),[w]=g.widgets.splice(i,1);g.widgets.splice(Math.max(0,Math.min(g.widgets.length,i+c.by)),0,w);break;}
    }
  }
  return uiSchema.parse(next);
}
