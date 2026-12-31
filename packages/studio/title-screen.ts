/** Title screen: Continuar / Novo jogo / Opções over a small living clone of the
 *  starting scene — a crop of the real map with a few of the cast wandering,
 *  meeting and chatting. Nothing here touches the game behind it: the diorama
 *  has its own agents and never saves, orders or ages anyone. See docs/TITLE.md. */
import type {Project} from '../core/model.ts';
import {titlePlan,titleStep,titleSky,type TitleSay} from '../core/title-screen.ts';
import {LOADING_REVEAL_EVENT} from '../core/loading.ts';
import {skyColor} from '../core/weather.ts';
import {windAt,windAnswer,windRulesOf} from '../core/wind.ts';
import {sunShadow,lampFlicker} from '../core/lighting.ts';
import {rainbowArcs} from '../core/rainbow.ts';
import {drawScene,imageOf,type Actor} from './canvas.ts';
import {createParticles} from './particles.ts';
import {canvasPen} from '../runtime-phaser/pen.ts';
import {h} from './dom.ts';
import {playerPrefs,applyMenuQuality} from '../runtime-phaser/prefs.ts';
import {createCursors} from '../runtime-phaser/cursors.ts';
import {createHeadLayer,type Head,type HeadBubble} from '../runtime-phaser/head-layer.ts';
import {mediaUrl} from '../runtime-phaser/game-media.ts';
import './title.css';

export type TitleHost={project:Project;hasSave:boolean;
  /** Under Continuar: the last partida's island and day/hour. */
  continueSub?:string;
  onContinue:()=>void;onLoad?:()=>void;onNew:()=>void;onOptions:(host:HTMLElement)=>void};
/** Mounts the title over `parent` (the play viewport). `leave()` plays the
 *  transition into the game and removes it; `dispose()` removes it at once. */
