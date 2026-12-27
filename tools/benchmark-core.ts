import {benchmarkProject} from '../packages/core/benchmark-map.ts';
import {validateProject} from '../packages/core/model.ts';
import {sceneOccluders,shadowWedges} from '../packages/core/lighting.ts';
import {effectLimits} from '../packages/core/effects.ts';
import {performance} from 'node:perf_hooks';
const output=[];
for(const size of [256,512,1000]){
 const start=performance.now(),p=benchmarkProject(size);validateProject(p);const grid=sceneOccluders(p.scene),setupMs=performance.now()-start;
 const times:number[]=[];let wedges=0;
 for(let i=0;i<60;i++){
  const t=performance.now();
  for(let l=0;l<effectLimits.lights;l++){
   const x=(10+l*7+i*.15)*32,y=(10+l*3)*32;
   wedges+=shadowWedges(grid,{x,y},256,effectLimits.shadowRays).length;
  }
  times.push(performance.now()-t);
 }
 const sorted=times.sort((a,b)=>a-b);
 output.push({size,tiles:size*size,occluders:grid.count,setupMs,lights:effectLimits.lights,rays:effectLimits.shadowRays,meanMs:times.reduce((a,b)=>a+b,0)/times.length,p95Ms:sorted[Math.ceil(times.length*.95)-1],wedges});
}
console.log(JSON.stringify({platform:process.platform,node:process.version,results:output},null,2));
