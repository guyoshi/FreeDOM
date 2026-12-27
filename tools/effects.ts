import {readFileSync} from 'node:fs';
import {actionCatalogue,validateRecipe} from '../packages/core/events.ts';
import {audioManifestSchema,normalManifestSchema,effectLimits,effectPresets,effectSchemas} from '../packages/core/effects.ts';
try{
 const [command='catalogue',arg]=process.argv.slice(2);
 let result:unknown;
 if(command==='catalogue'){
  const ids=new Set([...Object.keys(effectSchemas),'lighting.ambient','camera.shake','camera.flash','transition.fade','particles.burst','wait']);
  result={limits:effectLimits,actions:actionCatalogue().filter(a=>ids.has(a.id)),presets:effectPresets()};
 }else if(command==='preset'){
  const preset=effectPresets().find(p=>p.id===arg);if(!preset)throw Error('Unknown preset: '+arg);validateRecipe(preset);result=[preset];
 }else if(command==='manifest'){
  if(!arg)throw Error('Provide audio manifest file');result=audioManifestSchema.parse(JSON.parse(readFileSync(arg,'utf8')));
 }else if(command==='normal-manifest'){if(!arg)throw Error('Provide normal manifest file');result=normalManifestSchema.parse(JSON.parse(readFileSync(arg,'utf8')));
 }else throw Error('Use catalogue, preset <id>, manifest <file> or normal-manifest <file>');
 console.log(JSON.stringify(result,null,2));
}catch(error){console.error(String(error));process.exitCode=1;}
