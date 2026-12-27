/** Alerts on top of the screen: no confirmation, never take focus, leave by themselves. */
import type {ToastStyle} from '../core/events.ts';
import type {Messages} from '../core/ui.ts';
export function toaster(parent:HTMLElement){
  const root=document.createElement('div');root.className='ui-toasts ui-toasts-top';
  root.setAttribute('role','status');root.setAttribute('aria-live','polite');parent.append(root);
  let ms=2600;
  return {root,
    configure(m:Pick<Messages,'toastPosition'|'toastMs'>){root.className='ui-toasts ui-toasts-'+m.toastPosition;ms=m.toastMs;},
    show(text:string,style:ToastStyle='info'){
      const node=document.createElement('div');node.className='ui-toast ui-toast-'+style;node.textContent=text;
      root.append(node);
      // At most four at once; the oldest leaves first.
      while(root.children.length>4)root.firstElementChild!.remove();
      setTimeout(()=>node.remove(),ms);
    }
  };
}
