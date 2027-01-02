import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read=(path:string)=>readFileSync(new URL(path,import.meta.url),'utf8');

test('every balloon rises uncrumpling and crumples away before it goes',()=>{
  // The inline look size wins over the stylesheet: the default itself is
  // 24px, or every spoken line would shrink back under the CSS.
  const uiTs=read('../packages/core/ui.ts');
  assert.match(uiTs,/defaultLook:Look=\{[^}]*fontSize:24/,'the default look speaks at 24px');
  assert.match(uiTs,/id:'grito'[^}]*fontSize:28/,'a shout is still bigger than speech');
  const head=read('../packages/runtime-phaser/head-layer.css');
  const headTs=read('../packages/runtime-phaser/head-layer.ts');
  assert.match(head,/@keyframes hl-uncrumple/);
  assert.match(head,/@keyframes hl-crumple/);
  assert.match(head,/transform-origin:50% calc\(100% \+ 8px\)/,'hinged on the tail, out of the head');
  assert.match(headTs,/BALLOON_OUT_MS=240/);
  assert.match(headTs,/classList\.add\('leaving'\)/,'the old balloon is held while it crumples');
  assert.match(headTs,/setTimeout\(\(\)=>settle\(u\),BALLOON_OUT_MS\)/,'the next rises only after');

  const ui=read('../packages/runtime-phaser/ui.css');
  const dialogue=read('../packages/runtime-phaser/dialogue.ts');
  assert.match(ui,/@keyframes ui-balloon-in/);
  assert.match(ui,/@keyframes ui-balloon-out/);
  assert.match(dialogue,/ui-balloon-out/);
  assert.match(dialogue,/setTimeout\(\(\)=>d\.close\(\),240\)/,'closing waits for the crumple');

  const build=read('../packages/runtime-phaser/build-hud.css');
  assert.match(build,/@keyframes bh-uncrumple/);
  assert.match(build,/@keyframes bh-crumple/);

  const title=read('../packages/studio/title-screen.ts');
  assert.match(title,/chat\.speaker===a\.id/,'title chat shows one balloon at a time');

  for(const css of [head,ui,build])
    assert.match(css,/prefers-reduced-motion:reduce/,'reduced motion stills every balloon');
});

