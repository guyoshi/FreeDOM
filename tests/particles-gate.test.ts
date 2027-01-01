import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

// The wildlife sheet is only checked for completeness in node: no DOM needed beyond a canvas stub.
(globalThis as {document?:unknown}).document={createElement:()=>({width:0,height:0,
  getContext:()=>({beginPath(){},ellipse(){},fill(){},stroke(){},moveTo(){},lineTo(){},
    quadraticCurveTo(){},fillStyle:'',strokeStyle:'',lineWidth:1,lineCap:''})})};
const {createParticles}=await import('../packages/studio/particles.ts');

type Listed={key:string;w:number;h:number;alpha?:number;band:string};
const sand=()=>Array(20*20).fill('ilha:areia');
const pen={dot(){},glow(){},ring(){},line(){},poly(){},image(){},text(){},oval(){}};

/** Sand, a walker crossing it, the world list the game hands over each frame. */
function walk(enabled:boolean,listed:Listed[]){
  const particles=createParticles(enabled);
  for(let i=0;i<60;i++){listed.length=0;
    particles.draw(pen as never,{project:{packs:[],settings:{}},
      map:{tileSize:48,width:20,height:20,materials:sand(),packProps:[]},
      actors:[{id:'a',x:2+i*.08,y:5,moving:true}],glows:[],dark:false,weather:'clear',
      surfaceAt:()=>'areia',view:{x:0,y:0,w:20,h:15,scale:1},critters:listed} as never,1/32);}
}

test('sem partículas a cena não desenha pegadas nem a camada ambiente',()=>{
  const listed:Listed[]=[];
  walk(false,listed);
  assert.equal(listed.length,0,'nada de pegada na lista do mundo');
});

test('com partículas a mesma cena desenha as pegadas',()=>{
  const listed:Listed[]=[];
  walk(true,listed);
  assert.ok(listed.some(c=>c.key.startsWith('print:')),'a trilha continua existindo');
});

test('sem partículas os bichos do cenário continuam aparecendo',()=>{
  const listed:Listed[]=[];
  const particles=createParticles(false);
  const strip={complete:true,naturalWidth:64,height:32};
  const project={packs:[],settings:{wildlife:[
    {id:'sapo',behavior:'hop',sheet:'p:sheet',density:.2,size:.5,ground:'sand',when:'any',rain:true,
      move:[0],rest:[0],fps:8,perHome:1}]}};
  for(let i=0;i<10;i++)particles.draw(pen as never,{project,
    map:{tileSize:48,width:20,height:20,materials:sand(),packProps:[]},
    actors:[],glows:[],dark:false,weather:'clear',sheet:()=>strip,
    surfaceAt:()=>'areia',view:{x:0,y:0,w:20,h:15,scale:1},critters:listed} as never,1/32);
  assert.ok(listed.some(c=>c.key.startsWith('sapo:')),'o sapo continua no cenário');
});

test('a trava de partículas vem depois dos bichos e antes do clima',()=>{
  const src=readFileSync('packages/studio/particles.ts','utf8');
  assert.match(src,/export function createParticles\(enabled=true\)/);
  const wild=src.indexOf('wild.list('),farm=src.indexOf('for(const animal of s.farmAnimals');
  const gate=src.indexOf('if(!enabled)return;',farm);
  assert.ok(wild>0&&farm>0&&gate>0,'marcas esperadas no particles.ts');
  assert.ok(wild<gate&&farm<gate,'bichos vêm antes da trava');
  for(const line of ['thud(x:number,y:number,side:number,delay:number){if(!enabled)return;',
    "burst(id:string,kind:'stars'|'hearts'){if(!enabled)return;",
    'confetti(id:string,color:string,count:number){if(!enabled)return;'])
    assert.ok(src.includes(line),'partícula pura não nasce com o módulo desligado: '+line);
});

test('o runtime vivo e a tela de título leem a fiação de partículas',()=>{
  const view=readFileSync('packages/studio/sim-view.ts','utf8');
  assert.match(view,/createParticles\(wiring\.particles\)/,'o jogo passa a fiação para as partículas');
  assert.match(view,/modules:doc\.modules/,'o título recebe a escolha de módulos do projeto');
  const title=readFileSync('packages/studio/title-screen.ts','utf8');
  assert.match(title,/runtimeWiring\(host\.modules\)/,'o título tira a fiação do projeto');
  assert.match(title,/createParticles\(fx\)/,'o título obedece às partículas');
  assert.match(title,/if\(fx&&rain>\.02&&!still\)/,'sem partículas o título não desenha chuva');
  assert.match(title,/if\(fx&&sky\.fireflies>\.02\)/,'sem partículas o título não desenha vaga-lumes');
});
