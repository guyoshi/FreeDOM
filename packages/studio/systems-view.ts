/** Game systems: switches plus form-based rules (needs, object actions, priorities). No JSON required. */
import {rulesSchema} from '../core/rules.ts';
import type {Rules} from '../core/rules.ts';
import {history,maps,backupNow} from './store.ts';
import {previewIslandUpdate} from '../../examples/island/update-content.ts';
import {h,iconButton,select} from './dom.ts';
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
let section='general';
export function systemsView(app:App):Node[]{
  const {rules}=history.current,on=systemsOn();
  const edit=(change:(r:Rules)=>void)=>app.commit(d=>{change(d.rules);d.rules=rulesSchema.parse(d.rules);});
  const text=(value:string,label:string,set:(v:string)=>void)=>h('label',{},h('span',{},label),h('input',{value,onchange:e=>set((e.target as HTMLInputElement).value.trim())}));
  const number=(value:number,label:string,set:(v:number)=>void)=>h('label',{},h('span',{},label),h('input',{type:'number',value:String(value),onchange:e=>set(Math.trunc(Number((e.target as HTMLInputElement).value)||0))}));
  const mobile=mobileEnabled(history.current.project);
  const project=history.current.project,settings=projectSettings(project),metadata=projectMetadata(project);
  const setSettings=(patch:Partial<typeof settings>)=>app.commit(d=>{d.project.settings={...projectSettings(d.project),...patch};});
  const setMetadata=(patch:Partial<typeof metadata>)=>app.commit(d=>{d.project.metadata={...projectMetadata(d.project),...patch};});
  const size=`${settings.resolution.width}x${settings.resolution.height}`;
  const sizes=[...new Set([size,'1280x800','1280x720','1920x1080','960x600'])].map(v=>[v,v.replace('x',' × ')] as const);
  const toggle=(checked:boolean,name:string,about:string,flip?:()=>void)=>h('label',{className:'toggle'+(flip?'':' off')},h('span',{},h('strong',{},name),h('small',{},about)),
    h('input',{type:'checkbox',checked,disabled:!flip,onchange:()=>flip?.()}));
  const updateIsland=()=>{
    try{
      const result=previewIslandUpdate({schemaVersion:1,...history.current});
      if(!result.changed){app.message('O conteúdo da ilha já está atualizado.');return;}
      if(!confirm('Atualizar o armazém padrão, o canteiro, os pratos de peixe, as cercas e os modelos de abrigos iniciais? Peixes crus deixam de ser comestíveis. Tenda e saco de dormir entram na loja; dois mapas-modelo ficam no editor. O mapa existente e o progresso não são alterados; pode desfazer a mudança.'))return;
      backupNow();
      if(app.commit(d=>{d.project=result.workspace.project;d.rules=result.workspace.rules;}))app.message('Conteúdo da ilha atualizado.');
    }catch(error){app.message(error);}
  };
  const general=[
    ...(project.economy&&project.packs?.some(p=>p.id==='ilha')?[h('div',{className:'card'},h('button',{type:'button',onclick:updateIsland},'Atualizar conteúdo da ilha'),h('small',{className:'muted'},'Armazém, canteiro, pratos de peixe, cercas e modelos de abrigos.'))]:[]),
    h('div',{className:'card fields'},
      text(project.title,'Nome do jogo',v=>{if(v)app.commit(d=>{d.project.title=v;});}),
      h('label',{},h('span',{},'Cena inicial'),select(maps(project).map(m=>[m.id,m.id] as const),project.scene.id,v=>app.commit(d=>{
        const all=maps(d.project),start=all.find(m=>m.id===v)!;d.project.scene=start;d.project.maps=all.filter(m=>m.id!==v);
      }))),
      h('label',{},h('span',{},'Modo de controle'),select([['avatar','Um personagem (RPG)'],['none','Todos: clico em quem quiser']] as const,settings.control??'avatar',v=>setSettings({control:v as 'avatar'|'none'}))),
      h('label',{},h('span',{},'Idioma padrão'),select([['pt-BR','Português (Brasil)'],['en-GB','English (UK)']] as const,settings.language,v=>setSettings({language:v as typeof settings.language}))),
      h('label',{},h('span',{},'Resolução'),select(sizes,size,v=>{const [width,height]=v.split('x').map(Number);setSettings({resolution:{width,height}});})),
      h('label',{},h('span',{},'Plataformas'),select([['pc','PC'],['mobile','PC e celular']] as const,mobile?'mobile':'pc',v=>app.commit(d=>{d.project.platforms={mobile:v==='mobile'};})))),
    h('div',{className:'card'},h('h3',{},'Sistemas do jogo'),h('div',{className:'toggles'},
      ...systems.map(([id,name,about])=>toggle(on.includes(id),name,about,()=>app.commit(d=>{d.project.systems=on.includes(id)?on.filter(x=>x!==id):[...on,id];}))),
      ...planned.map(([,name])=>toggle(false,name,'Em breve')),
      toggle(settings.pixelArt,'Pixel art',settings.pixelArt?'sem suavizar pixels':'imagem suavizada',()=>setSettings({pixelArt:!settings.pixelArt})))),
    h('details',{className:'card'},h('summary',{},'Publicação: autor, versão e descrição'),h('div',{className:'fields'},text(metadata.author,'Autor',v=>setMetadata({author:v})),text(metadata.version,'Versão',v=>setMetadata({version:v||'0.1.0'})),text(metadata.description,'Descrição curta',v=>setMetadata({description:v}))))
  ];
  const needs=h('section',{},...rules.attributes.map((a,i)=>h('div',{className:'step'},
    h('div',{className:'row'},h('strong',{},a.id),iconButton('trash','Remover necessidade',()=>edit(r=>{r.attributes.splice(i,1);r.autonomy=r.autonomy.filter(x=>x.attribute!==a.id);for(const t of r.objectTypes)for(const x of t.interactions)x.effects=x.effects.filter(e=>e.attribute!==a.id);}))),
    number(a.max,'Máximo',v=>edit(r=>{r.attributes[i].max=v;r.attributes[i].initial=Math.min(r.attributes[i].initial,v);})),number(a.initial,'Começa em',v=>edit(r=>{r.attributes[i].initial=v;})),number(a.perTick,'Muda por turno',v=>edit(r=>{r.attributes[i].perTick=v;})))),
    iconButton('new','Nova necessidade',()=>edit(r=>{r.attributes.push({id:uniqueId('energia',r.attributes.map(a=>a.id)),max:100,initial:100,perTick:-1});}),{},true));
  const objects=h('section',{},...rules.objectTypes.map((t,i)=>h('div',{className:'step'},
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
  const auto=h('section',{},h('p',{className:'muted'},'Quando uma necessidade cai, o personagem (menos o jogador) age sozinho. Maior prioridade primeiro.'),
    ...rules.autonomy.map((a,i)=>h('div',{className:'step row'},select(rules.attributes.map(x=>[x.id,x.id] as const),a.attribute,v=>edit(r=>{r.autonomy[i].attribute=v;})),'abaixo de',number(a.below,'',v=>edit(r=>{r.autonomy[i].below=v;})),
      select(choices,`${a.objectType}/${a.interaction}`,v=>edit(r=>{[r.autonomy[i].objectType,r.autonomy[i].interaction]=v.split('/');})),number(a.priority,'Prioridade',v=>edit(r=>{r.autonomy[i].priority=v;})),iconButton('trash','Remover regra',()=>edit(r=>{r.autonomy.splice(i,1);})))),
    iconButton('new','Nova regra',()=>{if(!rules.attributes.length||!choices.length){app.message('Crie antes uma necessidade e uma ação.');return;}edit(r=>{const [objectType,interaction]=choices[0][0].split('/');r.autonomy.push({attribute:r.attributes[0].id,below:30,objectType,interaction,priority:50});});},{},true));
  const area=h('textarea',{value:draft??JSON.stringify(rules,null,2),spellcheck:false,ariaLabel:'Regras em JSON',oninput:()=>{draft=area.value;}});
  const advanced=h('details',{open:true,className:'card'},h('summary',{},'Avançado: regras em JSON'),area,
    h('button',{type:'button',onclick:()=>{try{const next=rulesSchema.parse(JSON.parse(area.value));draft=null;app.commit(d=>{d.rules=next;});}catch(e){app.message(e);}}},'Validar e aplicar'),
    h('button',{type:'button',onclick:()=>{draft=null;app.render();}},'Descartar'));
  type Id='general'|'controls'|'needs'|'objects'|'auto'|'json';
  const off=(what:string)=>[h('div',{className:'card'},h('p',{className:'muted'},`Ligue ${what} em Geral para configurar aqui.`))];
  const pages:Record<Id,{name:string;about:string;body:()=>Node[]}>={
    general:{name:'Geral',about:'O básico do jogo.',body:()=>general},
    controls:{name:'Controles',about:'Uma linha por ação. Clique num comando para remover, + para somar outro.',body:()=>[controlsView(app)]},
    needs:{name:'Necessidades',about:'Energia, fome e o que mais o personagem sentir.',body:()=>on.includes('needs')?[needs]:off('Necessidades')},
    objects:{name:'Objetos e ações',about:'O que dá para fazer com cada tipo de objeto.',body:()=>on.includes('actions')||on.includes('orders')?[objects]:off('Ações em objetos')},
    auto:{name:'Comportamento',about:'O que os personagens fazem sozinhos.',body:()=>on.includes('needs')&&on.includes('actions')?[auto]:off('Necessidades e Ações em objetos')},
    json:{name:'Avançado (JSON)',about:'As mesmas regras, em texto.',body:()=>[advanced]}
  };
  const item=(id:Id)=>h('button',{type:'button',textContent:pages[id].name,ariaPressed:String(section===id),onclick:()=>{section=id;app.render();}});
  const page=pages[section as Id];
  return [h('nav',{className:'panel side nav'},h('h2',{},'Sistemas'),h('h3',{},'Projeto'),item('general'),item('controls'),h('h3',{},'Regras do jogo'),item('needs'),item('objects'),item('auto'),h('h3',{},''),item('json')),
    h('div',{className:'sheet'},h('h1',{},page.name),h('p',{className:'muted'},page.about),...page.body())];
}
