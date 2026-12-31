import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {titlePlan,titleStep,titleSky,TITLE_CYCLE_SECONDS} from '../packages/core/title-screen.ts';
import {projectSettingsSchema,type Project} from '../packages/core/model.ts';

const seeded=(seed=7)=>()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648;};
const project=():Project=>{
  const width=40,height=30;
  const materials=Array.from({length:width*height},(_,i)=>{
    const x=i%width,y=Math.floor(i/width);
    return x<3||y>=height-3?'ilha:agua':'ilha:grama';
  });
  return {schemaVersion:1,id:'ilha',title:'Tidepaws',
    settings:{title:{enabled:true,residents:4},start:{intro:{boat:'data:image/png;base64,x',
      from:{x:1,y:27},shore:{x:8,y:24},land:{x:9,y:23},walk:{x:14,y:18}}}},
    scene:{id:'main',width,height,tileSize:48,tiles:Array(width*height).fill(''),
      materials,blocked:[{x:14,y:18}],entities:[]},
    characters:['lino','conelio','mira','dora','violeta','bruno'].map(id=>({id,name:id,
      speed:5,scale:1,sprite:{image:'data:image/png;base64,x',width:48,height:48,
        anchor:{x:.5,y:1},frames:[{x:0,y:0,w:48,h:48}],clips:{}}}))} as unknown as Project;
};

test('the little island clones the camp crop with a random cast on dry ground',()=>{
  const plan=titlePlan(project(),seeded());
  assert.equal(plan.agents.length,4);
  assert.ok(plan.view.x<=14&&14<plan.view.x+plan.view.w&&plan.view.y<=18&&18<plan.view.y+plan.view.h,
    'the crop holds the arrival camp');
  for(const a of plan.agents)assert.ok(plan.walkable(Math.round(a.x),Math.round(a.y)),a.id+' starts walkable');
  assert.equal(plan.scene.entities.length,4,'the clone carries the cast for the shared drawing');
  assert.ok(plan.scene.entities.every(e=>e.model),'each clone entity points at its model');
  assert.ok(plan.boat,'the boat waits on the shore of the little scene');
});

test('the cast strolls, meets and chats without leaving the little scene',()=>{
  const plan=titlePlan(project(),seeded(11)),rand=seeded(23);
  let moved=false,chatted=false;
  for(let t=0;t<600;t++){
    titleStep(plan,.1,t*100,rand);
    moved||=plan.agents.some(a=>a.moving);
    chatted||=plan.agents.some(a=>a.chat);
    for(const a of plan.agents){
      assert.ok(a.x>=plan.view.x&&a.x<plan.view.x+plan.view.w&&a.y>=plan.view.y&&a.y<plan.view.y+plan.view.h,
        a.id+' stays in the scene');
      if(a.chat)assert.equal(plan.agents.find(b=>b.id===a.chat!.with)?.chat?.with,a.id,'chat is mutual');
    }
  }
  assert.ok(moved,'someone strolls');
  assert.ok(chatted,'someone stops to chat');
});

test('settings.title is additive and can turn the screen off',()=>{
  assert.equal(projectSettingsSchema.parse({}).title,undefined);
  assert.equal(projectSettingsSchema.parse({title:{enabled:false}}).title?.enabled,false);
  assert.equal(projectSettingsSchema.parse({title:{name:'Tidepaws',residents:5}}).title?.name,'Tidepaws');
  assert.equal(projectSettingsSchema.parse({title:{logo:'logo/tidepaws.png'}}).title?.logo,'logo/tidepaws.png');
});

