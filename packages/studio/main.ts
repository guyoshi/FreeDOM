import {validateWorkspace} from '../core/authoring.ts';
import {validateProject} from '../core/model.ts';
import {rulesSchema} from '../core/rules.ts';
import {leaveProject} from './leave-project.ts';
import {history,persist,example,checkRecipes,saveState,backupNow} from './store.ts';
import type {Doc} from './store.ts';
import {sceneView} from './scene-view.ts';
import {simView,stopSimulation,isPaused,setPaused} from './sim-view.ts';
import {eventsView} from './events-view.ts';
import {cinemaView} from './cinema-view.ts';
import {effectsView,stopEffectsView} from './effects-embed.ts';
import {castView} from './cast-view.ts';
import {systemsView} from './systems-view.ts';
import {economyView} from './economy-view.ts';
import {questsView} from './quests-view.ts';
import {artView} from './art-view.ts';
import {uiView,stopUiView} from './ui-view.ts';
import {startView} from './start-view.ts';
import {spritesView} from './sprites-embed.ts';
import {onImageLoad} from './canvas.ts';
import {h,iconButton} from './dom.ts';
import {icon} from './icons.ts';
import {iconNode} from '../runtime-phaser/icon-resolver.ts';
import {ensureBaseTileset} from '../core/base-tileset.ts';
import {checkExternalProjectFileChange,flushProjectFileSave,onProjectFileChange,openProjectFile,projectFileState,restoreProjectFile,saveProjectFileAs,scheduleProjectFileSave} from './project-file.ts';
const views={start:startView,scene:sceneView,cast:castView,events:eventsView,cinema:cinemaView,systems:systemsView,economy:economyView,quests:questsView,art:artView,screens:uiView,play:simView,effects:effectsView,sprites:spritesView};
export type Tab=keyof typeof views;
let tab:Tab='scene';
export type App={/** The standalone player: no editor around the game. */ player?:boolean;render():void;commit(change:(d:Doc)=>void):boolean;message(value:unknown):void;go(tab:Tab):void;openProjectFile():void;saveProjectFileAs():void;repaint?:()=>void};
const by=<T extends HTMLElement>(id:string)=>document.getElementById(id) as T;
// Right-click belongs to the Studio, never to the browser menu.
document.addEventListener('contextmenu',e=>e.preventDefault());
const serializeDoc=()=>JSON.stringify(validateWorkspace({schemaVersion:1,...history.current}),null,2)+'\n';
const scheduleFileSave=()=>{try{scheduleProjectFileSave(serializeDoc());}catch{/* invalid doc already reported by commit */}};
function updateSaveStatus(){
  const save=document.getElementById('save-status');if(!save)return;
  const local=saveState(),file=projectFileState(),time=(at?:number)=>at?new Date(at).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit',second:'2-digit'}):'';
  // Warning states draw the kit alert beside the words (same resolver as the
  // events view), never a raw warning sign in the text; ✓ stays typographic.
  const warn=(text:string)=>[iconNode('⚠',{size:14,label:'Aviso'}),' '+text];
  save.replaceChildren(...(file.status==='conflict'?warn('Arquivo mudou fora do Studio')
    :file.status==='needs-permission'?warn('Reconectar '+(file.name??'arquivo'))
    :file.status==='error'?warn('Não salvou no arquivo')
    :file.status==='saving'?['Salvando no arquivo…']
    :file.name?['✓ '+file.name+' · '+time(file.at)]
    :local.status==='error'?warn('Não salvou')
    :local.status==='recovered'?[icon('restart',14),' Backup recuperado']
    :local.at?['✓ Autosave '+time(local.at)+' · sem arquivo ligado']:['Autosave ligado']));
  save.title=file.message??(file.name?'Fonte única: este arquivo. O navegador guarda cache/backup.':'Autosave neste navegador, com backup. Abra ou salve num arquivo para ele virar a fonte única.');
  save.className='save-status'+(file.status==='conflict'||file.status==='error'||file.status==='needs-permission'||local.status==='error'?' error':'');
}
const app:App={
  message(value){by('message').textContent=value instanceof Error?value.message:String(value);},
  go(next){tab=next;app.message('');app.render();},
  render(){
    stopSimulation();stopEffectsView();stopUiView();app.repaint=undefined;
    // Keep the scroll position of side panels across redraws of the same tab.
    const scrolls=Array.from(by('view').querySelectorAll('.panel'),x=>x.scrollTop);
    by('view').className='view-'+tab;
    // Testing shows only the game: everything around it is hidden by the stylesheet.
    document.body.classList.toggle('playing',tab==='play');updateTestButton();
    by('view').replaceChildren(...views[tab](app),...(tab==='sprites'?[h('button',{type:'button',className:'back-to-cast',textContent:'← Voltar a Personagens',onclick:()=>app.go('cast')})]:[]));
    by('view').querySelectorAll('.panel').forEach((x,i)=>{x.scrollTop=scrolls[i]??0;});
    by('view').querySelectorAll<HTMLElement>(':scope>.panel').forEach((panel,i)=>{
      const saved=Number(localStorage.getItem('freedom:panel:'+tab+':'+i));
      if(saved)panel.style.flexBasis=Math.max(150,Math.min(520,saved))+'px';
      const handle=document.createElement('div');handle.className='panel-resizer';handle.title='Arraste para ajustar o painel';
      const right=panel.nextElementSibling===null;
      if(right)panel.before(handle);else panel.after(handle);
      handle.onpointerdown=e=>{
        e.preventDefault();const x0=e.clientX,w0=panel.offsetWidth;
        const move=(m:PointerEvent)=>{
          const w=Math.max(150,Math.min(520,w0+(right?x0-m.clientX:m.clientX-x0)));
          panel.style.flexBasis=w+'px';localStorage.setItem('freedom:panel:'+tab+':'+i,String(Math.round(w)));
        };
        const up=()=>{removeEventListener('pointermove',move);removeEventListener('pointerup',up);};
        addEventListener('pointermove',move);addEventListener('pointerup',up);
      };
    });
    by('game-title').textContent=history.current.project.title;
    updateSaveStatus();
    by<HTMLButtonElement>('undo').disabled=!history.canUndo;by<HTMLButtonElement>('redo').disabled=!history.canRedo;
    for(const b of Array.from(document.querySelectorAll<HTMLButtonElement>('[data-tab]')))b.setAttribute('aria-pressed',String(b.dataset.tab===tab&&b!==test));
  },
  openProjectFile(){void openLinkedProjectFile();},
  saveProjectFileAs(){void saveLinkedProjectFileAs();},
  commit(change){
    let ok=false;
    try{
      const next=history.current;change(next);ensureBaseTileset(next.project);validateProject(next.project);next.rules=rulesSchema.parse(next.rules);
      ok=true;
      if(history.commit(next)){if(!persist())app.message('Não foi possível salvar no navegador; exporte o projeto.');scheduleFileSave();}
    }catch(e){app.message(e);}
    app.render();return ok;
  }
};
onImageLoad(()=>app.repaint?.());
function download(name:string,value:unknown){
  const url=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)+'\n'],{type:'application/json'}));
  const a=h('a',{href:url,download:name});a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
