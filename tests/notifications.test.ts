import assert from 'node:assert/strict';
import test from 'node:test';
import {NotificationCenter} from '../packages/core/notifications.ts';
import {milestonesSchema} from '../packages/core/milestones.ts';

const top=(key:string,title=key,priority?:number)=>({key,kind:'top' as const,title,priority});
const discovery=(key:string)=>({key,kind:'discovery' as const,title:key});

test('one at a time, FIFO inside the same kind',()=>{
  const c=new NotificationCenter();
  c.enqueue(top('a'));c.enqueue(top('b'));
  assert.equal(c.take(false)?.key,'a');
  assert.equal(c.take(false),undefined,'nothing overlaps the active notice');
  c.complete('a');
  assert.equal(c.take(false)?.key,'b');
});

test('blocked presentation holds the queue instead of dropping',()=>{
  const c=new NotificationCenter();
  c.enqueue(discovery('milestone:2'));
  assert.equal(c.take(true),undefined);
  assert.equal(c.waiting,1);
  assert.equal(c.take(false)?.key,'milestone:2');
});

test('discovery outranks waiting top notices but never interrupts',()=>{
  const c=new NotificationCenter();
  c.enqueue(top('a'));c.enqueue(top('b'));c.enqueue(discovery('big'));
  assert.equal(c.take(false)?.key,'big');
  c.complete('big');
  assert.equal(c.take(false)?.key,'a');
  c.enqueue(discovery('bigger'));
  assert.equal(c.take(false),undefined,'active top notice finishes first');
  c.complete('a');
  assert.equal(c.take(false)?.key,'bigger');
});

test('duplicates coalesce while waiting and count up',()=>{
  const c=new NotificationCenter();
  c.enqueue(top('rare:peixe','Peixe raro'));
  c.enqueue(top('rare:peixe','Peixe raro'));
  assert.equal(c.waiting,1);
  const shown=c.take(false);
  assert.equal(shown?.count,2);
  c.enqueue(top('rare:peixe','Peixe raro'));
  assert.equal(c.waiting,0,'same key while on screen does not queue again');
});

test('a discovery is shown once per session; top notices may return',()=>{
  const c=new NotificationCenter();
  c.enqueue(discovery('first-house'));
  c.take(false);c.complete('first-house');
  assert.equal(c.enqueue(discovery('first-house')),false);
  c.enqueue(top('rare:x'));c.take(false);c.complete('rare:x');
  assert.equal(c.enqueue(top('rare:x')),true);
});

test('priority orders waiting top notices',()=>{
  const c=new NotificationCenter();
  c.enqueue(top('low','low',0));c.enqueue(top('high','high',5));
  assert.equal(c.take(false)?.key,'high');
});

test('history keeps the latest notices for the bell',()=>{
  const c=new NotificationCenter();
  for(let i=0;i<60;i++){c.enqueue(top('n'+i));c.take(false);c.complete('n'+i);}
  assert.equal(c.history.length,50);
  assert.equal(c.history[0].key,'n59');
});

test('reset clears queue, history and shown discoveries',()=>{
  const c=new NotificationCenter();
  c.enqueue(discovery('d'));c.take(false);c.complete('d');c.enqueue(top('t'));
  c.reset();
  assert.equal(c.waiting,0);assert.equal(c.history.length,0);
  assert.equal(c.enqueue(discovery('d')),true);
});

test('empty key or title never enters',()=>{
  const c=new NotificationCenter();
  assert.equal(c.enqueue(top('','x')),false);
  assert.equal(c.enqueue(top('x','  ')),false);
});

test('milestone icon is optional data, old projects stay valid',()=>{
  const old=milestonesSchema.parse({list:[{name:'Um teto'}]});
  assert.equal(old.list[0].icon,undefined);
  const withIcon=milestonesSchema.parse({list:[{name:'Um teto',icon:'🏠'}]});
  assert.equal(withIcon.list[0].icon,'🏠');
});

import {EventRunner,validateRecipe,parallelSafe} from '../packages/core/events.ts';
import {newStep} from '../packages/core/event-editor.ts';
test('notify.top and notify.discovery are event actions for any game',async()=>{
  const seen:unknown[]=[];
  const port={showDialogue:async()=>{},focusCamera:async()=>{},resetCamera:async()=>{},wait:async()=>{},
    showNotification:(n:unknown)=>{seen.push(n);}};
  await new EventRunner().run({id:'a',steps:[
    {action:'notify.top',key:'peixe-raro',title:'Peixe raro!',detail:'Um lambari dourado.'},
    {action:'notify.discovery',key:'metalurgia',title:'Metalurgia',detail:'Agora dá para fundir minério.'}
  ]},port as never);
  assert.deepEqual(seen,[
    {key:'peixe-raro',kind:'top',title:'Peixe raro!',detail:'Um lambari dourado.',icon:undefined},
    {key:'metalurgia',kind:'discovery',title:'Metalurgia',detail:'Agora dá para fundir minério.',icon:undefined,image:undefined}]);
  for(const id of ['notify.top','notify.discovery'])
    validateRecipe({id:'x',steps:[newStep(id,{entityIds:[],recipeIds:[]})]});
  assert.equal(parallelSafe('notify.top'),true);
  assert.equal(parallelSafe('notify.discovery'),false,'discovery pauses, never parallel');
});

import {NOTICE_SOUNDS} from '../packages/studio/sfx.ts';
import {readFileSync} from 'node:fs';
test('notification cues: spoon on glass on top, two piano notes on discovery',()=>{
  const {glass,piano}=NOTICE_SOUNDS;
  // Glass partials are inharmonic (not whole-number ratios), like real glass.
  assert.ok(glass.partials.some(p=>!Number.isInteger(p.ratio)));
  assert.ok(glass.clickPeak>0&&glass.clickPeak<=.03,'contact click stays subtle');
  assert.deepEqual([...piano.notes],[523.25,783.99],'exactly two piano notes');
  for(const p of [...glass.partials,...piano.partials])
    assert.ok(p.peak<=.09,'every partial stays subtle');
  // Wiring: top -> glass, discovery -> piano; popup fades in fast.
  const sim=readFileSync(new URL('../packages/studio/sim-view.ts',import.meta.url),'utf8');
  assert.match(sim,/sound:cue=>sfx\(cue==='discovery'\?'discovery':'notice'\)/);
  const css=readFileSync(new URL('../packages/runtime-phaser/notifications.css',import.meta.url),'utf8');
  assert.match(css,/\.gh-discovery\{[^}]*transition:opacity \.15s/);
  // Cream card: title, body and chips carry ink explicitly, never inherited white.
  assert.match(css,/\.gh-discovery-card\{[^}]*background:#f8efd9;color:var\(--gk-ink,#2b2250\)/);
  assert.match(css,/\.gh-discovery-card h2\{[^}]*color:var\(--gk-ink,#2b2250\)\}/);
  assert.match(css,/\.gh-discovery-lines span\{[^}]*color:var\(--gk-ink,#2b2250\)\}/);
});
