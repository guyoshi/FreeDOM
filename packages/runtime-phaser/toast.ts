/** Legacy toast entry point, now an adapter over the central notification
 * queue: one notice at a time, duplicates coalesced, history kept. Games
 * with a full host mount `mountNotifications` themselves instead. */
import type {ToastStyle} from '../core/events.ts';
import type {Messages} from '../core/ui.ts';
import {mountNotifications} from './notifications.ts';

const ICON:Record<ToastStyle,string>={info:'icon:chat',success:'icon:check',warning:'icon:alert',error:'icon:close'};
export function toaster(parent:HTMLElement){
  const notices=mountNotifications(parent,{blocked:()=>false});
  let ms=3500;
  return {root:notices.root,notices,
    configure(m:Pick<Messages,'toastPosition'|'toastMs'>){ms=m.toastMs;},
    show(text:string,style:ToastStyle='info'){
      notices.enqueue({key:`toast:${style}:${text}`,kind:'top',title:text,
        icon:ICON[style],durationMs:ms,priority:style==='error'?2:style==='warning'?1:0,
        sound:undefined});
    },
    dispose:()=>notices.dispose()
  };
}
