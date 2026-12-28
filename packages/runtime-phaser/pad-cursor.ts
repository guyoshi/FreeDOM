/** The controller's pointer over the map: left stick moves, A clicks what is under it.
 *  It sends the same pointer events as a mouse, so every click rule already works. */
import {padButton} from '../core/input.ts';
import {playerPrefs} from './prefs.ts';
import {bindingOf} from '../core/key-bindings.ts';
const SPEED={slow:420,normal:720,fast:1100},DEAD=.2;
export function createPadCursor(canvas:HTMLCanvasElement){
  const dot=document.createElement('div');dot.className='pad-cursor';dot.hidden=true;document.body.append(dot);
  let x=-1,y=-1,pressed=false,was=false,art='';
  const send=(type:string,target:Element)=>target.dispatchEvent(new PointerEvent(type,{bubbles:true,button:0,pointerId:9999,pointerType:'mouse',clientX:x,clientY:y}));
  return {
    /** `active`: the map is in front. `look` is the CSS cursor the mouse would show here. */
    frame(seconds:number,active:boolean,look:()=>string){
      const pad=Array.from(navigator.getGamepads?.()??[]).find(p=>!!p);
      const confirm=Number(bindingOf(playerPrefs().bindings,'select','pad').slice(5));
      const a=!!pad?.buttons.some((b,i)=>b.pressed&&padButton(pad.id,i)===confirm);
      const on=active&&!!pad&&document.body.dataset.device==='pad';
      dot.hidden=!on;
      // A press that started on a menu does not click the map behind it.
      if(!on){was=false;pressed=a;return;}
      const prefs=playerPrefs(),base=prefs.swapSticks?2:0,dx=pad.axes[base]??0,dy=pad.axes[base+1]??0;
      const box=canvas.parentElement!.getBoundingClientRect();
      if(x<0){x=box.left+box.width/2;y=box.top+box.height/2;}
      if(Math.hypot(dx,dy)>DEAD){
        x=Math.max(box.left+2,Math.min(box.right-2,x+dx*SPEED[prefs.cursorSpeed]*seconds));
        y=Math.max(box.top+2,Math.min(box.bottom-2,y+dy*SPEED[prefs.cursorSpeed]*seconds));
      }
      send('pointermove',canvas);
      const css=look(),found=/url\(["']?(.*?)["']?\)\s+(\d+)\s+(\d+)/.exec(css);
      if(found&&found[1]!==art){art=found[1];dot.style.backgroundImage=`url("${art}")`;}
      dot.style.transform=`translate(${x-Number(found?.[2]??0)}px,${y-Number(found?.[3]??0)}px)`;
      if(was&&a&&!pressed){
        const under=document.elementFromPoint(x,y),button=under?.closest('button');
        if(button)button.click();else{send('pointerdown',canvas);send('pointerup',canvas);}
      }
      was=true;pressed=a;
    },
    dispose(){dot.remove();}
  };
}
