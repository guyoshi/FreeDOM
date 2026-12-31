import test from 'node:test';
import assert from 'node:assert/strict';

// The print art is a tiny canvas; node has no DOM, so stub just enough of it.
(globalThis as {document?:unknown}).document={createElement:()=>({width:0,height:0,
  getContext:()=>({beginPath(){},ellipse(){},fill(){},stroke(){},moveTo(){},lineTo(){},
    quadraticCurveTo(){},fillStyle:'',strokeStyle:'',lineWidth:1,lineCap:''})})};
const {createParticles}=await import('../packages/studio/particles.ts');

type Listed={key:string;w:number;h:number;alpha?:number;band:string};
function walk(options:{material:string;farmOnly?:boolean;critters?:Listed[];ovals?:number[]}){
  const particles=createParticles();
  const pen={dot(){},glow(){},ring(){},line(){},poly(){},image(){},text(){},
    oval(){options.ovals?.push(1);}};
  const materials=Array(20*20).fill(options.material);
  for(let i=0;i<60;i++)particles.draw(pen as never,{
    project:{packs:[],settings:{}},map:{tileSize:48,width:20,height:20,materials,packProps:[]},
    actors:[{id:'a',x:2+i*.08,y:5,moving:true}],glows:[],dark:false,weather:'clear',
    surfaceAt:()=>'areia',view:{x:0,y:0,w:20,h:15,scale:1},
    farmOnly:options.farmOnly,critters:options.critters} as never,1/32);
}

test('walking on sand leaves footprints on the Phaser world list',()=>{
  const critters:Listed[]=[];
  // A fresh list per frame, like the game hands over.
  const particles=createParticles();
  const pen={dot(){},glow(){},ring(){},line(){},poly(){},image(){},text(){},oval(){}};
  const materials=Array(20*20).fill('ilha:areia');
  let listed:Listed[]=[];
  for(let i=0;i<60;i++){listed=[];
    particles.draw(pen as never,{project:{packs:[],settings:{}},
      map:{tileSize:48,width:20,height:20,materials,packProps:[]},
      actors:[{id:'a',x:2+i*.08,y:5,moving:true}],glows:[],dark:false,weather:'clear',
      surfaceAt:()=>'areia',view:{x:0,y:0,w:20,h:15,scale:1},critters:listed} as never,1/32);}
  const prints=listed.filter(c=>c.key.startsWith('print:'));
  assert.ok(prints.length>=6,`a trail of prints, got ${prints.length}`);
  assert.ok(prints.every(p=>p.band==='ground'&&(p.alpha??0)>.4&&p.w>=9&&p.h>=13),
    'prints are big and dark enough to read on bright sand');
  void critters;
});

test('footprints survive light quality (farmOnly) instead of returning early',()=>{
  const listed:Listed[]=[];
  walk({material:'ilha:areia',farmOnly:true,critters:listed});
  assert.ok(listed.some(c=>c.key.startsWith('print:')),'prints listed in light quality');
});

test('without the Phaser world list the pen draws the prints (title, fallback)',()=>{
  const ovals:number[]=[];
  walk({material:'ilha:areia',ovals});
  assert.ok(ovals.length>=12,`toe and heel ovals drawn, got ${ovals.length}`);
});

test('grass leaves no footprints',()=>{
  const listed:Listed[]=[],ovals:number[]=[];
  walk({material:'ilha:grama',critters:listed,ovals});
  assert.equal(listed.filter(c=>c.key.startsWith('print:')).length,0);
});

test('a pegada nasce onde o pé estava, nunca adiante do NPC',()=>{
  const listed:(Listed&{x:number;y:number})[]=[];
  const particles=createParticles();
  const pen={dot(){},glow(){},ring(){},line(){},poly(){},image(){},text(){},oval(){}};
  const materials=Array(20*20).fill('ilha:areia');
  // Walking straight down the sand: no print may sit below the feet.
  for(let i=0;i<60;i++){listed.length=0;
    particles.draw(pen as never,{project:{packs:[],settings:{}},
      map:{tileSize:48,width:20,height:20,materials,packProps:[]},
      actors:[{id:'a',x:5,y:2+i*.08,moving:true}],glows:[],dark:false,weather:'clear',
      surfaceAt:()=>'areia',view:{x:0,y:0,w:20,h:15,scale:1},critters:listed} as never,1/32);
    const feet=(2+i*.08+.62)*48;
    for(const p of listed.filter(c=>c.key.startsWith('print:')))
      assert.ok(p.y<=feet+2,`pegada em ${p.y} adiante dos pés em ${feet}`);
  }
  assert.ok(listed.some(c=>c.key.startsWith('print:')),'a trilha continua existindo');
});
