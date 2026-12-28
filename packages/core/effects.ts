/** Portable presentation contracts. No Phaser, DOM, or file access here. */
import * as z from 'zod';
const id=z.string().regex(/^[a-z][a-z0-9_-]*$/).max(100);
const color=z.string().regex(/^#[0-9a-fA-F]{6}$/);
const unit=z.number().min(0).max(1);
export const buses=['music','ambience','sfx','voice'] as const;
export type AudioBus=typeof buses[number];
export const shaderKinds=['none','vignette','grayscale','sepia','pixelate','blur','bloom','barrel','bokeh','water','heat','wind','fog','crt','dissolve'] as const;
export const materialKinds=['none','glow','grayscale','sepia','blur','pixelate','water','wind','dissolve'] as const;
export type MaterialKind=typeof materialKinds[number];
export const materialMasks=['full','top','bottom','left','right'] as const;
export type MaterialMask=typeof materialMasks[number];
/** Area of the map (world pixels) that a camera filter is limited to. */
export const maskSchema=z.strictObject({shape:z.enum(['rect','circle']),x:z.number().min(-100000).max(100000),y:z.number().min(-100000).max(100000),width:z.number().min(1).max(100000),height:z.number().min(1).max(100000),invert:z.boolean().optional()});
export type EffectMask=z.infer<typeof maskSchema>;
export const effectSchemas={
  'daynight.set':z.strictObject({action:z.literal('daynight.set'),enabled:z.boolean(),dayLengthMs:z.number().int().min(1000).max(86400000),startHour:z.number().min(0).max(24),sync:z.boolean().optional()}),
  'lighting.follow':z.strictObject({action:z.literal('lighting.follow'),lightId:id,entityId:id,offsetX:z.number().min(-2048).max(2048),offsetY:z.number().min(-2048).max(2048),radius:z.number().min(1).max(2048),color,intensity:z.number().min(0).max(3)}),
  'lighting.shadows':z.strictObject({action:z.literal('lighting.shadows'),enabled:z.boolean(),opacity:unit}),
  'scene.transition':z.strictObject({action:z.literal('scene.transition'),sceneId:id,durationMs:z.number().int().min(100).max(10000),style:z.enum(['crossfade','fade'])}),
  'audio.crossfade':z.strictObject({action:z.literal('audio.crossfade'),cueId:id,soundId:id,bus:z.enum(['music','ambience']),volume:unit,durationMs:z.number().int().min(100).max(30000)}),
  'audio.play':z.strictObject({action:z.literal('audio.play'),cueId:id,soundId:id,bus:z.enum(buses),volume:unit,loop:z.boolean()}),
  'audio.stop':z.strictObject({action:z.literal('audio.stop'),soundId:id}),
  'audio.mix':z.strictObject({action:z.literal('audio.mix'),bus:z.enum(['master',...buses]),volume:unit}),
  'lighting.point':z.strictObject({action:z.literal('lighting.point'),lightId:id,x:z.number().min(-100000).max(100000),y:z.number().min(-100000).max(100000),radius:z.number().min(1).max(2048),color,intensity:z.number().min(0).max(3)}),
  'lighting.remove':z.strictObject({action:z.literal('lighting.remove'),lightId:id}),
  'weather.set':z.strictObject({action:z.literal('weather.set'),weather:z.enum(['none','rain','snow','dust']),intensity:unit}),
  'weather.lightning':z.strictObject({action:z.literal('weather.lightning'),minSeconds:z.number().min(2).max(600),maxSeconds:z.number().min(2).max(600)}),
  'filter.set':z.strictObject({action:z.literal('filter.set'),filter:z.enum(shaderKinds),strength:unit,mask:maskSchema.optional()}),
  'material.set':z.strictObject({action:z.literal('material.set'),targetId:id,material:z.enum(materialKinds),strength:unit,mask:z.enum(materialMasks).optional()}),
  'fx.clear':z.strictObject({action:z.literal('fx.clear')})
} as const;
export type EffectStep=z.infer<(typeof effectSchemas)[keyof typeof effectSchemas]>;
export const effectDescriptions:Record<keyof typeof effectSchemas,string>={
 'daynight.set':'Start or pause a day/night cycle; duration of a full day in ms. sync follows game time and is saved with the game.',
 'lighting.follow':'Create a named light attached to an entity with pixel offsets.',
 'lighting.shadows':'Enable grid-obstacle cast shadows with bounded opacity.',
 'scene.transition':'Transition to a registered runtime scene. Must be the final direct action of a recipe.',
 'audio.crossfade':'Crossfade a persistent music or ambience slot to a preloaded cue.',
 'audio.play':'Play a preloaded cue by stable ID; replace the same sound slot, optionally loop.',
 'audio.stop':'Stop and release a named sound slot.',
 'audio.mix':'Adjust the master or individual audio bus volume (0–1).',
 'lighting.point':'Create or update a named dynamic light at world pixel coordinates.',
 'lighting.remove':'Remove a named dynamic light.',
 'weather.set':'Set bounded screen-space weather particles; none stops weather.',
 'weather.lightning':'Lightning flashes with thunder at random intervals between minSeconds and maxSeconds, until fx.clear or weather none.',
 'filter.set':'Set one managed camera shader filter, optionally limited to a masked map area; none removes it.',
 'material.set':'Set or remove a shader on one entity or object, optionally masked to half of it.',
 'fx.clear':'Clear managed audio, lights, weather and filters, restore ambient and mix defaults.'
};
export const effectLimits=Object.freeze({sounds:24,lights:8,weatherParticles:180,filters:1,shadowRays:192,shadowHz:20});
export const defaultMix=()=>({master:1,music:.7,ambience:.7,sfx:1,voice:1});
export type AudioMix=ReturnType<typeof defaultMix>;
export function mixedVolume(mix:AudioMix,bus:AudioBus,volume:number){return mix.master*mix[bus]*volume;}
export function parseEffect(value:unknown):EffectStep{
 if(!value||typeof value!=='object'||!('action'in value)||typeof value.action!=='string'||!Object.hasOwn(effectSchemas,value.action))throw Error('Unknown effect action');
 return effectSchemas[value.action as keyof typeof effectSchemas].parse(value);
}
/** Presets are ordinary recipes, not hidden runtime behaviours. */
export function effectPresets(){
 return [
 {id:'fx-clear',steps:[{action:'fx.clear'}]},
 {id:'fx-night',steps:[{action:'fx.clear'},{action:'lighting.ambient',color:'#455477'},{action:'lighting.point',lightId:'lantern',x:320,y:220,radius:180,color:'#ffd28b',intensity:1.6},{action:'filter.set',filter:'vignette',strength:.45}]},
 {id:'fx-rain',steps:[{action:'fx.clear'},{action:'lighting.ambient',color:'#a5b8ca'},{action:'weather.set',weather:'rain',intensity:.65},{action:'filter.set',filter:'vignette',strength:.25}]},
 {id:'fx-tempestade',steps:[{action:'fx.clear'},{action:'lighting.ambient',color:'#5a6a86'},{action:'weather.set',weather:'rain',intensity:.9},{action:'filter.set',filter:'vignette',strength:.4},{action:'weather.lightning',minSeconds:18,maxSeconds:40}]},
 {id:'fx-snow',steps:[{action:'fx.clear'},{action:'weather.set',weather:'snow',intensity:.55}]},
 {id:'fx-memory',steps:[{action:'fx.clear'},{action:'filter.set',filter:'sepia',strength:.75}]},
 {id:'fx-cycle',steps:[{action:'fx.clear'},{action:'daynight.set',enabled:true,dayLengthMs:120000,startHour:17}]},
 {id:'fx-water',steps:[{action:'fx.clear'},{action:'filter.set',filter:'water',strength:.45}]},
 {id:'fx-fog',steps:[{action:'fx.clear'},{action:'filter.set',filter:'fog',strength:.55}]}
 ] as const;
}

/** Only project-relative audio sources; no remote URLs or traversal. */
export const audioManifestSchema=z.strictObject({schemaVersion:z.literal(1),cues:z.array(z.strictObject({
 id,sources:z.array(z.string().max(512).regex(/^assets\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_.-]+\.(?:ogg|mp3|wav|m4a|aac|webm)$/i)).min(1).max(4)
})).max(500).refine(cues=>new Set(cues.map(c=>c.id)).size===cues.length,'Duplicate audio cue ID')});
export type AudioManifest=z.infer<typeof audioManifestSchema>;

/** Portable diffuse/normal pairing manifest. Exact dimensions checked at attach time. */
const imagePath=z.string().regex(/^assets\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_.-]+\.(?:png|webp)$/i).max(512);
export const normalManifestSchema=z.strictObject({schemaVersion:z.literal(1),textures:z.array(z.strictObject({id:z.string().regex(/^[a-z][a-z0-9_-]*$/),diffuse:imagePath,normal:imagePath})).max(500).refine(a=>new Set(a.map(t=>t.id)).size===a.length,'Duplicate texture ID')});