test('a starting game waits paused behind the title until a choice',()=>{
  const sim=readFileSync(new URL('../packages/studio/sim-view.ts',import.meta.url),'utf8');
  const title=readFileSync(new URL('../packages/studio/title-screen.ts',import.meta.url),'utf8');
  assert.match(sim,/let titleUp=starting&&!skipTitle&&doc\.project\.settings\?\.title\?\.enabled!==false;/);
  assert.match(sim,/if\(titleUp\)\{menuPaused=true;paused=true;\}/);
  assert.match(sim,/if\(titleUp\)return true;/,'the opening waits behind the title');
  assert.match(sim,/skipTitle=true;bootAgain=true;/,'Continuar loads without showing the title again');
  assert.match(sim,/mountTitle\(viewport,\{project:doc\.project,hasSave:!!localStorage\.getItem\(SAVE\)/);
  assert.match(title,/button\('Continuar'/);
  assert.match(title,/button\('Novo jogo'/);
  assert.match(title,/button\('Opções'/);
  assert.match(title,/root\.classList\.add\('leaving'\)/,'entering the game is a transition, not a cut');
  assert.match(title,/title-logo picture/,'the exact logo picture replaces the text when set');
  assert.match(title,/wind:still\?undefined:\.3\+rain\*\.75/,'the little scene lives like the game scene, wind rising with the rain');
  assert.match(title,/lampLevel:sky\.lamp/,'title lamps fade with the compressed dusk');
  const css=readFileSync(new URL('../packages/studio/title.css',import.meta.url),'utf8');
  assert.match(css,/Glow Filter Hover Highlight/);
  assert.match(css,/\.title-btn:hover:not\(:disabled\)[^}]*box-shadow:[^}]*#ffd34d/,'hover glows golden');
  assert.match(css,/cubic-bezier\(\.34,1\.56,\.64,1\)/,'hover grows with a Back ease');
  assert.match(sim,/startWithLoading/,'iniciar goes through the loading screen');
  assert.match(sim,/Pular história: the loading screen fades in/,'skipping warms the camp behind loading');
});

test('the title day is compressed: rain, thirty seconds of sunset, night, dawn',()=>{
 assert.equal(TITLE_CYCLE_SECONDS,96);
 assert.equal(titleSky(4).phase,'day');assert.equal(titleSky(4).rain,0);assert.equal(titleSky(4).lamp,0);
 assert.ok(titleSky(22).rain>.9,'it rains on the title');
 assert.equal(titleSky(32).phase,'sunset');assert.equal(titleSky(61).phase,'sunset');
 assert.ok(titleSky(62).phase==='night','sunset takes thirty seconds, 32 to 62');
 for(let t=0;t<62;t+=.5)assert.equal(titleSky(t).fireflies,0,'no fireflies before true night at '+t+'s');
 assert.equal(titleSky(62).fireflies,0,'fireflies only begin once the sunset has ended');
 assert.ok(titleSky(72).lamp>.95&&titleSky(72).fireflies>.8&&titleSky(72).rain===0,
   'clear night: lamps lit and fireflies out');
 assert.equal(titleSky(90).phase,'dawn');assert.ok(titleSky(95).lamp<titleSky(84).lamp,'lamps fade out at dawn');
 assert.deepEqual(titleSky(96+22),titleSky(22),'the cycle loops');
 const plan=titlePlan(project(),seeded(3));
 assert.ok(plan.fireflies.length>=10,'fireflies wait over the grass');
 assert.ok(plan.lamps.length>=2,'a project with no lamp art still gets title lamp posts');
});

test('the title stays light: indexed crop, adaptive rate, game asleep behind it',()=>{
  const sim=readFileSync(new URL('../packages/studio/sim-view.ts',import.meta.url),'utf8');
  const title=readFileSync(new URL('../packages/studio/title-screen.ts',import.meta.url),'utf8');
  const canvas=readFileSync(new URL('../packages/studio/canvas.ts',import.meta.url),'utf8');
  const stage=readFileSync(new URL('../packages/runtime-phaser/map-stage.ts',import.meta.url),'utf8');
  assert.match(title,/indexed:true/,'the diorama draws from the prop index, not a whole-island scan');
  assert.match(canvas,/function propsNear/,'props are bucketed by chunk for a static scene');
  assert.match(title,/interval=cost>50\?100:cost>34\?66:50/,'a slow machine paints less often instead of stuttering');
  assert.match(title,/still\?1000:interval/,'reduced motion holds one picture');
  assert.match(sim,/if\(titleUp&&!booting\)\{last=now;screenStage\?\.rest\(true\);/,'the waiting game does not draw behind the title');
  assert.match(sim,/screenStage\?\.rest\(false\)/,'choosing wakes the game');
  assert.match(stage,/game\.loop\.sleep\(\)/,'the Phaser loop itself sleeps under the title');
  assert.match(stage,/game\.loop\.wake\(\)/);
});

test('the title opens with the game cursors: pointing glove, open hand on buttons',()=>{
  const title=readFileSync(new URL('../packages/studio/title-screen.ts',import.meta.url),'utf8');
  const css=readFileSync(new URL('../packages/studio/title.css',import.meta.url),'utf8');
  const cursors=readFileSync(new URL('../packages/runtime-phaser/cursors.ts',import.meta.url),'utf8');
  assert.match(title,/createCursors\(\(\)=>undefined,paintCursors\)/,'same cursor maker as the game');
  assert.match(title,/--cur-normal',cursors\('normal'\)/,'pointing glove over the scene');
  assert.match(title,/--cur-hand',cursors\('hand'\)/,'open hand over the buttons');
  assert.match(cursors,/onReady\?\.\(\)/,'a screen that sets the cursor once is repainted when the picture loads');
  assert.match(css,/\.title-screen\{[^}]*cursor:var\(--cur-normal,default\)/);
  assert.match(css,/\.title-btn\{[^}]*cursor:var\(--cur-hand,pointer\)/);
  assert.match(css,/\.title-btn:disabled\{[^}]*cursor:var\(--cur-normal,default\)/);
});

test('title scene keeps the finger cursor over the editor crosshair',()=>{
  const css=readFileSync(new URL('../packages/studio/title.css',import.meta.url),'utf8');
  assert.match(css,/\.title-screen \.title-scene\{[^}]*cursor:var\(--cur-normal,default\)/);
});
