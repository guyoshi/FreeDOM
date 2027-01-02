import {iconNode} from './icon-resolver.ts';
import {t as tx} from '../core/strings.ts';
/** The bottle's scenes (letter, map, chest) and the recipe book that can be read anywhere. */
export type BookView={sections:{id:string;label:string;icon:string}[];recipes:{id:string;label:string;section?:string;known:boolean;loved:string[];icon:string;image?:string;needs:{name:string;icon:string;image?:string;count:number}[]}[]};
export type BottleScene=
  |{type:'letter';text:string;learned?:string}
  /** The picture of the place, already drawn. */
  |{type:'map';picture?:HTMLCanvasElement}
  |{type:'chest';closed?:HTMLCanvasElement;open?:HTMLCanvasElement;prizes:{node:Node;label:string}[]}
  |{type:'note';text:string};
const el=(tag:string,cls:string,...body:(Node|string)[])=>{const n=document.createElement(tag);n.className=cls;n.append(...body);return n;};
/** A card over the game; a click skips the animation, the next one closes it. */
export function bottleScene(scene:BottleScene,done:()=>void){
  const card=el('div','gh-scene-card '+scene.type),root=el('div','gh-scene',card);
  const ok=el('button','gh-pill yellow gh-scene-ok',tx('garrafa.guardar')) as HTMLButtonElement;
  if(scene.type==='letter'){ok.textContent=tx('garrafa.fechar');card.append(el('div','gh-scene-cork',iconNode('🍾',{size:44,label:tx('garrafa.garrafa')})),el('p','gh-scene-paper',scene.text),...(scene.learned?[el('b','gh-scene-learned',iconNode('📖',{size:20}),' Receita nova: '+scene.learned)]:[]));}
  if(scene.type==='note'){ok.textContent=tx('garrafa.ok');card.append(el('p','gh-scene-paper',scene.text));}
  if(scene.type==='map'){card.append(el('div','gh-scene-cork',iconNode('🍾',{size:44,label:tx('garrafa.garrafa')})),scene.picture?el('div','gh-scene-map',scene.picture):el('p','gh-scene-paper','O lugar do mapa fica em outra ilha.'));}
  if(scene.type==='chest'){
    const chest=el('div','gh-chest',...(scene.closed?[el('span','closed',scene.closed)]:[]),...(scene.open?[el('span','open',scene.open)]:[]),el('span','hoe',iconNode('⛏️',{size:32})));
    card.append(chest,el('div','gh-scene-prizes',...scene.prizes.map((p,i)=>{const n=el('span','gh-scene-prize',p.node as Node,p.label);n.style.animationDelay=(2.6+i*.35)+'s';return n;})));
  }
  card.append(ok);
  let skipped=scene.type!=='chest';const skip=()=>{skipped=true;root.classList.add('skip');};
  if(!skipped)window.setTimeout(skip,4500);
  root.addEventListener('click',e=>{if(!skipped){skip();return;}if(e.target===ok||e.target===root)done();});
  return root;
}
