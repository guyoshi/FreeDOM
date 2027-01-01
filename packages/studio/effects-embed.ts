/** Effects screen: fixed engine effects and project effects, as steps you can see, edit and put to use. */
import {history,scene,maps,entityIds} from './store.ts';
import type {Doc} from './store.ts';
import {actionCatalogue,validateRecipe} from '../core/events.ts';
import {validateWorkspace} from '../core/authoring.ts';
import {editMap} from '../core/scene-editor.ts';
import {newStep,renameRecipe,usages} from '../core/event-editor.ts';
import type {DraftRecipe,DraftStep} from '../core/event-editor.ts';
import {builtinEffects,EFFECT_TARGET} from '../core/builtin-effects.ts';
import {effectSchemas} from '../core/effects.ts';
import {createPreview} from './effects-view.ts';
import type {Preview} from './effects-view.ts';
import {h,button,select} from './dom.ts';
import {iconNode} from '../runtime-phaser/icon-resolver.ts';
import type {App} from './main.ts';
import {visualExportJson,visualImport,visualPreviewSteps,visualProfileOf,visualSettingsOf,visualWarnings,visualWindVectors,type VisualProfile,type VisualSettings} from '../core/visual-lab.ts';

type Kind='screen'|'action'|'visual';
const allowed=new Set([...Object.keys(effectSchemas),'lighting.ambient','camera.shake','camera.flash','transition.fade','particles.burst','actor.emote','actor.animate','wait','custom.run','custom.clear']);
const stepGroups:[string,[string,string][]][]=[
 ['Cor e luz',[['filter.set','Cor da tela'],['lighting.ambient','Luz ambiente'],['lighting.point','Ponto de luz'],['lighting.follow','Luz que segue'],['lighting.shadows','Sombras'],['lighting.remove','Apagar luz']]],
 ['Clima',[['weather.set','Clima'],['weather.lightning','Relâmpagos'],['daynight.set','Ciclo dia/noite']]],
 ['Câmera',[['camera.shake','Tremor'],['camera.flash','Clarão'],['transition.fade','Escurecer/clarear'],['scene.transition','Trocar de cena']]],
 ['Partículas',[['particles.burst','Partículas'],['material.set','Brilho/visual no alvo']]],
 ['Personagem',[['actor.emote','Balão de emoção'],['actor.animate','Animação']]],
 ['Som',[['audio.play','Som'],['audio.stop','Parar som'],['audio.crossfade','Trocar música'],['audio.mix','Volume geral']]],
 ['Tempo',[['wait','Espera']]],
 ['Sob medida',[['custom.run','Sob medida'],['custom.clear','Limpar sob medida']]],
 ['Limpeza',[['fx.clear','Limpar tudo']]]
];
const stepName=new Map(stepGroups.flatMap(g=>g[1]));
const labels:Record<string,string>={emote:'Emoção',animation:'Animação',targetId:'Em quem',entityId:'Em quem',material:'Visual',mask:'Onde',sync:'Seguir o tempo do jogo',cueId:'Arquivo de som',soundId:'Canal',bus:'Grupo',volume:'Volume',loop:'Repetir',lightId:'Nome da luz',x:'Posição X',y:'Posição Y',radius:'Alcance (px)',color:'Cor',intensity:'Intensidade',weather:'Tipo',filter:'Filtro',strength:'Força',count:'Quantidade',durationMs:'Duração (s)',direction:'Direção',enabled:'Ligado',dayLengthMs:'Um dia dura (s)',startHour:'Começa às (hora)',opacity:'Opacidade',style:'Estilo',sceneId:'Cena',offsetX:'Ajuste X',offsetY:'Ajuste Y',name:'Efeito sob medida'};
const words:Record<string,string>={exclamation:'Exclamação',question:'Interrogação',dots:'Reticências',heart:'Coração',music:'Música',angry:'Raiva',sweat:'Gota de suor',sleep:'Sono',idea:'Ideia',happy:'Feliz',sad:'Triste',shake:'Tremer',bounce:'Pular',spin:'Girar',pulse:'Pulsar',fall:'Cair',march:'Marchar',glow:'Brilho',dissolve:'Dissolver',full:'Inteiro',top:'Parte de cima',bottom:'Parte de baixo',left:'Lado esquerdo',right:'Lado direito',none:'Nenhum',rain:'Chuva',snow:'Neve',dust:'Poeira',vignette:'Vinheta',grayscale:'Preto e branco',sepia:'Sépia',pixelate:'Pixelado',blur:'Desfoque',bloom:'Brilho difuso',barrel:'Lente curva',bokeh:'Bokeh',water:'Água',heat:'Calor',wind:'Vento',fog:'Névoa',crt:'TV antiga',in:'Clarear',out:'Escurecer',ambience:'Ambiente',sfx:'Efeitos',voice:'Voz',master:'Geral',crossfade:'Mistura',fade:'Escurecer'};

