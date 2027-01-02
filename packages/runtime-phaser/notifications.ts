/** Presentation for the central notification queue (core/notifications.ts).
 *
 * Top notices slide down from the top, stay about 3.5 seconds and retract.
 * A discovery popup darkens the scene, pauses the simulation through the
 * host callbacks and waits for Continuar. Nothing is presented while the
 * host says the screen is busy (cutscene, fade, dialogue, title, menu):
 * the queue holds and delivers afterwards, so nothing important is lost
 * and two notices never overlap. */
import {NotificationCenter,type GameNotification} from '../core/notifications.ts';
import {button,div,el,span} from './ui-kit.ts';
import {iconNode} from './icon-resolver.ts';
import './notifications.css';
import {t as tx} from '../core/strings.ts';

export type NotificationHost={
  /** Cutscene, fade, dialogue, title or menu on screen: hold the queue. */
  blocked:()=>boolean;
  /** Discovery popup open/closed: the host pauses and resumes the game. */
  setPaused?:(paused:boolean)=>void;
  /** Sound cue: the notice's own `sound`, or 'top' / 'discovery'. */
  sound?:(cue:string,notice:GameNotification)=>void;
  /** A notice finished being presented: discovery confirmed in Continuar, top
   *  notice timed out (e.g. mark that milestone/progress news as seen). */
  confirmed?:(notice:GameNotification)=>void;
  reducedMotion?:()=>boolean;
};

const TOP_MS=3500,RETRACT_MS=340;

export function mountNotifications(parent:HTMLElement,host:NotificationHost,existing?:NotificationCenter){
  const center=existing??new NotificationCenter();
  const root=div('gh-notices');root.setAttribute('aria-live','polite');parent.append(root);
  let timer=0,discoveryOpen=false,disposed=false;

  const art=(notice:GameNotification,big=false)=>{
    const box=div(big?'gh-discovery-art':'gh-notice-art');
    if(notice.image)box.append(el('img',{src:notice.image,alt:''}));
    else box.append(iconNode(notice.icon??'★',{size:big?76:34}));
    return box;
  };
  const finish=(notice:GameNotification)=>{
    if(disposed)return;
    center.complete(notice.key);
    if(notice.kind==='discovery'){discoveryOpen=false;host.setPaused?.(false);}
    host.confirmed?.(notice);
    root.replaceChildren();
    pump();
  };
  const showTop=(notice:GameNotification)=>{
    const detail=notice.count&&notice.count>1
      ?[notice.detail,`×${notice.count}`].filter(Boolean).join(' · '):notice.detail;
    const node=div('gh-notice-top',art(notice),
      div('gh-notice-copy',el('strong',{},notice.title),
        detail?el('small',{},detail):null));
    node.setAttribute('role','status');
    root.replaceChildren(node);
    host.sound?.(notice.sound??'top',notice);
    requestAnimationFrame(()=>node.classList.add('show'));
    const stay=notice.durationMs??TOP_MS;
    timer=window.setTimeout(()=>{
      node.classList.remove('show');
      timer=window.setTimeout(()=>finish(notice),host.reducedMotion?.()?0:RETRACT_MS);
    },stay);
  };
  const showDiscovery=(notice:GameNotification)=>{
    discoveryOpen=true;host.setPaused?.(true);
    const go=button('gh-discovery-continue',tx('aviso.continuar'),()=>finish(notice),tx('aviso.continuar'));
    const card=div('gh-discovery-card',art(notice,true),
      div('gh-discovery-kicker',tx('aviso.descoberta')),
      el('h2',{},notice.title),
      notice.detail?el('p',{},notice.detail):null,
      notice.lines?.length?div('gh-discovery-lines',...notice.lines.map(line=>span('',line))):null,
      go);
    card.setAttribute('role','alertdialog');
    card.setAttribute('aria-label',notice.title);
    const veil=div('gh-discovery',card);
    veil.addEventListener('keydown',e=>{
      if(e.key==='Enter'||e.key===' '||e.key==='Escape'){e.preventDefault();e.stopPropagation();finish(notice);}
    });
    root.replaceChildren(veil);
    host.sound?.(notice.sound??'discovery',notice);
    requestAnimationFrame(()=>{veil.classList.add('show');go.focus({preventScroll:true});});
  };
  const pump=()=>{
    if(disposed||center.active)return;
    const notice=center.take(host.blocked());
    if(!notice)return;
    if(notice.kind==='discovery')showDiscovery(notice);else showTop(notice);
  };
  return {
    root,center,
    enqueue(notice:GameNotification){const ok=center.enqueue(notice);pump();return ok;},
    /** Call every frame (or on a timer): delivers held notices once free. */
    update:pump,
    get discoveryOpen(){return discoveryOpen;},
    history:()=>center.history,
    reset(){clearTimeout(timer);if(discoveryOpen)host.setPaused?.(false);discoveryOpen=false;center.reset();root.replaceChildren();},
    dispose(){disposed=true;clearTimeout(timer);if(discoveryOpen)host.setPaused?.(false);root.remove();}
  };
}
export type Notifications=ReturnType<typeof mountNotifications>;