const file=by<HTMLInputElement>('file');
const undo=()=>{if(!history.canUndo)return;history.undo();persist();scheduleFileSave();app.render();};
const redo=()=>{if(!history.canRedo)return;history.redo();persist();scheduleFileSave();app.render();};
addEventListener('keydown',e=>{
  if(!(e.ctrlKey||e.metaKey)||e.altKey)return;
  const target=e.target as HTMLElement;
  if(target.closest('input,textarea,select,[contenteditable=true]'))return;
  const key=e.key.toLowerCase();
  if(key==='z'){e.preventDefault();if(e.shiftKey)redo();else undo();}
  else if(key==='y'){e.preventDefault();redo();}
});
const tabs:[Tab,string,string][]=[['scene','map','Mundo'],['cast','people','Personagens'],['events','book','Eventos'],['cinema','cinema','Cinema'],['systems','gear','Sistemas'],['economy','coin','Economia'],['quests','quest','Missões'],['screens','screens','Telas'],['art','art','Arte'],['effects','light','Efeitos']];
by('tabs').append(...tabs.map(([id,i,label])=>{const b=iconButton(i,label,()=>app.go(id),{},true);b.dataset.tab=id;return b;}));
// TESTAR turns into a red PARAR while the game runs; stopping goes back to where you were.
let beforeTest:Tab='scene';
const test=iconButton('play','TESTAR',()=>{
  // A focused button would be "clicked" again by the game's Enter and Space keys.
  test.blur();
  if(tab==='play'){if(document.fullscreenElement)void document.exitFullscreen();app.go(beforeTest);return;}
  beforeTest=tab;setPaused(false);app.go('play');void document.documentElement.requestFullscreen?.().catch(()=>{});
},{className:'go'},true);test.dataset.tab='play';
// Optional right-hand drawer while testing: the place for debug read-outs.
const readDebug=()=>{try{return localStorage.getItem('freedom:debug')==='1';}catch{return false;}};
const debug=iconButton('gear','Debug',()=>{debug.blur();setDebug(!document.body.classList.contains('debug-open'));},{className:'debug-toggle'},true);
function setDebug(open:boolean){
  document.body.classList.toggle('debug-open',open);debug.setAttribute('aria-pressed',String(open));
  try{localStorage.setItem('freedom:debug',open?'1':'0');}catch{/* only a viewing preference */}
}
setDebug(readDebug());
// Pause freezes the game and stays in the test; PARAR leaves it.
const pause=iconButton('pause','Pausar',()=>{pause.blur();setPaused(!isPaused());updatePauseButton();},{className:'pause-toggle'});
function updatePauseButton(){
  const held=isPaused(),label=held?'Continuar':'Pausar';
  pause.title=label;pause.setAttribute('aria-label',label);pause.setAttribute('aria-pressed',String(held));
  pause.replaceChildren(icon(held?'play':'pause'));
}
function updateTestButton(){
  updatePauseButton();
  const playing=tab==='play',label=playing?'PARAR':'TESTAR';
  if(test.title===label)return;
  test.title=label;test.setAttribute('aria-label',label);test.className=playing?'stop':'go';
  test.replaceChildren(icon(playing?'stop':'play'),h('span',{},label));
}
by('actions').append(h('span',{id:'save-status',className:'save-status',role:'status'}),
  iconButton('home','Início e novo jogo',()=>app.go('start')),
  iconButton('undo','Desfazer (Ctrl+Z)',()=>undo(),{id:'undo'}),
  iconButton('redo','Refazer (Ctrl+Shift+Z)',()=>redo(),{id:'redo'}),
  iconButton('open','Abrir arquivo do projeto',()=>app.openProjectFile()),
  iconButton('save','Salvar no arquivo do projeto',()=>app.saveProjectFileAs()),
  iconButton('import','Importar JSON',()=>file.click()),
  iconButton('export','Exportar projeto completo',()=>{try{download(history.current.project.id+'.freedom.json',validateWorkspace({schemaVersion:1,...history.current}));}catch(e){app.message(e);}}),
  debug,pause,test);
