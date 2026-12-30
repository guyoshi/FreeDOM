/** Title screen: Continuar / Novo jogo / Opções over a small living clone of the
 *  starting scene — a crop of the real map with a few of the cast wandering,
 *  meeting and chatting. Nothing here touches the game behind it: the diorama
 *  has its own agents and never saves, orders or ages anyone. See docs/TITLE.md. */
import type {Project} from '../core/model.ts';
import {titlePlan,titleStep} from '../core/title-screen.ts';
import {drawScene,type Actor} from './canvas.ts';
import {h} from './dom.ts';
import {playerPrefs} from '../runtime-phaser/prefs.ts';
import './title.css';

export type TitleHost={project:Project;hasSave:boolean;
  onContinue:()=>void;onNew:()=>void;onOptions:(host:HTMLElement)=>void};
/** Mounts the title over `parent` (the play viewport). `leave()` plays the
 *  transition into the game and removes it; `dispose()` removes it at once. */
export function mountTitle(parent:HTMLElement,host:TitleHost){
  const plan=titlePlan(host.project);
  const canvas=h('canvas',{className:'title-scene',ariaHidden:'true'}) as HTMLCanvasElement;
  const name=host.project.settings?.title?.name??host.project.title;
  const wave=h('span',{className:'title-wave',ariaHidden:'true'});
  wave.innerHTML='<svg viewBox="0 0 320 26" preserveAspectRatio="none"><path d="M4 16 Q 44 4 84 14 T 164 14 T 244 14 T 316 12" fill="none" stroke="#17a8c8" stroke-width="9" stroke-linecap="round"/></svg>';
  const button=(label:string,main:boolean,run:()=>void,disabled=false)=>{
    const b=h('button',{type:'button',className:'title-btn'+(main?' main':''),onclick:run},label) as HTMLButtonElement;
    b.disabled=disabled;if(disabled)b.title='Nenhum save ainda';return b;
  };
  const options=h('div',{className:'gh title-options',hidden:true});
  const menu=h('div',{className:'title-menu'},
    h('h1',{className:'title-logo'},name,wave),
    button('Continuar',host.hasSave,host.onContinue,!host.hasSave),
    button('Novo jogo',!host.hasSave,host.onNew),
    button('Opções',false,()=>{options.hidden=false;host.onOptions(options);}));
  const root=h('div',{className:'title-screen',role:'dialog',ariaLabel:name},canvas,menu,options);
  parent.append(root);
  /* Arrow keys walk the menu, like the rest of the game. */
  menu.addEventListener('keydown',e=>{
    if(e.key!=='ArrowDown'&&e.key!=='ArrowUp')return;
    const items=Array.from(menu.querySelectorAll<HTMLButtonElement>('.title-btn:not(:disabled)'));
    const at=items.indexOf(document.activeElement as HTMLButtonElement);
    if(at<0)return;e.preventDefault();
    items[(at+(e.key==='ArrowDown'?1:-1)+items.length)%items.length].focus();
  });
  const still=!playerPrefs().motion;
  let frame=0,last=0,drawn=0,gone=false;
  const draw=(now:number)=>{
    if(gone)return;
    frame=requestAnimationFrame(draw);
    if(now-drawn<33||document.hidden)return;
    const seconds=last?Math.min(.1,(now-last)/1000):0;last=now;drawn=now;
    if(!still)titleStep(plan,seconds,now);
    const actors:Actor[]=plan.agents.map(a=>({id:a.id,name:a.name,x:a.x,y:a.y,
      facing:a.facing,moving:a.moving,progress:0}));
    drawScene(canvas,host.project,plan.scene,{view:plan.view,actors,names:false,overheads:false,
      lights:false,extras:plan.boat?[plan.boat]:[],sun:{dx:.4,length:1,alpha:.45}});
    /* Speech bubbles over whoever is chatting, in canvas pixels. */
    const g=canvas.getContext('2d')!,t=plan.scene.tileSize*plan.view.scale;
    g.setTransform(1,0,0,1,0,0);g.textAlign='center';g.textBaseline='middle';
    for(const a of plan.agents){
      if(!a.chat)continue;
      const cx=(a.x-plan.view.x+.5)*t,cy=(a.y-plan.view.y)*t-t*.55,r=t*.34;
      g.fillStyle='#fffdf4';g.strokeStyle='#2b2250';g.lineWidth=Math.max(2,t*.045);
      g.beginPath();g.roundRect(cx-r,cy-r*.78,r*2,r*1.56,r*.7);g.fill();g.stroke();
      g.beginPath();g.moveTo(cx-r*.28,cy+r*.72);g.lineTo(cx,cy+r*1.25);g.lineTo(cx+r*.28,cy+r*.72);g.closePath();g.fill();g.stroke();
      g.fillStyle='#2b2250';g.font=`700 ${Math.round(t*.52)}px Nunito,system-ui`;
      g.fillText(a.chat.say,cx,cy+1);
    }
  };
  frame=requestAnimationFrame(draw);
  menu.querySelector<HTMLButtonElement>('.title-btn.main')?.focus({preventScroll:true});
  const dispose=()=>{gone=true;cancelAnimationFrame(frame);root.remove();};
  return {root,dispose,
    /** Fade and settle into the game behind, then remove. */
    leave:()=>new Promise<void>(done=>{
      if(still){dispose();done();return;}
      root.classList.add('leaving');
      setTimeout(()=>{dispose();done();},680);
    })};
}
