/** Recipe-library editing shared by the Studio and agents. Semantics stay in events.ts. */
import {actionCatalogue,validateRecipe} from './events.ts';
export type DraftStep={action:string}&Record<string,unknown>;
export type DraftRecipe={id:string;steps:DraftStep[]};
type Json={type?:string;const?:unknown;enum?:unknown[];minimum?:number;properties?:Record<string,Json>;required?:string[]};
export const referenceFields=['recipeId','then','else'] as const;
/** A valid starting step for any catalogue action, derived from its schema. */
export function newStep(actionId:string,context:{entityIds:readonly string[];recipeIds:readonly string[];sceneIds?:readonly string[]}):DraftStep{
  const found=actionCatalogue().find(a=>a.id===actionId);if(!found)throw Error('Unknown event action');
  const schema=found.schema as Json,step:DraftStep={action:actionId};
  const presets:Record<string,unknown>={newId:'novo',kind:'character',item:'moeda',attribute:'vida',delta:-1,times:2,recipes:context.recipeIds.slice(0,1),questId:'missao',taskId:'passo',unlockId:'recurso',currency:'moeda',items:[{item:'moeda',count:1}],offers:[{item:'semente',name:'Semente',price:5,count:1}],seconds:10,timerId:'relogio',maxLength:20,max:100,source:'/favicon.svg',imageId:'imagem',position:'center',width:.3,visible:true,sourceId:context.entityIds[1]??context.entityIds[0]??'',cells:1,emote:'exclamation',steps:['down'],wait:true,name:'half-gray-fade',dayLengthMs:120000,startHour:12,enabled:true,opacity:.65,offsetX:0,offsetY:0,sceneId:context.sceneIds?.[0]??'preview-b',cueId:'cue',soundId:'sound',lightId:'light',x:320,y:220,radius:160,volume:.7,strength:.5,durationMs:500,zoom:1.5,intensity:.01,lerp:.1,count:20,color:'#ffd27f',speaker:'Nome',text:'Texto da fala',title:'Atenção',buttonLabel:'OK',confirmLabel:'Sim',cancelLabel:'Não',key:'chave',storeAs:'resposta',equals:true,value:true,condition:{op:'exists',key:'chave'},
    targetId:context.entityIds[0]??'',entityId:context.entityIds[0]??'',recipeId:context.recipeIds[0]??'',then:context.recipeIds[0]??'',choices:[{id:'sim',text:'Sim'},{id:'nao',text:'Não'}]};
  for(const name of schema.required??[]){
    if(name==='action')continue;
    const p=schema.properties![name];
    step[name]=structuredClone(p.enum?(p.enum.includes(presets[name])?presets[name]:p.enum[0]):(p.type==='integer'||p.type==='number')&&typeof presets[name]!=='number'?p.minimum&&p.minimum>0?p.minimum:0:presets[name]??(p.type==='number'||p.type==='integer'?p.minimum??0:p.type==='boolean'?false:''));
  }
  // Map actions count in cells, not in the screen pixels lights use.
  if(/^(move|map)\./.test(actionId))for(const name of ['x','y'])if(name in step)step[name]=1;
  return step;
}
export function moveStep(recipe:DraftRecipe,from:number,to:number){
  if(to<0||to>=recipe.steps.length)return;
  recipe.steps.splice(to,0,...recipe.steps.splice(from,1));
}
export function usages(library:readonly DraftRecipe[],id:string):string[]{
  return library.filter(r=>r.steps.some(s=>referenceFields.some(f=>s[f]===id)||(Array.isArray(s.recipes)&&s.recipes.includes(id)))).map(r=>r.id);
}
export function renameRecipe(library:DraftRecipe[],from:string,to:string){
  if(from===to)return;
  if(!/^[a-z][a-z0-9_-]*$/.test(to))throw Error('ID inválido: use minúsculas, números, - ou _');
  if(library.some(r=>r.id===to))throw Error('Já existe: '+to);
  for(const r of library){
    if(r.id===from)r.id=to;
    for(const s of r.steps){
      for(const f of referenceFields)if(s[f]===from)s[f]=to;
      if(Array.isArray(s.recipes))s.recipes=s.recipes.map(x=>x===from?to:x);
    }
  }
}
export function removeRecipe(library:DraftRecipe[],id:string):DraftRecipe[]{
  const used=usages(library,id).filter(x=>x!==id);
  if(used.length)throw Error(`"${id}" é usado por: ${used.join(', ')}`);
  return library.filter(r=>r.id!==id);
}
/** Returns null when the whole library is valid, otherwise the first problem. */
export function libraryError(library:readonly DraftRecipe[],entityIds?:readonly string[]):string|null{
  if(!library.length)return null;
  try{validateRecipe(library[0],entityIds,library.slice(1));return null;}
  catch(e){return e instanceof Error?e.message:String(e);}
}
