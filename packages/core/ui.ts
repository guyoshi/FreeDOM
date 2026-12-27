/** Game UI as data: theme, screens, anchored groups and ready-made widgets. No DOM here. */
import * as z from 'zod';
const id=z.string().regex(/^[a-z][a-z0-9_-]*$/);
const color=z.string().regex(/^#[0-9a-fA-F]{6}$/);
const text=z.string().max(200);
export const anchors=['top-left','top','top-right','left','center','right','bottom-left','bottom','bottom-right'] as const;
export const animations=['none','slide','pop','fade','pulse','shake'] as const;
export const themeSchema=z.strictObject({panel:color,border:color,text:color,accent:color,button:color,radius:z.number().int().min(0).max(32),borderWidth:z.number().int().min(0).max(8),font:z.enum(['system','mono','serif'])});
export const buttonActionSchema=z.discriminatedUnion('kind',[
  z.strictObject({kind:z.enum(['resume','save','load','restart'])}),
  z.strictObject({kind:z.enum(['event','screen']),target:id})
]);
export const widgetSchema=z.discriminatedUnion('type',[
  /** {nome}, {mapa}, {titulo} and {attribute} are replaced while playing. */
  z.strictObject({id,type:z.literal('text'),text,size:z.enum(['small','normal','title']).optional()}),
  z.strictObject({id,type:z.literal('portrait')}),
  /** One bar per need; `attribute` limits it to one. */
  z.strictObject({id,type:z.literal('bars'),attribute:id.optional()}),
  z.strictObject({id,type:z.literal('inventory'),slots:z.number().int().min(1).max(60)}),
  z.strictObject({id,type:z.literal('button'),label:z.string().min(1).max(40),action:buttonActionSchema})
]);
export const groupSchema=z.strictObject({id,anchor:z.enum(anchors),direction:z.enum(['column','row']),panel:z.boolean(),
  animation:z.strictObject({name:z.enum(animations),durationMs:z.number().int().min(0).max(5000),delayMs:z.number().int().min(0).max(5000)}),
  widgets:z.array(widgetSchema).max(40)});
export const screenSchema=z.strictObject({id,name:z.string().min(1).max(40),kind:z.enum(['hud','menu']),
  /** Control action that opens this menu (see core/input.ts). */
  openWith:id.optional(),groups:z.array(groupSchema).max(20)});
/** How dialogues and alerts look. `speed` is letters per second; 0 shows the text at once. */
export const messagesSchema=z.strictObject({style:z.enum(['balloon','box']),speed:z.number().int().min(0).max(200),
  toastPosition:z.enum(['top','top-left','top-right']),toastMs:z.number().int().min(500).max(15000)});
export type Messages=z.infer<typeof messagesSchema>;
export const defaultMessages:Messages={style:'balloon',speed:40,toastPosition:'top',toastMs:2600};
export const messagesOf=(ui:{messages?:Messages}):Messages=>({...defaultMessages,...ui.messages});
export const uiSchema=z.strictObject({theme:themeSchema,screens:z.array(screenSchema).max(30),messages:messagesSchema.optional()}).superRefine((ui,ctx)=>{
  const fail=(message:string)=>ctx.addIssue({code:'custom',message});
  if(new Set(ui.screens.map(s=>s.id)).size!==ui.screens.length)fail('Tela repetida');
  for(const s of ui.screens){
    const ids=[...s.groups.map(g=>g.id),...s.groups.flatMap(g=>g.widgets.map(w=>w.id))];
    if(new Set(ids).size!==ids.length)fail('ID repetido na tela '+s.id);
    for(const w of s.groups.flatMap(g=>g.widgets))if(w.type==='button'&&w.action.kind==='screen'){const to=w.action.target;if(!ui.screens.some(x=>x.id===to&&x.kind==='menu'))fail('Tela inexistente: '+to);}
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
      {id:'status',anchor:'top-left',direction:'column',panel:true,animation:enter('slide'),widgets:[{id:'face',type:'portrait'},{id:'who',type:'text',text:'{nome}'},{id:'needs',type:'bars'}]},
      {id:'bag',anchor:'top-right',direction:'column',panel:true,animation:enter('fade'),widgets:[{id:'items',type:'inventory',slots:4}]}
    ]},
    {id:'pause',name:'Pausa',kind:'menu',openWith:'menu',groups:[
      {id:'main',anchor:'center',direction:'column',panel:true,animation:enter('pop'),widgets:[{id:'title',type:'text',text:'Pausa',size:'title'},button('resume','Continuar','resume'),
        {id:'open-bag',type:'button',label:'Inventário',action:{kind:'screen',target:'inventory'}},button('save','Salvar','save'),button('load','Carregar','load'),button('restart','Reiniciar','restart')]}
    ]},
    {id:'inventory',name:'Inventário',kind:'menu',groups:[
      {id:'grid',anchor:'center',direction:'column',panel:true,animation:enter('pop'),widgets:[{id:'heading',type:'text',text:'Inventário de {nome}',size:'title'},{id:'slots',type:'inventory',slots:20},button('close','Fechar','resume')]}
    ]}
  ]};
}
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
