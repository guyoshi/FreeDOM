/** The game's remappable actions. Controller codes name buttons by the letter printed on a Switch pad. */
export const KEY_ACTIONS=[
  {id:'select',label:'Confirmar',key:'key:Enter',pad:'pad:b0'},
  {id:'back',label:'Voltar / cancelar',key:'key:Escape',pad:'pad:b1'},
  {id:'inventory',label:'Inventário',key:'key:KeyI',pad:'pad:b2'},
  {id:'alt',label:'Dar ordem / ação da tela',key:'key:KeyY',pad:'pad:b3'},
  {id:'prev',label:'Morador ou guia anterior',key:'key:KeyQ',pad:'pad:b4'},
  {id:'next',label:'Próximo morador ou guia',key:'key:KeyR',pad:'pad:b5'},
  {id:'less',label:'Afastar / menos',key:'key:Minus',pad:'pad:b6'},
  {id:'more',label:'Aproximar / mais',key:'key:Equal',pad:'pad:b7'},
  {id:'speed',label:'Pausar / continuar o tempo',key:'key:Space',pad:'pad:b10'},
  {id:'speed1',label:'Tempo normal',key:'key:Digit1',pad:'pad:b9'},
  {id:'speed2',label:'Tempo rápido',key:'key:Digit2',pad:'pad:b16'},
  {id:'speed3',label:'Tempo muito rápido',key:'key:Digit3',pad:'pad:b17'},
  {id:'pause',label:'Menu de pausa',key:'key:KeyP',pad:'pad:b11'},
  {id:'people',label:'Moradores',key:'key:KeyN',pad:'pad:b12'},
  {id:'map',label:'Mapa',key:'key:KeyM',pad:'pad:b14'},
  {id:'shop',label:'Loja',key:'key:KeyL',pad:'pad:b15'},
  {id:'build',label:'Construir',key:'key:KeyC',pad:'pad:b13'},
  {id:'collection',label:'Coleção',key:'key:KeyB',pad:'pad:b8'}
] as const;
export type KeyAction=typeof KEY_ACTIONS[number]['id'];
export type Column='key'|'pad';
/** Only what the player changed. */
export type Bindings=Record<string,{key?:string;pad?:string}>;
/** Keys that stay with the camera and the menu. */
export const FIXED_KEYS=['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Escape','Tab'].map(k=>'key:'+k);
export const bindingOf=(bindings:Bindings,id:KeyAction,column:Column):string=>bindings[id]?.[column]??KEY_ACTIONS.find(a=>a.id===id)![column];
/** Gives `code` to the action; whoever had it receives the old one, so nothing is ever doubled. */
export function rebind(bindings:Bindings,id:KeyAction,column:Column,code:string):Bindings{
  const next=structuredClone(bindings),old=bindingOf(bindings,id,column);
  for(const a of KEY_ACTIONS)if(a.id!==id&&bindingOf(bindings,a.id,column)===code)(next[a.id]??={})[column]=old;
  (next[id]??={})[column]=code;
  return next;
}
export function cleanBindings(raw:unknown):Bindings{
  const out:Bindings={};
  for(const a of KEY_ACTIONS){
    const got=(raw as Bindings|undefined)?.[a.id];
    if(typeof got?.key==='string'&&/^key:[A-Za-z0-9]+$/.test(got.key))(out[a.id]??={}).key=got.key;
    if(typeof got?.pad==='string'&&/^pad:b\d{1,2}$/.test(got.pad))(out[a.id]??={}).pad=got.pad;
  }
  return out;
}
const keys:Record<string,string>={Space:'Espaço',Enter:'Enter',Escape:'Esc',Minus:'−',Equal:'=',ShiftLeft:'Shift',ShiftRight:'Shift dir.',ControlLeft:'Ctrl',ControlRight:'Ctrl dir.',Backspace:'Apagar',Comma:',',Period:'.'};
const buttons=['A','B','X','Y','L','R','ZL','ZR','−','+','L3','R3','Direcional ↑','Direcional ↓','Direcional ←','Direcional →','Home','Captura'];
export function codeLabel(code:string):string{
  const [device,value]=code.split(':');
  if(device==='pad')return buttons[Number(value.slice(1))]??value;
  return keys[value]??value.replace(/^(Key|Digit)/,'').replace(/^Numpad/,'Num ');
}
