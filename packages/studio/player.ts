/** play.html: runs a .freedom.json outside the Studio, with the same play view as TESTAR. */
import {prepareProgression} from '../runtime-phaser/progression-loader.ts';
import {validateWorkspace} from '../core/authoring.ts';
import {history,checkRecipes} from './store.ts';
import {simView,stopSimulation,whenBooted} from './sim-view.ts';
import {onImageLoad} from './canvas.ts';
import {h} from './dom.ts';
import {showLoading,preload} from './preload.ts';
import type {App} from './main.ts';
const view=document.getElementById('view')!,message=document.getElementById('message')!;
document.addEventListener('contextmenu',e=>e.preventDefault());
const app:App={
  player:true,
  render(){stopSimulation();app.repaint=undefined;view.replaceChildren(...simView(app));},
  message(value){message.textContent=value instanceof Error?value.message:String(value);if(message.textContent)setTimeout(()=>{message.textContent='';},4000);},
  go(){app.render();},commit:()=>false,openProjectFile(){},saveProjectFileAs(){}
};
onImageLoad(()=>app.repaint?.());
setInterval(()=>app.repaint?.(),250);
let screen:ReturnType<typeof showLoading>|undefined;
async function start(text:string){
  const w=validateWorkspace(JSON.parse(text));
  screen??=showLoading(w.project,{simple:true});screen.project(w.project);
  await prepareProgression(w.project.id);
  // Only in memory: playing never changes the Studio's work.
  history.commit({project:w.project,rules:w.rules,recipes:checkRecipes(w.recipes),modules:w.modules});
  document.title=w.project.title;
  await preload(w.project,[w.project,w.rules,w.recipes],screen.step);
  screen.step('Montando o mapa…',.95);
  document.body.classList.add('playing');app.render();
  // The scene itself waits behind this screen until its first frames are warm.
  await whenBooted();screen.finish();screen=undefined;
}
/** A file next to the page: ?projeto=pasta/jogo.freedom.json, or jogo.freedom.json by default. */
async function boot(){
  /* Before the title: white with the logo pulsing in a corner, no tip.
     The project (and its logo) arrives late, behind this same screen. */
  screen=showLoading(undefined,{simple:true});
  const asked=new URLSearchParams(location.search).get('projeto');
  const url=new URL(asked??'jogo.freedom.json',location.href);
  if(url.origin!==location.origin)throw Error('O projeto precisa estar neste mesmo endereço.');
  const response=await fetch(url);
  const text=response.ok?await response.text():'';
  if(text.trimStart().startsWith('{'))await start(text);
  else if(asked)throw Error('Projeto não encontrado: '+asked);
  else chooser();
}
function chooser(){
  screen?.hide(true);screen=undefined;
  const input=h('input',{type:'file',accept:'.json'});
  input.onchange=async()=>{const f=input.files?.[0];if(!f)return;try{await start(await f.text());}catch(e){screen?.hide(true);screen=undefined;app.message(e);}};
  view.replaceChildren(h('div',{className:'panel'},h('h2',{},'Abrir jogo'),h('p',{},'Escolha o arquivo .freedom.json do jogo.'),input));
}
void boot().catch(e=>{app.message(e);chooser();});
