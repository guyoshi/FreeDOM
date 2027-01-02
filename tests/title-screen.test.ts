import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {titlePlan,titleStep,titleSky,titleRenderScale,TITLE_CYCLE_SECONDS} from '../packages/core/title-screen.ts';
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

test('the little island clones a shore crop with a random cast on dry ground',()=>{
  const plan=titlePlan(project(),seeded());
  assert.equal(plan.agents.length,4);
  assert.ok(plan.view.x<=14&&14<plan.view.x+plan.view.w&&plan.view.y<=18&&18<plan.view.y+plan.view.h,
    'the crop holds the arrival camp');
  for(const a of plan.agents)assert.ok(plan.walkable(Math.round(a.x),Math.round(a.y)),a.id+' starts walkable');
  assert.equal(plan.scene.entities.length,4,'the clone carries the cast for the shared drawing');
  assert.ok(plan.scene.entities.every(e=>e.model),'each clone entity points at its model');
  assert.ok(plan.boat,'the boat waits on the shore of the little scene');
});

test('the title crop is the beach, not a prop-dense inland clearing',()=>{
  const p=project(),width=40,height=30;
  /* Sea down the left and along the bottom, sand on the diagonal shore,
     grass inland — and a forest of props inland trying to outvote it. */
  p.scene.materials=Array.from({length:width*height},(_,i)=>{
    const x=i%width,y=Math.floor(i/width);
    return x<4||y>=height-3?'ilha:agua':x<8||y>=height-7?'ilha:areia':'ilha:grama';
  });
  p.scene.packProps=Array.from({length:220},(_,i)=>({id:'p'+i,pack:'x',prop:'arvore',
    x:18+i%20,y:2+Math.floor(i/20)%12})) as never;
  const plan=titlePlan(p,seeded(5));
  const kinds=Array.from({length:plan.view.w*plan.view.h},(_,i)=>{
    const x=plan.view.x+i%plan.view.w,y=plan.view.y+Math.floor(i/plan.view.w);
    return p.scene.materials![y*width+x];});
  const share=(kind:string)=>kinds.filter(k=>k.endsWith(kind)).length/kinds.length;
  assert.ok(share(':agua')>.12,'sea in frame: '+share(':agua'));
  assert.ok(share(':areia')>.1,'sand in frame: '+share(':areia'));
  assert.ok(plan.view.x<8,'the crop reaches the left shore, x='+plan.view.x);
  assert.ok(plan.view.y+plan.view.h>height-7,'the crop reaches the bottom shore');
});

