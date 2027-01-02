/** Painel de idiomas (Lote D, item D7): os textos do projeto fora do código, numa tabela por idioma
 *  com queda para pt-BR — o mesmo motor do comando (`core/localization-screen.ts`). Vive na aba
 *  Sistemas, junto do "Idioma padrão". */
import {editLocalization,localizationScreen} from '../core/localization-screen.ts';
import type {LocalizationCommand} from '../core/localization-screen.ts';
import {languages} from '../core/localization.ts';
import {history} from './store.ts';
import {projectSettings} from '../core/model.ts';
import {h,select} from './dom.ts';
import type {App} from './main.ts';

let filter='';
export function langPanel(app:App):Node{
  const {project}=history.current;
  const chosen=project.settings?.language??'pt-BR';
  const screen=localizationScreen(project,chosen,history.current.recipes);
  const run=(...commands:LocalizationCommand[])=>app.commit(d=>{d.project=editLocalization(d.project,commands);});
  const shown=screen.keys.filter(k=>!filter||k.key.toLowerCase().includes(filter.toLowerCase())||k.text.toLowerCase().includes(filter.toLowerCase())||k.label.toLowerCase().includes(filter.toLowerCase()));
  const rows=shown.slice(0,80).map(row=>h('div',{className:'step row'},
    h('small',{className:'muted'},row.where),
    h('span',{},row.label),h('small',{className:'muted'},row.key),
    h('input',{className:'grow',value:row.translation??'',placeholder:row.text,ariaLabel:'Tradução de '+row.label,
      onchange:e=>{const v=(e.target as HTMLInputElement).value.trim();
        if(v)run({type:'text.set',language:chosen,key:row.key,text:v});
        else if(row.translation!==undefined)run({type:'text.remove',language:chosen,key:row.key});}}),
    h('small',{className:'muted'},chosen===screen.fallback?'texto original':row.translation!==undefined?'traduzido':row.fallbackUsed?'em português (queda)':'sem tradução')));
  return h('details',{className:'card'},h('summary',{},`Idiomas: tradução dos textos (${chosen})`),
    h('p',{className:'muted'},'O idioma escolhido no projeto vale para o jogo. Sem tradução, o jogo mostra o português.'),
    h('div',{className:'row'},
      h('label',{},'Idioma do jogo',select(languages.map(l=>[l[0],l[1]] as const),chosen,v=>app.commit(d=>{d.project.settings={...projectSettings(d.project),language:v as 'pt-BR'};}))),
      h('label',{},'Filtrar',h('input',{value:filter,ariaLabel:'Filtrar textos',onchange:e=>{filter=(e.target as HTMLInputElement).value.trim();app.render();}}))),
    ...(screen.problems.length?[h('div',{className:'card'},h('strong',{},'O que não fecha:'),...screen.problems.map(p=>h('p',{className:'muted'},p)))]:[]),
    h('p',{className:'muted'},`${screen.keys.length} texto(s) no projeto · ${screen.keys.filter(k=>k.done).length} com tradução (ou em português) em ${chosen}${shown.length>80?` · mostrando 80 de ${shown.length}`:''}`),
    ...rows);
}
