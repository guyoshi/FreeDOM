import test from 'node:test';
import assert from 'node:assert/strict';
import {farmMapPlaces} from '../packages/core/map-places.ts';
import {Game} from '../packages/core/game.ts';
import {newGame} from './fixtures/island-game.ts';

const seq=(...xs:number[])=>{let i=0;return ()=>xs[Math.min(i++,xs.length-1)];};

test('farm animals become map places, named by species with variant and region',()=>{
  const w=newGame('blank','Fazenda',20,20);
  w.project.scene.entities=w.project.scene.entities.slice(0,1).map(e=>({...e,x:19,y:19}));
  const g=new Game(w.project,w.rules);
  assert.deepEqual(farmMapPlaces(g.farmAnimals(),()=>'centro'),[]);
  const hen=g.addFarmAnimal('galinha',{x:3,y:3},undefined,seq(0,0,.5));
  const cow=g.addFarmAnimal('vaca',{x:6,y:6},undefined,seq(.99,0,.5));
  const places=farmMapPlaces(g.farmAnimals(),(x,y)=>x<5?'oeste':'leste');
  assert.deepEqual(places.map(p=>[p.id,p.kind,p.name]),[
    ['fazenda:'+hen.id,'farm','Galinha'],
    ['fazenda:'+cow.id,'farm','Vaca'],
  ]);
  assert.equal(places[0].x,3.5);assert.equal(places[0].y,3.5);
  assert.match(places[0].detail,/· oeste$/);
  assert.match(places[1].detail,/· leste$/);
  // Removing the animal removes its place: the tab follows live state.
  g.removeFarmAnimal(hen.id);
  assert.deepEqual(farmMapPlaces(g.farmAnimals(),()=>'centro').map(p=>p.name),['Vaca']);
});
