/** Author once, bind concrete data many times. No executable expressions or dynamic code. */
import * as z from 'zod';
import {validateRecipe} from './events.ts';
import type {EventRecipe,EventValue} from './events.ts';
const id=z.string().regex(/^[a-z][a-z0-9_-]*$/).max(100);
const scalar=z.union([z.string().max(4096),z.number().finite(),z.boolean()]);
const parameter=z.strictObject({name:id,type:z.enum(['string','number','boolean']),default:scalar.optional()});
const templateSchema=z.strictObject({id,parameters:z.array(parameter).max(50),locals:z.array(id).max(100).default([]),steps:z.array(z.json()).max(100)});
const instanceSchema=z.strictObject({id,templateId:id,args:z.record(id,scalar).default({})});
const recipeSchema=z.strictObject({id,steps:z.array(z.json()).max(100),skippable:z.boolean().optional()});
const locale=z.string().regex(/^[a-zA-Z]{2,3}(?:-[a-zA-Z0-9]{2,8})*$/).max(24);
export const eventPackageSchema=z.strictObject({
 schemaVersion:z.literal(1),templates:z.array(templateSchema).max(100),instances:z.array(instanceSchema).max(500),
 recipes:z.array(recipeSchema).max(500).default([]),
 localization:z.strictObject({fallback:locale,translations:z.record(locale,z.record(id,z.string().min(1).max(4096)))}).optional()
});
export type EventPackage=z.input<typeof eventPackageSchema>;
function unique(values:readonly string[],message:string){if(new Set(values).size!==values.length)throw Error(message);}
export function compileEventPackage(raw:unknown,entityIds?:readonly string[],language?:string):EventRecipe[]{
 const pack=eventPackageSchema.parse(raw);
 unique(pack.templates.map(t=>t.id),'Duplicate template ID');unique([...pack.instances.map(i=>i.id),...pack.recipes.map(r=>r.id)],'Duplicate recipe/instance ID');
 if(pack.instances.length+pack.recipes.length>501)throw Error('Event package exceeds library budget');
 if(language!==undefined)locale.parse(language);
 const translations=pack.localization;
 const resolveText=(key:string)=>{
   if(!translations)throw Error('Localization table missing for '+key);
   const dictionaries=translations.translations;
   const candidate=language&&Object.hasOwn(dictionaries,language)?dictionaries[language]:undefined;
   const fallback=Object.hasOwn(dictionaries,translations.fallback)?dictionaries[translations.fallback]:undefined;
   const text=candidate&&Object.hasOwn(candidate,key)?candidate[key]:fallback&&Object.hasOwn(fallback,key)?fallback[key]:undefined;
   if(text===undefined)throw Error('Missing translation: '+key);return text;
 };
 for(const t of pack.templates){
  unique(t.parameters.map(p=>p.name),'Duplicate parameter in '+t.id);unique(t.locals,'Duplicate scoped key in '+t.id);
  for(const p of t.parameters)if(p.default!==undefined&&typeof p.default!==p.type)throw Error('Wrong default type: '+p.name);
 }
 let budget=0;
 function substitute(value:unknown,params:ReadonlyMap<string,EventValue>,locals:ReadonlySet<string>,instance:string,depth=0):unknown{
  if(++budget>100000||depth>32)throw Error('Event template complexity limit exceeded');
  if(Array.isArray(value))return value.map(v=>substitute(v,params,locals,instance,depth+1));
  if(value&&typeof value==='object'){
   const entries=Object.entries(value),tags=entries.filter(([k])=>['$param','$local','$text'].includes(k));
   if(tags.length){
    if(entries.length!==1||typeof tags[0][1]!=='string')throw Error('Invalid template marker');
    const [tag,key]=tags[0] as [string,string];id.parse(key);
    if(tag==='$text')return resolveText(key);
    if(tag==='$local'){if(!locals.has(key))throw Error('Unknown scoped key: '+key);return id.parse(instance+'--'+key);}
    if(!params.has(key))throw Error('Unknown parameter: '+key);return params.get(key);
   }
   return Object.fromEntries(entries.map(([k,v])=>[k,substitute(v,params,locals,instance,depth+1)]));
  }
  return value;
 }
 const result:unknown[]=pack.recipes.map(r=>({id:r.id,steps:substitute(r.steps,new Map(),new Set(),r.id),...(r.skippable===undefined?{}:{skippable:r.skippable})}));
 for(const instance of pack.instances){
  const t=pack.templates.find(x=>x.id===instance.templateId);if(!t)throw Error('Unknown template: '+instance.templateId);
  const params=new Map<string,EventValue>();
  for(const key of Object.keys(instance.args))if(!t.parameters.some(p=>p.name===key))throw Error('Unknown argument: '+key);
  for(const p of t.parameters){const value=Object.hasOwn(instance.args,p.name)?instance.args[p.name]:p.default;if(value===undefined||typeof value!==p.type)throw Error('Missing or invalid argument: '+p.name);params.set(p.name,value);}
  result.push({id:instance.id,steps:substitute(t.steps,params,new Set(t.locals),instance.id)});
 }
 if(result.length)validateRecipe(result[0],entityIds,result.slice(1));
 return result as EventRecipe[];
}
/** Built-in original presets are ordinary templates, compiled into existing camera actions. */
export const cameraTemplates=[
 {id:'camera-focus-preset',parameters:[{name:'target',type:'string'},{name:'zoom',type:'number',default:1.5},{name:'duration',type:'number',default:400}],steps:[{action:'camera.focus',entityId:{$param:'target'},zoom:{$param:'zoom'},durationMs:{$param:'duration'}}]},
 {id:'camera-follow-preset',parameters:[{name:'target',type:'string'},{name:'zoom',type:'number',default:1.4},{name:'smoothness',type:'number',default:.12}],steps:[{action:'camera.follow',entityId:{$param:'target'},zoom:{$param:'zoom'},lerp:{$param:'smoothness'}}]}
] satisfies EventPackage['templates'];
