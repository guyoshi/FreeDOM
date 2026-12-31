import test from 'node:test';
import assert from 'node:assert/strict';
import {parsePack,propFrame,footprintCells,propBounds} from '../packages/core/tileset-pack.ts';
import {soundscape} from '../packages/core/soundscape.ts';
import {AMBIENCE_LIBRARY} from '../packages/core/audio-library.ts';

/** A waterfall is one wide animated prop: rock wall, falling water and plunge
 * pool in a single 6x5 drawing, four frames side by side in the sheet. */
const pack=()=>parsePack({format:'freedom-tileset',version:1,id:'natureza',name:'Natureza',tileSize:48,
  character:{width:32,height:48},
  images:[{id:'cachoeira',src:'cachoeira-animacao.png',columns:24,rows:5}],
  materials:[],
  props:[{id:'cachoeira',name:'Cachoeira',image:'cachoeira',x:0,y:0,w:6,h:5,
    footprint:{w:6,h:5},over:false,ground:false,solid:true,collision:'full',
    frames:4,fps:6,effect:'waterfall',tags:[],category:'natureza'}]});

test('a waterfall prop parses with its effect and four frames in the sheet',()=>{
  const def=pack().props[0]!;
  assert.equal(def.effect,'waterfall');
  assert.deepEqual([0,200,400,600,800].map(ms=>propFrame(def,ms)),[0,1,2,3,0]);
});

test('the rock wall blocks its whole 6x5 footprint, pool row included',()=>{
  const def=pack().props[0]!,cells=footprintCells(def,89,54);
  assert.equal(cells.length,30);
  assert.deepEqual(propBounds(def,89,54),{left:86,top:50,bottom:55});
  for(const cell of [{x:86,y:50},{x:91,y:50},{x:86,y:54},{x:91,y:54}])
    assert.ok(cells.some(c=>c.x===cell.x&&c.y===cell.y),JSON.stringify(cell));
});

test('falling water is heard near the fall and shut out indoors',()=>{
  const near={sea:0,river:.4,fire:0,waterfall:.9};
  assert.equal(soundscape(0,false,near).waterfall,.9);
  assert.equal(soundscape(0,false,near,true).waterfall,0);
  assert.ok(AMBIENCE_LIBRARY.some(a=>a.id==='amb-cachoeira'&&a.src==='audio/amb/cachoeira.ogg'));
});

import {waterfallBase,waterfallLevel,waterfallProblems} from '../packages/core/waterfall.ts';
test('a ready sheet passes validation, a wrong one says what is missing',()=>{
  const def=pack().props[0]!;
  assert.deepEqual(waterfallProblems(def),[]);
  assert.equal(waterfallProblems({...def,frames:1,fps:0,collision:'base'}).length,3);
  assert.ok(waterfallBase(def,89,54).y>54);
  assert.equal(waterfallLevel(0),1);assert.equal(waterfallLevel(14),0);
});
