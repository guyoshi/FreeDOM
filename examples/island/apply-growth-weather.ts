/** Migrate an existing island without reinstalling its content or artwork. */
import {readFileSync,writeFileSync,copyFileSync,renameSync} from 'node:fs';
import {resolve} from 'node:path';
import {validateWorkspace} from '../../packages/core/authoring.ts';

const args=process.argv.slice(2);
const file=args.find(a=>!a.startsWith('--'));
if(!file)throw Error('Usage: node examples/island/apply-growth-weather.ts <workspace.json> [--write]');
const path=resolve(file);
const source=readFileSync(path,'utf8');
const workspace=JSON.parse(source);
validateWorkspace(workspace);
let trees=0,crops=0,changed=0;
for(const item of workspace.project.economy?.items??[]){
  for(const stage of item.placement?.stages??[]){
    if(stage.advanceOn!=='regar')continue;
    const before=JSON.stringify(stage);
    if(stage.objectType==='cultivo-jovem'){
      stage.autoAdvance=true;
      delete stage.advanceOnWeather;
      trees++;
    }else{
      stage.advanceOnWeather=['rain','storm'];
      if(stage.objectType==='cultivo-semente')trees++;else crops++;
    }
    if(before!==JSON.stringify(stage))changed++;
  }
}
validateWorkspace(workspace);
if(changed&&args.includes('--write')){
  const backup=path+'.growth-weather-'+Date.now()+'.bak';
  const temp=backup+'.tmp';
  copyFileSync(path,backup);
  writeFileSync(temp,JSON.stringify(workspace,null,2)+'\n','utf8');
  renameSync(temp,path);
  console.log('Backup: '+backup);
}
console.log(JSON.stringify({trees,crops,changed,written:changed>0&&args.includes('--write')}));
