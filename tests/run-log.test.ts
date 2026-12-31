import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {RunLog,runClock} from '../packages/core/run-log.ts';
import {Game} from '../packages/core/game.ts';

test('clock, dedupe of activity, cap and JSONL',()=>{
  assert.equal(runClock(8.5),'08:30');
  const log=new RunLog('p',3,new Date('2026-12-30T12:00:00Z'));
  const base={day:1,hour:8,tick:0,actor:'resident' as const,who:'mira',name:'Mira',mapId:'a',x:1,y:2};
  assert.equal(log.activity({...base,label:'Pescando'}),true);
  assert.equal(log.activity({...base,label:'Pescando'}),false,'same activity costs nothing');
  assert.equal(log.activity({...base,label:'Descansando'}),true);
  log.record({day:1,hour:9,tick:1,actor:'player',kind:'player.talk',data:{target:'mira',image:'data:xxx'}});
  log.record({day:1,hour:9.25,tick:2,actor:'world',kind:'game.level.up',data:{level:2}});
  assert.equal(log.entries().length,3,'cap keeps the newest');
  assert.equal(log.summary().dropped,1);
  const lines=log.toJSONL().trim().split('\n').map(l=>JSON.parse(l));
  assert.equal(lines[0].clock,'08:00');
  assert.equal(lines[1].data.image,undefined,'no image/secret payloads');
  assert.match(log.fileName(),/^freedom-run-p-.*\.jsonl$/);
});

test('a play logs start, resident activity and player actions with game time',()=>{
  const project={schemaVersion:1,id:'p',title:'P',
    settings:{language:'pt-BR',resolution:{width:1280,height:720},pixelArt:true,control:'none'},
    scene:{id:'a',width:8,height:5,tileSize:32,tiles:Array(40).fill('grass'),blocked:[],
      entities:[{id:'ana',name:'Ana',x:1,y:1},{id:'bob',name:'Bob',x:3,y:2}]}};
  const rules={schemaVersion:1,attributes:[],autonomy:[],objectTypes:[]};
  const g=new Game(project as never,rules as never);
  g.recordPlayerAction('talk','Bob',{target:'bob'});
  for(let i=0;i<5;i++)g.tick();
  const kinds=g.runLog().entries().map(e=>e.kind);
  assert.ok(kinds.includes('run.started'));
  assert.ok(kinds.includes('player.talk'));
  assert.ok(g.runLog().entries().every(e=>e.day>=1&&/^\d\d:\d\d$/.test(e.clock)));
  assert.ok(g.runLog().summary().entries>=3);
});

test('the player page itself exposes the session log, under the documented names',()=>{
  const view=readFileSync('packages/studio/sim-view.ts','utf8');
  assert.match(view,/from '\.\.\/runtime-phaser\/run-log-export\.ts'/,'the active view uses the log export');
  for(const name of ['freedomRunLog:','freedomRunLogJSONL:','freedomDownloadRunLog:','freedomRunLogKey:'])
    assert.ok(view.includes(name),name+' is missing on window (docs/RUN_LOG.md)');
  assert.ok(view.includes('stashRunLog(g)'),'saving a play keeps a copy of the log');
});
