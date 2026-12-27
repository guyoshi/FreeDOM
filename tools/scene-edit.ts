// Usage: node tools/scene-edit.ts project.json commands.json [--write]   (dry run without --write)
import {readFileSync,writeFileSync} from 'node:fs';
import {editScene} from '../packages/core/scene-editor.ts';
import {validateProject} from '../packages/core/model.ts';
try{
  const [path,commandsPath,flag]=process.argv.slice(2);
  if(!path||!commandsPath)throw Error('Usage: scene-edit project.json commands.json [--write]');
  const project:unknown=JSON.parse(readFileSync(path,'utf8'));validateProject(project);
  const next=editScene(project,JSON.parse(readFileSync(commandsPath,'utf8')));
  const changed=Object.keys(next.scene).filter(k=>JSON.stringify(next.scene[k as keyof typeof next.scene])!==JSON.stringify(project.scene[k as keyof typeof project.scene]));
  if(flag==='--write')writeFileSync(path,JSON.stringify(next,null,2)+'\n');
  console.log(JSON.stringify({ok:true,written:flag==='--write',changed}));
}catch(e){console.error(JSON.stringify({ok:false,error:String(e)}));process.exitCode=1;}
