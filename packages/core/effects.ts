/** Portable presentation contracts. No Phaser, DOM, or file access here. */
import * as z from 'zod';
const id=z.string().regex(/^[a-z][a-z0-9_-]*$/).max(100);
const color=z.string().regex(/^#[0-9a-fA-F]{6}$/);
const unit=z.number().min(0).max(1);
export const buses=['music','ambience','sfx','voice'] as const;
export type AudioBus=typeof buses[number];
export const effectSchemas={
  'audio.play':z.strictObject({action:z.literal('audio.play'),cueId:id,soundId:id,bus:z.enum(buses),volume:unit,loop:z.boolean()}),
  'audio.stop':z.strictObject({action:z.literal('audio.stop'),soundId:id}),
  'audio.mix':z.strictObject({action:z.literal('audio.mix'),bus:z.enum(['master',...buses]),volume:unit}),
  'lighting.point':z.strictObject({action:z.literal('lighting.point'),lightId:id,x:z.number().min(-100000).max(100000),y:z.number().min(-100000).max(100000),radius:z.number().min(1).max(2048),color,intensity:z.number().min(0).max(3)}),
  'lighting.remove':z.strictObject({action:z.literal('lighting.remove'),lightId:id}),
  'weather.set':z.strictObject({action:z.literal('weather.set'),weather:z.enum(['none','rain','snow','dust']),intensity:unit}),
  'filter.set':z.strictObject({action:z.literal('filter.set'),filter:z.enum(['none','vignette','grayscale','sepia','pixelate','blur']),strength:unit}),
  'fx.clear':z.strictObject({action:z.literal('fx.clear')})
} as const;
export type EffectStep=z.infer<(typeof effectSchemas)[keyof typeof effectSchemas]>;
export const effectDescriptions:Record<keyof typeof effectSchemas,string>={
 'audio.play':'Play a preloaded cue by stable ID; replace the same sound slot, optionally loop.',
 'audio.stop':'Stop and release a named sound slot.',
 'audio.mix':'Adjust the master or individual audio bus volume (0–1).',
 'lighting.point':'Create or update a named dynamic light at world pixel coordinates.',
 'lighting.remove':'Remove a named dynamic light.',
 'weather.set':'Set bounded screen-space weather particles; none stops weather.',
 'filter.set':'Set one managed camera shader filter; none removes it.',
 'fx.clear':'Clear managed audio, lights, weather and filters, restore ambient and mix defaults.'
};
export const effectLimits=Object.freeze({sounds:24,lights:8,weatherParticles:180,filters:1});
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
 {id:'fx-snow',steps:[{action:'fx.clear'},{action:'weather.set',weather:'snow',intensity:.55}]},
 {id:'fx-memory',steps:[{action:'fx.clear'},{action:'filter.set',filter:'sepia',strength:.75}]}
 ] as const;
}

/** Only project-relative audio sources; no remote URLs or traversal. */
export const audioManifestSchema=z.strictObject({schemaVersion:z.literal(1),cues:z.array(z.strictObject({
 id,sources:z.array(z.string().max(512).regex(/^assets\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_.-]+\.(?:ogg|mp3|wav|m4a|aac|webm)$/i)).min(1).max(4)
})).max(500).refine(cues=>new Set(cues.map(c=>c.id)).size===cues.length,'Duplicate audio cue ID')});
export type AudioManifest=z.infer<typeof audioManifestSchema>;
