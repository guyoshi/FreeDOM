import type {Project} from './model.ts';
export function benchmarkProject(size=512):Project{
 if(!Number.isInteger(size)||size<16||size>1000)throw Error('Benchmark size 16–1000');
 const tiles=Array.from({length:size*size},(_,i)=>(i%size)%13===8&&Math.floor(i/size)%11<4?'tree':(i%size)%29===2?'water':'grass');
 const entities=[{id:'resident-a',name:'Morador',x:3,y:3}];
 tiles[3*size+3]='grass';
 return {schemaVersion:1,id:'benchmark-map',title:'Mapa sintético de desempenho',scene:{id:'main',width:size,height:size,tileSize:32,tiles,blocked:[],entities}};
}