test('an inland camp still gets the beach: whole-scene search finds the shore',()=>{
  /* The reference composition planted far south of an inland camp: grass
     top and right, sea left and along the foot, a diagonal sand band and
     sand in the bottom-right corner. The old search only tried crops
     holding the camp and framed pure grass; the whole starting scene is
     scored now, so this exact crop wins. */
  const rows=[
    '....#.########################',
    '......########################',
    '~.....########################',
    '~~.....#######################',
    '~~.....#######################',
    '~~....########################',
    '~~....########################',
    '~~.....#######################',
    '~~......######################',
    '~~~......#####################',
    '~~~~~.....####################',
    '~~~~~~~....###################',
    '~~~~~~~~....################..',
    '~~~~~~~~~....############.....',
    '~~~~~~~~~~......####..........',
    '~~~~~~~~~~~...................',
    '~~~~~~~~~~~~................~~'];
  const width=100,height=90,at={x:35,y:55};
  const materials=Array(width*height).fill('ilha:grama');
  rows.forEach((row,y)=>[...row].forEach((cell,x)=>{
    materials[(at.y+y)*width+at.x+x]=cell==='~'?'ilha:agua':cell==='.'?'ilha:areia':'ilha:grama';}));
  const base=project();
  const beach={...base,settings:{title:{enabled:true,residents:5},start:{intro:{
      boat:'data:image/png;base64,x',from:{x:56,y:80},shore:{x:56,y:73.2},
      land:{x:56,y:70},walk:{x:50,y:35}}}},
    scene:{id:'main',width,height,tileSize:48,tiles:Array(width*height).fill(''),
      materials,blocked:[],entities:[],packProps:[]}} as unknown as Project;
  const plan=titlePlan(beach,seeded());
  assert.deepEqual({x:plan.view.x,y:plan.view.y},at,'the beach crop wins over the inland camp');
  const counts={land:0,sand:0,sea:0};
  for(let y=plan.view.y;y<plan.view.y+plan.view.h;y++)
    for(let x=plan.view.x;x<plan.view.x+plan.view.w;x++){
      const m=materials[y*width+x];
      counts[m.endsWith(':agua')?'sea':m.endsWith(':areia')?'sand':'land']++;}
  assert.deepEqual(counts,{land:304,sand:126,sea:80},'grass, sand and sea all in frame');
  /* The landing itself sits just below the crop, so the boat anchors on
     the sea at the foot of the frame, whole inside it. */
  assert.ok(plan.boat,'the boat is in the picture even with the shore outside');
  assert.deepEqual({x:plan.boat!.x,y:plan.boat!.y},{x:45,y:70});
  assert.equal(materials[plan.boat!.y*width+plan.boat!.x],'ilha:agua','anchored on the sea');
  assert.ok(plan.boat!.y>=plan.view.y+plan.view.h-3,'anchored at the foot of the crop');
  /* The cast plays on the grass to the right, clear of logo and menu, and
     its stroll targets stay there. */
  assert.equal(plan.agents.length,5);
  const rand=seeded(19);
  for(let t=0;t<300;t++)titleStep(plan,.1,t*100,rand);
  for(const a of plan.agents){
    assert.ok(a.x>=plan.view.x+plan.view.w*.45,a.id+' stays right of the menu');
    assert.ok(a.tx>=plan.view.x+plan.view.w*.45,a.id+' heads right of the menu');
    assert.equal(materials[a.ty*width+a.tx],'ilha:grama',a.id+' heads for grass');}
  /* An explicit title.at still frames exactly where the author put it. */
  const pinned={...beach,settings:{...beach.settings,
    title:{enabled:true,residents:5,at:{x:50,y:35}}}} as unknown as Project;
  assert.deepEqual((({x,y})=>({x,y}))(titlePlan(pinned,seeded()).view),{x:35,y:27},
    'settings.title.at is not second-guessed by the shore search');
  /* The search stays light: prefix sums, capped scenery, tie-break distance. */
  const core=readFileSync(new URL('../packages/core/title-screen.ts',import.meta.url),'utf8');
  assert.match(core,/Prefix sums per ground kind/,'crops are rectangle counts, not rescans');
  assert.match(core,/Math\.min\(propsRight,12\)\*1\.5/,'the scenery bonus is capped');
  assert.match(core,/focus\.y\)\*\.4/,'camp distance only breaks ties');
});

test('the title paints at the window pixels, not scale 1 stretched',()=>{
  const view={w:30,h:17};
  // 1920x1080 over a 30x17 crop of 48px tiles: 64px cells need scale 4/3.
  assert.ok(Math.abs(titleRenderScale(view,48,1920,1080,1)-1.35)<.001);
  assert.equal(titleRenderScale(view,48,1280,720,1),1,'a small window keeps scale 1');
  assert.equal(titleRenderScale(view,48,3840,2160,2),2,'capped on a huge monitor');
  assert.equal(titleRenderScale(view,48,3840,2160,2,true),1.25,'light quality caps lower');
  assert.equal(titleRenderScale(view,48,0,0,1),1,'no window yet, no guess');
  assert.equal(titleRenderScale(view,48,1874,930,1.1,false,true),1,'pixel art uses integer native canvas coordinates');
  assert.equal(titleRenderScale(view,48,3840,2160,2,true,true),1,'pixel art stays native at high DPR');
  const title=readFileSync(new URL('../packages/studio/title-screen.ts',import.meta.url),'utf8');
  assert.match(title,/plan\.view\.scale=titleRenderScale/,'the studio applies it every frame');
});

