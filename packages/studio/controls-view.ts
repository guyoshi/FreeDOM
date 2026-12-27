/** Controls manager: named actions, several inputs each, captured by pressing them. */
import {bindingLabel,conflicts,controlsOf,controlsSchema,isBuiltin,topDownControls} from '../core/input.ts';
import type {Controls} from '../core/input.ts';
import {capture} from '../runtime-phaser/input.ts';
import {history} from './store.ts';
import {mobileEnabled} from '../core/model.ts';
import {h,iconButton,select} from './dom.ts';
import {uniqueId} from './systems-view.ts';
import type {App} from './main.ts';
export function controlsView(app:App):HTMLElement{
  const controls=controlsOf(history.current.project),recipes=history.current.recipes,mobile=mobileEnabled(history.current.project);/** Touch bindings stay saved, but are only shown/used with a mobile version. */
  const visibleBindings=(a:Controls['actions'][number])=>a.bindings.filter(code=>mobile||!code.startsWith('touch:'));
  const edit=(change:(c:Controls)=>void)=>app.commit(d=>{const c=controlsOf(d.project);change(c);d.project.controls=controlsSchema.parse(c);});
  const bind=(index:number,code:string)=>edit(c=>{const list=c.actions[index].bindings;if(!list.includes(code))list.push(code);});
  const listen=(index:number)=>{
    const action=controls.actions[index];
    const area=h('div',{className:'capture'},'Aperte uma tecla ou um botão do controle. Para o mouse, clique aqui.');
    let stop=()=>{};
    const close=()=>{stop();dialog.remove();};
    const dialog=h('dialog',{},h('h2',{},action.name),area,h('div',{className:'row'},
      mobile?h('button',{type:'button',textContent:'Botão na tela (toque)',onclick:()=>{close();bind(index,'touch:'+action.id);}}):null,
      h('button',{type:'button',textContent:'Cancelar (Esc)',onclick:close})));
    document.body.append(dialog);dialog.showModal();(document.activeElement as HTMLElement|null)?.blur();
    stop=capture(area,code=>{dialog.remove();if(code)bind(index,code);});
  };
  const rows=controls.actions.map((a,i)=>h('div',{className:'step control'},
    h('div',{className:'row'},h('input',{value:a.name,ariaLabel:'Nome da ação',maxLength:40,onchange:e=>{const v=(e.target as HTMLInputElement).value.trim();if(v)edit(c=>{c.actions[i].name=v;});}}),
      ...visibleBindings(a).map(code=>h('button',{type:'button',className:'chip',title:'Remover',textContent:bindingLabel(code)+' ×',onclick:()=>edit(c=>{c.actions[i].bindings=c.actions[i].bindings.filter(x=>x!==code);})})),
      iconButton('new','Adicionar comando a '+a.name,()=>listen(i)),
      isBuiltin(a.id)?null:iconButton('trash','Remover ação '+a.name,()=>edit(c=>{c.actions.splice(i,1);}))),
    isBuiltin(a.id)?null:h('div',{className:'row'},'Quando',
      select([['press','apertar'],['release','soltar'],['hold','segurar']],a.when??'press',v=>edit(c=>{c.actions[i].when=v as 'press';})),'executar',
      select([['','nada'],...recipes.map(r=>[r.id,r.id] as const)],a.eventId??'',v=>edit(c=>{if(v)c.actions[i].eventId=v;else delete c.actions[i].eventId;})))));
  const add=(name:string)=>edit(c=>{c.actions.push({id:uniqueId(name,c.actions.map(a=>a.id)),name,bindings:[]});});
  const suggestions=['Pulo','Ataque','Inventário','Mapa','Nova ação'].filter(n=>!controls.actions.some(a=>a.name===n));
  return h('section',{},h('h2',{},'Controles'),h('p',{className:'muted'},'Preset "Top-down padrão". Ações novas precisam de um evento para fazer algo.'),
    ...conflicts(controls).map(c=>h('p',{className:'error'},`${bindingLabel(c.binding)} está em: ${c.names.join(', ')}`)),
    ...rows,
    h('div',{className:'row'},...suggestions.map(n=>h('button',{type:'button',textContent:'+ '+n,onclick:()=>add(n)}))),
    h('label',{className:'row'},h('input',{type:'checkbox',checked:controls.clickToMove,onchange:()=>edit(c=>{c.clickToMove=!c.clickToMove;})}),mobile?'Clicar ou tocar no mapa para andar e interagir':'Clicar no mapa para andar e interagir'),
    h('button',{type:'button',textContent:'Restaurar preset',onclick:()=>{if(confirm('Voltar ao preset "Top-down padrão"? Suas ações e comandos serão trocados (Desfazer recupera).'))app.commit(d=>{d.project.controls=topDownControls();});}}));
}