export function mountTitle(parent:HTMLElement,host:TitleHost){
  const plan=titlePlan(host.project);
  const canvas=h('canvas',{className:'title-scene',ariaHidden:'true'}) as HTMLCanvasElement;
  const name=host.project.settings?.title?.name??host.project.title;
  const wave=h('span',{className:'title-wave',ariaHidden:'true'});
  wave.innerHTML='<svg viewBox="0 0 320 26" preserveAspectRatio="none"><path d="M4 16 Q 44 4 84 14 T 164 14 T 244 14 T 316 12" fill="none" stroke="#17a8c8" stroke-width="9" stroke-linecap="round"/></svg>';
  const button=(label:string,main:boolean,run:()=>void,disabled=false)=>{
    const b=h('button',{type:'button',className:'title-btn'+(main?' main':''),onclick:run},label) as HTMLButtonElement;
    b.disabled=disabled;if(disabled)b.title='Nenhum save ainda';return b;
  };
  const options=h('div',{className:'gh title-options',hidden:true});
  let current=host;
  const logoSrc=host.project.settings?.title?.logo;
  const logo=logoSrc?h('h1',{className:'title-logo picture'},
      h('img',{src:logoSrc.startsWith('data:')?logoSrc:mediaUrl(logoSrc),alt:name}))
    :h('h1',{className:'title-logo'},name,wave);
  const menu=h('div',{className:'title-menu'},logo);
  /* Continuar (with the last partida under it), Carregar jogo, Novo jogo,
     Opções. Rebuilt when the saves finish opening behind the loading
     screen, so the menu never guesses whether a partida exists. */
  const renderMenu=()=>{
    const focused=menu.contains(document.activeElement);
    menu.replaceChildren(logo,
      button('Continuar',current.hasSave,()=>current.onContinue(),!current.hasSave),
      ...(current.hasSave&&current.continueSub
        ?[h('div',{className:'title-sub'},current.continueSub)]:[]),
      button('Carregar jogo',false,()=>current.onLoad?.(),!current.hasSave||!current.onLoad),
      button('Novo jogo',!current.hasSave,()=>current.onNew()),
      button('Opções',false,()=>{options.hidden=false;current.onOptions(options);}));
    menu.querySelectorAll<HTMLButtonElement>('.title-btn')
      .forEach((b,i)=>b.style.setProperty('--cascade',String(i)));
    if(focused)menu.querySelector<HTMLButtonElement>('.title-btn.main')?.focus({preventScroll:true});
  };
  renderMenu();
  const veil=h('div',{className:'title-veil',ariaHidden:'true'});
  /* The game's own head layer over the scene, under the menu and the veil:
     the title chat balloon is the standard balloon, not a canvas copy. */
  const headHost=h('div',{className:'title-heads',ariaHidden:'true'});
  const heads=createHeadLayer(headHost,()=>{});
  const root=h('div',{className:'title-screen',role:'dialog',ariaLabel:name},canvas,headHost,menu,options,veil);
  /* The game's own cursors from the first moment: the pointing glove over
     the scene, the open hand over the buttons — not the system arrow. */
  const cursors=createCursors(()=>undefined,paintCursors);
  function paintCursors(){
    root.style.setProperty('--cur-normal',cursors('normal'));
    root.style.setProperty('--cur-hand',cursors('hand'));
  }
  paintCursors();
  parent.append(root);applyMenuQuality(root);
  /* Arrow keys walk the menu, like the rest of the game. */
  menu.addEventListener('keydown',e=>{
    if(e.key!=='ArrowDown'&&e.key!=='ArrowUp')return;
    const items=Array.from(menu.querySelectorAll<HTMLButtonElement>('.title-btn:not(:disabled)'));
    const at=items.indexOf(document.activeElement as HTMLButtonElement);
    if(at<0)return;e.preventDefault();
    items[(at+(e.key==='ArrowDown'?1:-1)+items.length)%items.length].focus();
  });
  const prefs=playerPrefs(),still=!prefs.motion;
  /* Head height per agent, the same measure the game puts its balloon on. */
  const tallOf=new Map(plan.agents.map(a=>{
    const model=(host.project.characters??[]).find(c=>'title-'+c.id===a.id);
    return [a.id,model?.sprite?model.sprite.frames[0].h*model.sprite.anchor.y*model.scale:plan.scene.tileSize*.6] as const;
  }));
  /* The game's own ambient layer over the diorama: falling leaves and
     petals, pollen, spores off the glowing mushrooms, coloured butterflies
     and birds, bees, gulls, crabs, anthills, nests, foam and living water.
     The title keeps its own fireflies and rain rings, so those two stay off
     in the layer and nothing doubles. */
  const particles=createParticles();
  const sheetOf=(ref?:string)=>{
    const [packId,propId]=ref?.split(':')??[],pack=host.project.packs?.find(k=>k.id===packId),
      def=pack?.props.find(d=>d.id===propId),set=pack?.images.find(i=>i.id===def?.image);
    return set?imageOf({image:set.src}):undefined;
  };
  let frame=0,last=0,drawn=0,gone=false,elapsed=0,interval=50;
  const draw=(now:number)=>{
    if(gone)return;
    frame=requestAnimationFrame(draw);
    /* Twenty frames a second is plenty for a menu diorama. Reduced motion
       holds one picture (refreshed slowly so late images arrive); a slow
       machine steps the rate down instead of stuttering — the cast still
       walks at the same speed, the scene just paints less often. */
    if(now-drawn<(still?1000:interval)||document.hidden)return;
    const started=performance.now();
    const seconds=last?Math.min(.1,(now-last)/1000):0;last=now;drawn=now;
    if(!still){titleStep(plan,seconds,now);elapsed+=seconds;}
    /* A compressed day over the little island: day, a short rain, thirty
       seconds of sunset, then night with lamps and fireflies, and dawn.
       Reduced motion holds a calm late afternoon instead. */
    const sky=still?titleSky(8):titleSky(elapsed),rules=host.project.settings?.sky;
    const rain=sky.rain*(prefs.weather==='reduced'?.35:1);
    const mixColor=(a:string,b:string,f:number)=>'#'+[1,3,5].map(k=>Math.round(parseInt(a.slice(k,k+2),16)*(1-f)+parseInt(b.slice(k,k+2),16)*f).toString(16).padStart(2,'0')).join('');
    const ambient=mixColor(skyColor(sky.hour,'clear',rules),skyColor(sky.hour,'rain',rules),rain);
    const night=sky.lamp>.45;if(root.classList.contains('night')!==night)root.classList.toggle('night',night);
    if(root.dataset.phase!==sky.phase)root.dataset.phase=sky.phase;
    applyMenuQuality(root); /* Opções may have just changed the image quality */
    const actors:Actor[]=plan.agents.map(a=>({id:a.id,name:a.name,x:a.x,y:a.y,
      facing:a.facing,moving:a.moving,progress:0}));
    /* The same living scene as the game: animated sea and foam, soft sand edge,
       sun shadows, breeze on the boat and trees, daylight. */
    // The shared wind (docs/WIND.md) leans grass and trees the way it blows; the diorama runs its own little day.
    const windRules=windRulesOf(host.project),weather=host.project.settings?.sky?.weather;
    const air=!still&&windRules&&weather?windAt({seed:host.project.id,rules:windRules,weather,absHour:24+sky.hour,x:plan.view.x+plan.view.w/2,y:plan.view.y+plan.view.h/2}):undefined;
    drawScene(canvas,host.project,plan.scene,{view:plan.view,indexed:true,actors,names:false,overheads:false,
      lights:true,ambient,wind:still?undefined:.3+rain*.75,windVector:air?{x:air.x,y:air.y,speed:air.speed,lean:windAnswer(windRules,'grama',air).lean,treeLean:windAnswer(windRules,'arvore',air).lean,sway:windAnswer(windRules,'grama',air).sway}:undefined,
      lampLevel:sky.lamp,lampBlink:!still&&prefs.weather!=='reduced',
      extras:plan.boat?[plan.boat]:[],sun:sunShadow(sky.hour,rules)});
    /* Ambient life, in map pixels under the same view transform drawScene
       used. The showcase sea rides the compressed day: crystal by day,
       surf in the rain, lake mist and dew at dawn, a full moon and the
       glowing shallows at night, falling stars ringing the water. */
    {
      const g0=canvas.getContext('2d')!,tile=plan.scene.tileSize,
        scale=canvas.width/(plan.view.w*tile),art=host.project.settings?.shoreArt;
      g0.setTransform(scale,0,0,scale,-plan.view.x*tile*scale,-plan.view.y*tile*scale);
      particles.draw(canvasPen(g0),{project:host.project,map:plan.scene,actors,
        glows:[],dark:sky.lamp>.45,fireflies:0,rainRings:false,
        weather:rain>.5?'rain':'clear',motion:!still,sheet:sheetOf,
        water:{foam:sheetOf(art?.foam),ripples:sheetOf(art?.ripples),spot:sheetOf(art?.spot)},
        afloat:plan.boat?[{x:plan.boat.x,y:plan.boat.y,w:plan.boat.w,h:plan.boat.h}]:[],
        lampLevel:sky.lamp,dew:still?0:sky.dew,meteors:sky.meteors>.05,
        fullMoon:sky.phase==='night',
        sea:{crystal:sky.phase==='day'?.7:0,lakeMist:sky.phase==='dawn'?.6:0,
          surf:rain*.5,bioluminescence:still?0:sky.bioluminescence},
        wind:air?()=>air:undefined,
        surfaceAt:pt=>{
          const m=plan.scene.materials?.[Math.floor(pt.y)*plan.scene.width+Math.floor(pt.x)]??'';
          return m.endsWith(':agua')||m.endsWith(':rio')?'agua':m.endsWith(':areia')?'areia':'grama';
        },
        view:plan.view},still?0:seconds);
      g0.setTransform(1,0,0,1,0,0);g0.globalAlpha=1;
    }
    /* Weather and night life over the scene, in canvas pixels. */
    const g=canvas.getContext('2d')!,t=plan.scene.tileSize*plan.view.scale;
    g.setTransform(1,0,0,1,0,0);
    const W=canvas.width,H=canvas.height,hash=(n:number)=>{const v=Math.sin(n*127.1+311.7)*43758.5453;return v-Math.floor(v);};
    if(!still&&(rain>.02||sky.phase==='sunset')){
      /* Soft cloud shadows drifting over the island while it rains. */
      g.save();g.fillStyle=`rgba(38,48,78,${.10*rain+.05*(sky.phase==='sunset'?1:0)})`;
      for(let i=0;i<5;i++){const cx=((hash(i*3+1)*1.3+elapsed*.008*(1+i*.2))%1.3-.15)*W,cy=hash(i*7+2)*H*.75;
        g.beginPath();g.ellipse(cx,cy,W*.16,H*.09,-.12,0,Math.PI*2);g.fill();}
      g.restore();
    }
    if(sky.stars>.02){
      /* Moonlight sheen and star sparkle on the sea, top-down like the scene. */
      g.save();g.globalCompositeOperation='lighter';
      const sheen=g.createRadialGradient(W*.08,H*.92,0,W*.08,H*.92,W*.55);
      sheen.addColorStop(0,`rgba(165,190,225,${.11*sky.stars})`);sheen.addColorStop(1,'rgba(165,190,225,0)');
      g.fillStyle=sheen;g.fillRect(0,0,W,H);
      for(let i=0;i<70;i++){const x=hash(i*13+4)*W*.42,y=H*.55+hash(i*17+9)*H*.45,
        tw=.35+.65*Math.abs(Math.sin(now/700+i*1.7));
        g.fillStyle=`rgba(220,238,255,${.5*sky.stars*tw})`;g.fillRect(x,y,2,2);}
      g.restore();
    }
    if(sky.rainbow>.02&&!still){
      /* A rainbow lingering right after the title rain passes. */
      g.save();g.globalAlpha=sky.rainbow;g.lineCap='round';
      const {cx,cy,arcs}=rainbowArcs(W,H);
      for(const arc of arcs){g.globalAlpha=sky.rainbow*arc.alpha;g.strokeStyle=arc.color;g.lineWidth=arc.width;
        g.beginPath();g.arc(cx,cy,arc.radius,Math.PI,Math.PI*2);g.stroke();}
      g.restore();
    }
    if(sky.meteors>.02&&!still){
      /* Falling stars over the night sea, each on its own beat. */
      g.save();g.globalCompositeOperation='lighter';g.lineCap='round';
      for(let i=0;i<5;i++){
        const life=(elapsed/2.6+hash(i*31+7))%1;
        if(life>.45)continue;
        const fade=Math.sin(life/.45*Math.PI)*sky.meteors,
          x=W*(.08+hash(i*17+3)*.6)+life*W*.16,y=H*(.06+hash(i*23+5)*.3)+life*H*.14,
          len=t*(1.6+hash(i*7)*1.4);
        const grad=g.createLinearGradient(x,y,x+len*.8,y-len*.6);
        grad.addColorStop(0,`rgba(255,255,255,${.9*fade})`);
        grad.addColorStop(1,'rgba(140,200,255,0)');
        g.strokeStyle=grad;g.lineWidth=Math.max(1.5,t*.045);
        g.beginPath();g.moveTo(x,y);g.lineTo(x+len*.8,y-len*.6);g.stroke();
      }
      g.restore();
    }
    if(rain>.02&&!still){
      /* Rain: slanted drops and little rings where they land. */
      g.save();g.strokeStyle=`rgba(215,238,255,${.55*rain})`;g.lineWidth=Math.max(1,t*.025);g.beginPath();
      const drops=Math.floor(150*rain);
      for(let i=0;i<drops;i++){const fall=(hash(i*3+5)+elapsed*(.55+hash(i)*.35))%1,
          x=(hash(i*11+1)+fall*.08)%1*W,y=fall*H,len=t*(.32+hash(i*7)*.25);
        g.moveTo(x,y);g.lineTo(x-len*.22,y+len);}
      g.stroke();g.strokeStyle=`rgba(225,246,255,${.4*rain})`;g.lineWidth=Math.max(1,t*.02);
      for(let i=0;i<36*rain;i++){const life=(hash(i*19+3)+elapsed*1.4)%1,x=hash(i*23+8)*W,y=hash(i*29+6)*H;
        g.beginPath();g.ellipse(x,y,t*.16*life,t*.07*life,0,0,Math.PI*2);g.stroke();}
      g.restore();
    }
    if(sky.fireflies>.02){
      /* Green fireflies in layers, only on a clear night, like the game's. */
      g.save();g.globalCompositeOperation='lighter';
      for(const f of plan.fireflies){
        const drift=still?0:elapsed,fade=sky.fireflies*(.25+.75*Math.pow(Math.max(0,Math.sin(drift*.7+f.seed*9)),2));
        if(fade<.03)continue;
        const x=(f.x-plan.view.x+.5+Math.sin(drift*.5+f.seed*7)*.35)*t,
              y=(f.y-plan.view.y+.5+Math.cos(drift*.4+f.seed*11)*.3)*t;
        for(const [r,color,a] of [[.46,'31,227,92',.16],[.23,'92,255,120',.34],[.05,'220,255,228',.9]] as const){
          const glow=g.createRadialGradient(x,y,0,x,y,t*r);
          glow.addColorStop(0,`rgba(${color},${a*fade})`);glow.addColorStop(1,`rgba(${color},0)`);
          g.fillStyle=glow;g.beginPath();g.arc(x,y,t*r,0,Math.PI*2);g.fill();}
      }
      g.restore();
    }
    if(plan.lamps.length){
      /* Fallback lamp posts for a project with no lamp art of its own. */
      g.save();
      for(const [i,l] of plan.lamps.entries()){
        const x=(l.x-plan.view.x+.5)*t,base=(l.y-plan.view.y+1)*t,top=base-t*1.55;
        const level=sky.lamp*(still||prefs.weather==='reduced'?1:lampFlicker('title-lamp-'+i,now));
        if(level>.02){g.globalCompositeOperation='lighter';
          const glow=g.createRadialGradient(x,top,0,x,top,t*2.1);
          glow.addColorStop(0,`rgba(255,214,130,${.42*level})`);glow.addColorStop(1,'rgba(255,214,130,0)');
          g.fillStyle=glow;g.beginPath();g.arc(x,top,t*2.1,0,Math.PI*2);g.fill();g.globalCompositeOperation='source-over';}
        g.strokeStyle='#3b3350';g.lineWidth=Math.max(3,t*.09);g.beginPath();g.moveTo(x,base);g.lineTo(x,top);g.stroke();
        g.fillStyle=level>.02?`rgba(255,224,150,${.35+.65*level})`:'#cfd6dd';
        g.strokeStyle='#2b2250';g.lineWidth=Math.max(2,t*.045);
        g.beginPath();g.roundRect(x-t*.17,top-t*.2,t*.34,t*.4,t*.08);g.fill();g.stroke();
        g.fillStyle='#2b2250';g.beginPath();g.moveTo(x-t*.24,top-t*.2);g.lineTo(x,top-t*.38);g.lineTo(x+t*.24,top-t*.2);g.closePath();g.fill();
      }
      g.restore();
    }
    /* One speech balloon at a time, through the game's head layer: fed the
       speaker's head each frame, it rises uncrumpling, crumples away when
       the turn ends, and the neighbour's rises after the quiet beat the
       chat timing already leaves (core/title-screen.ts). Positions map
       canvas pixels to the screen through the same cover crop the scene
       canvas gets, and the scale is the game's own. */
    const rw=root.clientWidth,rh=root.clientHeight;
    if(rw&&rh&&canvas.width&&canvas.height){
      const k=Math.max(rw/canvas.width,rh/canvas.height),
        ox=(rw-canvas.width*k)/2,oy=(rh-canvas.height*k)/2;
      const list:Head[]=plan.agents.map(a=>{
        const chat=a.chat,speaking=chat&&chat.speaker===a.id&&now>=chat.from
          &&now<(chat.speaker===chat.a?chat.swap:chat.until)?chat:undefined;
        const feet=oy+(a.y-plan.view.y+.5)*t*k;
        /* The same signs as a normal ambient chat in the game: the forming
           dots, or a UI-kit icon — never a glyph or emoji of the title's own. */
        const say:TitleSay|undefined=speaking
          ?speaking.speaker===speaking.a?speaking.say:speaking.otherSay:undefined;
        const bubble:HeadBubble|undefined=!say?undefined:say==='dots'?{dots:true}
          :{icons:[{icon:'',kit:say,...say==='heart'?{kitColor:'#e7433a'}:{}}]};
        return {id:a.id,x:ox+(a.x-plan.view.x+.5)*t*k,feet,top:feet-(tallOf.get(a.id)??t*.6)*k,cell:t*k,
          bubble,gains:[]};
      });
      heads.update(list,Math.max(.6,Math.min(rw/1280,rh/800))*playerPrefs().uiScale/100);
    }
    const cost=performance.now()-started;
    interval=cost>50?100:cost>34?66:50;
  };
  frame=requestAnimationFrame(draw);
  /* Born from white: the veil fades slowly off the island, the options
     cascade in, and the logo comes last out of a white glow (title.css).
     Reduced motion shows everything at once; the menu takes no click or
     focus until the options are there. */
  const opening=!still&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
  let revealTimer=0;
  const beginOpening=()=>{
    if(gone||root.classList.contains('opening'))return;
    root.classList.remove('waiting');root.classList.add('opening','locked');menu.inert=true;
    menu.querySelectorAll<HTMLButtonElement>('.title-btn').forEach((b,i)=>b.style.setProperty('--cascade',String(i)));
    setTimeout(()=>{root.classList.remove('locked');menu.inert=false;
      if(!gone)menu.querySelector<HTMLButtonElement>('.title-btn.main')?.focus({preventScroll:true});},1900);
    setTimeout(()=>root.classList.remove('opening'),4400);
  };
  if(opening&&document.querySelector('.game-loading:not(.done)')){
    /* A loading screen is up: wait white and still behind it. The opening
       only begins when that screen fades back to white and reveals this
       one, so the sequence is seen, not spent hidden. The long fallback
       keeps a stuck screen from holding the title forever. */
    root.classList.add('waiting');menu.inert=true;
    const reveal=()=>{clearTimeout(revealTimer);beginOpening();};
    window.addEventListener(LOADING_REVEAL_EVENT,reveal,{once:true});
    revealTimer=window.setTimeout(()=>{window.removeEventListener(LOADING_REVEAL_EVENT,reveal);beginOpening();},20000);
  }else if(opening)beginOpening();
  else menu.querySelector<HTMLButtonElement>('.title-btn.main')?.focus({preventScroll:true});
  const dispose=()=>{gone=true;clearTimeout(revealTimer);cancelAnimationFrame(frame);root.remove();};
  return {root,dispose,
    /** The saves opened (or changed): refresh Continuar/Carregar in place. */
    update:(next:Partial<TitleHost>)=>{current={...current,...next};renderMenu();},
    /** Fade to white and settle, then remove: the loading screen that
        follows is entered from that same white, with no cut. */
    leave:()=>new Promise<void>(done=>{
      if(still){dispose();done();return;}
      root.classList.add('leaving');
      setTimeout(()=>{dispose();done();},680);
    })};
}