let kind:Kind='screen',chosen='fx-tempestade',step=0,who='',preview:Preview|undefined,previewKey='',status='';
/* Laboratório visual (Fase H): o perfil em edição (rascunho, ainda não salvo no projeto), se a
   prévia está ligada ou mostrando o original, e o relógio do ajuste fino dos controles. */
let visualDraft:VisualProfile={},visualOn=true,visualName='perfil',visualTimer=0,visualLast='',visualWind=false;
/* Setas do vento (Fase Final do plano visual): grade sobre o mapa da prévia; é só da visão do
   laboratório, não fica guardada no perfil. */
const visualWindCols=9,visualWindRows=6;
export function stopEffectsView(){preview?.sleep();}

const isEffect=(r:DraftRecipe)=>/^(fx|efeito)-/.test(r.id)||r.steps.length>0&&r.steps.every(s=>allowed.has(s.action))&&r.steps.some(s=>s.action!=='wait'&&s.action!=='custom.run');
const kindOf=(steps:readonly DraftStep[]):Kind=>steps.some(s=>'entityId'in s||'targetId'in s)?'action':'screen';
type Item={id:string;name:string;kind:Kind;fixed:boolean;group?:string;steps:DraftStep[]};
function items(doc:Doc):Item[]{
 const own=doc.recipes.filter(isEffect).map(r=>({id:r.id,name:builtinEffects.find(e=>e.id===r.id)?.name??r.id,group:'Do projeto' as string|undefined,kind:kindOf(r.steps),fixed:false,steps:r.steps}));
 const fixed=builtinEffects.filter(e=>!own.some(o=>o.id===e.id)).map(e=>({id:e.id,name:e.name,kind:e.kind,group:e.group,fixed:true,steps:structuredClone(e.steps) as unknown as DraftStep[]}));
 return [...fixed,...own];
}
const slug=(text:string)=>text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9_-]+/g,'-').replace(/^[^a-z]+|-+$/g,'');
const free=(base:string,used:Set<string>)=>{let id=base,n=2;while(used.has(id))id=base+'-'+n++;return id;};

