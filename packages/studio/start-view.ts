import {gameTemplates,newGame} from '../core/new-game.ts';
import type {TemplateId} from '../core/new-game.ts';
import {h,iconButton} from './dom.ts';
import {icon} from './icons.ts';
import {history,openMap,example,backupNow} from './store.ts';
import type {App} from './main.ts';
let chosen:TemplateId='blank',title='Meu novo jogo',mobile=false;
export function startView(app:App):Node[]{
  const cards=gameTemplates.map((t,i)=>{
    const b=h('button',{type:'button',className:'card template t'+i,onclick:()=>{chosen=t.id;app.render();}},h('span',{className:'badge'},icon(t.id,34)),h('strong',{},t.title),h('small',{},t.description));
    b.setAttribute('aria-pressed',String(chosen===t.id));return b;
  });
  const name=h('input',{id:'game-name',value:title,maxLength:100,oninput:()=>{title=name.value;}});
  const create=()=>{
    if(!confirm('Trocar o jogo aberto pelo novo? Exporte antes se quiser guardar (também dá para desfazer).'))return;
    try{const w=newGame(chosen,title.trim()||'Meu novo jogo',20,14,mobile);backupNow();openMap(''); 
      if(app.commit(d=>Object.assign(d,{project:w.project,rules:w.rules,recipes:w.recipes,modules:w.modules})))app.go('scene');
    }catch(e){app.message(e);}
  };
  return [h('div',{className:'panel start'},
    h('h2',{},'Novo jogo'),h('div',{className:'cards'},...cards),
    h('h3',{},'Estilo'),h('div',{className:'row'},iconButton('map','Top-down',()=>{},{className:'on'},true),h('button',{disabled:true},'Plataforma lateral, futuro'),h('button',{disabled:true},'3D, futuro')),
    h('h3',{},'Plataformas'),h('label',{className:'switch'},h('input',{type:'checkbox',checked:mobile,onchange:()=>{mobile=!mobile;app.render();}}),h('strong',{},'Versão mobile'),h('small',{},mobile?'PC e celular':'só PC (padrão)')),
    h('label',{htmlFor:'game-name'},'Nome do jogo'),h('div',{className:'row'},name,iconButton('play','Criar jogo',create,{className:'go'},true)),
    h('h3',{},'Ou continue'),h('div',{className:'row'},
      iconButton('map',history.current.project.title,()=>app.go('scene'),{},true),
      iconButton('open','Abrir arquivo do projeto',()=>app.openProjectFile(),{},true),
      iconButton('save','Salvar no arquivo do projeto',()=>app.saveProjectFileAs(),{},true),iconButton('import','Importar JSON',()=>document.getElementById('file')!.click(),{},true),
      iconButton('farm','Carregar ilha de exemplo',()=>{if(confirm('Substituir o jogo aberto pela ilha de exemplo?')){backupNow();openMap('');if(app.commit(d=>Object.assign(d,example())))app.go('scene');}},{},true)))];
}