function applyProjectFileText(text:string,message:string){
  const value=JSON.parse(text);
  if(!(value?.project&&value?.modules))throw Error('Este arquivo não é um projeto completo do FreeDOM (.freedom.json).');
  const w=validateWorkspace(value);
  backupNow();
  if(app.commit(d=>Object.assign(d,{project:w.project,rules:w.rules,recipes:checkRecipes(w.recipes),modules:w.modules})))app.message(message);
}
async function openLinkedProjectFile(){
  try{
    const left=await leaveProject(false);if(left==='stay')return;
    // The save window used up the click: the browser only opens a file from a fresh one.
    if(left==='saved'){app.message('Projeto salvo. Clique em Abrir outra vez para escolher o outro.');return;}
    const text=await openProjectFile();if(text!==null)applyProjectFileText(text,'Arquivo do projeto aberto. Edições salvam direto nele.');}
  catch(e){if(!(e instanceof DOMException&&e.name==='AbortError'))app.message(e);}
}
async function saveLinkedProjectFileAs(){
  try{if(await saveProjectFileAs(history.current.project.id+'.freedom.json',serializeDoc()))app.message('Arquivo ligado. Edições salvam direto nele.');}
  catch(e){if(!(e instanceof DOMException&&e.name==='AbortError'))app.message(e);}
}
/** Accepts a full project, a map, a rules file or an event library; invalid files change nothing. */
export function importValue(value:any,name:string){
  backupNow();
  app.commit(d=>{
    if(value?.project&&value?.modules){const w=validateWorkspace(value);Object.assign(d,{project:w.project,rules:w.rules,recipes:checkRecipes(w.recipes),modules:w.modules});}
    else if(Array.isArray(value))d.recipes=checkRecipes(value);
    else if(value?.scene){validateProject(value);d.project=value;}
    else d.rules=rulesSchema.parse(value);
    app.message(`${name} importado. Use Desfazer para voltar.`);
  });
}
file.onchange=async()=>{
  const f=file.files?.[0];file.value='';if(!f)return;
  try{app.message('');importValue(JSON.parse(await f.text()),f.name);}catch(e){app.message(e);}
};
export const restoreExample=()=>{backupNow();return app.commit(d=>Object.assign(d,example()));};
// Last-chance flush when the tab closes or is hidden (edits already save on commit).
addEventListener('beforeunload',()=>{persist();void flushProjectFileSave();});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'){persist();void flushProjectFileSave();}});
onProjectFileChange(updateSaveStatus);
app.render();
// Animated pack tiles (water) repaint a few times a second.
setInterval(()=>app.repaint?.(),250);
const bootState=saveState();if(bootState.message)app.message(bootState.message);
// Reconnect to the project file: it is the source of truth when readable.
void restoreProjectFile().then(text=>{
  updateSaveStatus();
  const state=projectFileState();
  if(state.message)app.message(state.message);
  if(text!==null&&text!==serializeDoc())applyProjectFileText(text,'Arquivo do projeto reconectado e recarregado.');
}).catch(e=>app.message(e));
// Pick up external edits (e.g. by the AI) without overwriting local work.
setInterval(()=>{void checkExternalProjectFileChange().then(text=>{
  if(text!==null&&text!==serializeDoc())applyProjectFileText(text,'Arquivo atualizado fora do Studio; recarreguei sem perder o backup.');
});},4000);
