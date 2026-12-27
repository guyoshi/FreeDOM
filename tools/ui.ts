// Usage: node tools/ui.ts project.json commands.json [--write]   (dry run without --write)
import {readFileSync,writeFileSync} from 'node:fs';
import {editUi,uiOf} from '../packages/core/ui.ts';
import {validateProject} from '../packages/core/model.ts';
try{
  const [path,commandsPath,flag]=process.argv.slice(2);
  if(!path||!commandsPath)throw Error('Usage: ui project.json commands.json [--write]');
  const project:unknown=JSON.parse(readFileSync(path,'utf8'));validateProject(project);
  const ui=editUi(uiOf(project),JSON.parse(readFileSync(commandsPath,'utf8')));
  if(flag==='--write')writeFileSync(path,JSON.stringify({...project,ui},null,2)+'\n');
  console.log(JSON.stringify({ok:true,written:flag==='--write',screens:ui.screens.map(s=>s.id)}));
}catch(e){console.error(JSON.stringify({ok:false,error:String(e)}));process.exitCode=1;}
