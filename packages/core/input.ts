/** Action map: games and events refer to action names, never to keys. No DOM here. */
import * as z from 'zod';
const id=z.string().regex(/^[a-z][a-z0-9_-]*$/);
const code=z.string().regex(/^(key:[A-Za-z0-9]+|pad:(b\d{1,2}|a\d[+-])|mouse:[0-4]|touch:[a-z0-9_-]+)$/);
export const actionSchema=z.strictObject({id,name:z.string().min(1).max(40),bindings:z.array(code).max(12),
  /** Custom actions can run an event. */
  eventId:id.optional(),when:z.enum(['press','release','hold']).optional()});
export const controlsSchema=z.strictObject({clickToMove:z.boolean(),actions:z.array(actionSchema).max(64)})
  .refine(c=>new Set(c.actions.map(a=>a.id)).size===c.actions.length,'Ação repetida');
export type Control=z.infer<typeof actionSchema>;
export type Controls=z.infer<typeof controlsSchema>;
/** Actions with built-in behaviour; they can be rebound but not removed. */
export const builtinActions=['up','down','left','right','interact','cancel','run','menu'] as const;
export const isBuiltin=(actionId:string)=>(builtinActions as readonly string[]).includes(actionId);
export function topDownControls():Controls{
  const a=(actionId:string,name:string,...bindings:string[]):Control=>({id:actionId,name,bindings});
  return {clickToMove:true,actions:[
    a('up','Cima','key:KeyW','key:ArrowUp','pad:b12','pad:a1-','touch:up'),
    a('down','Baixo','key:KeyS','key:ArrowDown','pad:b13','pad:a1+','touch:down'),
    a('left','Esquerda','key:KeyA','key:ArrowLeft','pad:b14','pad:a0-','touch:left'),
    a('right','Direita','key:KeyD','key:ArrowRight','pad:b15','pad:a0+','touch:right'),
    a('interact','Interação','key:KeyE','key:Enter','pad:b0','touch:interact'),
    a('cancel','Cancelar','key:Escape','pad:b1','mouse:2','touch:cancel'),
    a('run','Correr','key:ShiftLeft','key:ShiftRight','pad:b2','touch:run'),
    a('menu','Menu','key:Tab','key:KeyM','pad:b9','touch:menu')
  ]};
}
/** Bindings name buttons by their printed letter: pad:b0 is A, b1 B, b2 X, b3 Y.
 *  The browser numbers them by position (b0 bottom, b1 right), which matches Xbox; Nintendo pads print A/B and X/Y the other way round. */
export const isNintendoPad=(id:string)=>/057e|nintendo|pro controller|joy-con/i.test(id);
export const padButton=(id:string,position:number)=>isNintendoPad(id)&&position<4?position^1:position;
export const controlsOf=(project:{controls?:Controls}):Controls=>structuredClone(project.controls??topDownControls());
export const actionsFor=(controls:Controls,binding:string)=>controls.actions.filter(a=>a.bindings.includes(binding)).map(a=>a.id);
export function conflicts(controls:Controls):{binding:string;names:string[]}[]{
  return [...new Set(controls.actions.flatMap(a=>a.bindings))].map(binding=>({binding,names:controls.actions.filter(a=>a.bindings.includes(binding)).map(a=>a.name)})).filter(c=>c.names.length>1);
}
const keys:Record<string,string>={ArrowUp:'↑',ArrowDown:'↓',ArrowLeft:'←',ArrowRight:'→',ShiftLeft:'Shift',ShiftRight:'Shift dir.',ControlLeft:'Ctrl',ControlRight:'Ctrl dir.',Space:'Espaço',Escape:'Esc'};
const buttons=['A','B','X','Y','LB','RB','LT','RT','Select','Start','L3','R3','direcional ↑','direcional ↓','direcional ←','direcional →'];
const axes:Record<string,string>={'a0-':'analógico esq. ←','a0+':'analógico esq. →','a1-':'analógico esq. ↑','a1+':'analógico esq. ↓','a2-':'analógico dir. ←','a2+':'analógico dir. →','a3-':'analógico dir. ↑','a3+':'analógico dir. ↓'};
export function bindingLabel(binding:string):string{
  const [device,value]=binding.split(':');
  if(device==='key')return keys[value]??value.replace(/^(Key|Digit)/,'').replace(/^Numpad/,'Num ');
  if(device==='pad')return 'Controle: '+(value.startsWith('b')?buttons[Number(value.slice(1))]??value:axes[value]??value);
  if(device==='mouse')return 'Mouse: '+(['esquerdo','meio','direito','voltar','avançar'][Number(value)]);
  return ['up','down','left','right'].includes(value)?'Toque: analógico':'Toque: botão';
}