test('an open head balloon breathes with a slow small pulse, out of chorus',()=>{
  const head=read('../packages/runtime-phaser/head-layer.css');
  const headTs=read('../packages/runtime-phaser/head-layer.ts');
  // A breathing scale, not a float up and down: 1 -> 1.04 -> 1 over 2.8s.
  assert.match(head,/@keyframes hl-pulse\{0%,100%\{scale:1\}50%\{scale:1\.04\}\}/,
    'the pulse is a small scale breath on the independent scale property');
  assert.match(head,/\.hl-bubble\{[^}]*animation:hl-pulse 2\.8s ease-in-out infinite;animation-delay:var\(--hl-pulse-delay,0s\)/,
    'every open head balloon pulses slowly');
  // Opening and closing keep pulsing alongside the crumple: neither animation
  // replaces the other, and a swap (no rising/leaving class) just keeps breathing.
  assert.match(head,/\.hl-bubble\.rising\{animation:hl-uncrumple [^;]+?,hl-pulse 2\.8s ease-in-out infinite;animation-delay:0s,var\(--hl-pulse-delay,0s\)\}/,
    'rising composes uncrumple and pulse');
  assert.match(head,/\.hl-bubble\.leaving\{animation:hl-crumple [^;]+?,hl-pulse 2\.8s ease-in-out infinite;animation-delay:0s,var\(--hl-pulse-delay,0s\)\}/,
    'leaving composes crumple and pulse');
  assert.match(head,/transform-origin:50% calc\(100% \+ 8px\)/,'the pulse hinges on the tail tip, out of the head');
  // Each resident starts at their own phase: negative delay hashed from the id.
  assert.match(headTs,/const pulseDelay=\(id:string\)=>\{let h=0;for\(let i=0;i<id\.length;i\+\+\)h=\(h\*31\+id\.charCodeAt\(i\)\)>>>0;return `-\$\{\(h%2800\)\/1000\}s`;\}/,
    'the phase is a stable hash of the resident id, inside one 2.8s cycle');
  assert.match(headTs,/bubble\.style\.setProperty\('--hl-pulse-delay',pulseDelay\(id\)\)/,
    'the phase is set once when the unit is made, so swaps never restart it');
  // Reduced motion stills the pulse too, and the spoken dialogue balloon
  // never pulses: only the little balloon over the head breathes.
  assert.match(head,/@media \(prefers-reduced-motion:reduce\)\{\.hl-bubble,\.hl-bubble\.rising,\.hl-bubble\.leaving,\.hl-gain\{animation:none\}/,
    'reduced motion leaves the head balloon still');
  const ui=read('../packages/runtime-phaser/ui.css');
  assert.doesNotMatch(ui,/hl-pulse/,'the spoken balloon does not pulse');
});

test('the title chat uses the standard head layer, never a hand-drawn canvas balloon',()=>{
  const title=read('../packages/studio/title-screen.ts');
  assert.match(title,/import \{createHeadLayer,type Head,type HeadBubble\} from '\.\.\/runtime-phaser\/head-layer\.ts'/,
    'the same component the game puts over heads');
  assert.match(title,/heads\.update\(list,/,'fed every frame with the speaker position and content');
  assert.match(title,/Math\.max\(\.6,Math\.min\(rw\/1280,rh\/800\)\)\*playerPrefs\(\)\.uiScale\/100/,
    'at the game scale for the screen');
  assert.match(title,/say==='dots'\?\{dots:true\}/,'title chat dots form like a normal ambient chat');
  assert.match(title,/\{icons:\[\{icon:'',kit:say/,'other title signs are UI-kit icons, never glyphs');
  const core=read('../packages/core/title-screen.ts');
  assert.match(core,/const SAYS:TitleSay\[\]=\['dots','dots','chat','heart','happy','great','dots'\]/,
    'the title only says what a normal conversation shows');
  assert.doesNotMatch(core,/SAYS=\['…','♪','♥','!'/,'no private title glyphs left');
  assert.doesNotMatch(title,/squash|#fffdf4|chat\.from\)\/340|dying-260/,
    'no private balloon drawing or timing left in the title canvas');
  const css=read('../packages/studio/title.css');
  assert.match(css,/\.title-heads\{[^}]*z-index:0/,'over the scene, under menu, veil and options');
});

test('wants to talk is three forming dots, and important talk always keeps the red dot',()=>{
  const sim=read('../packages/studio/sim-view.ts');
  assert.match(sim,/case 'talk':return \{dots:true,\.\.\.b\.important\?\{badge:'' as const\}:\{\}\}/,
    'dots, with the red badge whenever the talk is important');
  assert.doesNotMatch(sim,/case 'talk':return \{icons:\[\{icon:'💬'\}\]/,'no speech emoji balloon');
  const css=read('../packages/runtime-phaser/head-layer.css');
  for(const n of [1,2,3])assert.match(css,new RegExp(`@keyframes hl-dot-${n}`),`dot ${n} forms in turn`);
  assert.match(css,/88%,100%\{opacity:0/,'the dots clear together before repeating');
  assert.match(css,/\.hl-badge\.dot\{[^}]*background:#e7433a|\.hl-badge\{[^}]*background:#e7433a/,'the badge is the red dot');
  assert.match(css,/prefers-reduced-motion:reduce\)\{.*\.hl-bubble i\{animation:none;opacity:1\}/,
    'reduced motion shows the three dots still');
});

test('lines straight after one another swap inside the same open balloon',()=>{
  const dialogue=read('../packages/runtime-phaser/dialogue.ts');
  const ui=read('../packages/runtime-phaser/ui.css');
  // A finished spoken balloon is held open a beat for the next line.
  assert.match(dialogue,/this\.pending=\{timer,expire,claim:/,'the finished balloon waits for a following line');
  assert.match(dialogue,/setTimeout\(\(\)=>\{if\(this\.pending\?\.timer===timer\)this\.pending=undefined;void expire\(\);\},0\)/,
    'only a line straight away reuses it; otherwise it crumples away');
  assert.match(dialogue,/if\(this\.dialog\.open&&this\.ballooned\(req\)\)\{pending\.claim\(\);return this\.open\(req,true\);\}/,
    'the next spoken line claims the balloon still open');
  assert.match(dialogue,/claim:\(\)=>\{detach\(\);d\.classList\.add\('ui-balloon-stay'\);\}/,
    'claiming only detaches the old line, never closes the balloon');
  assert.match(dialogue,/if\(!reused\)d\.showModal\(\)/,'a reused balloon is not reopened');
  assert.match(ui,/dialog\.ui-message\.ui-balloon\.ui-balloon-stay:not\(\.ui-balloon-out\)\{animation:none\}/,
    'no rising again between lines');
  // The final close still crumples, and reduced motion never animates.
  assert.match(dialogue,/d\.classList\.remove\('ui-balloon-stay'\);[\s\S]*?d\.classList\.add\('ui-balloon-out'\);setTimeout\(\(\)=>d\.close\(\),240\)/,
    'the last line crumples away before closing');
  assert.match(dialogue,/stillMotion\(\)/,'the player motion setting stills the balloon too');
  assert.match(ui,/dialog\.ui-message\.ui-balloon\.ui-no-motion\{animation:none!important\}/);

  // The head balloon follows the same rule: swap contents, animate ends only.
  const headTs=read('../packages/runtime-phaser/head-layer.ts');
  assert.match(headTs,/show\(u,sign,b,!u\.shown\)/,'only the first opening rises; a swap replaces contents');
  assert.match(headTs,/if\(!sign&&u\.shown&&!still\(\)\)/,'leaving crumples only when nothing follows');
  assert.match(headTs,/if\(animate&&!still\(\)\)/,'reduced motion swaps and opens still');
});

test('the spoken balloon is the standard white UI balloon with dark ink',()=>{
  const ui=read('../packages/runtime-phaser/ui.css');
  assert.match(ui,/dialog\.ui-message\.ui-balloon\{background:#fff;color:#2b2350;border:3px solid #2b2350;border-radius:18px\}/,
    'white body, navy 3px border, 18px corners, dark ink');
  assert.match(ui,/dialog\.ui-message\.ui-balloon::after\{background:#fff;border-right:3px solid #2b2350;border-bottom:3px solid #2b2350\}/,
    'the tail is white with the same border');
  assert.match(ui,/dialog\.ui-balloon #speaker\{color:#2b2350\}/,'the name is dark ink, never pink');
  assert.match(ui,/dialog\.ui-balloon button\{background:#fff;color:#2b2350;border:2px solid #2b2350\}/,
    'continue and choices are white with dark letters');
  assert.match(ui,/dialog\.ui-balloon \.ui-face\{background-color:#fff;border:3px solid #2b2350;color:#2b2350\}/,
    'the portrait sits on white');
  // The theme colours and the name colour never dress a spoken balloon,
  // and narrator boxes and popups keep the theme (rules are balloon-scoped).
  const dialogue=read('../packages/runtime-phaser/dialogue.ts');
  assert.match(dialogue,/if\(!balloon\)\[look\.background,look\.textColor,look\.borderColor\]/);
  assert.match(dialogue,/speaker\.style\.color=balloon\?'':who\?\.nameColor\?\?''/);
  assert.doesNotMatch(ui,/dialog\.ui-popup\{[^}]*#fff/,'popups are not repainted white');
});

test('dialogue text is large enough to read at game distance',()=>{
  const ui=read('../packages/runtime-phaser/ui.css');
  assert.match(ui,/dialog\.ui-message\{[^}]*font:24px\/1\.4 var\(--ui-font\)[^}]*width:min\(520px,92vw\)[^}]*\}/,
    'the spoken line is 24px in a wider box');
  assert.match(ui,/dialog\.ui-message #speaker\{[^}]*font-size:20px/,'the speaker name grows with the line');
  assert.match(ui,/dialog\.ui-message button\{[^}]*font:700 20px var\(--ui-font\)/,'choices stay readable too');
  assert.match(ui,/dialog\.ui-balloon\{[^}]*width:min\(400px,92vw\)\}/,'the anchored balloon widens for the larger text');
  // The inline look size wins over the stylesheet: the default itself is
  // 24px, or every spoken line would shrink back under the CSS.
  const uiTs=read('../packages/core/ui.ts');
  assert.match(uiTs,/defaultLook:Look=\{[^}]*fontSize:24/,'the default look speaks at 24px');
  assert.match(uiTs,/id:'grito'[^}]*fontSize:28/,'a shout is still bigger than speech');
  const head=read('../packages/runtime-phaser/head-layer.css');
  assert.match(head,/\.hl-words\{font:800 24px\/1\.35/,'a whole ambient phrase uses the same reading size');
});

test('cold shows the UI kit snowflake in ice blue, never the freezing face',()=>{
  const sim=read('../packages/studio/sim-view.ts');
  assert.doesNotMatch(sim,/🥶/,'no freezing-face emoji left');
  assert.match(sim,/id==='need:cold'\?\{icon:'',kit:'snow' as const,kitColor:'#2e9bd6'\}/,
    'cold maps to the kit snowflake in ice blue');
  const hud=read('../packages/runtime-phaser/game-hud.ts');
  assert.match(hud,/cold:\['snow',tx\('hud\.com_frio'\)\]/,'the same snow as the resident card');
  const headTs=read('../packages/runtime-phaser/head-layer.ts');
  assert.match(headTs,/kit\?:keyof typeof icons;kitColor\?:string/,'head art carries a kit icon generically');
  assert.match(headTs,/if\(a\.kit\)return icon\(a\.kit,32,a\.kitColor\)/,'the balloon draws the kit icon');
  const headCss=read('../packages/runtime-phaser/head-layer.css');
  assert.match(headCss,/\.hl-bubble \.gh-icon\{display:inline-flex;flex:none\}/);
});
