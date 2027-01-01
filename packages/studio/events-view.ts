import {uiOf,messagesOf,stylesOf} from '../core/ui.ts';
import {builtinEffects} from '../core/builtin-effects.ts';
import {actionCatalogue,actionCategories} from '../core/events.ts';
import {addStep,moveStep,renameRecipe,removeRecipe,usages,libraryError,referenceFields} from '../core/event-editor.ts';
import type {DraftStep,DraftRecipe} from '../core/event-editor.ts';
import {history,entityIds as allEntityIds,scene,maps,openMap} from './store.ts';
import {eventUses,holders,linkEvent,unlinkEvent,setUse} from '../core/event-links.ts';
import type {EventUse,HolderKind} from '../core/event-links.ts';
import {triggerKinds} from '../core/pages.ts';
import type {TriggerKind} from '../core/pages.ts';
import {drawScene} from './canvas.ts';
import {conditionFields} from './pages-view.ts';
import {showOnMap} from './scene-view.ts';
import {compileEventPackage,cameraTemplates} from '../core/event-templates.ts';
import {requestEvent} from './sim-view.ts';
import {h,button,select,iconButton} from './dom.ts';
import {icon} from './icons.ts';
import {iconNode} from '../runtime-phaser/icon-resolver.ts';
import {playEvent,eventRunning,resetEventState} from './preview.ts';
import {extensions} from '../runtime-phaser/extensions.ts';
import {routeSteps} from '../core/event-movement.ts';
import {nextId} from './scene-view.ts';
import type {App} from './main.ts';
import type {Scene} from '../core/model.ts';
let current='',search='',actionSearch='';
const log:string[]=[];
const labels:Record<string,string>={look:'Estilo da fala',expression:'Expressão (rosto)',targetId:'Personagem ou objeto',sourceId:'Empurrado por',visible:'Visível',newId:'ID do novo',kind:'Tipo',model:'Modelo',objectType:'Tipo de objeto',emote:'Emoção',animation:'Animação',imageId:'ID da imagem',source:'Imagem',position:'Posição',width:'Largura (0–1)',item:'Item',attribute:'Atributo',delta:'Mudança (dano < 0)',items:'Itens',offers:'Ofertas',currency:'Moeda (item)',questId:'ID da missão',taskId:'ID do passo',done:'Feito',result:'Resultado',unlockId:'ID do recurso',unlocked:'Liberado',times:'Vezes',recipes:'Eventos (um por sorteio)',min:'Mínimo',max:'Máximo',op:'Conta',from:'Usar variável',timerId:'ID do temporizador',seconds:'Segundos',repeat:'Repetir',maxLength:'Máx. de letras',behavior:'Comportamento',radius:'Alcance',frozen:'Parados',cells:'Casas',condition:'Condição',speaker:'Quem fala',text:'Texto',title:'Título',buttonLabel:'Botão',confirmLabel:'Botão sim',cancelLabel:'Botão não',style:'Tipo',choices:'Opções',storeAs:'Guardar em',key:'Variável',value:'Valor',equals:'Igual a',then:'Se sim',else:'Se não',recipeId:'Evento',effectId:'Efeito',entityId:'Personagem',x:'Coluna (x)',y:'Linha (y)',wait:'Esperar chegar',steps:'Passos',sceneId:'Mapa',enabled:'Ligado',name:'Efeito',params:'Ajustes',zoom:'Zoom',durationMs:'Duração (ms)',intensity:'Intensidade',color:'Cor',direction:'Direção',count:'Quantidade',lerp:'Suavidade (0,01–1)'};
/** Forms for every step of one event; used by the story tab and in place on the map. */
export function stepsEditor(app:App,eventId:string):Node[]{
  const doc=history.current,library=doc.recipes,ids=library.map(r=>r.id),entityIds=allEntityIds(doc.project);
  const recipe=library.find(r=>r.id===eventId);
  const edit=(change:(r:DraftRecipe,all:DraftRecipe[])=>void)=>app.commit(d=>{change(d.recipes.find(r=>r.id===eventId)!,d.recipes);});
  const field=(step:DraftStep,index:number,name:string,optional:boolean):Node=>{
    const set=(v:unknown)=>edit(r=>{if(v===undefined)delete r.steps[index][name];else r.steps[index][name]=v;});
    const value=step[name];
    let control:Node;
    const spec=(actionCatalogue().find(a=>a.id===step.action)?.schema as {properties?:Record<string,{type?:string;enum?:string[]}>}).properties?.[name];
    const options:Record<string,string>={character:'personagem',object:'objeto',exclamation:'surpresa',question:'dúvida',dots:'pensando',heart:'amor',music:'música',angry:'raiva',sweat:'sem graça',sleep:'sono',idea:'ideia',happy:'feliz',sad:'triste',shake:'tremer',bounce:'pulinhos',spin:'girar',pulse:'pulsar',fall:'cair',march:'marchar no lugar',center:'centro',top:'em cima',bottom:'embaixo',left:'esquerda',right:'direita',add:'somar',subtract:'subtrair',multiply:'multiplicar',divide:'dividir',remainder:'resto',min:'o menor',max:'o maior',done:'concluída',failed:'falhou',default:'padrão',fixed:'parado',look:'olha o jogador',wander:'anda ao acaso',patrol:'patrulha',follow:'segue o jogador',flee:'foge do jogador'};
    const everyone=[...new Set([...entityIds,...[history.current.project.scene,...history.current.project.maps??[]].flatMap(m=>(m.objects??[]).map(o=>o.id)),...library.flatMap(r=>r.steps.filter(s=>s.action==='scene.create').map(s=>String(s.newId)))])];
    if(name==='effectId')control=select([...builtinEffects.map(e=>[e.id,(e.kind==='screen'?'Tela: ':'Ação: ')+e.name] as const),...library.filter(r=>r.id!==eventId&&!builtinEffects.some(e=>e.id===r.id)).map(r=>[r.id,'Do projeto: '+r.id] as const)],String(value??''),set);
    else if(name==='targetId'&&step.action==='effect.run')control=select([['','quem acionou o evento'],...everyone.map(i=>[i,i] as const)],String(value??''),v=>set(v||undefined));
    else if(name==='look')control=select([['','padrão do projeto'],...stylesOf(messagesOf(uiOf(history.current.project))).map(s=>[s.id,s.name] as const)],String(value??''),v=>set(v||undefined));
    else if(name==='targetId'&&step.action!=='material.set'||name==='sourceId')control=select([...new Set([String(value??''),...everyone])].map(i=>[i,i] as const),String(value??''),set);
    else if(spec?.enum&&!['direction','name','filter','bus','weather','style'].includes(name))control=select([...(optional?[['','—'] as const]:[]),...spec.enum.map(v=>[v,options[v]??v] as const)],String(value??''),v=>set(v||undefined));
    else if(name==='items'||name==='offers'||name==='recipes'){
      // Lists are edited as simple lines.
      const list=(value??[]) as any[];
      const text=name==='recipes'?list.join('\n'):name==='items'?list.map(i=>`${i.item}, ${i.count}`).join('\n'):list.map(o=>`${o.item}, ${o.name}, ${o.price}, ${o.count}`).join('\n');
      const hint=name==='recipes'?'um evento por linha':name==='items'?'item, quantidade':'item, nome, preço, quantidade';
      control=h('textarea',{value:text,title:hint,placeholder:hint,rows:4,onchange:e=>set((e.target as HTMLTextAreaElement).value.split('\n').map(l=>l.trim()).filter(Boolean).map(l=>{
        const c=l.split(',').map(x=>x.trim());
        return name==='recipes'?c[0]:name==='items'?{item:c[0],count:Number(c[1]??1)}:{item:c[0],name:c[1]??c[0],price:Number(c[2]??1),count:Number(c[3]??1)};
      }))});
    }else if(spec?.type==='boolean'&&value===undefined)control=select([['true','sim'],['false','não']],'false',v=>set(v==='true'));
    else if((spec?.type==='integer'||spec?.type==='number')&&value===undefined)control=h('input',{type:'number',onchange:e=>{const v=(e.target as HTMLInputElement).value;set(v===''?undefined:Number(v));}});
    else if(value===undefined&&optional&&name!=='entityId'&&!(referenceFields as readonly string[]).includes(name))control=h('input',{onchange:e=>set((e.target as HTMLInputElement).value||undefined)});
    else if((referenceFields as readonly string[]).includes(name))control=select([...(optional?[['','nada'] as const]:[]),...ids.map(i=>[i,i] as const)],String(value??''),v=>set(v||undefined));
    else if(name==='entityId')control=select([...(optional?[['',String(step.action).startsWith('dialogue')?'automático':'nenhum'] as const]:[]),...entityIds.map(i=>[i,i] as const)],String(value??''),v=>set(v||undefined));
    else if(['bus','weather','filter','style'].includes(name)){
      const schema=actionCatalogue().find(a=>a.id===step.action)?.schema as {properties?:Record<string,{enum?:string[]}>};
      control=select((schema.properties?.[name]?.enum??[]).map(v=>[v,v] as const),String(value),set);
    }else if(name==='sceneId')control=select([history.current.project.scene,...history.current.project.maps??[]].map(m=>[m.id,m.id] as const),String(value??''),set);
    else if(name==='name'&&step.action==='custom.run')control=select(extensions.map(e=>[e.name,e.title] as const),String(value),v=>edit(r=>{r.steps[index].name=v;delete r.steps[index].params;}));
    else if(name==='params'){
      const found=extensions.find(e=>e.name===step.name),given=(value??{}) as Record<string,unknown>;
      return h('div',{},...Object.entries(found?.params??{}).map(([key,fallback])=>h('label',{},h('span',{},key),h('input',{value:String(given[key]??fallback),onchange:e=>{
        const text=(e.target as HTMLInputElement).value,typed=typeof fallback==='number'?Number(text):typeof fallback==='boolean'?text==='true':text;
        set({...given,[key]:typed});
      }}))));
    }else if(name==='steps')control=h('input',{value:(value as string[]).join(', '),title:Object.keys(routeSteps).join(', '),onchange:e=>set((e.target as HTMLInputElement).value.split(/[,;\s]+/).filter(Boolean))});
    else if(typeof value==='boolean'&&name!=='value'&&name!=='equals')control=select([['true','sim'],['false','não']],String(value),v=>set(v==='true'));
    else if(name==='direction'){
      const texts:Record<string,string>={in:'entrar',out:'sair',up:'cima',down:'baixo',left:'esquerda',right:'direita',player:'para o jogador'};
      const schema=actionCatalogue().find(a=>a.id===step.action)?.schema as {properties?:{direction?:{enum?:string[]}}};
      control=select((schema.properties?.direction?.enum??[]).map(v=>[v,texts[v]??v] as const),String(value),set);
    }
    else if(name==='value'||name==='equals'){
      // Scalar values keep their JSON type.
      const kind=typeof value;
      control=h('span',{},select([['boolean','sim/não'],['number','número'],['string','texto']],kind,k=>set(k==='boolean'?true:k==='number'?0:'')),
        kind==='boolean'?select([['true','sim'],['false','não']],String(value),v=>set(v==='true')):h('input',{type:kind==='number'?'number':'text',value:String(value),onchange:e=>{const v=(e.target as HTMLInputElement).value;set(kind==='number'?Number(v):v);}}));
    }else if(name==='choices'){
      const list=value as {id:string;text:string}[];
      return h('div',{},h('label',{},h('span',{},'Opções')),...list.map((c,i)=>h('label',{},
        h('input',{value:c.id,ariaLabel:'ID da opção',onchange:e=>set(list.map((x,j)=>j===i?{...x,id:(e.target as HTMLInputElement).value}:x))}),
        h('input',{value:c.text,ariaLabel:'Texto da opção',onchange:e=>set(list.map((x,j)=>j===i?{...x,text:(e.target as HTMLInputElement).value}:x))}),
        button('×',()=>set(list.filter((_,j)=>j!==i)),{disabled:list.length<=2}))),
        button('+ opção',()=>set([...list,{id:nextId('opcao',list.map(c=>c.id)),text:'Nova opção'}]),{disabled:list.length>=5}));
    }else if(name==='condition'){
      // Recursive conditions are structured data, never coerced to "[object Object]".
      const conditionEditor=(condition:any,update:(value:unknown)=>void):Node=>{
        const c=condition??{op:'exists',key:'chave'};
        const ops=['exists','eq','ne','gt','gte','lt','lte','all','any','not'];
        const initial=(op:string)=>op==='all'||op==='any'?{op,conditions:[{op:'exists',key:'chave'}]}:op==='not'?{op,condition:{op:'exists',key:'chave'}}:op==='exists'?{op,key:'chave'}:{op,key:'chave',value:['gt','gte','lt','lte'].includes(op)?0:true};
        const children:Node[]=[select(ops.map(o=>[o,o] as const),c.op,o=>update(initial(o)))];
        if(c.op==='all'||c.op==='any'){
          (c.conditions??[]).forEach((child:any,i:number)=>children.push(h('div',{className:'step'},conditionEditor(child,v=>update({...c,conditions:c.conditions.map((x:any,j:number)=>i===j?v:x)})),button('Remover',()=>update({...c,conditions:c.conditions.filter((_x:any,j:number)=>j!==i)}),{disabled:c.conditions.length<=1}))));
          children.push(button('+ condição',()=>update({...c,conditions:[...c.conditions,{op:'exists',key:'chave'}]}),{disabled:c.conditions.length>=16}));
        }else if(c.op==='not')children.push(conditionEditor(c.condition,v=>update({...c,condition:v})));
        else{
          children.push(h('input',{value:c.key??'',ariaLabel:'Variável',onchange:e=>update({...c,key:(e.target as HTMLInputElement).value})}));
          if(c.op!=='exists'){
            const kind=typeof c.value;
            children.push(select([['boolean','sim/não'],['number','número'],['string','texto']],kind,k=>update({...c,value:k==='boolean'?true:k==='number'?0:''})));
            children.push(kind==='boolean'?select([['true','sim'],['false','não']],String(c.value),v=>update({...c,value:v==='true'})):h('input',{type:kind==='number'?'number':'text',value:String(c.value??''),onchange:e=>update({...c,value:kind==='number'?Number((e.target as HTMLInputElement).value):(e.target as HTMLInputElement).value})}));
          }
        }
        return h('div',{className:'step'},...children);
      };
      return h('div',{},'Condição composta',conditionEditor(value,set));
    }else{
      const numeric=typeof value==='number';
      control=h('input',{type:name==='color'?'color':numeric?'number':'text',step:'any',value:String(value??''),onchange:e=>{const v=(e.target as HTMLInputElement).value;set(numeric?Number(v):v);}});
    }
    return h('label',{},h('span',{},labels[name]??name),control);
  };
  const catalogue=actionCatalogue();
  const steps=(recipe?.steps??[]).map((s,i)=>{
    const schema=catalogue.find(a=>a.id===s.action)?.schema as {properties?:object;required?:string[]}|undefined;
    return h('div',{className:'step'},
      h('div',{className:'row'},h('strong',{},`${i+1}. ${names[String(s.action)]??s.action}`),
        iconButton('up','Subir',()=>edit(r=>moveStep(r,i,i-1)),{disabled:i===0}),iconButton('down','Descer',()=>edit(r=>moveStep(r,i,i+1)),{disabled:i===recipe!.steps.length-1}),
        iconButton('copy','Duplicar',()=>edit(r=>{r.steps.splice(i+1,0,structuredClone(r.steps[i]));})),iconButton('trash','Remover',()=>edit(r=>{r.steps.splice(i,1);}))),
      ...Object.keys(schema?.properties??{}).filter(n=>n!=='action').map(n=>field(s,i,n,!schema!.required?.includes(n))),
      ...referenceFields.filter(f=>typeof s[f]==='string').map(f=>button(`abrir ${String(s[f])} →`,()=>{current=String(s[f]);app.go('events');})));
  });
  const quick=recipe?h('div',{className:'row'},'Adicionar:',...(['dialogue.show','dialogue.choose','popup.confirm','popup.show','toast.show','camera.focus','camera.reset','wait'] as const).map(a=>button(names[a],()=>app.commit(d=>addStep(d.recipes,eventId,a,{entityIds,sceneIds:[...history.current.project.maps??[],history.current.project.scene].map(m=>m.id),attributes:history.current.rules.attributes.map(a=>a.id)}))))):null;
  return [...steps,quick].filter((n):n is HTMLDivElement=>!!n);
}
export const names:Record<string,string>={'weather.lightning':'Relâmpagos','scene.show':'Mostrar/esconder','scene.create':'Criar na cena','scene.remove':'Remover da cena','actor.emote':'Balão de emoção','actor.animate':'Animação','screen.image':'Imagem na tela','screen.clear':'Tirar imagem','hud.set':'Mostrar/ocultar HUD','game.save':'Salvar jogo','item.give':'Dar item','item.take':'Tirar item','reward.give':'Recompensa','attribute.change':'Dano/cura','attribute.set':'Definir atributo','quest.start':'Começar missão','quest.task':'Passo da missão','quest.finish':'Encerrar missão','unlock.set':'Desbloquear','shop.open':'Loja','flow.repeat':'Repetir evento','flow.random':'Sortear evento','random.number':'Sortear número','state.math':'Conta','timer.start':'Iniciar temporizador','timer.stop':'Parar temporizador','input.text':'Pedir nome','input.number':'Pedir número','npc.behavior':'Comportamento de NPC','npc.freeze':'Pausar NPCs','move.push':'Empurrar','control.set':'Trocar quem você controla','material.set':'Shader no objeto','dialogue.show':'Fala','dialogue.choose':'Escolha','popup.show':'Popup','popup.confirm':'Confirmação','toast.show':'Alerta','state.set':'Guardar variável','event.call':'Chamar evento','effect.run':'Rodar efeito','event.if':'Se...','event.branch':'Condição','camera.focus':'Aproximar câmera','camera.follow':'Seguir','camera.stop-follow':'Parar de seguir','camera.reset':'Câmera normal','wait':'Esperar','camera.shake':'Tremer','camera.flash':'Clarão','transition.fade':'Escurecer/clarear','lighting.ambient':'Luz ambiente','particles.burst':'Partículas','move.to':'Andar até','move.route':'Rota de passos','move.face':'Virar','move.jump':'Pular','move.teleport':'Teleportar','map.transfer':'Ir para mapa','cutscene.set':'Modo cutscene','custom.run':'Efeito sob medida','custom.clear':'Tirar efeitos sob medida','audio.play':'Tocar som','audio.stop':'Parar som','audio.mix':'Volume','lighting.point':'Luz pontual','lighting.remove':'Apagar luz','weather.set':'Clima','filter.set':'Filtro','fx.clear':'Limpar efeitos'};
/** Ready-made starting points; camera ones come from the shared templates. */
function templates(target:string):[string,()=>DraftRecipe['steps']][]{
  const preset=(templateId:string)=>()=>compileEventPackage({schemaVersion:1,templates:cameraTemplates,instances:[{id:'x',templateId,args:{target}}]})[0].steps as unknown as DraftRecipe['steps'];
  return [
    ['Conversa',()=>[{action:'dialogue.show',speaker:'Alguém',text:'Olá!'}]],
    ['Pergunta com escolha',()=>[{action:'dialogue.choose',speaker:'Alguém',text:'Pode ajudar?',choices:[{id:'sim',text:'Sim'},{id:'nao',text:'Não'}],storeAs:'resposta'}]],
    ['Popup com confirmação',()=>[{action:'popup.confirm',title:'Dormir?',text:'O dia vai terminar.',confirmLabel:'Sim',cancelLabel:'Não',storeAs:'resposta'}]],
    ['Alerta no topo',()=>[{action:'toast.show',text:'Nova missão!',style:'success'}]],
    ['Aviso importante',()=>[{action:'popup.show',title:'Importante',text:'Leia antes de continuar.',buttonLabel:'Entendi'}]],
    ['Loja',()=>{const e=history.current.project.economy,first=e?.items.find(i=>i.price)??e?.items[0];
      return [{action:'shop.open',title:'Lojinha',currency:e?.currencies[0]?.id??'moeda',offers:[{item:first?.id??'semente',name:first?.name??'Semente',price:first?.price??5,count:1}]}];}],
    ['Missão',()=>[{action:'quest.start',questId:'primeira',title:'Primeira missão'},{action:'actor.emote',entityId:target,emote:'exclamation',durationMs:900}]],
    ['Entregar recompensa',()=>[{action:'dialogue.show',speaker:'Alguém',text:'Obrigado pela ajuda.'},{action:'state.set',key:'recompensa',value:true},{action:'toast.show',text:'Recompensa recebida!',style:'success'}]],
    ['Cena com câmera',()=>[...preset('camera-focus-preset')(),{action:'dialogue.show',speaker:'Alguém',text:'Olhe isto.'},{action:'camera.reset',durationMs:400}]],
    ['Câmera segue',preset('camera-follow-preset')],
    ['Personagem vem falar',()=>[{action:'move.jump',entityId:target},{action:'move.route',entityId:target,steps:['down'],wait:true},{action:'move.face',entityId:target,direction:'player'},{action:'dialogue.show',speaker:'Alguém',text:'Ei, espere!',entityId:target}]],
    ['Cutscene curta',()=>[{action:'cutscene.set',enabled:true},...preset('camera-focus-preset')(),{action:'dialogue.show',speaker:'Alguém',text:'Algo está acontecendo...'},{action:'camera.reset',durationMs:400},{action:'cutscene.set',enabled:false}]]
  ];
}
const holdersOf=(m:Scene)=>[...m.entities,...m.objects??[],...m.regions??[]];
type Filter='all'|'entity'|'region'|'object'|'auto'|'loose';
let filter:Filter='all',openStep=-1,adding=false,area='',model=0;
const filters:[Filter,string][]=[['all','Todos'],['entity','Personagens'],['region','Áreas'],['object','Objetos'],['auto','Automáticos'],['loose','Soltos']];
const triggerWords:Record<string,string>={interact:'Ao interagir',touch:'Ao encostar',auto:'Automático (uma vez)',parallel:'Em paralelo (repete)'};
const holderName=(kind:HolderKind,id:string)=>{
  const map=scene();
  if(kind==='entity')return map.entities.find(e=>e.id===id)?.name??id;
  if(kind==='object'){const type=map.objects?.find(o=>o.id===id)?.type;return (history.current.rules.objectTypes.find(t=>t.id===type)?.label??type??id)+' ('+id+')';}
  return 'Área '+id;
};
const useText=(u:EventUse)=>u.kind==='region'?'Ao entrar na área':u.kind==='entity'&&u.trigger==='interact'?'Ao falar com '+holderName(u.kind,u.id):triggerWords[u.trigger]+': '+holderName(u.kind,u.id);
const quote=(v:unknown)=>{const t=String(v??'');return '“'+(t.length>70?t.slice(0,70)+'…':t)+'”';};
/** One readable line per step. */
function summary(step:DraftStep):Node{
  const who=String(step.speaker??'');
  /* The mark is the shared icon drawing, never the raw emoji; the quoted
     speech itself is the author's words and stays untouched. */
  if(step.action==='dialogue.show')return h('span',{},iconNode('💬',{size:16}),` ${who} diz: ${quote(step.text)}`);
  if(step.action==='dialogue.choose')return h('span',{},iconNode('❓',{size:16}),` ${who} pergunta: ${quote(step.text)}`);
  const main=['text','title','effectId','item','recipeId','key','sceneId','entityId','targetId','soundId','weather','durationMs'].map(k=>step[k]).find(v=>v!==undefined&&v!=='');
  return h('span',{},(names[step.action]??step.action)+(main===undefined?'':': '+String(main).slice(0,70)));
}
/** The name shown in the list: who it belongs to, or what it says. */
function titleOf(recipe:DraftRecipe):string{
  const map=scene(),use=eventUses(map,recipe.id)[0];
  if(use?.kind==='entity')return (recipe.steps.some(s=>String(s.action).startsWith('dialogue.'))?'Conversa de ':'Evento de ')+holderName(use.kind,use.id);
  if(use)return holderName(use.kind,use.id);
  return recipe.id;
}
export function eventsView(app:App):Node[]{
  const doc=history.current,library=doc.recipes,ids=library.map(r=>r.id),entityIds=allEntityIds(doc.project),map=scene(doc.project),all=maps(doc.project);
  if(!ids.includes(current)){current=map.entities.flatMap(e=>ids.filter(id=>eventUses(map,id).some(u=>u.id===e.id)))[0]??ids[0]??'';openStep=-1;}
  const recipe=area?undefined:library.find(r=>r.id===current);
  const onMap=(change:(m:Scene,d:typeof doc)=>void)=>app.commit(d=>{change(maps(d.project).find(m=>m.id===map.id)!,d);});
  const choose=(id:string)=>{current=id;area='';openStep=-1;adding=false;app.render();};
  const context=()=>({entityIds,sceneIds:maps(history.current.project).map(m=>m.id),attributes:history.current.rules.attributes.map(a=>a.id)});
  const addAction=(id:string)=>{const length=recipe!.steps.length;adding=false;openStep=length;if(!app.commit(d=>addStep(d.recipes,current,id,context())))openStep=-1;};

  // ---- Left: the events of this map, grouped by what fires them ----
  const usedAnywhere=(id:string)=>all.some(m=>m.startEffectsId===id||eventUses(m,id).length>0);
  const called=(id:string)=>usages(library,id).some(x=>x!==id);
  type Row={id:string;title:string;hint:string;icon:()=>Node;area?:string};
  const groups:[Filter,string,Row[]][]=[['entity','Personagens',[]],['object','Objetos',[]],['region','Áreas',[]],['auto','Ao entrar no mapa',[]],['auto','Chamados por outros eventos',[]],['loose','Soltos',[]]];
  for(const r of library){
    const uses=eventUses(map,r.id),row=(hint:string,icon:()=>Node):Row=>({id:r.id,title:titleOf(r),hint,icon});
    for(const [i,kind,mark] of [[0,'entity',()=>icon('dialogue',18)],[1,'object',()=>icon('object',18)],[2,'region',()=>icon('region',18)]] as const){
      const use=uses.find(u=>u.kind===kind);if(use)groups[i][2].push(row(useText(use),mark));
    }
    if(map.startEffectsId===r.id)groups[3][2].push(row('Efeito inicial do mapa',()=>iconNode('⛅',{size:18})));
    else if(!uses.length&&called(r.id))groups[4][2].push(row('Chamado por '+usages(library,r.id).join(', '),()=>icon('link',18)));
    else if(!usedAnywhere(r.id)&&!called(r.id))groups[5][2].push(row('Nada chama este evento',()=>icon('blank',18)));
  }
  for(const region of map.regions??[])if(!region.eventId)groups[2][2].push({id:'',area:region.id,title:region.id,hint:'Área sem evento',icon:()=>iconNode('⚠',{size:18})});
  const list=h('div',{className:'ev-list'});
  const fill=()=>{
    const q=search.toLowerCase();
    const match=(row:Row)=>!q||(row.title+' '+row.hint+' '+row.id+' '+JSON.stringify(library.find(r=>r.id===row.id)?.steps??[])).toLowerCase().includes(q);
    list.replaceChildren(...groups.filter(g=>filter==='all'||g[0]===filter).flatMap(([,label,rows])=>{
      const found=rows.filter(match);if(!found.length)return [];
      return [h('h3',{},label+' · '+found.length),...found.map(row=>{
        const on=row.area?area===row.area:!area&&current===row.id;
        return h('button',{type:'button',className:'ev-row'+(on?' on':''),onclick:()=>{if(row.area){area=row.area;openStep=-1;app.render();}else choose(row.id);}},
          h('span',{className:'ev-icon'},row.icon()),h('span',{},h('strong',{},row.title),h('small',{},row.hint)));
      })];
    }));
    if(!list.childElementCount)list.append(h('p',{className:'muted'},'Nenhum evento aqui.'));
  };
  fill();
  const add=(steps:DraftRecipe['steps'],link?:string)=>{
    const id=nextId('evento',ids);current=id;area='';openStep=-1;filter='all';search='';
    app.commit(d=>{d.recipes.push({id,steps});if(link)linkEvent(maps(d.project).find(m=>m.id===map.id)!,link,id);});
  };
  const models=templates(entityIds.find(i=>i!=='player')??'player');
  const left=h('div',{className:'panel ev-left'},
    h('label',{},'Mapa',select(all.map(m=>[m.id,m.id] as const),map.id,v=>{openMap(v);area='';app.render();})),
    h('input',{placeholder:'Procurar por nome, fala ou item…',value:search,ariaLabel:'Procurar evento',oninput:e=>{search=(e.target as HTMLInputElement).value;fill();}}),
    h('div',{className:'row ev-chips'},...filters.map(([id,label])=>h('button',{type:'button',className:'chip'+(filter===id?' on':''),onclick:()=>{filter=id;app.render();}},label))),
    list,
    h('div',{className:'ev-new'},select([['0','Vazio'],...models.map(([label],i)=>[String(i+1),label] as const)],String(model),v=>{model=Number(v);}),
      button('+ Novo evento',()=>add(model?models[model-1][1]():[]),{className:'go'})));

  // ---- Center: when, only if, what happens ----
  const card=(title:string,...children:(Node|null)[])=>h('div',{className:'ev-card'},h('h3',{},title),...children.filter((c):c is Node=>!!c));
  const linkable=[...map.entities.map(e=>[e.id,e.name] as const),...(map.objects??[]).map(o=>[o.id,holderName('object',o.id)] as const),...(map.regions??[]).map(r=>[r.id,'Área '+r.id] as const)];
  const logList=h('ul',{},...log.slice(-10).map(l=>h('li',{},l)));
  const error=libraryError(library,entityIds);
  let center:HTMLElement;
  if(area){
    center=h('div',{className:'stage ev-center'},h('h2',{},'Área '+area),h('p',{className:'muted'},'Ainda não acontece nada ao entrar nela.'),
      h('div',{className:'row'},button('+ Criar evento para esta área',()=>add([],area),{className:'go'}),
        library.length?select([['','ou usar um existente…'],...ids.map(i=>[i,i] as const)],'',v=>{if(v){const target=area;current=v;area='';onMap(m=>linkEvent(m,target,v));}}):null));
  }else if(!recipe){
    center=h('div',{className:'stage ev-center'},h('h2',{},'Nenhum evento'),h('p',{className:'muted'},'Crie o primeiro em “+ Novo evento”.'));
  }else{
    const uses=eventUses(map,current),starts=map.startEffectsId===current;
    const when=card('Quando acontece',
      ...uses.map(u=>h('div',{className:'row ev-when'},
        u.kind==='region'?h('strong',{},'Ao entrar na área'):select(triggerKinds.map(k=>[k,u.kind==='entity'&&k==='interact'?'Ao falar com':triggerWords[k]] as const),u.trigger,v=>onMap(m=>setUse(m,u,{trigger:v as TriggerKind}))),
        select(linkable,u.id,v=>onMap(m=>{unlinkEvent(m,u);linkEvent(m,v,current);})),
        button('Desligar',()=>onMap(m=>unlinkEvent(m,u))))),
      starts?h('div',{className:'row ev-when'},h('strong',{},'Ao entrar no mapa'),button('Desligar',()=>onMap(m=>{delete m.startEffectsId;}))):null,
      called(current)?h('p',{className:'muted'},'Chamado por: '+usages(library,current).join(', ')):null,
      h('div',{className:'row'},select([['',uses.length||starts?'+ ligar a mais um…':'ligar a um personagem, objeto ou área…'],...linkable.filter(([id])=>!uses.some(u=>u.id===id)),['@map','Ao entrar no mapa']],'',v=>{
        if(v)onMap(m=>{if(v==='@map')m.startEffectsId=current;else linkEvent(m,v,current);});})));
    const conditions=uses.filter(u=>u.kind!=='region');
    const only=card('Só se (condições)',
      ...conditions.map(u=>h('div',{className:'row'},conditions.length>1?h('span',{},holderName(u.kind,u.id)+':'):null,conditionFields(u.condition,c=>onMap(m=>setUse(m,u,{condition:c??null}))))),
      conditions.length?null:h('p',{className:'muted'},'Sempre. Condições valem para eventos ligados a um personagem ou objeto.'));
    const forms=stepsEditor(app,current);
    const steps=recipe.steps.map((s,i)=>h('div',{className:'ev-step'},
      h('button',{type:'button',className:'ev-line',onclick:()=>{openStep=openStep===i?-1:i;app.render();}},h('b',{},String(i+1)),summary(s),h('i',{},openStep===i?'▴':'✎')),
      openStep===i?forms[i]:null));
    const quickAdd:[string,string][]=[['+ Fala','dialogue.show'],['+ Escolha','dialogue.choose'],['+ Item','item.give'],['+ Efeito','effect.run']];
    const results=h('div',{});
    const listActions=()=>{
      const q=actionSearch.toLowerCase(),found=actionCatalogue().filter(a=>(a.category+' '+(names[a.id]??'')+' '+a.id+' '+a.description).toLowerCase().includes(q));
      results.replaceChildren(...actionCategories.filter(c=>found.some(a=>a.category===c)).map(c=>h('div',{},h('h3',{},c),h('div',{className:'row'},
        ...found.filter(a=>a.category===c).map(a=>button(names[a.id]??a.id,()=>addAction(a.id),{title:a.description}))))));
    };
    if(adding)listActions();
    const what=card('O que acontece',...steps,
      recipe.steps.length?null:h('p',{className:'muted'},'Sem comandos ainda.'),
      h('div',{className:'row'},...quickAdd.map(([label,id])=>button(label,()=>addAction(id))),button(adding?'Fechar lista':'+ Outro comando…',()=>{adding=!adding;app.render();})),
      adding?h('div',{className:'ev-catalogue'},h('input',{placeholder:'buscar (câmera, som…)',value:actionSearch,ariaLabel:'Buscar comando',oninput:e=>{actionSearch=(e.target as HTMLInputElement).value;listActions();}}),results):null);
    center=h('div',{className:'stage ev-center'},
      h('div',{className:'ev-head'},
        h('div',{},h('h2',{},titleOf(recipe)),h('input',{className:'ev-id',value:recipe.id,ariaLabel:'Nome interno do evento',onchange:e=>{const to=(e.target as HTMLInputElement).value.trim();const from=current;current=to;if(!app.commit(d=>{renameRecipe(d.recipes,from,to);for(const m of maps(d.project)){if(m.startEffectsId===from)m.startEffectsId=to;for(const holder of holdersOf(m)){if(holder.eventId===from)holder.eventId=to;if('pages'in holder)for(const page of holder.pages??[])if(page.eventId===from)page.eventId=to;}}})){current=from;app.render();}}})),
        h('div',{className:'row'},
          iconButton('play','Testar',async()=>{
            if(eventRunning())return;log.length=0;
            const show=(l:string)=>{log.push(l);logList.append(h('li',{},l));};logList.replaceChildren();
            try{await playEvent(current,library,entityIds,show);}catch(e){show(e instanceof Error?e.message:String(e));}
          },{className:'go',disabled:!!error},true),
          button('Ver no jogo',()=>{requestEvent(current);app.go('play');},{disabled:!!error}),
          button('Duplicar',()=>add(structuredClone(recipe.steps))),
          button('Excluir',()=>{try{const user=all.flatMap(m=>[...eventUses(m,recipe.id).map(u=>u.id),...m.startEffectsId===recipe.id?['início do mapa '+m.id]:[]]);if(user.length)throw Error(`"${recipe.id}" é usado no mapa por: ${user.join(', ')}. Desligue primeiro.`);const next=removeRecipe(history.current.recipes,recipe.id);app.commit(d=>{d.recipes=next;});}catch(e){app.message(e);}}))),
      error?h('p',{className:'error'},error):null,
      when,only,what,
      log.length?card('Registro do teste',logList,button('Zerar variáveis',()=>{resetEventState();app.message('Variáveis zeradas.');})):logList);
  }

  // ---- Right: where it is on the map ----
  const canvas=h('canvas',{className:'ev-map'});
  const paint=()=>drawScene(canvas,history.current.project,map,{names:false});
  app.repaint=paint;paint();
  const marker=(x:number,y:number,label:string,on:boolean,go:()=>void)=>{const pin=h('button',{type:'button',className:'ev-marker'+(on?' on':''),title:label,ariaLabel:label,onclick:go},icon('dialogue',18));pin.style.left=x/map.width*100+'%';pin.style.top=y/map.height*100+'%';return pin;};
  const markers=library.flatMap(r=>eventUses(map,r.id).flatMap(u=>{
    const found=holders(map).find(x=>x.holder.id===u.id)!.holder as unknown as {x:number;y:number;width?:number;height?:number};
    return [marker(found.x+(found.width??1)/2,found.y+(found.height??1)/2,useText(u),!area&&r.id===current,()=>choose(r.id))];
  }));
  const first=recipe?eventUses(map,current)[0]:undefined;
  const right=h('div',{className:'panel ev-right'},h('h3',{},'No mapa'),
    h('div',{className:'ev-mapbox'},canvas,...markers),
    h('p',{className:'muted'},'Clique num marcador para abrir o evento.'),
    button('Ver no Mundo',()=>{if(first?.kind==='entity')showOnMap(map.id,first.id);else openMap(map.id);app.go('scene');}));
  return [left,center,right];
}
