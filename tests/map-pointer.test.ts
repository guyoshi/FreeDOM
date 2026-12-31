import test from 'node:test';
import assert from 'node:assert/strict';
import {pressStart,pressMove,pressEnd,namedThing,PRESS_SLOP,NAME_DELAY_MS} from '../packages/runtime-phaser/map-pointer.ts';
import {createMapCamera,lookAt,panNow,mapBox} from '../packages/runtime-phaser/map-camera.ts';

const down=(button:number,busy=false,x=100,y=100)=>pressStart({id:1,button,x,y,busy});

test('the middle button drags the map even while something else owns a click',()=>{
  const mid=down(1,true)!;assert.ok(mid);
  const step=pressMove(mid,130,140)!;assert.deepEqual([step.dx,step.dy,step.began],[30,40,true]);
  assert.equal(pressEnd(mid),'pan');
});

test('the left button drags only when the map is free; a busy map keeps its click',()=>{
  assert.ok(down(0,false));
  assert.equal(down(0,true),undefined,'ordem, construção ou item na mão ficam com o clique');
  assert.equal(down(2,false),undefined,'botão direito não é nosso');
});

test('a shaky hand is still a click: only a real move drags the view',()=>{
  const p=down(0)!;
  assert.equal(pressMove(p,100+PRESS_SLOP-1,100),undefined);
  assert.equal(pressEnd(p),'click');
  const q=down(0)!;
  const first=pressMove(q,100+PRESS_SLOP+2,100)!;
  assert.equal(first.began,true);assert.equal(first.dx,PRESS_SLOP+2);
  const second=pressMove(q,140,100)!;
  assert.deepEqual([second.dx,second.began],[40-PRESS_SLOP-2,false],'depois do primeiro passo, só o que andou');
  assert.equal(pressEnd(q),'pan');
});

test('a drag that ends where it started is still a drag, never a click',()=>{
  const p=down(0)!;pressMove(p,160,100);pressMove(p,100,100);
  assert.equal(pressEnd(p),'pan');
});

test('the name comes at once for the picked thing and after the wait for the pointed one',()=>{
  const tree={id:'tree-1',name:'Pinheiro'},other={id:'tree-2',name:'Coqueiro'};
  assert.equal(namedThing(0,{picked:tree,pointed:other,since:0}),tree,'o escolhido primeiro');
  assert.equal(namedThing(NAME_DELAY_MS-1,{pointed:tree,since:0}),undefined,'ainda não descansou');
  assert.equal(namedThing(NAME_DELAY_MS,{pointed:tree,since:0}),tree);
  assert.equal(namedThing(NAME_DELAY_MS,{pointed:other,since:NAME_DELAY_MS}),undefined,'mudou de coisa: espera de novo');
});

test('dragging the map stops at its edges, like every other pan',()=>{
  const map={width:40,height:30},view={w:1280,h:720},cam=createMapCamera();
  lookAt(cam,view,map,20,15,true);
  const covers=()=>{const b=mapBox(cam,view,map);return b.left<=1e-6&&b.top<=1e-6&&b.left+b.width>=view.w-1e-6&&b.top+b.height>=view.h-1e-6;};
  panNow(cam,view,map,-99999,-99999);assert.ok(covers());
  panNow(cam,view,map,99999,99999);assert.ok(covers());
  const before={x:cam.x,y:cam.y};panNow(cam,view,map,-40,-20);
  assert.deepEqual([cam.x-cam.tx,cam.y-cam.ty],[0,0],'chega na hora, sem deslizar');
  assert.ok(cam.x<before.x&&cam.y<before.y,'a mão leva a vista com ela');
});
