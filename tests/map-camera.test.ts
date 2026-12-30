import test from 'node:test';
import assert from 'node:assert/strict';
import {createMapCamera,lookAt,panBy,zoomAt,glideZoom,ease,mapBox,TILE} from '../packages/runtime-phaser/map-camera.ts';

const map={width:192,height:192};
const covers=(box:{left:number;top:number;width:number;height:number},view:{w:number;h:number})=>
  box.left<=1e-6&&box.top<=1e-6&&box.left+box.width>=view.w-1e-6&&box.top+box.height>=view.h-1e-6;

test('the camera never shows past the map edges, panning, zooming or easing',()=>{
  for(const view of [{w:1920,h:1080},{w:390,h:844},{w:3840,h:2160}])for(const size of [map,{width:20,height:12}]){
    const cam=createMapCamera();
    for(const [x,y] of [[-50,-50],[500,500],[10,6]]){
      lookAt(cam,view,size,x,y,true);assert.ok(covers(mapBox(cam,view,size),view),'look '+x);
      panBy(cam,view,size,-9999,9999);ease(cam,view,size,.1);assert.ok(covers(mapBox(cam,view,size),view),'pan '+x);
      zoomAt(cam,view,size,.01,0,0);assert.ok(covers(mapBox(cam,view,size),view),'zoom out '+x);
      zoomAt(cam,view,size,100,view.w,view.h);assert.ok(covers(mapBox(cam,view,size),view),'zoom in '+x);
    }
  }
});

test('the zoom keeps a readable tile size and a pinch holds the point between the fingers',()=>{
  const view={w:1280,h:720},cam=createMapCamera();
  lookAt(cam,view,map,96,96,true);
  const under=(sx:number,sy:number)=>{const b=mapBox(cam,view,map);return {x:(sx-b.left)/cam.zoom,y:(sy-b.top)/cam.zoom};};
  const before=under(300,200);zoomAt(cam,view,map,1.3,300,200);
  const after=under(300,200);assert.ok(Math.hypot(after.x-before.x,after.y-before.y)<1e-6);
  zoomAt(cam,view,map,100,0,0);assert.equal(cam.zoom,TILE.max);
  zoomAt(cam,view,map,.001,0,0);assert.equal(cam.zoom,TILE.min);
});
test('the wheel zoom glides, holding what is under the pointer all the way',()=>{
  const view={w:1280,h:720},cam=createMapCamera();lookAt(cam,view,map,96,96,true);
  const under=()=>{const b=mapBox(cam,view,map);return {x:(300-b.left)/cam.zoom,y:(200-b.top)/cam.zoom};};
  const before=under(),start=cam.zoom;glideZoom(cam,view,map,1.1,300,200);glideZoom(cam,view,map,1.1,300,200);
  assert.equal(cam.zoom,start);
  for(let i=0;i<120;i++){const was=cam.zoom;ease(cam,view,map,1/60);assert.ok(cam.zoom>=was);const now=under();assert.ok(Math.hypot(now.x-before.x,now.y-before.y)<1e-6);}
  assert.ok(Math.abs(cam.zoom-start*1.21)<.01);
});
