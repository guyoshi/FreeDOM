/** "Botões e teclas": click a box, then press the new key or button. */
import {button,div,span,windowBox,tabs} from './ui-kit.ts';
import {capture} from './input.ts';
import {KEY_ACTIONS,FIXED_KEYS,bindingOf,rebind,codeLabel} from '../core/key-bindings.ts';
import type {KeyAction,Column} from '../core/key-bindings.ts';
import {playerPrefs,setPlayerPrefs} from './prefs.ts';
import {t as tx} from '../core/strings.ts';
let tab:Column='pad';
export const switchTab=()=>{cancelRebind();tab=tab==='pad'?'key':'pad';};
let waiting:{id:KeyAction;column:Column;stop:()=>void}|undefined,note='';
/** While true the HUD leaves every press to the screen that is listening. */
export let rebinding=false;
export const keysState=()=>JSON.stringify([tab,playerPrefs().swapSticks,playerPrefs().bindings,waiting?.id,waiting?.column,note]);
export function cancelRebind(){waiting?.stop();waiting=undefined;rebinding=false;note='';}
export function resetKeys(){cancelRebind();setPlayerPrefs({bindings:{}});}
export function keysWindow(close:()=>void,redraw:()=>void,changed:()=>void){
  const listen=(id:KeyAction,column:Column)=>{
    cancelRebind();rebinding=true;
    const start=()=>capture(document.createElement('div'),code=>{
      const done=()=>{waiting=undefined;setTimeout(()=>{if(!waiting)rebinding=false;},120);redraw();};
      // Esc on the keyboard and + on the controller give up.
      if(!code||column==='pad'&&code==='pad:b9'){note='';done();return;}
      if(!code.startsWith(column==='key'?'key:':'pad:b')){waiting!.stop=start();return;}
      if(column==='key'&&FIXED_KEYS.includes(code)){note=codeLabel(code)+tx('teclas.e_da_camera_ou_do_menu');waiting!.stop=start();redraw();return;}
      setPlayerPrefs({bindings:rebind(playerPrefs().bindings,id,column,code)});note='';changed();done();
    });
    waiting={id,column,stop:start()};redraw();
  };
  const bindings=playerPrefs().bindings;
  const row=(a:typeof KEY_ACTIONS[number])=>{
    const on=waiting?.id===a.id&&waiting.column===tab,text=on?tx('teclas.aperte'):codeLabel(bindingOf(bindings,a.id,tab));
    const b=button('gh-opt gh-bind'+(on?' on':''),a.label+': '+text,()=>listen(a.id,tab),text);
    b.dataset.key=tab+a.id;return div('gh-keyrow',span('',a.label),b);
  };
  const all=[...KEY_ACTIONS],half=Math.ceil(all.length/2);
  const list=[all.slice(0,half),all.slice(half)].map(part=>div('gh-setcol',...part.map(row)));
  const swap=playerPrefs().swapSticks;
  const sticks=button('gh-opt'+(swap?' on':''),tx('teclas.inverter_analogicos'),()=>{setPlayerPrefs({swapSticks:!swap});redraw();},swap?tx('teclas.sim'):tx('teclas.nao'));sticks.dataset.key='swap';
  const reset=button('gh-pill gh-reset',tx('teclas.restaurar_teclas'),()=>{resetKeys();changed();redraw();},span('gh-key pad-only','Y'),tx('teclas.restaurar_teclas'));reset.dataset.key='reset-keys';
  const win=windowBox(tx('teclas.botoes_e_teclas'),close,note,
    tabs([['pad',tx('teclas.controle')],['key',tx('teclas.teclado')]],tab,id=>{cancelRebind();tab=id as Column;redraw();}),
    div('gh-settings',...list),
    div('gh-setfoot',reset,tab==='pad'?div('gh-sticks',span('',tx('teclas.inverter_analogicos')),sticks):null));
  win.classList.add('gh-config','gh-keys');return win;
}
