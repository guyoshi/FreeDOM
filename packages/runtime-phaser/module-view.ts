import {moduleCatalogue} from '../core/modules.ts';
export function renderModuleCatalogue(){
 const list=document.getElementById('module-list');if(!list)return;
 const labels={integrated:'Integrado',partial:'Parcial',planned:'Planejado',optional:'Opcional'};
 for(const m of moduleCatalogue()){
  const li=document.createElement('li');
  const title=document.createElement('strong');title.textContent=m.title+' — '+labels[m.availability];
  const desc=document.createElement('div');desc.textContent=m.description;
  const note=document.createElement('small');note.textContent=(m.profiles.includes('2d')?'Recomendado para 2D. ':m.profiles.includes('3d')?'Perfil 3D futuro. ':'Opcional. ')+m.note;
  li.append(title,desc,note);list.append(li);
 }
}
