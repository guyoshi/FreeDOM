/** play.html: runs a .freedom.json outside the Studio, with the same play view as TESTAR. */
import {validateWorkspace} from '../core/authoring.ts';
import {history,checkRecipes} from './store.ts';
import {simView,stopSimulation} from './sim-view.ts';
import {onImageLoad} from './canvas.ts';
import {h} from './dom.ts';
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
function start(text:string){
  const w=validateWorkspace(JSON.parse(text));
  // Only in memory: playing never changes the Studio's work.
  history.commit({project:w.project,rules:w.rules,recipes:checkRecipes(w.recipes),modules:w.modules});
  document.title=w.project.title;document.body.classList.add('playing');app.render();
}
/** A file next to the page: ?projeto=pasta/jogo.freedom.json, or jogo.freedom.json by default. */
async function boot(){
  const asked=new URLSearchParams(location.search).get('projeto');
  const url=new URL(asked??'jogo.freedom.json',location.href);
  if(url.origin!==location.origin)throw Error('O projeto precisa estar neste mesmo endereço.');
  const response=await fetch(url);
  const text=response.ok?await response.text():'';
  if(text.trimStart().startsWith('{'))start(text);
  else if(asked)throw Error('Projeto não encontrado: '+asked);
  else chooser();
}
function chooser(){
  const input=h('input',{type:'file',accept:'.json'});
  input.onchange=async()=>{const f=input.files?.[0];if(!f)return;try{start(await f.text());}catch(e){app.message(e);}};
  view.replaceChildren(h('div',{className:'panel'},h('h2',{},'Abrir jogo'),h('p',{},'Escolha o arquivo .freedom.json do jogo.'),input));
}
void boot().catch(e=>{app.message(e);chooser();});
