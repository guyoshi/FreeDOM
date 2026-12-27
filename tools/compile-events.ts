import {readFileSync} from 'node:fs';
import {compileEventPackage,cameraTemplates} from '../packages/core/event-templates.ts';
import {validateProject} from '../packages/core/model.ts';
try{
 const [path,projectPath='examples/island/project.json',locale='pt-BR']=process.argv.slice(2);
 if(!path)throw Error('Provide event package JSON path');
 const p:unknown=JSON.parse(readFileSync(projectPath,'utf8'));validateProject(p);
 const input=JSON.parse(readFileSync(path,'utf8'));
 console.log(JSON.stringify(compileEventPackage({...input,templates:[...cameraTemplates,...input.templates]},p.scene.entities.map(e=>e.id),locale),null,2));
}catch(e){console.error(String(e));process.exitCode=1;}