test('the cast strolls, meets and chats without leaving the little scene',()=>{
  const plan=titlePlan(project(),seeded(11)),rand=seeded(23);
  let moved=false,chatted=false;
  for(let t=0;t<600;t++){
    titleStep(plan,.1,t*100,rand);
    moved||=plan.agents.some(a=>a.moving);
    chatted||=plan.agents.some(a=>a.chat);
    const speakers=plan.agents.filter(a=>a.chat&&a.chat.speaker===a.id&&t*100>=a.chat.from);
    assert.ok(speakers.length<=1,'one balloon at a time, never both: '+speakers.map(a=>a.id));
    for(const a of plan.agents){
      assert.ok(a.x>=plan.view.x&&a.x<plan.view.x+plan.view.w&&a.y>=plan.view.y&&a.y<plan.view.y+plan.view.h,
        a.id+' stays in the scene');
      if(a.chat)assert.equal(plan.agents.find(b=>b.id===(a.chat!.a===a.id?a.chat!.b:a.chat!.a))?.chat,a.chat,'chat is shared');
    }
  }
  assert.ok(moved,'someone strolls');
  assert.ok(chatted,'someone stops to chat');
  for(const a of plan.agents)if(a.chat)
    for(const say of [a.chat.say,a.chat.otherSay])
      assert.ok(['dots','chat','heart','happy','great'].includes(say),'normal chat sign: '+say);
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
  assert.match(sim,/mountTitle\(viewport,\{project:doc\.project,modules:doc\.modules,hasSave:false,/);
  assert.match(sim,/titleScreen\?\.update\(\{hasSave:slots\.hasSave\(\),/,'Continuar lights up when the saves open');
  assert.match(title,/button\(tx\('titulo\.carregar_jogo'\)/);
  assert.match(title,/button\(tx\('titulo\.continuar'\)/);
  assert.match(title,/button\(tx\('titulo\.novo_jogo'\)/);
  assert.match(title,/button\(tx\('titulo\.opcoes'\)/);
  assert.match(title,/root\.classList\.add\('leaving'\)/,'entering the game is a transition, not a cut');
  assert.match(title,/title-logo picture/,'the exact logo picture replaces the text when set');
  assert.match(title,/wind:still\?undefined:\.3\+rain\*\.75/,'the little scene lives like the game scene, wind rising with the rain');
  assert.match(title,/lampLevel:sky\.lamp/,'title lamps fade with the compressed dusk');
  const css=readFileSync(new URL('../packages/studio/title.css',import.meta.url),'utf8');
  assert.match(css,/Glow Filter Hover Highlight/);
  assert.match(css,/\.title-btn:hover:not\(:disabled\)[^}]*box-shadow:[^}]*#ffd34d/,'hover glows golden');
  assert.match(css,/cubic-bezier\(\.34,1\.56,\.64,1\)/,'hover grows with a Back ease');
  assert.match(sim,/startWithLoading/,'iniciar goes through the loading screen');
  assert.match(sim,/Pular história: white fades over the storm/,'skipping warms the camp behind loading, through white');
});

test('the title day is compressed: rain, thirty seconds of sunset, night, dawn',()=>{
 assert.equal(TITLE_CYCLE_SECONDS,96);
 assert.equal(titleSky(4).phase,'day');assert.equal(titleSky(4).rain,0);assert.equal(titleSky(4).lamp,0);
 assert.ok(titleSky(22).rain>.9,'it rains on the title');
 assert.equal(titleSky(32).phase,'sunset');assert.equal(titleSky(61).phase,'sunset');
 assert.ok(titleSky(62).phase==='night','sunset takes thirty seconds, 32 to 62');
 // The thirty seconds are spent where they are seen: gold, then a slow
 // fourteen seconds through the red peak, then purple into night.
 assert.ok(titleSky(40).hour>18.4&&titleSky(40).hour<18.7,'gold and orange first: '+titleSky(40).hour);
 assert.ok(titleSky(44).hour>18.8&&titleSky(44).hour<19.3,'into the red peak: '+titleSky(44).hour);
 assert.ok(titleSky(52).hour>19.3&&titleSky(52).hour<19.55,'still at the peak eight seconds later: '+titleSky(52).hour);
 assert.equal(titleSky(54).hour,19.5,'the peak holds until 54s');
 assert.ok(titleSky(58).hour>19.8&&titleSky(58).hour<19.95,'purple after the peak: '+titleSky(58).hour);
 assert.equal(titleSky(62).hour,20.2,'night only closes after the purple');
 for(let t=0;t<62;t+=.5)assert.equal(titleSky(t).fireflies,0,'no fireflies before true night at '+t+'s');
 assert.equal(titleSky(62).fireflies,0,'fireflies only begin once the sunset has ended');
 assert.ok(titleSky(72).lamp>.95&&titleSky(72).fireflies>.8&&titleSky(72).rain===0,
   'clear night: lamps lit and fireflies out');
 assert.equal(titleSky(86).fireflies,0,'gone again by dawn');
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
  assert.match(title,/still\?1000:prefs\.quality==='leve'\?Math\.max\(100,interval\):interval/,'reduced motion holds one picture');
  assert.match(sim,/if\(titleUp&&\(!booting\|\|screenStage\?\.ready\)\)\{last=now;screenStage\?\.rest\(true\);/,'the waiting game does not draw behind the title');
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

test('the title is born from white: veil, options, logo last',()=>{
  const ts=readFileSync(new URL('../packages/studio/title-screen.ts',import.meta.url),'utf8');
  const css=readFileSync(new URL('../packages/studio/title.css',import.meta.url),'utf8');
  assert.match(ts,/title-veil/);
  assert.match(css,/title-veil 2\.6s/);
  assert.match(css,/title-option/);
  assert.match(css,/title-logo-glow/);
  assert.match(css,/animation-delay:2\.5s/,'logo last');
  assert.match(ts,/LOADING_REVEAL_EVENT/,'the opening waits for the loading screen to reveal it');
  assert.match(ts,/classList\.add\('waiting'\)/);
  assert.match(css,/\.title-screen\.waiting \.title-veil\{opacity:1\}/,'white and still behind the loading screen');
  assert.match(css,/title-veil 2\.6s ease-out \.35s both/,'white holds a beat before the slow reveal');
  assert.match(css,/animation-delay:calc\(1\.15s \+ var\(--cascade,0\)\*\.3s\)/,'options after the island, logo last');
  assert.match(ts,/classList\.add\('opening','locked'\);menu\.inert=true;/,'no click or focus while invisible');
  assert.match(ts,/classList\.remove\('locked'\);menu\.inert=false;/,'menu frees once the options are there');
  assert.match(css,/\.title-screen\.leaving \.title-veil\{opacity:1/,'continuar leaves through white too');
  assert.match(ts,/prefers-reduced-motion/);
});

test('the title showcase windows ride the cycle: rainbow, stars, glowing shallows, dew',()=>{
  assert.ok(titleSky(35).rainbow>.9,'rainbow right after the rain passes');
  assert.equal(titleSky(20).rainbow,0,'no rainbow in the rain itself');
  assert.equal(titleSky(50).rainbow,0,'gone by the red peak');
  assert.ok(titleSky(72).meteors>.9,'falling stars in the deep of the night');
  assert.equal(titleSky(10).meteors,0,'no falling stars by day');
  assert.ok(titleSky(72).bioluminescence>.9,'the shallows glow on the closed night');
  assert.equal(titleSky(50).bioluminescence,0,'not during the sunset');
  assert.equal(titleSky(22).bioluminescence,0,'not in the rain');
  assert.ok(titleSky(87).dew>.9,'dew sparkling at dawn');
  assert.equal(titleSky(10).dew,0,'no dew at midday');
  const ts=readFileSync(new URL('../packages/studio/title-screen.ts',import.meta.url),'utf8');
  assert.match(ts,/createParticles\(fx\)/,'the title runs the game ambient layer, obeying the particles module');
  assert.match(ts,/fireflies:0,rainRings:false/,'title fireflies and rain rings never double');
  assert.match(ts,/bioluminescence:still\?0:sky\.bioluminescence/,'glowing shallows on the title night');
});

test('the title borrows glowing mushrooms only when the crop has none',()=>{
  const p=project();
  p.settings={...p.settings,particles:[{kind:'spores',props:['ilha:cogumelo-azul']}]} as never;
  p.packs=[{id:'ilha',tileSize:48,images:[{id:'img',src:'x'}],
    props:[{id:'cogumelo-azul',image:'img',x:0,y:0,w:1,h:1,glow:1.2,glowColor:'#8ff5e0'}]}] as never;
  const plan=titlePlan(p,seeded());
  const borrowed=(plan.scene.packProps??[]).filter(q=>q.id.startsWith('title-mushroom-'));
  assert.ok(borrowed.length>=1&&borrowed.length<=2,'borrowed for the clone: '+borrowed.length);
  assert.ok(borrowed.every(q=>q.x>=plan.view.x+plan.view.w*.5),'on the grass to the right, clear of the menu');
  assert.equal(p.scene.packProps,undefined,'the real map is never written to');
  /* A crop that already has two keeps its own and borrows none. */
  const own=project();
  own.settings=p.settings;own.packs=p.packs;
  own.scene.packProps=Array.from({length:60},(_,i)=>({id:'m'+i,pack:'ilha',prop:'cogumelo-azul',
    x:6+(i%10)*3,y:3+Math.floor(i/10)*4})) as never;
  const plan2=titlePlan(own,seeded());
  assert.equal((plan2.scene.packProps??[]).filter(q=>q.id.startsWith('title-mushroom-')).length,0,
    'no borrowing when the crop already glows');
});
