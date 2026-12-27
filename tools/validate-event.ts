import {readFileSync} from 'node:fs';
import {validateRecipe} from '../packages/core/events.ts';
import {validateProject} from '../packages/core/model.ts';
try{
 const path=process.argv[2];if(!path)throw Error('Provide event JSON path');
 const data:unknown=JSON.parse(readFileSync(path,'utf8'));
 const project:unknown=JSON.parse(readFileSync(process.argv[3]??'examples/island/project.json','utf8'));
 validateProject(project);const library=process.argv[4]?JSON.parse(readFileSync(process.argv[4],'utf8')):[];
 validateRecipe(data,project.scene.entities.map(e=>e.id),library);
 console.log(JSON.stringify({ok:true,id:data.id,steps:data.steps.length}));
}catch(e){console.error(JSON.stringify({ok:false,error:String(e)}));process.exitCode=1;}
