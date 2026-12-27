import {readFileSync,writeFileSync} from 'node:fs';
import {authoringCatalogue,createWorkspace,editWorkspace,importProject,inspectWorkspace,validateWorkspace} from '../packages/core/authoring.ts';
const load=(path:string)=>JSON.parse(readFileSync(path,'utf8'));
try{
 const [op,...argv]=process.argv.slice(2);
 const outputIndex=argv.indexOf('--output');
 const output=outputIndex>=0?argv[outputIndex+1]:undefined;
 if(outputIndex>=0&&!output)throw Error('Missing output path');
 const args=outputIndex>=0?argv.slice(0,outputIndex):argv;
 let data:unknown;
 switch(op){
  case 'catalogue':data=authoringCatalogue();break;
  case 'create':data=createWorkspace(load(args[0]));break;
  case 'import':data=importProject(load(args[0]));break;
  case 'inspect':data=inspectWorkspace(load(args[0]));break;
  case 'apply':{const result=editWorkspace(load(args[0]),load(args[1]));data=output?result.workspace:result;break;}
  case 'export-project':data=validateWorkspace(load(args[0])).project;break;
  default:throw Error('Use catalogue, create, import, inspect, apply, export-project');
 }
 const json=JSON.stringify(data,null,2)+'\n';
 if(output){writeFileSync(output,json,{flag:'wx'});console.log(JSON.stringify({ok:true,output}));}else process.stdout.write(json);
}catch(e){console.error(JSON.stringify({ok:false,error:String(e)}));process.exitCode=1;}
