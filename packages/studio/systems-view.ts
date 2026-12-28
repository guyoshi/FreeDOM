/** Game systems: switches plus form-based rules (needs, object actions, priorities). No JSON required. */
import {rulesSchema} from '../core/rules.ts';
import type {Rules} from '../core/rules.ts';
import {history,maps} from './store.ts';
import {h,iconButton,select} from './dom.ts';
import {icon} from './icons.ts';
import {slug} from '../core/new-game.ts';
import {mobileEnabled,projectSettings,projectMetadata} from '../core/model.ts';
import {controlsView} from './controls-view.ts';
import type {App} from './main.ts';
const systems=[['dialogue','Diálogos','Falas e escolhas'],['inventory','Inventário','Itens que as ações dão e pedem'],['actions','Ações em objetos','Colher, abrir, usar'],['needs','Necessidades','Energia, fome…'],['orders','Ordens a personagens','Fila e prioridades']] as const;
const planned=[['quest','Missões'],['actions','Combate'],['coin','Economia'],['clock','Tempo e rotinas']] as const;
export const systemsOn=()=>history.current.project.systems??systems.map(s=>s[0]) as string[];
type Stack=Rules['objectTypes'][number]['interactions'][number]['requires'];
const writeStacks=(list:Stack)=>list.map(x=>`${x.item}:${x.count}`).join(', ');
const readStacks=(text:string):Stack=>text.split(',').map(x=>x.trim()).filter(Boolean).map(x=>{const [item,count='1']=x.split(':');return {item:slug(item),count:Number(count)};});
export function uniqueId(base:string,used:readonly string[]){const id=slug(base);let next=id,n=2;while(used.includes(next))next=`${id}-${n++}`;return next;}
let draft:string|null=null;
export function systemsView(app:App):Node[]{
  const {rules}=history.current,on=systemsOn();
  const edit=(change:(r:Rules)=>void)=>app.commit(d=>{change(d.rules);d.rules=rulesSchema.parse(d.rules);});
  const text=(value:string,label:string,set:(v:string)=>void)=>h('label',{},h('span',{},label),h('input',{value,onchange:e=>set((e.target as HTMLInputElement).value.trim())}));
  const number=(value:number,label:string,set:(v:number)=>void)=>h('label',{},h('span',{},label),h('input',{type:'number',value:String(value),onchange:e=>set(Math.trunc(Number((e.target as HTMLInputElement).value)||0))}));
  const mobile=mobileEnabled(history.current.project);
  const project=history.current.project,settings=projectSettings(project),metadata=projectMetadata(project);
  const setSettings=(patch:Partial<typeof settings>)=>app.commit(d=>{d.project.settings={...projectSettings(d.project),...patch};});
  const setMetadata=(patch:Partial<typeof metadata>)=>app.commit(d=>{d.project.metadata={...projectMetadata(d.project),...patch};});
  const projectConfig=[
    h('h2',{},'Projeto'),
    text(project.title,'Nome do jogo',v=>{if(v)app.commit(d=>{d.project.title=v;});}),
    h('label',{},h('span',{},'Cena inicial'),select(maps(project).map(m=>[m.id,m.id] as const),project.scene.id,v=>app.commit(d=>{
      const all=maps(d.project),start=all.find(m=>m.id===v)!;d.project.scene=start;d.project.maps=all.filter(m=>m.id!==v);
    }))),
    h('label',{},h('span',{},'Modo de controle'),select([['avatar','Um personagem (RPG)'],['none','Todos: clico em quem quiser']] as const,settings.control??'avatar',v=>setSettings({control:v as 'avatar'|'none'}))),
    h('label',{},h('span',{},'Idioma padrão'),select([['pt-BR','Português (Brasil)'],['en-GB','English (UK)']] as const,settings.language,v=>setSettings({language:v as typeof settings.language}))),
    h('div',{className:'row'},number(settings.resolution.width,'Largura',v=>setSettings({resolution:{...settings.resolution,width:Math.max(320,v)}})),'×',number(settings.resolution.height,'Altura',v=>setSettings({resolution:{...settings.resolution,height:Math.max(240,v)}}))),
    h('label',{className:'switch'},h('input',{type:'checkbox',checked:settings.pixelArt,onchange:()=>setSettings({pixelArt:!settings.pixelArt})}),h('strong',{},'Pixel art'),h('small',{},settings.pixelArt?'sem suavizar pixels':'suavizar imagem')),
    h('details',{},h('summary',{},'Publicação'),text(metadata.author,'Autor',v=>setMetadata({author:v})),text(metadata.version,'Versão',v=>setMetadata({version:v||'0.1.0'})),text(metadata.description,'Descrição curta',v=>setMetadata({description:v})))
  ];
  const toggles=h('div',{className:'panel'},...projectConfig,h('h2',{},'Plataformas'),h('p',{className:'muted'},'Defina onde o jogo vai existir. Sem versão mobile, some a prévia de celular e os controles de toque.'),
    h('label',{className:'switch'},h('input',{type:'checkbox',checked:true,disabled:true}),h('strong',{},'PC'),h('small',{},'sempre ligado')),
    h('label',{className:'switch'},h('input',{type:'checkbox',checked:mobile,onchange:()=>app.commit(d=>{d.project.platforms={mobile:!mobile};})}),h('strong',{},'Celular'),h('small',{},mobile?'versão mobile ligada':'sem versão mobile')),
    h('h2',{},'Sistemas do jogo'),h('p',{className:'muted'},'Ligue só o que o seu jogo usa.'),
    ...systems.map(([id,name,about])=>h('label',{className:'switch'},h('input',{type:'checkbox',checked:on.includes(id),onchange:()=>app.commit(d=>{d.project.systems=on.includes(id)?on.filter(x=>x!==id):[...on,id];})}),h('strong',{},name),h('small',{},about))),
    ...planned.map(([i,name])=>h('div',{className:'switch off'},icon(i),h('strong',{},name),h('small',{},'em breve'))),
    h('p',{className:'muted'},'Projeto novo e abrir arquivo ficam na tela inicial do Studio.'));
  const needs=h('section',{},h('h2',{},'Necessidades'),...rules.attributes.map((a,i)=>h('div',{className:'step'},
    h('div',{className:'row'},h('strong',{},a.id),iconButton('trash','Remover necessidade',()=>edit(r=>{r.attributes.splice(i,1);r.autonomy=r.autonomy.filter(x=>x.attribute!==a.id);for(const t of r.objectTypes)for(const x of t.interactions)x.effects=x.effects.filter(e=>e.attribute!==a.id);}))),
    number(a.max,'Máximo',v=>edit(r=>{r.attributes[i].max=v;r.attributes[i].initial=Math.min(r.attributes[i].initial,v);})),number(a.initial,'Começa em',v=>edit(r=>{r.attributes[i].initial=v;})),number(a.perTick,'Muda por turno',v=>edit(r=>{r.attributes[i].perTick=v;})))),
    iconButton('new','Nova necessidade',()=>edit(r=>{r.attributes.push({id:uniqueId('energia',r.attributes.map(a=>a.id)),max:100,initial:100,perTick:-1});}),{},true));
  const objects=h('section',{},h('h2',{},'Tipos de objeto e ações'),...rules.objectTypes.map((t,i)=>h('div',{className:'step'},
    h('div',{className:'row'},h('input',{value:t.label,ariaLabel:'Nome do tipo',onchange:e=>{const v=(e.target as HTMLInputElement).value.trim();if(v)edit(r=>{r.objectTypes[i].label=v;});}}),h('small',{},t.id),
      iconButton('trash','Remover tipo',()=>{if([history.current.project.scene,...history.current.project.maps??[]].some(m=>m.objects?.some(o=>o.type===t.id))){app.message('Há objetos desse tipo no mapa. Apague-os primeiro.');return;}edit(r=>{r.objectTypes.splice(i,1);r.autonomy=r.autonomy.filter(x=>x.objectType!==t.id);});})),
    ...t.interactions.map((a,j)=>{
      const set=(fn:(x:typeof a)=>void)=>edit(r=>{fn(r.objectTypes[i].interactions[j]);});
      return h('details',{},h('summary',{},a.label),
        text(a.label,'Nome',v=>set(x=>{x.label=v;})),number(a.work,'Trabalho',v=>set(x=>{x.work=v;})),text(a.skill??'','Habilidade',v=>set(x=>{if(v)x.skill=slug(v);else delete x.skill;})),
        text(writeStacks(a.requires),'Exige (item:qtd)',v=>set(x=>{x.requires=readStacks(v);})),text(writeStacks(a.gives),'Dá (item:qtd)',v=>set(x=>{x.gives=readStacks(v);})),
        ...rules.attributes.map(n=>number(a.effects.find(e=>e.attribute===n.id)?.delta??0,'Efeito em '+n.id,v=>set(x=>{x.effects=x.effects.filter(e=>e.attribute!==n.id);if(v)x.effects.push({attribute:n.id,delta:v});}))),
        text(Object.entries(a.sets??{}).map(([k,v])=>`${k}=${v}`).join(', '),'Muda estado (nome=valor)',v=>set(x=>{const list=v.split(',').map(p=>p.trim()).filter(Boolean).map(p=>{const [k,value='']=p.split('=');return [slug(k),value.trim()] as const;});if(list.length)x.sets=Object.fromEntries(list);else delete x.sets;})),
        number(a.cooldown,'Espera depois',v=>set(x=>{x.cooldown=v;})),
        iconButton('trash','Remover ação',()=>edit(r=>{r.objectTypes[i].interactions.splice(j,1);r.autonomy=r.autonomy.filter(x=>!(x.objectType===t.id&&x.interaction===a.id));}),{},true));
    }),
    iconButton('new','Nova ação',()=>edit(r=>{const list=r.objectTypes[i].interactions;list.push({id:uniqueId('usar',list.map(x=>x.id)),label:'Usar',work:3,requires:[],gives:[],effects:[],cooldown:0});}),{},true))),
    iconButton('new','Novo tipo de objeto',()=>edit(r=>{const id=uniqueId('objeto',r.objectTypes.map(t=>t.id));r.objectTypes.push({id,label:'Objeto',interactions:[]});}),{},true));
  const choices=rules.objectTypes.flatMap(t=>t.interactions.map(a=>[`${t.id}/${a.id}`,`${t.label}: ${a.label}`] as const));
  const auto=h('section',{},h('h2',{},'Comportamento autônomo'),h('p',{className:'muted'},'Quando uma necessidade cai, o personagem (menos o jogador) age sozinho. Maior prioridade primeiro.'),
    ...rules.autonomy.map((a,i)=>h('div',{className:'step row'},select(rules.attributes.map(x=>[x.id,x.id] as const),a.attribute,v=>edit(r=>{r.autonomy[i].attribute=v;})),'abaixo de',number(a.below,'',v=>edit(r=>{r.autonomy[i].below=v;})),
      select(choices,`${a.objectType}/${a.interaction}`,v=>edit(r=>{[r.autonomy[i].objectType,r.autonomy[i].interaction]=v.split('/');})),number(a.priority,'Prioridade',v=>edit(r=>{r.autonomy[i].priority=v;})),iconButton('trash','Remover regra',()=>edit(r=>{r.autonomy.splice(i,1);})))),
    iconButton('new','Nova regra',()=>{if(!rules.attributes.length||!choices.length){app.message('Crie antes uma necessidade e uma ação.');return;}edit(r=>{const [objectType,interaction]=choices[0][0].split('/');r.autonomy.push({attribute:r.attributes[0].id,below:30,objectType,interaction,priority:50});});},{},true));
  const area=h('textarea',{value:draft??JSON.stringify(rules,null,2),spellcheck:false,ariaLabel:'Regras em JSON',oninput:()=>{draft=area.value;}});
  const advanced=h('details',{open:draft!==null},h('summary',{},'Avançado: regras em JSON'),area,
    h('button',{type:'button',onclick:()=>{try{const next=rulesSchema.parse(JSON.parse(area.value));draft=null;app.commit(d=>{d.rules=next;});}catch(e){app.message(e);}}},'Validar e aplicar'),
    h('button',{type:'button',onclick:()=>{draft=null;app.render();}},'Descartar'));
  const show=[on.includes('needs')&&needs,(on.includes('actions')||on.includes('orders'))&&objects,on.includes('needs')&&on.includes('actions')&&auto].filter((x):x is HTMLElement=>!!x);
  return [toggles,h('div',{className:'panel wide'},controlsView(app),...(show.length?show:[h('p',{className:'muted'},'Ligue Ações ou Necessidades para configurar regras.')]),advanced)];
}
