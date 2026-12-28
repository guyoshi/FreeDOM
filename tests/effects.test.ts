import {test} from 'node:test';
import assert from 'node:assert/strict';
import {effectPresets,effectSchemas,parseEffect,defaultMix,mixedVolume,audioManifestSchema} from '../packages/core/effects.ts';
import {builtinEffects} from '../packages/core/builtin-effects.ts';
import {EventRunner,validateRecipe,actionCatalogue} from '../packages/core/events.ts';
import {previewPort} from '../packages/studio/preview-port.ts';
const port=previewPort({showDialogue:async()=>{},chooseDialogue:async()=>''},()=>{});
test('all FX presets are ordinary valid recipes; all effect actions share the event registry',()=>{
 for(const p of effectPresets())validateRecipe(p);
 for(const id of Object.keys(effectSchemas))assert.ok(actionCatalogue().some(a=>a.id===id));
});
test('effect schema rejects unknown colors, intensity, radius, IDs, filter and extra data',()=>{
 for(const e of [
 {action:'filter.set',filter:'glsl',strength:.4},
 {action:'weather.set',weather:'rain',intensity:2},
 {action:'audio.play',cueId:'../asset',soundId:'sound',bus:'sfx',volume:.5,loop:false},
 {action:'lighting.point',lightId:'torch',x:0,y:0,radius:2049,color:'#ffaa00',intensity:1},
 {action:'fx.clear',custom:'code'}
 ])assert.throws(()=>parseEffect(e));
});
test('audio mix multiplies bus and master; cue manifest validates local assets',()=>{
 const mix=defaultMix();mix.master=.5;mix.music=.5;assert.equal(mixedVolume(mix,'music',.8),.2);
 const manifest={schemaVersion:1,cues:[{id:'rain',sources:['assets/audio/rain.ogg','assets/audio/rain.mp3']}]};
 assert.ok(audioManifestSchema.safeParse(manifest).success);
 assert.equal(audioManifestSchema.safeParse({...manifest,cues:[...manifest.cues,...manifest.cues]}).success,false);
 for(const source of ['https://example.com/a.mp3','assets/../a.mp3','assets/a.exe'])assert.equal(audioManifestSchema.safeParse({schemaVersion:1,cues:[{id:'a',sources:[source]}]}).success,false);
});
test('effect recipe delegates in order, and missing capability is rejected before earlier steps',async()=>{
 const applied:string[]=[];const recipe={id:'fx',steps:[{action:'weather.set',weather:'rain',intensity:.5},{action:'fx.clear'}]};
 await new EventRunner().run(recipe,{...port,applyEffect:async(e)=>{applied.push(e.action);}});
 assert.deepEqual(applied,['weather.set','fx.clear']);
 const invalid={...port,applyEffect:undefined};await assert.rejects(new EventRunner().run(recipe,invalid),/Unsupported action/);
});
test('fixed effects run by ID on any target; default target is whoever triggered the event',async()=>{
 const hits:string[]=[];const spy={...port,applyEffect:async(e:any)=>{if(e.action==='material.set')hits.push(e.material+':'+e.targetId);},burstParticles:async(id:string)=>{hits.push('burst:'+id);},shakeCamera:async()=>{},wait:async()=>{}};
 const call=(targetId?:string)=>({id:'e',steps:[{action:'effect.run',effectId:'fx-colheita',...(targetId?{targetId}:{})}]});
 await new EventRunner().run(call('ana'),spy,['ana','bia']);
 assert.deepEqual(hits,['glow:ana','burst:ana','none:ana']);
 hits.length=0;await new EventRunner().run(call(),spy,['ana','bia'],[],{owner:'bia'});
 assert.deepEqual(hits,['glow:bia','burst:bia','none:bia']);
 await assert.rejects(new EventRunner().run(call(),spy,['ana']),/alvo/);
 for(const e of builtinEffects)validateRecipe({id:'e',steps:[{action:'effect.run',effectId:e.id}]},['ana']);
});
