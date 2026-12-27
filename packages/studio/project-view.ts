import {createWorkspace,editWorkspace,importProject,inspectWorkspace,validateWorkspace} from '../core/authoring.ts';
import type {Workspace} from '../core/authoring.ts';
const el=<T extends HTMLElement>(id:string)=>document.getElementById(id) as T;
let workspace:Workspace|undefined;
const input=(id:string)=>el<HTMLInputElement>(id);
function message(text:string){el('message').textContent=text;}
function render(){if(!workspace)return;const info=inspectWorkspace(workspace);el('summary').textContent=info.title+' · Módulos';el('info').textContent=info.scene.width+' × '+info.scene.height+' tiles · '+info.scene.entities+' personagens · '+info.recipes.length+' eventos';
 el('modules').replaceChildren(...info.modules.map(m=>{const row=document.createElement('div');row.className='module';const desc=document.createElement('div');const title=document.createElement('strong');title.textContent=m.title;const p=document.createElement('p');p.textContent=m.description;const note=document.createElement('small');note.textContent=m.availability+' · '+m.note;desc.append(title,p,note);const label=document.createElement('label'),check=document.createElement('input');check.type='checkbox';check.checked=m.selection!=='disabled';check.disabled=m.required||m.id==='world3d';check.onchange=()=>{try{const result=editWorkspace(workspace,[{type:'module.select',id:m.id,enabled:check.checked}]);workspace=result.workspace;message(result.requestedModules.some(x=>x.id===m.id)?'Solicitação registrada para a IA avaliar integração: '+m.title:'Seleção atualizada.');render();}catch(e){message(String(e));render();}};label.append(check,document.createTextNode(m.required?'Obrigatório':m.selection==='requested'?'Solicitado':m.selection==='enabled'?'Selecionado':'Desativado'));row.append(desc,label);return row;}));
 el<HTMLButtonElement>('export-workspace').disabled=false;el<HTMLButtonElement>('export-map').disabled=false;
}
el<HTMLFormElement>('create').onsubmit=e=>{e.preventDefault();try{workspace=createWorkspace({id:input('id').value,title:input('title').value,width:Number(input('width').value),height:Number(input('height').value),tileSize:Number(input('tileSize').value)});message('Projeto criado.');render();}catch(e){message(String(e));}};
input('open').onchange=async()=>{try{const f=input('open').files?.[0];if(!f)return;const raw=JSON.parse(await f.text());workspace=raw.project?validateWorkspace(raw):importProject(raw);message('Projeto carregado.');render();}catch(e){message(String(e));}};
function download(name:string,data:unknown){const a=document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);}
el('export-workspace').onclick=()=>{if(workspace)download(workspace.project.id+'.freedom.json',workspace);};
el('export-map').onclick=()=>{if(workspace)download('project.json',workspace.project);};
