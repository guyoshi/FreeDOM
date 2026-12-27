// Usage: node tools/simulate.ts [ticks] [project.json] [rules.json]
import {readFileSync} from 'node:fs';
import {Simulation} from '../packages/core/simulation.ts';
try{
  const [ticks='100',project='examples/island/project.json',rules='examples/island/rules.json']=process.argv.slice(2);
  const count=Number(ticks);if(!Number.isInteger(count)||count<0||count>100000)throw Error('ticks must be 0..100000');
  const read=(p:string):unknown=>JSON.parse(readFileSync(p,'utf8'));
  const sim=new Simulation(read(project),read(rules));
  for(let i=0;i<count;i++)sim.tick();
  console.log(JSON.stringify({ok:true,...sim.state()}));
}catch(e){console.error(JSON.stringify({ok:false,error:String(e)}));process.exitCode=1;}
