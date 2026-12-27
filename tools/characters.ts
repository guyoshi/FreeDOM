// Usage: node tools/characters.ts project.json commands.json [--write]   (dry run without --write)
// In character.sheet / character.atlas / character.normal, "file": "hero.png" (relative to the commands file) replaces image, width and height.
import {readFileSync,writeFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {editCharacters} from '../packages/core/character-editor.ts';
import {validateProject} from '../packages/core/model.ts';
try{
  const [path,commandsPath,flag]=process.argv.slice(2);
  if(!path||!commandsPath)throw Error('Usage: characters project.json commands.json [--write]');
  const project:unknown=JSON.parse(readFileSync(path,'utf8'));validateProject(project);
  const commands=JSON.parse(readFileSync(commandsPath,'utf8')) as Record<string,unknown>[];
  for(const c of commands)if(typeof c.file==='string'){
    const bytes=readFileSync(resolve(dirname(commandsPath),c.file));
    if(bytes.toString('ascii',1,4)!=='PNG')throw Error('"file" precisa ser um PNG.');
    Object.assign(c,{image:'data:image/png;base64,'+bytes.toString('base64'),width:bytes.readUInt32BE(16),height:bytes.readUInt32BE(20)});
    delete c.file;
  }
  const next=editCharacters(project,commands);
  if(flag==='--write')writeFileSync(path,JSON.stringify(next,null,2)+'\n');
  console.log(JSON.stringify({ok:true,written:flag==='--write',characters:(next.characters??[]).map(c=>c.id)}));
}catch(e){console.error(JSON.stringify({ok:false,error:String(e)}));process.exitCode=1;}
