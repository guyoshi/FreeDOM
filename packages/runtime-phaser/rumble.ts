/** Where the controller vibrates. One table: add a line to make another moment shake. */
import {playerPrefs} from './prefs.ts';
/** [milliseconds, strong motor, weak motor] */
export const RUMBLE:Record<string,[number,number,number]>={
  ordem:[60,0,.4],colocar:[110,.35,.5],falta:[220,.6,.3],coletar:[60,0,.35],
  raio:[600,1,1],'arvore-cai':[350,.9,.6],puxar:[260,.5,.8],escapou:[200,.5,.2],
  'moeda-ganha':[90,0,.5],'moeda-gasta':[70,.2,.2],'concha-ganha':[90,0,.5],'concha-pegar':[90,0,.5],'concha-gasta':[70,.2,.2],
  presente:[180,.3,.7]
};
type Motor={playEffect?:(type:string,o:{duration:number;strongMagnitude:number;weakMagnitude:number})=>Promise<unknown>};
export function rumble(name:string){
  const shake=RUMBLE[name];
  if(!shake||typeof document==='undefined'||document.body.dataset.device!=='pad'||!playerPrefs().vibration)return;
  const [duration,strongMagnitude,weakMagnitude]=shake;
  for(const pad of navigator.getGamepads?.()??[])void (pad?.vibrationActuator as Motor|undefined)?.playEffect?.('dual-rumble',{duration,strongMagnitude,weakMagnitude})?.catch(()=>{});
}
