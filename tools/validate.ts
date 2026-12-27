import { readFileSync } from 'node:fs';
import { validateProject } from '../packages/core/model.ts';
try { const data:unknown=JSON.parse(readFileSync(process.argv[2]??'examples/island/project.json','utf8')); validateProject(data); console.log(JSON.stringify({ok:true,id:data.id,sceneId:data.scene.id})); }
catch(e){console.error(JSON.stringify({ok:false,error:String(e)}));process.exitCode=1;}
