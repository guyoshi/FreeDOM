import {history,scene,maps,entityIds} from './store.ts';
import {validateRecipe} from '../core/events.ts';
import {validateWorkspace} from '../core/authoring.ts';
import {editMap} from '../core/scene-editor.ts';
import type {DraftRecipe} from '../core/event-editor.ts';
import {initEffects} from './effects-view.ts';
import type {App} from './main.ts';
export function stopEffectsView(){}
export function effectsView(app:App):Node[]{
 const doc=history.current,map=scene(doc.project);
 const root=document.createElement('div');root.innerHTML='<main class="sprites-embed"><aside class="sidebar"><h1>Efeitos e áudio</h1><label>Preset<select id="preset"></select></label><button id="load-preset">Carregar preset</button><h2>Adicionar ação</h2><label>Ação<select id="action"></select></label><div id="fields"></div><button id="test-action">Prévia da ação</button> <button id="add-action">Adicionar à sequência</button><details><summary>Áudio e material (avançado)</summary><h2>Áudio local</h2><label>ID do áudio<input id="cue" placeholder="ex.: chuva" value="cue"></label><label>Arquivo de áudio<input id="audio-file" type="file" accept="audio/*,.wav,.ogg,.mp3,.m4a"></label><button id="load-audio">Carregar áudio</button><p class="muted" id="audio-list">Nenhum áudio carregado. Use seus arquivos.</p><h2>Material com normal map</h2><label>Imagem difusa<input id="diffuse" type="file" accept="image/png,image/webp"></label><label>Normal map<input id="normal-map" type="file" accept="image/png,image/webp"></label><label>ID do material<input id="material-id" value="material"></label><button id="load-normal">Testar e guardar material</button></details><h2>Biblioteca do projeto</h2><div id="library"></div></aside>\n<section class="workspace"><h1>Prévia</h1><p id="map-title" class="muted"></p><div id="fx-game"></div><p id="metrics" class="muted"></p><div class="bar"><button id="play" class="primary">Executar sequência</button><button id="cancel">Cancelar</button><button id="clear">Limpar efeitos</button><button id="move-target">Mover alvo</button><button id="auto-pan">Deslocamento automático</button><button id="bench-report">Exportar métricas</button></div><p id="status" role="status">Iniciando a prévia…</p></section>\n<aside class="sidebar"><h1>Sequência</h1><label>ID da receita<input id="recipe-id" value="fx-custom"></label><div id="sequence"></div><button id="export">Exportar evento JSON</button><label id="startup-wrap" class="inline"><input id="startup" type="checkbox"> Efeitos iniciais do cenário</label><button id="save-scene">Salvar receita</button><label>Importar evento JSON<input id="import" type="file" accept=".json"></label></aside></main>';
 queueMicrotask(()=>initEffects(
  {...doc.project,scene:map,maps:maps(doc.project).filter(m=>m.id!==map.id)},
  doc.recipes.find(r=>r.id===map.startEffectsId),
  (r:DraftRecipe,startup:boolean)=>{try{
   validateRecipe(r,entityIds(doc.project),doc.recipes.filter(x=>x.id!==r.id));
   if(doc.recipes.some(x=>x.id===r.id)&&!confirm('Substituir a receita '+r.id+'?'))return;
   const recipes=[...doc.recipes.filter(x=>x.id!==r.id),r],project=startup?editMap(doc.project,map.id,[{type:'scene.effects.set',recipeId:r.id}]):doc.project;
   validateWorkspace({schemaVersion:1,...doc,project,recipes});
   app.commit(d=>{d.recipes=recipes;d.project=project;});app.message('Receita salva. Desfazer disponível.');
  }catch(error){app.message(error);}}));
 return [root];
}