export function effectsView(app:App):Node[]{
 const doc=history.current,map=scene(doc.project),mapName=(map as {name?:string}).name??map.id;
 const all=items(doc),list=all.filter(e=>e.kind===kind);
 const current=list.find(e=>e.id===chosen)??list[0];chosen=current?.id??'';
 step=Math.max(0,Math.min(step,(current?.steps.length??1)-1));
 const ids=map.entities.map(e=>e.id);if(!ids.includes(who))who=ids[0]??'';
 const used=new Set([...doc.recipes.map(r=>r.id),...builtinEffects.map(e=>e.id)]);

 const say=(value:unknown)=>{status=value instanceof Error?value.message:String(value);const out=document.getElementById('fx-status');if(out)out.textContent=status;};
 const commit=(change:(d:Doc)=>void)=>{
  try{const next=structuredClone(history.current);change(next);
   if(next.recipes.length)validateRecipe(next.recipes[0],entityIds(next.project),next.recipes.slice(1));
   validateWorkspace({schemaVersion:1,...next});
   status='';app.commit(change);
  }catch(error){say(error);app.render();}
 };

 // The preview survives redraws; it is rebuilt only when what it draws changes.
 const key=JSON.stringify([doc.project.id,map,doc.project.tilesets?.map(t=>t.id),doc.project.characters?.map(c=>c.id)]);
 if(!preview||key!==previewKey){
  preview?.destroy();previewKey=key;
  preview=createPreview({...doc.project,scene:map,maps:maps(doc.project).filter(m=>m.id!==map.id)},{
   message:say,
   pick:(x,y)=>{const item=items(history.current).find(e=>e.id===chosen),s=item?.steps[step];
    if(item&&!item.fixed&&s?.action==='lighting.point')commit(d=>{Object.assign(d.recipes.find(r=>r.id===item.id)!.steps[step],{x,y});});},
   library:()=>app.render()
  });
  queueMicrotask(()=>preview!.start());
 }else preview.wake();
 const view=preview;

 /* Setas do vento (Fase Final): só no laboratório, com a prévia ligada (o "antes" não mostra setas). */
 const showWind=()=>{
  const on=kind==='visual'&&visualOn&&visualWind;
  view.setWind(on?visualWindVectors(visualDraft,visualWindCols,visualWindRows):undefined,visualWindCols,visualWindRows);
 };

 /* Laboratório visual (Fase H): o perfil em edição é mostrado no mapa real por uma receita curta
    de efeitos já existentes (hora, luz ambiente, sombras, clima, brilho/água) e pela umidade do
    chão; "Antes" limpa tudo e devolve o mapa original. */
 const visualApply=()=>{
  clearTimeout(visualTimer);if(kind!=='visual')return;
  visualLast=JSON.stringify([visualDraft,visualOn]);
  if(!visualOn){showWind();void view.clear().then(()=>view.setWet(0));say('Mostrando o original.');return;}
  const {steps,wet}=visualPreviewSteps(visualDraft,doc.project.settings?.sky);
  view.setWet(wet);showWind();
  say('Atualizando a prévia…');
  view.run({id:'laboratorio-visual',steps} as never,doc.recipes as never,who).then(()=>say('Prévia do perfil aplicada.'),e=>say(e instanceof Error?e.message:e));
 };
 const scheduleVisual=()=>{clearTimeout(visualTimer);visualTimer=window.setTimeout(visualApply,260);};

 const show=()=>{if(!current)return;say('Rodando…');
  const recipe={id:current.id,steps:current.steps} as never;
  view.run(recipe,doc.recipes as never,who).then(()=>say('Pronto.'),e=>say(e instanceof Error&&e.name==='EventCancelled'?'Parado.':e));};

 /* ---------- left: list, new, ask the AI, advanced ---------- */
 const tab=(k:Kind,text:string)=>button(text,()=>{if(kind==='visual'&&k!=='visual'){view.setWet(0);view.setWind(undefined);}kind=k;chosen='';step=0;if(k==='visual')scheduleVisual();app.render();},{className:'fx-tab'+(kind===k?' on':'')});
 const add=()=>{const id=free('efeito-'+(kind==='screen'?'tela':'acao'),used);
  const first:DraftStep=kind==='screen'?{action:'filter.set',filter:'vignette',strength:.4}:{action:'particles.burst',entityId:EFFECT_TARGET,count:20,color:'#ffe66b'};
  chosen=id;step=0;commit(d=>{d.recipes.push({id,steps:[first]});});};
 const ask=h('textarea',{rows:3,placeholder:kind==='screen'?'Ex.: entardecer alaranjado, escurecendo aos poucos':'Ex.: folhas caindo em volta de quem colheu',ariaLabel:'Pedir para a IA'});
 const copyAsk=async()=>{
  if(!ask.value.trim())return say('Escreva o que você quer primeiro.');
  const text=`No projeto FreeDOM "${doc.project.title}" (${doc.project.id}), crie um efeito de ${kind==='screen'?'tela':'ação'}: ${ask.value.trim()}\n`+
   `Grave como receita em "recipes" do arquivo do projeto, com id começando por "efeito-", usando as ações de docs/EFFECTS.md.`+
   (kind==='action'?` Use "${EFFECT_TARGET}" como alvo, para valer em qualquer personagem ou objeto.`:'')+
   ` Se faltar um passo pronto, crie uma extensão em packages/extensions e chame com "custom.run".`;
  try{await navigator.clipboard.writeText(text);say('Pedido copiado. Cole na conversa com a IA.');}catch{ask.value=text;say('Copie o texto da caixa.');}
 };
 const file=(accept:string)=>h('input',{type:'file',accept});
 const guard=(task:()=>unknown,done:string)=>async()=>{try{await task();say(done);}catch(e){say(e);}};
 const audio=file('audio/*,.wav,.ogg,.mp3,.m4a'),cue=h('input',{value:'som',placeholder:'ex.: chuva'}),diffuse=file('image/png,image/webp'),normal=file('image/png,image/webp'),material=h('input',{value:'material'});
 const imported=file('.json');
 imported.onchange=async()=>{try{const f=imported.files?.[0];if(!f)return;if(f.size>1000000)throw Error('JSON grande demais');
  const raw=JSON.parse(await f.text()),r=(Array.isArray(raw)&&raw.length===1?raw[0]:raw) as DraftRecipe;validateRecipe(r,ids);
  if(r.steps.some(s=>!allowed.has(s.action)))throw Error('Esse JSON tem passos que não são de efeito.');
  if(builtinEffects.some(e=>e.id===r.id))throw Error('Esse ID é de um efeito fixo da engine.');
  if(doc.recipes.some(x=>x.id===r.id)&&!confirm('Substituir '+r.id+'?'))return;
  kind=kindOf(r.steps);chosen=r.id;step=0;commit(d=>{d.recipes=[...d.recipes.filter(x=>x.id!==r.id),r];});}catch(e){say(e);}};
 const exportJson=()=>{if(!current)return;const url=URL.createObjectURL(new Blob([JSON.stringify([{id:current.id,steps:current.steps}],null,2)+'\n'],{type:'application/json'}));
  h('a',{href:url,download:current.id+'.json'}).click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
 const library=view.library();
 const advanced=h('details',{className:'fx-advanced'},h('summary',{},'Avançado'),
  h('label',{},'Nome do som',cue),h('label',{},'Arquivo de som',audio),button('Carregar som',guard(()=>view.loadAudio(audio.files?.[0],cue.value),'Som carregado.')),
  h('p',{className:'muted'},library?library.audio.length?'Sons do projeto: '+library.audio.map(a=>a.id).join(', '):'Nenhum som no projeto ainda.':'A biblioteca precisa do servidor local (start.bat).'),
  h('label',{},'Imagem do material',diffuse),h('label',{},'Normal map',normal),h('label',{},'Nome do material',material),
  button('Testar e guardar material',guard(()=>view.loadMaterial([diffuse.files?.[0],normal.files?.[0]],material.value),'Material carregado.')),
  ...(library?.materials.filter(m=>m.normal).map(m=>button('Usar material '+m.id,guard(()=>view.useMaterial(m.id),'Material em uso.')))??[]),
  h('label',{},'Importar efeito (JSON)',imported),button('Exportar este efeito',exportJson),
  button('Deslocar câmera sozinha',()=>{view.togglePan();}),
  button('Exportar métricas',()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(view.report(),null,2)],{type:'application/json'}));h('a',{href:url,download:'freedom-benchmark.json'}).click();setTimeout(()=>URL.revokeObjectURL(url),1000);}),
  h('p',{id:'metrics',className:'muted'}));
 const left=h('aside',{className:'fx-col'},
  h('h2',{},kind==='screen'?'Efeitos de tela':'Efeitos de ação'),
  h('div',{className:'fx-list'},...[...new Set(list.map(e=>e.group))].flatMap(g=>[...(g&&kind==='action'?[h('small',{className:'fx-group'},g)]:[]),...list.filter(e=>e.group===g).map(e=>h('button',{type:'button',className:'fx-item'+(e.id===chosen?' on':''),onclick:()=>{chosen=e.id;step=0;app.render();}},
   h('b',{},e.name),h('small',{},(e.fixed?'fixo':'do projeto')+' · '+e.steps.length+(e.steps.length>1?' passos':' passo'))))])),
  button('+ Novo efeito',add,{className:'fx-new'}),
  h('div',{className:'fx-ask'},h('strong',{},'Pedir para a IA'),ask,button('Copiar pedido para a IA',copyAsk),h('small',{className:'muted'},'A IA monta os passos. Se faltar um passo pronto, cria um "Sob medida".')),
  advanced);

 /* ---------- middle: preview and steps ---------- */
 const editSteps=(change:(steps:DraftStep[])=>void)=>commit(d=>{change(d.recipes.find(r=>r.id===current!.id)!.steps);});
 const addStepSelect=h('select',{ariaLabel:'Adicionar passo',className:'fx-add'},h('option',{value:'',textContent:'+ Passo'}),
  ...stepGroups.map(([group,entries])=>h('optgroup',{label:group},...entries.map(([value,textContent])=>h('option',{value,textContent})))));
 addStepSelect.onchange=()=>{const action=addStepSelect.value;if(!action)return;
  const s=newStep(action,{entityIds:ids,recipeIds:[],sceneIds:maps(doc.project).map(m=>m.id)});
  if(action==='particles.burst')Object.assign(s,{entityId:EFFECT_TARGET,color:'#ffe66b'});
  if(action==='material.set')Object.assign(s,{targetId:EFFECT_TARGET,material:'glow',strength:.6});
  step=current!.steps.length;editSteps(steps=>{steps.push(s);});};
 const chips=h('div',{className:'fx-chips'},...(current?.steps??[]).map((s,i)=>h('button',{type:'button',className:'fx-chip'+(i===step?' on':''),onclick:()=>{step=i;app.render();}},h('small',{},'Passo '+(i+1)),h('b',{},stepName.get(s.action)??s.action))),current&&!current.fixed?addStepSelect:null);
 const whoSelect=select(ids.map(v=>[v,map.entities.find(e=>e.id===v)!.name] as [string,string]),who,v=>{who=v;});
 const middle=h('section',{className:'fx-mid'},
  h('div',{className:'fx-card fx-screen'},view.root,
   h('div',{className:'fx-bar'},button('Ver efeito',show,{className:'primary'}),button('Parar',()=>{void view.clear().then(()=>say('Limpo.'));}),
    kind==='action'?h('label',{className:'fx-inline'},'Testar em',whoSelect):null,h('span',{id:'fx-status',role:'status',className:'muted'},status))),
  h('div',{className:'fx-card'},h('strong',{},'Passos, na ordem'),chips,current?.fixed?h('small',{className:'muted'},'Efeito fixo da engine: os passos não mudam. Duplique para editar.'):null));

 /* ---------- right: the selected step and where the effect is used ---------- */
 const right=h('aside',{className:'fx-col'});
 if(current){
  const s=current.steps[step],locked=current.fixed;
  const set=(change:(s:DraftStep)=>void)=>editSteps(steps=>change(steps[step]));
  const field=(label:string,control:Node)=>h('label',{className:'fx-field'},h('span',{},label),control);
  if(!locked)right.append(field('Nome do efeito',h('input',{value:current.id,onchange:e=>{const to=slug((e.target as HTMLInputElement).value);const from=current.id;
   if(!to||to===from)return app.render();if(used.has(to)){say('Já existe: '+to);return app.render();}
   chosen=to;commit(d=>{renameRecipe(d.recipes,from,to);
    for(const m of [d.project.scene,...d.project.maps??[]])if(m.startEffectsId===from)m.startEffectsId=to;
    for(const t of d.rules.objectTypes)for(const i of t.interactions)if(i.effectId===from)i.effectId=to;});}})));
  else right.append(h('h2',{},current.name));
  if(s){
   right.append(h('h3',{},stepName.get(s.action)??s.action));
   const schema=actionCatalogue().find(a=>a.id===s.action)!.schema as {properties:Record<string,{type?:string;enum?:string[];minimum?:number;maximum?:number}>};
   const form=h('fieldset',{disabled:locked});
   for(const [name,p] of Object.entries(schema.properties)){
    if(name==='action')continue;
    const value=s[name],label=labels[name]??name;let control:Node;
    if(name==='mask'&&s.action==='filter.set'){
     const mask=value as {shape:string;x:number;y:number;width:number;height:number;invert?:boolean}|undefined;
     form.append(field('Onde',select([['','Tela toda'],['rect','Retângulo'],['circle','Elipse']],mask?.shape??'',shape=>set(x=>{if(shape)x.mask={x:96,y:96,width:192,height:192,...mask,shape};else delete x.mask;}))));
     if(mask){for(const [k,text] of [['x','Posição X'],['y','Posição Y'],['width','Largura'],['height','Altura']] as const)form.append(field(text,h('input',{type:'number',value:String(mask[k]),onchange:e=>set(x=>{(x.mask as typeof mask)[k]=(e.target as HTMLInputElement).valueAsNumber;})})));
      form.append(field('Aplicar',select([['','Dentro da área'],['1','Fora da área']],mask.invert?'1':'',v=>set(x=>{(x.mask as typeof mask).invert=!!v;}))));}
     continue;
    }
    if(name==='targetId'||name==='entityId'){
     const others=name==='targetId'?[...ids,...(map.objects??[]).map(o=>o.id),...(map.props??[]).map(o=>o.id)]:ids;
     control=select([[EFFECT_TARGET,'Quem usar o efeito'],...others.map(v=>[v,map.entities.find(e=>e.id===v)?.name??v] as [string,string])],String(value??''),v=>set(x=>{x[name]=v;}));
    }else if(name==='sceneId')control=select(maps(doc.project).map(m=>[m.id,m.id] as [string,string]),String(value??''),v=>set(x=>{x[name]=v;}));
    else if(name==='cueId'&&library?.audio.length)control=select(library.audio.map(a=>[a.id,a.id] as [string,string]),String(value??''),v=>set(x=>{x[name]=v;}));
    else if(p.enum)control=select(p.enum.map(v=>[v,words[v]??v] as [string,string]),String(value??p.enum[0]),v=>set(x=>{x[name]=v;}));
    else if(p.type==='boolean')control=select([['1','Sim'],['','Não']],value?'1':'',v=>set(x=>{x[name]=!!v;}));
    else if(p.type==='number'&&['intensity','strength','volume','opacity'].includes(name)){
     const max=s.action==='camera.shake'?.1:p.maximum??1,out=h('output',{textContent:String(value??0)});
     control=h('span',{className:'fx-range'},h('input',{type:'range',min:'0',max:String(max),step:String(max/100),value:String(value??0),oninput:e=>{out.textContent=(e.target as HTMLInputElement).value;},onchange:e=>set(x=>{x[name]=Number((e.target as HTMLInputElement).value);})}),out);
    }else if(p.type==='number'||p.type==='integer'){
     const unit=name==='durationMs'||name==='dayLengthMs'?1000:1;
     control=h('input',{type:'number',step:unit>1||p.type==='number'?'0.1':'1',value:value===undefined?'':String(Number(value)/unit),onchange:e=>{const n=(e.target as HTMLInputElement).valueAsNumber;if(Number.isFinite(n))set(x=>{x[name]=Math.round(n*unit*1000)/1000;});}});
    }else if(name==='params')continue;
    else control=h('input',{type:name==='color'?'color':'text',value:String(value??''),onchange:e=>set(x=>{x[name]=(e.target as HTMLInputElement).value;})});
    form.append(field(label,control));
   }
   right.append(form);
   if(!locked){
    const move=(by:number)=>{const to=step+by;if(to<0||to>=current.steps.length)return;const from=step;step=to;editSteps(steps=>{steps.splice(to,0,...steps.splice(from,1));});};
    right.append(h('div',{className:'fx-bar'},button('← Antes',()=>move(-1),{disabled:step===0}),button('Depois →',()=>move(1),{disabled:step===current.steps.length-1}),
     button('Remover passo',()=>{const at=step;step=Math.max(0,at-1);editSteps(steps=>{steps.splice(at,1);});},{disabled:current.steps.length<2,className:'danger'})));
   }
  }
  const duplicate=()=>{const id=free(slug(current.id.replace(/^fx-/,''))+'-copia',used);chosen=id;commit(d=>{d.recipes.push({id,steps:structuredClone(current.steps)});});};
  const where:string[]=[...[doc.project.scene,...doc.project.maps??[]].filter(m=>m.startEffectsId===current.id).map(m=>'Liga ao entrar em '+m.id),...usages(doc.recipes,current.id).map(id=>'Evento '+id)];
  const links=doc.rules.objectTypes.flatMap(t=>t.interactions.map(i=>({value:t.id+'/'+i.id,text:t.label+': '+i.label,effect:i.effectId})));
  where.push(...links.filter(l=>l.effect===current.id).map(l=>'Ação '+l.text));
  const uses=h('div',{className:'fx-uses'},h('strong',{},'Usar este efeito'));
  if(kind==='screen'){
   const on=map.startEffectsId===current.id;
   uses.append(button(on?'Não ligar mais ao entrar em '+mapName:'Ligar sozinho ao entrar em '+mapName,()=>commit(d=>{d.project=editMap(d.project,map.id,[{type:'scene.effects.set',recipeId:on?null:current.id}]);})));
  }
  const events=doc.recipes.filter(r=>!isEffect(r));
  uses.append(field('Num evento',select([['','Escolher evento…'],...events.map(r=>[r.id,r.id] as [string,string])],'',v=>{if(v)commit(d=>{d.recipes.find(r=>r.id===v)!.steps.push({action:'effect.run',effectId:current.id});});})));
  if(kind==='action')uses.append(links.length?field('Numa ação do jogo',select([['','Escolher ação…'],...links.map(l=>[l.value,l.text] as [string,string])],'',v=>{if(!v)return;const [type,action]=v.split('/');
    commit(d=>{d.rules.objectTypes.find(t=>t.id===type)!.interactions.find(i=>i.id===action)!.effectId=current.id;});})):h('small',{className:'muted'},'Crie ações em Sistemas → Objetos e ações.'));
  for(const text of where)uses.append(h('small',{},'✓ '+text));
  if(links.some(l=>l.effect===current.id))uses.append(button('Desligar das ações',()=>commit(d=>{for(const t of d.rules.objectTypes)for(const i of t.interactions)if(i.effectId===current.id)delete i.effectId;})));
  right.append(uses,button('Duplicar para editar',duplicate));
  if(!current.fixed)right.append(button('Excluir efeito',()=>{
   if(where.length){say('Em uso: '+where.join(', '));return;}
   if(!confirm('Excluir o efeito '+current.id+'?'))return;const id=current.id;chosen='';commit(d=>{d.recipes=d.recipes.filter(r=>r.id!==id);});
  },{className:'danger'}));
 }

 const head=h('div',{className:'fx-head'},h('h1',{},'Efeitos'),h('div',{className:'fx-tabs'},tab('screen','Tela'),tab('action','Ação'),tab('visual','Visual')),
  h('span',{className:'muted'},kind==='screen'?'Muda a tela inteira e fica até ser limpo.':kind==='action'?'Acontece uma vez, em alguém ou em algum ponto.':'Perfis visuais do projeto, mostrados no mapa real.'));
 if(kind==='visual')return [h('main',{className:'fx-page'},head,h('div',{className:'fx-body'},...visualLab(app,doc,map,view,commit,say,visualApply,scheduleVisual,showWind)))];
 return [h('main',{className:'fx-page'},head,h('div',{className:'fx-body'},left,middle,right))];
}


