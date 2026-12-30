/** Shared project/module authoring API: pure, schema-validated, no filesystem or Phaser. */
import * as z from 'zod';
import {projectSchema,validateProject,projectSettingsSchema,projectMetadataSchema} from './model.ts';
import {ensureBaseTileset} from './base-tileset.ts';
import {moduleCatalogue} from './modules.ts';
import {editScene,sceneCommandSchema} from './scene-editor.ts';
import {validateRecipe} from './events.ts';
import {findRecipe,builtinEffects} from './builtin-effects.ts';
import {validatePlacements} from './placements.ts';
import {rulesSchema} from './rules.ts';
import type {Project} from './model.ts';
const id=z.string().regex(/^[a-z][a-z0-9_-]*$/).max(100);
const size=z.number().int().min(1).max(1000);
const required=['phaser','zod','core'];
export const createProjectSchema=z.strictObject({id,title:z.string().min(1).max(200),width:size,height:size,tileSize:z.number().int().min(1).max(512).default(32),fill:z.union([id,z.literal('')]).default(''),profile:z.literal('2d').default('2d'),mobile:z.boolean().default(false)});
export const moduleSelectionSchema=z.strictObject({profile:z.literal('2d'),enabled:z.array(id).max(100),requested:z.array(id).max(100)});
const recipeSchema=z.strictObject({id,steps:z.array(z.unknown()).max(100),/** The player may skip it (a short cutscene). */skippable:z.boolean().optional()});
export const workspaceSchema=z.object({schemaVersion:z.literal(1),project:projectSchema,modules:moduleSelectionSchema,rules:rulesSchema.default({schemaVersion:1,attributes:[],objectTypes:[],autonomy:[]}),recipes:z.array(recipeSchema).max(501)});
export type Workspace=z.infer<typeof workspaceSchema>;
const catalog=new Map(moduleCatalogue().map(m=>[m.id,m]));
export function defaultModuleSelection(){return {profile:'2d' as const,enabled:[...catalog.values()].filter(m=>m.profiles.includes('2d')&&['integrated','partial'].includes(m.availability)).map(m=>m.id).sort(),requested:[]};}
export function createWorkspace(input:unknown):Workspace{
 const p=createProjectSchema.parse(input);
 const world:Project={schemaVersion:1,id:p.id,title:p.title,platforms:{mobile:p.mobile},settings:projectSettingsSchema.parse({}),metadata:projectMetadataSchema.parse({}),scene:{id:'main',width:p.width,height:p.height,tileSize:p.tileSize,tiles:Array(p.width*p.height).fill(p.fill),blocked:[],entities:[]}};
 return validateWorkspace({schemaVersion:1,project:ensureBaseTileset(world),modules:defaultModuleSelection(),recipes:[]});
}
export function validateWorkspace(input:unknown):Workspace{
 const w=workspaceSchema.parse(input);validateProject(w.project);validatePlacements(w.project,w.rules);
 const active=new Set(w.modules.enabled),requested=new Set(w.modules.requested);
 if(active.size!==w.modules.enabled.length||requested.size!==w.modules.requested.length)throw Error('Duplicate modules');
 for(const m of required)if(!active.has(m))throw Error('Required module missing: '+m);
 for(const m of active){const spec=catalog.get(m);if(!spec||!['partial','integrated'].includes(spec.availability)||m==='world3d')throw Error('Module not available: '+m);if(requested.has(m))throw Error('Module already enabled: '+m);}
 for(const m of requested){const spec=catalog.get(m);if(!spec||!['planned','optional'].includes(spec.availability)||m==='world3d')throw Error('Invalid module request: '+m);}
 for(const scene of [w.project.scene,...w.project.maps??[]])if(scene.startEffectsId){
  const startup=findRecipe<{id:string;steps:unknown[]}>(w.recipes,scene.startEffectsId);
  if(builtinEffects.some(e=>e.id===scene.startEffectsId&&e.kind==='action'))throw Error('Action effects cannot be a scene startup effect');
  if(!startup)throw Error('Missing scene startup effects recipe: '+scene.startEffectsId);
  if(startup.steps.some(s=>!s||typeof s!=='object'||!('action'in s)||typeof s.action!=='string'||(!s.action.startsWith('lighting.')&&!s.action.startsWith('audio.')&&!['daynight.set','weather.set','weather.lightning','filter.set','material.set','fx.clear','particles.burst','wait','camera.shake','camera.flash','transition.fade'].includes(s.action))))throw Error('Scene startup recipe must contain presentation actions only');
 }
 if(w.recipes.length)validateRecipe(w.recipes[0],[...new Set([w.project.scene,...w.project.maps??[]].flatMap(m=>m.entities.map(e=>e.id)))],w.recipes.slice(1));
 return w;
}
export function importProject(input:unknown):Workspace{
 validateProject(input);return validateWorkspace({schemaVersion:1,project:ensureBaseTileset(structuredClone(input)),modules:defaultModuleSelection(),recipes:[]});
}
export function inspectWorkspace(raw:unknown){
 const w=validateWorkspace(raw),s=w.project.scene;
 return {id:w.project.id,title:w.project.title,platforms:{mobile:w.project.platforms?.mobile===true},profile:w.modules.profile,scene:{id:s.id,width:s.width,height:s.height,tileSize:s.tileSize,tileCount:s.tiles.length,entities:s.entities.length,objects:s.objects?.length??0,regions:s.regions?.length??0,startEffectsId:s.startEffectsId??null},recipes:w.recipes.map(r=>r.id),
 modules:moduleCatalogue().map(m=>({...m,selection:w.modules.enabled.includes(m.id)?'enabled':w.modules.requested.includes(m.id)?'requested':'disabled',required:required.includes(m.id)}))};
}
export const authoringCommandSchema=z.discriminatedUnion('type',[
 z.strictObject({type:z.literal('project.title'),title:z.string().min(1).max(200)}),
 z.strictObject({type:z.literal('project.platforms'),mobile:z.boolean()}),
 z.strictObject({type:z.literal('project.settings'),settings:projectSettingsSchema}),
 z.strictObject({type:z.literal('project.metadata'),metadata:projectMetadataSchema}),
 z.strictObject({type:z.literal('project.startScene'),sceneId:id}),
 z.strictObject({type:z.literal('scene.edit'),commands:z.array(sceneCommandSchema).min(1).max(5000)}),
 z.strictObject({type:z.literal('module.select'),id,enabled:z.boolean()}),
 z.strictObject({type:z.literal('recipes.replace'),recipes:z.array(recipeSchema).max(501)}),
 z.strictObject({type:z.literal('rules.replace'),rules:rulesSchema})
]);
export function editWorkspace(raw:unknown,commands:unknown){
 const base=validateWorkspace(raw),next=structuredClone(base);
 for(const c of z.array(authoringCommandSchema).max(500).parse(commands)){
  if(c.type==='project.title')next.project.title=c.title;
  else if(c.type==='project.platforms')next.project.platforms={mobile:c.mobile};
  else if(c.type==='project.settings')next.project.settings=c.settings;
  else if(c.type==='project.metadata')next.project.metadata=c.metadata;
  else if(c.type==='project.startScene'){
   const all=[next.project.scene,...next.project.maps??[]],start=all.find(m=>m.id===c.sceneId);
   if(!start)throw Error('Unknown scene: '+c.sceneId);
   next.project.scene=start;next.project.maps=all.filter(m=>m.id!==c.sceneId);
  }
  else if(c.type==='scene.edit')next.project=editScene(next.project,c.commands);
  else if(c.type==='recipes.replace')next.recipes=c.recipes;
  else if(c.type==='rules.replace')next.rules=c.rules;
  else{
   const m=catalog.get(c.id);if(!m)throw Error('Unknown module: '+c.id);
   if(c.id==='world3d')throw Error('3D profile not yet available');
   if(!c.enabled&&required.includes(c.id))throw Error('Cannot disable required module: '+c.id);
   next.modules.enabled=next.modules.enabled.filter(x=>x!==c.id);
   next.modules.requested=next.modules.requested.filter(x=>x!==c.id);
   if(c.enabled)(['integrated','partial'].includes(m.availability)?next.modules.enabled:next.modules.requested).push(c.id);
  }
 }
 next.modules.enabled.sort();next.modules.requested.sort();
 const valid=validateWorkspace(next);
 const before=inspectWorkspace(base),after=inspectWorkspace(valid);
 return {workspace:valid,changed:JSON.stringify(base)!==JSON.stringify(valid),before,after,requestedModules:after.modules.filter(m=>m.selection==='requested').map(m=>({id:m.id,dependencies:m.dependencies,availability:m.availability,note:m.note}))};
}
export function authoringCatalogue(){return {version:1,create:z.toJSONSchema(createProjectSchema),workspace:z.toJSONSchema(workspaceSchema),command:z.toJSONSchema(authoringCommandSchema)};}