/* ---------- Laboratório visual (Fase H do plano visual) ----------
   Painel simples dentro do Estúdio de efeitos: o perfil visual do projeto (settings.visual) é
   mostrado no mapa real pela prévia que já existe, com antes/depois, reset, guardar/carregar
   perfil do projeto, exportar/importar JSON e avisos do que a prévia não mostra. Reusa o mesmo
   preview, o mesmo histórico (commit → desfazer/autosave) e os mesmos contadores de custo. */
function visualLab(app:App,doc:Doc,map:ReturnType<typeof scene>,view:Preview,commit:(change:(d:Doc)=>void)=>void,say:(value:unknown)=>void,apply:()=>void,schedule:()=>void,showWind:()=>void):Node[]{
 const project=doc.project,settings=visualSettingsOf(project),presets=settings.presets??{},active=settings.active??'';
 const full=visualProfileOf(visualDraft);
 const field=(label:string,control:Node)=>h('label',{className:'fx-field'},h('span',{},label),control);
 const change=(patch:(p:VisualProfile)=>void)=>{
  try{const next=structuredClone(visualDraft);patch(next);visualProfileOf(next);visualDraft=next;say('');}catch(e){say(e);return;}
  if(visualOn)schedule();
  app.render();
 };
 const range=(value:number,min:number,max:number,step:number,suffix:string,patch:(p:VisualProfile,v:number)=>void)=>{
  const out=h('output',{textContent:String(value)+suffix});
  return h('span',{className:'fx-range'},h('input',{type:'range',min:String(min),max:String(max),step:String(step),value:String(value),
   oninput:e=>{out.textContent=(e.target as HTMLInputElement).value+suffix;},
   onchange:e=>change(p=>patch(p,Number((e.target as HTMLInputElement).value)))}),out);
 };
 const hours=range(full.hour,0,24,.5,' h',(p,v)=>{p.hour=v;});
 const ambient=range(full.ambient,0,150,5,'%',(p,v)=>{p.ambient=v;});
 const shadows=range(full.shadows,0,100,5,'%',(p,v)=>{p.shadows=v;});
 const rim=range(full.rim,0,200,5,'%',(p,v)=>{p.rim=v;});
 const bloom=range(full.bloom,0,100,5,'%',(p,v)=>{p.bloom=v;});
 const particles=range(full.particles,0,100,5,'%',(p,v)=>{p.particles=v;});
 const water=range(full.water,0,100,5,'%',(p,v)=>{p.water=v;});
 const wet=range(full.wet,0,100,5,'%',(p,v)=>{p.wet=v;});
 const relief=range(full.relief,0,200,10,'%',(p,v)=>{p.relief=v;});
 const windStrength=range(full.wind.strength,0,200,10,'%',(p,v)=>{p.wind={...p.wind,strength:v};});
 const windDirection=range(full.wind.direction,0,359,1,'°',(p,v)=>{p.wind={...p.wind,direction:v};});
 const windGusts=range(full.wind.gusts,0,200,10,'%',(p,v)=>{p.wind={...p.wind,gusts:v};});
 const skySel=select([['clear','Limpo'],['cloudy','Nublado'],['rain','Chuva'],['storm','Tempestade']],full.weather,v=>change(p=>{p.weather=v as NonNullable<VisualProfile['weather']>;}));
 const moonSel=select([['none','Nenhuma'],['full','Cheia']],full.moon,v=>change(p=>{p.moon=v as NonNullable<VisualProfile['moon']>;}));
 const qualitySel=select([['leve','Leve'],['media','Média'],['alta','Alta']],full.quality,v=>change(p=>{p.quality=v as NonNullable<VisualProfile['quality']>;}));
 const normalsSel=select([['','Não'],['1','Sim']],full.normals?'1':'',v=>change(p=>{p.normals=!!v;}));
 const windShow=select([['','Não'],['1','Sim']],visualWind?'1':'',v=>{visualWind=!!v;showWind();app.render();});

 const nameInput=h('input',{value:visualName,placeholder:'ex.: entardecer',ariaLabel:'Nome do perfil',onchange:e=>{visualName=(e.target as HTMLInputElement).value;}});
 const editVisual=(d:Doc,change:(value:VisualSettings)=>VisualSettings)=>{
  const settings0=d.project.settings;if(!settings0)throw Error('Projeto sem configurações.');
  d.project.settings={...settings0,visual:change(visualSettingsOf(d.project))};
 };
 const save=()=>{
  try{
   const name=slug(visualName);if(!name)throw Error('Dê um nome ao perfil (letras, números, hífen).');
   visualProfileOf(visualDraft);visualName=name;
   commit(d=>editVisual(d,v=>({...v,presets:{...v.presets,[name]:structuredClone(visualDraft)}})));
   say('Perfil salvo no projeto: '+name);
  }catch(e){say(e);}
 };
 const useInGame=(name:string)=>commit(d=>editVisual(d,v=>({...v,...(v.active===name?{active:undefined}:{active:name})})));
 const remove=(name:string)=>commit(d=>editVisual(d,v=>{
  const next={...v.presets};delete next[name];
  return {presets:next,...(v.active&&v.active!==name?{active:v.active}:{})};
 }));
 const presetRow=(name:string)=>{
  const profile=presets[name]??{};
  return h('div',{className:'fx-ask'},
   button(name+' — carregar',()=>{visualDraft=structuredClone(profile);visualProfileOf(visualDraft);if(visualOn)schedule();say('Perfil carregado: '+name);app.render();},{className:'fx-item'+(active===name?' on':'')}),
   h('div',{className:'fx-bar'},button(active===name?'Em uso no jogo — tirar':'Usar no jogo',()=>useInGame(name)),
    button('Excluir',()=>{if(confirm('Excluir o perfil '+name+' do projeto?'))remove(name);},{className:'danger'})));
 };
 const exportProfile=()=>{
  try{
   const data=visualExportJson(slug(visualName)||'perfil',visualDraft);
   const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)+'\n'],{type:'application/json'}));
   h('a',{href:url,download:data.name+'.visual.json'}).click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }catch(e){say(e);}
 };
 const importFile=h('input',{type:'file',accept:'.json'});
 importFile.onchange=async()=>{
  try{
   const f=importFile.files?.[0];if(!f)return;if(f.size>200000)throw Error('Arquivo grande demais para um perfil.');
   const got=visualImport(JSON.parse(await f.text()));
   visualDraft=got.profile;visualName=got.name;if(visualOn)schedule();
   say('Perfil importado: '+got.name+' (salve para guardar no projeto).');app.render();
  }catch(e){say(e);}
 };
 const reset=()=>{visualDraft={};visualName='perfil';if(visualOn)schedule();say('Perfil de volta ao padrão.');app.render();};
 const left=h('aside',{className:'fx-col'},
  h('h2',{},'Perfis do projeto'),
  h('div',{className:'fx-list'},...Object.keys(presets).length?Object.keys(presets).sort().map(presetRow):[h('small',{className:'muted'},'Nenhum perfil salvo ainda.')]),
  h('div',{className:'fx-ask'},h('strong',{},'Salvar o perfil atual'),h('label',{},'Nome do perfil',nameInput),
   button('Salvar como perfil do projeto',save,{className:'fx-new'}),
   h('small',{className:'muted'},'Guardado no projeto (settings.visual), com desfazer e autosave. O jogo só muda quando você clicar em "Usar no jogo".')),
  h('div',{className:'fx-ask'},h('strong',{},'Arquivo'),h('div',{className:'fx-bar'},button('Exportar perfil (JSON)',exportProfile)),h('label',{},'Importar perfil (JSON)',importFile),button('Resetar',reset)));

 const middle=h('section',{className:'fx-mid'},
  h('div',{className:'fx-card fx-screen'},view.root,
   h('div',{className:'fx-bar'},button('Aplicar no preview',apply,{className:'primary'}),
    button(visualOn?'Ver original (antes)':'Voltar ao perfil (depois)',()=>{visualOn=!visualOn;clearTimeout(visualTimer);
     if(visualOn)apply();else{showWind();void view.clear().then(()=>view.setWet(0));say('Mostrando o original.');}app.render();}),
    button('Parar',()=>{view.setWind(undefined);void view.clear().then(()=>{view.setWet(0);say('Limpo.');});}),
    h('span',{id:'fx-status',role:'status',className:'muted'},status))),
  h('div',{className:'fx-card'},h('strong',{},'Cena e luz'),
   field('Hora do dia',hours),field('Céu',skySel),field('Luz ambiente',ambient),field('Sombras',shadows),
   field('Brilho difuso',bloom),field('Umidade do chão',wet),
   h('details',{className:'fx-advanced'},h('summary',{},'Avançado'),
    field('Brilho de borda',rim),field('Água, cáusticas e reflexos',water),field('Partículas',particles),
    field('Vento — força',windStrength),field('Vento — direção',windDirection),field('Vento — rajadas',windGusts),
    field('Setas do vento na prévia',windShow),
    field('Lua',moonSel),field('Qualidade',qualitySel),field('Normal maps',normalsSel),
    field('Força do relevo',relief),
    h('p',{className:'muted'},'Normal maps usam os materiais da biblioteca carregados em Tela → Avançado. A força do relevo vale no jogo para os normal maps do projeto (settings.relief): 100% é a arte como foi gerada, 0% achata tudo.'))));
 const caps={webgl:view.webgl?view.webgl():false,ground:!!project.settings?.ground};
 const notes=visualWarnings(visualDraft,caps);
 const right=h('aside',{className:'fx-col'},h('h2',{},'Avisos'),
  h('div',{className:'fx-uses'},...(notes.length?notes.map(n=>h('small',{},iconNode('⚠',{size:14,label:'Aviso'}),' '+n.text)):[h('small',{className:'muted'},'Sem avisos: a prévia mostra o perfil inteiro.')])),
  h('p',{className:'muted'},'Mapa real: '+map.id+'. No jogo, o perfil ativo ('+(active||'nenhum')+') multiplica o brilho difuso e o brilho de borda, regula as sombras do sol e garante a umidade do chão; o resto fica guardado para a prévia e para consulta.'),
  h('p',{id:'metrics',className:'muted'},'—'));
 if(visualOn&&JSON.stringify([visualDraft,visualOn])!==visualLast)schedule();
 else if(visualWind)window.setTimeout(showWind,0);
 return [left,middle,right];
}
