/** "Testar jogo": play with the keyboard, watch characters work, and optionally give orders. */
import {startGlide,jumps,glide,limitPan,type Glide} from './motion.ts';
import {findRecipe} from '../core/builtin-effects.ts';
import {mountHud} from '../runtime-phaser/game-hud.ts';
import '../runtime-phaser/game-hud.css';
import {taggedAt,isTagged} from '../core/tags.ts';
import {createCursors} from '../runtime-phaser/cursors.ts';
import {createPadCursor} from '../runtime-phaser/pad-cursor.ts';
import {playMusic,stopMusic} from './game-music.ts';
import {rumble} from '../runtime-phaser/rumble.ts';
import {TASTE_REACTION} from '../core/social.ts';
import {isWater} from '../core/fishing.ts';
import {fishArt,fishDisplay} from '../core/fish-sprite.ts';
import {createFishingFx} from './fishing-fx.ts';
import {Game} from '../core/game.ts';
import type {GameEvent,GameSave} from '../core/game.ts';
import {skillLevel} from '../core/simulation.ts';
import {sellsFrom} from '../core/storage.ts';
import {key} from '../core/model.ts';
import type {Point} from '../core/model.ts';
import {history,entityIds} from './store.ts';
import {EventRunner} from '../core/events.ts';
import {h,iconButton,select} from './dom.ts';
import {createCollectFx} from './collect-fx.ts';
import {createNeedFx} from './need-fx.ts';
import {createGameSfx} from './game-sfx.ts';
import type {PropFx} from './canvas.ts';
import {drawScene,cellAt,warmScene} from './canvas.ts';
import {yardPicture,artVersion} from '../runtime-phaser/house-art.ts';
import {newHouse,placeProblem,HOUSE_GROUND,HOUSE_PATH,DOOR_X} from '../core/houses.ts';
import {doorMotion} from '../runtime-phaser/door-motion.ts';
import {playEvent,eventRunning,resetEventState,cancelEvent,stage,eventRunner,restoreEventState} from './preview.ts';
import {previewPort} from './preview-port.ts';
import {movementPort} from '../core/event-movement.ts';
import {worldPort,emotes,animationPose} from '../core/event-world.ts';
import type {ActorAnimation} from '../core/event-world.ts';
import {Parallels} from '../core/parallel.ts';
import {screenEffects} from '../runtime-phaser/extensions.ts';
import {startStorm} from './weather-fx.ts';
import {introFrame,INTRO} from './intro.ts';
import {skyColor,isNight} from '../core/weather.ts';
import {systemsOn} from './systems-view.ts';
import {controlsOf} from '../core/input.ts';
import {projectSettings} from '../core/model.ts';
import {uiOf} from '../core/ui.ts';
import {renderScreen} from '../runtime-phaser/ui.ts';
import type {ButtonAction} from '../runtime-phaser/ui.ts';
import {Input,dialogInput} from '../runtime-phaser/input.ts';
import {playerPrefs} from '../runtime-phaser/prefs.ts';
import {defaultUi} from '../core/ui.ts';
import type {App} from './main.ts';
let SAVE='freedom:studio:game:v1';
/** The opening scene while it plays; survives the redraws of the screen. */
let intro:{ms:number;camp:boolean}|undefined,stopIntroRain:(()=>void)|undefined;
let game:Game|null=null,built='',selected='',target='',timer=0,speed=300,priority=50,repeat=1,paused=false,pending='';
const log:string[]=[];
let input:Input|null=null,frame=0;
let parallels:Parallels|undefined,overlays:ReturnType<typeof screenEffects>|undefined,stopStorm:(()=>void)|undefined;
export const requestEvent=(id:string)=>{pending=id;};
/** Pause from outside the simulation (the button beside PARAR): freezes without leaving the test. */
let hud:ReturnType<typeof mountHud>|undefined;
let applyPause:((value:boolean)=>void)|undefined;
let listeners:AbortController|undefined;
export const isPaused=()=>paused;
export function setPaused(value:boolean){paused=value;applyPause?.(value);}
export function stopSimulation(){stopIntroRain?.();stopIntroRain=undefined;listeners?.abort();listeners=undefined;clearInterval(timer);timer=0;cancelAnimationFrame(frame);frame=0;input?.dispose();input=null;stage.head=stage.actions=stage.finish=undefined;parallels?.stop();parallels=undefined;overlays?.dispose();overlays=undefined;stopStorm?.();stopStorm=undefined;applyPause=undefined;hud?.dispose();hud=undefined;stopMusic();}
export function simView(app:App):Node[]{
  stopSimulation();
  if(app.player)SAVE='freedom:play:'+history.current.project.id;
  const doc=history.current,signature=JSON.stringify([doc.project,doc.rules]);
  const fresh=()=>{game=new Game(doc.project,doc.rules);built=signature;log.length=0;selected=game.playerId;resetEventState();intro=doc.project.settings?.start?.intro?{ms:0,camp:false}:undefined;};
  if(signature!==built||!game){try{game=null;fresh();}catch(e){app.message(e);return [h('div',{className:'panel'},h('p',{},'O teste não pôde começar.'),iconButton('back','Voltar ao mapa',()=>app.go('scene'),{},true))];}}
  // The opening scene has only the storm: the music comes in once the camp has faded in.
  const music=()=>playMusic(intro&&intro.ms<INTRO.clear?undefined:doc.project.settings?.music);
  music();
  /* `canvas` is the box of the whole map (camera, pointer, anchors); `surface` only paints the part on screen. */
  const canvas=h('div',{className:'world'}),surface=h('canvas'),floor=h('canvas',{className:'ground'}),night=h('canvas',{className:'night'}),above=h('canvas',{className:'above'}),tip=h('div',{className:'order-tip',hidden:true}),info=h('div'),logList=h('ul',{className:'log'});
  const orders=systemsOn().includes('orders'),names=()=>new Map(game!.characters().map(c=>[c.id,c.name]));
  game!.variables=()=>eventRunner().read();
  const effects=overlays=screenEffects(()=>canvas),hops=new Map<string,number>();
  let actionEffect:(id:string,owner:string)=>Promise<void>=async()=>{};
  const sleep=(ms:number,signal?:AbortSignal)=>new Promise<void>((resolve,reject)=>{
    signal?.throwIfAborted();
    let left=ms,before=performance.now(),t=0;
    const stop=()=>{clearTimeout(t);reject(signal!.reason);};
    const tick=()=>{const now=performance.now();if(!paused)left-=now-before;before=now;
      if(left>0)t=window.setTimeout(tick,Math.min(50,Math.max(1,left)));else{signal?.removeEventListener('abort',stop);resolve();}};
    t=window.setTimeout(tick,Math.min(50,ms));
    signal?.addEventListener('abort',stop,{once:true});
  });
  const movement=(parallel:boolean)=>movementPort(game!,{parallel,sleep,changed:(id,jump)=>{if(jump)hops.set(id,performance.now()+340);else update();}});
  const world=(parallel:boolean)=>worldPort(game!,{parallel,changed:()=>update()});
  const poses=new Map<string,{name:ActorAnimation;start:number;ms:number}>();
  let saveRequested=false;
  const saveNow=()=>{localStorage.setItem(SAVE,JSON.stringify(game!.save(eventRunner().snapshot())));app.message('Partida salva.');};
  stage.actions={...movement(false),...world(false),
    emote:(who,emote,ms,signal)=>{game!.actorCell(who);return effects.emote(emotes[emote],()=>stage.head?.(who,''),ms,signal);},
    animateActor:async(who,name,ms,signal)=>{game!.actorCell(who);poses.set(who,{name,start:performance.now(),ms});try{await sleep(ms,signal);}finally{poses.delete(who);}},
    showImage:async(id,source,position,width)=>effects.image(id,source,position,width),clearImage:async id=>effects.clearImage(id),
    saveGame:async()=>{saveRequested=true;},
    transferPlayer:async(sceneId,x,y)=>{
      if(sceneId!==game!.mapId)game!.travelTo(sceneId,{x,y});else await movement(false).teleportActor(game!.playerId,x,y);
      update();
    },
    setCutscene:async on=>effects.cutscene(on),runExtension:(name,params,signal)=>effects.run(name,params,signal),clearExtensions:async()=>effects.clear()};
  stage.finish=()=>effects.cutscene(false);
  actionEffect=async(id,owner)=>{
    const recipe=findRecipe(doc.recipes,id);if(!recipe)return app.message('Efeito não encontrado: '+id);
    const port=previewPort({showDialogue:async()=>{}},()=>{},{...stage.actions,...movement(true),...world(true)});
    try{await new EventRunner().run(recipe,port,entityIds(doc.project),doc.recipes.filter(r=>r!==recipe),{owner});}catch(e){app.message(e);}
  };
  parallels=new Parallels(eventRunner(),async(page,runner)=>{
    const recipe=doc.recipes.find(r=>r.id===page.eventId);if(!recipe)throw Error('Evento não encontrado: '+page.eventId);
    const port=previewPort({showDialogue:async()=>{}},()=>{},{...stage.actions,...movement(true),...world(true)});
    await runner.run(recipe,port,entityIds(doc.project),doc.recipes.filter(r=>r!==recipe),{owner:page.owner,parallel:true});
  },e=>app.message(e));
  // What is on screen glides towards the simulation, so nobody jumps from cell to cell.
  const shown=new Map<string,Glide&{facing:'down'|'up'|'left'|'right';until:number}>();
  /** Footsteps are heard only near the middle of a zoomed-in view. */
  const earshot=(x:number,y:number)=>{
    const g=game!,cx=(.5-cam.x/(cam.zoom*100))*g.map.width-.5,cy=(.5-cam.y/(cam.zoom*100))*g.map.height-.5;
    return Math.max(0,Math.min(1,(cam.zoom*(canvas.offsetWidth/g.map.width||28)-42)/16))*Math.max(0,1-Math.hypot(x-cx,y-cy)/7);
  };
  /** Residents crossing their doors, and those already inside. */
  const doors=new Map<string,{house:string;entering:boolean;start:number}>();
  const doorStep=(id:string,inside:string|undefined)=>{
    let d=doors.get(id);const now=performance.now();
    if(inside&&!d?.entering)doors.set(id,d={house:inside,entering:true,start:now});
    else if(!inside&&d?.entering)doors.set(id,d={house:d.house,entering:false,start:now});
    if(!d)return;
    const m=doorMotion(d.entering,now-d.start);if(m.done&&!d.entering){doors.delete(id);return;}
    return {house:d.house,entering:d.entering,...m};
  };
  const actors=(seconds:number)=>{
    const g=game!,houses=g.houseList(),plan=doc.project.settings?.start?.intro;
    // Before the camp only the newcomer is shown, wherever the scene puts them.
    if(intro&&!intro.camp&&plan){
      const f=introFrame(plan,intro.ms);
      return g.characters().filter(c=>c.id===g.playerId).map(({eating:_e,site:_s,product:_p,inside:_i,...c})=>
        ({...c,x:f.actor.x,y:f.actor.y,facing:f.facing,moving:f.moving,label:'',progress:0,badge:undefined,needs:undefined}));
    }
    return g.characters().map(({eating,site,product,inside,...base})=>{
      // Eating shows the food itself; a recipe shows the dish; a building carries its own bar.
      const c={...base,...(eating?{label:'',progress:0}:{}),...(product?{label:'',badge:{icon:itemIcon(product),image:itemView(product).image}}:{}),...(site?{label:'',progress:0}:{}),...(eating?{eating:{progress:eating.progress,icon:itemIcon(eating.item),image:itemView(eating.item).image}}:{})};
      // A hop lifts the drawing for a moment.
      const up=Math.max(0,(hops.get(c.id)??0)-performance.now()),lift=up?Math.sin(up/340*Math.PI)*.45:0;
      const acting=poses.get(c.id),pose=acting&&animationPose(acting.name,Math.min(1,(performance.now()-acting.start)/Math.max(1,acting.ms)));
      // Cooking is done right up against the fire, from whichever side.
      const near=c.workVisual?.motion==='stir'&&c.workTarget?{x:Math.sign(c.workTarget.x-c.x),y:Math.sign(c.workTarget.y-c.y)}:undefined;
      const posed=(x:number,y:number,facing:'down'|'up'|'left'|'right'='down',moving=false)=>({...c,x:x+(pose?.dx??0),y:y-lift+(pose?.dy??0),angle:pose?.angle,scale:pose?.scale,facing,moving});
      if(c.id===g.playerId&&!g.observer&&!eventRunning()){const p=g.precise;shown.set(c.id,{...startGlide(p.x,p.y,g.mapId),facing:'down',until:0});return posed(p.x,p.y);}
      const door=doorStep(c.id,inside),home=door&&houses.find(h=>h.id===door.house);
      const tent=door&&!home?g.shelterList().find(t=>t.id===door.house):undefined;
      if(door&&tent){
        // Steps up into the flap and fades.
        const x=tent.door.x,y=tent.door.y-door.into*.8;
        shown.set(c.id,{...startGlide(x,y,g.mapId),facing:'down',until:0});
        return {...posed(x,y,door.entering?'up':'down',door.into>0&&door.into<1),label:'',progress:0,badge:undefined,needs:undefined,alpha:door.alpha,hidden:door.entering&&door.done};
      }
      if(door&&home){
        // From the cell outside the door to the middle of the doorway.
        const x=home.x+HOUSE_PATH[0].x+(DOOR_X-HOUSE_PATH[0].x)*Math.min(1,door.into*3),y=home.y+HOUSE_PATH[0].y-door.into*.73;
        // Past the sill only what shows through the opening is drawn (the mask of the door art).
        const clip=y<home.y+2.5?{x:home.x+DOOR_X+11/48,y:home.y+3-62/48,w:27/48,h:62/48}:undefined;
        shown.set(c.id,{...startGlide(x,y,g.mapId),facing:'down',until:0});
        return {...posed(x,y,door.entering?'up':'down',door.into>0&&door.into<1),label:'',progress:0,badge:undefined,needs:undefined,alpha:door.alpha,clip,depth:home.y+HOUSE_PATH[0].y+.01,hidden:door.entering&&door.done};
      }
      let at=shown.get(c.id);
      const distance=at?Math.hypot(c.x-at.x,c.y-at.y):0;
      if(!at||jumps(at,c.x,c.y,g.mapId)){at={...startGlide(c.x,c.y,g.mapId),facing:'down',until:0};shown.set(c.id,at);}
      else glide(at,c.x,c.y,seconds,eventRunning()?g.stepMs(c.id):(c.stepMs??g.stepMs(c.id))*speed/300);
      const dx=c.x-at.x,dy=c.y-at.y;
      // Keep the last walking direction between steps; standing, look where the game says.
      const now=performance.now();
      if(distance>0.01){at.until=now+150;if(Math.hypot(dx,dy)>0.01)at.facing=Math.abs(dx)>=Math.abs(dy)-.01?(dx>0?'right':'left'):(dy>0?'down':'up');}
      const moving=now<at.until;if(!moving&&c.look)at.facing=c.look;if(c.id===selected&&!moving)at.facing='down';
      const angling=game!.sim.fishing(c.id);
      if(angling){const dx=angling.water.x-c.x,dy=angling.water.y-c.y;at.facing=Math.abs(dx)>Math.abs(dy)?(dx<0?'left':'right'):(dy<0?'up':'down');}
      if(c.workTarget){const dx=c.workTarget.x-c.x,dy=c.workTarget.y-c.y;at.facing=Math.abs(dx)>Math.abs(dy)?(dx<0?'left':'right'):(dy<0?'up':'down');}
      const lean=near&&!moving?{x:near.x*.3,y:near.y*(near.y>0?.6:.35)}:{x:0,y:0};
      if(moving&&!paused)sounds.step(c.id,g.surfaceAt({x:Math.round(at.x),y:Math.round(at.y)}),earshot(at.x,at.y));
      return posed(at.x+lean.x,at.y+lean.y,at.facing,moving);
    });
  };
  /** Door frame of each house with someone crossing it. */
  const houseDoors=()=>{const out:Record<string,number>={};for(const d of doors.values()){const m=doorMotion(d.entering,performance.now()-d.start);if(!m.done)out[d.house]=Math.max(out[d.house]??0,m.frame);}return out;};
  /** The ground of the house being decorated; with something in hand, where it fits. */
  const yardZones=()=>{
    const yard=hud?.decorating(),home=yard&&game!.houseList().find(h=>h.id===yard.house);if(!yard||!home)return [];
    if(!yard.holding)return [{x:home.x,y:home.y,w:HOUSE_GROUND.w,h:HOUSE_GROUND.h,kind:'ok' as const,icon:''}];
    return Array.from({length:HOUSE_GROUND.w*HOUSE_GROUND.h},(_,n)=>{const x=n%HOUSE_GROUND.w,y=Math.floor(n/HOUSE_GROUND.w);
      return {x:home.x+x,y:home.y+y,w:1,h:1,kind:placeProblem(home.house,yard.holding,x,y)?'bad' as const:'ok' as const,icon:''};});
  };
  /** The area just dragged stays lit until its order is chosen or dropped. */
  let area:{a:Point;b:Point}|undefined;
  let drawn='',drag:{a:Point;b:Point;pointer:number;agent:string}|undefined;
  const fx=createFishingFx();
  const sounds=createGameSfx();
  const loot=createCollectFx(id=>({icon:itemIcon(id),image:itemView(id).image}),()=>sounds.play('coletar'));
  const need=createNeedFx(id=>({icon:({'need:food':'🍔','need:tired':'💤','need:angry':'💢'} as Record<string,string>)[id]??itemIcon(id),image:doc.project.economy?.items.find(i=>i.id===id)?.image}));
  /** What goes in the middle of the ring that fills while someone works. */
  const workOf=(c:ReturnType<Game['characters']>[number])=>{
    if(!c.progress||c.eating||c.site||c.needs)return undefined;
    if(c.product)return {progress:c.progress,icon:itemIcon(c.product),image:itemView(c.product).image};
    return {progress:c.progress,icon:c.label==='Descansando'?'💤':'⚙️',image:c.workVisual?.image};
  };
  /** Hunger and tiredness come before any other balloon. */
  const alertOf=(id:string)=>{
    const c=game!.sim.condition(id);if(!c)return undefined;
    const icons=[...(c.hungry?['need:food']:[]),...(c.tired||c.resting?['need:tired']:[]),...(c.starving||c.exhausted?['need:angry']:[])];
    return icons.length?icons.map(item=>({item,count:1})):undefined;
  };
  const propFx:PropFx[]=[];
  let over:Point|undefined;
  const siteBars=()=>{
    const bars=new Map<string,{x:number;y:number;label:string;progress:number}>();
    for(const c of game!.characters())if(c.site)bars.set(c.site.x+','+c.site.y,{x:c.site.x+c.site.w/2,y:c.site.y,label:c.label,progress:c.progress});
    return [...bars.values()];
  };
  /** Fences and gates for the Construir menu. */
  const fenceHost=()=>({
    pieces:()=>[...game!.brushes().map(b=>{
      const [packId,name]=b.material.split(':'),pack=doc.project.packs?.find(q=>q.id===packId),material=pack?.materials.find(m=>m.id===name),image=pack?.images.find(q=>q.id===material?.image),cell=Number(material?.variants??0);
      return {id:b.id,name:b.name,cost:b.cost,tab:b.tab,art:material&&image?{src:image.src,x:cell%image.columns,y:Math.floor(cell/image.columns),columns:image.columns,rows:image.rows}:undefined};
    }),...game!.pieces().map(i=>{
      const s=i.placement!.stages[0],gate=i.piece!.shape==='gate',pack=doc.project.packs?.find(q=>q.id===s.pack);
      const single=i.piece!.shape==='single',prop=pack?.props.find(q=>q.id===(single?s.prop:s.prop+(gate?'-h':'-10'))),image=pack?.images.find(q=>q.id===prop?.image);
      return {id:i.id,name:i.name,single,tab:i.piece!.tab,cost:i.piece!.cost,art:prop&&image?{src:image.src,x:prop.x,y:prop.y,columns:image.columns,rows:image.rows}:undefined};
    })],
    checkPiece:(id:string,at:Point)=>game!.pieceProblem(id,at),
    placePiece:(id:string,at:Point)=>{game!.placePiece(id,at);
      const material=game!.brushes().find(b=>b.id===id)?.material;
      sounds.play(material?.endsWith(':caminho')?'por-caminho':material?.endsWith(':grama-alta')?'por-grama':material?.endsWith(':ponte')?'martelo':'colocar');update();hud?.update();},
    pieceAt:(at:Point)=>!!game!.pieceAt(at),
    removePiece:(at:Point)=>{game!.removePiece(at);sounds.play('apagar');update();hud?.update();}
  });
  /** A gate opens while someone is going through it. */
  const openGates=(map:Game['map'],people:{x:number;y:number}[])=>{
    const gate=(p:{pack:string;prop:string})=>p.pack==='cercas'&&/^portao-[hv]$/.test(p.prop);
    const used=(p:{x:number;y:number})=>people.some(c=>Math.abs(c.x-p.x)<.7&&Math.abs(c.y-p.y)<.7);
    if(!map.packProps?.some(p=>gate(p)&&used(p)))return map;
    return {...map,packProps:map.packProps.map(p=>gate(p)&&used(p)?{...p,prop:p.prop+'-aberto'}:p)};
  };
  /** The hole under the seed being held lights up. */
  const holeZone=()=>{
    const held=hud?.placingItem();
    return held&&over&&game!.fitsPlot(held,over)?[{x:over.x,y:over.y,w:1,h:1,kind:'ok' as const,icon:itemIcon(held)}]:[];
  };
  const draw=(seconds=0,force=true)=>{const plan=doc.project.settings?.start?.intro,sea=intro&&!intro.camp&&plan?introFrame(plan,intro.ms):undefined,view=frameView(),light=sea?'#63708c':ambient||skyNow();if(!sea)rainNow();if(!view)return;const g=game!,list=actors(seconds).map(c=>intro?{...c,label:'',progress:0,badge:undefined}:c).map(c=>loot.flash(c.id)?{...c,flash:true}:c).map(c=>c.needs||alertOf(c.id)?{...c,label:'',progress:0}:hud&&c.progress?{...c,label:'',badge:undefined,progress:c.progress}:c).map(c=>hud?{...c,progress:0}:c),zones=[...hud?.build?.zones()??[],...holeZone(),...yardZones()],bars=siteBars(),fruits=g.fruits();for(const c of list)need.hold(c.id,alertOf(c.id)??c.needs);const flicker=g.map.packProps?.some(p=>doc.project.packs?.find(k=>k.id===p.pack)?.props.find(d=>d.id===p.prop)?.effect==='fire')?Math.floor(performance.now()/90):0,signature=JSON.stringify([g.mapId,sea?.boat,view,light,playerPrefs().lamps,list,g.houseList(),artVersion,houseDoors(),drag?.a,drag?.b,zones.map(zone=>[zone.x,zone.y,zone.w,zone.h,zone.kind,zone.icon,'image' in zone&&!!zone.image]),bars,flicker,Object.entries(fruits).map(([id,f])=>[id,f.map(x=>[x.i,x.ripe])])]),busy=[fx.busy(g,list),loot.busy(),need.busy()].some(Boolean);while(propFx.length&&performance.now()-propFx[0].started>650)propFx.shift();if(!force&&signature===drawn&&!busy&&!list.some(c=>c.workVisual)&&!propFx.length)return;drawn=signature;
    // The box keeps the map's own proportion, so tiles and characters are never stretched.
    const over=drawScene(surface,doc.project,openGates(g.map,list),{layers:{ground:floor,light:night,top:above},lamps:playerPrefs().lamps,view,actors:list,extras:sea&&plan?[{image:plan.boat,x:sea.boat.x,y:sea.boat.y,w:2,h:3}]:undefined,propFx,zones,bars,fruits,selection:drag??(area=hud?.orderAgent()?area:undefined),names:!doc.project.economy,selected,houses:g.houseList().map(h=>({...h,door:houseDoors()[h.id]??0})),cooling:g.sim.state().cooldowns,lights:true,ambient:light||undefined});fx.draw(over,g,list);/* Name tags and balloons are fixed-size on screen: the count goes above them. */const px=g.map.width*g.map.tileSize/(canvas.clientWidth||g.map.width*g.map.tileSize);loot.draw(over,g.map.tileSize,list,id=>doc.project.economy?(alertOf(id)?84:36)*px:0);need.draw(over,g.map.tileSize,list,g.map.width*g.map.tileSize);};
  let ambient='';
  app.repaint=()=>draw();
  canvas.append(floor,surface,night,above);
  /** The part of the map being painted, kept while the screen stays inside it so panning is cheap. */
  let seen:{x:number;y:number;w:number;h:number;scale:number;map:string}|undefined;
  const frameView=()=>{
    const map=game!.map,parent=canvas.parentElement;if(!parent)return;
    const box=canvas.getBoundingClientRect(),vp=parent.getBoundingClientRect(),cell=box.width/map.width;if(!cell)return;
    const left=Math.max(0,Math.floor((vp.left-box.left)/cell)),top=Math.max(0,Math.floor((vp.top-box.top)/cell));
    const right=Math.min(map.width,Math.ceil((vp.right-box.left)/cell)),bottom=Math.min(map.height,Math.ceil((vp.bottom-box.top)/cell));
    const light=playerPrefs().quality==='leve',sharp=Math.ceil(Math.min(light?1:2,cell*(devicePixelRatio||1)/map.tileSize*(light?.75:1))*4)/4;
    if(!seen||seen.map!==game!.mapId||left<seen.x||top<seen.y||right>seen.x+seen.w||bottom>seen.y+seen.h||Math.abs(sharp-seen.scale)>.3||seen.w>right-left+14){
      const x=Math.max(0,left-3),y=Math.max(0,top-3),w=Math.min(map.width,right+3)-x,h=Math.min(map.height,bottom+3)-y;
      seen={x,y,w,h,map:game!.mapId,scale:Math.min(sharp,4096/(w*map.tileSize),4096/(h*map.tileSize))};
    }
    for(const layer of [floor,surface,night,above])Object.assign(layer.style,{left:seen.x/map.width*100+'%',top:seen.y/map.height*100+'%',width:seen.w/map.width*100+'%',height:seen.h/map.height*100+'%'});
    return seen;
  };
  /* The sky: daylight by the game clock, darker under rain; it changes gradually. */
  let sky='',skyAt=0,storm='' as '' |'rain'|'storm';
  const skyNow=()=>{
    const rules=doc.project.settings?.sky;if(!rules)return '';
    const target=rules.dayNight?skyColor(game!.hour,game!.weather):skyColor(12,game!.weather),now=performance.now();
    if(!sky){sky=target;skyAt=now;}
    else if(now-skyAt>150){
      const step=Math.min(1,(now-skyAt)/2500);skyAt=now;
      sky='#'+[1,3,5].map(k=>{const a=parseInt(sky.slice(k,k+2),16),b=parseInt(target.slice(k,k+2),16),next=Math.round(a+(b-a)*step);return (next===a&&a!==b?a+Math.sign(b-a):next).toString(16).padStart(2,'0');}).join('');
    }
    return sky;
  };
  const rainNow=()=>{
    const weather=game!.weather,want=weather==='clear'?'':weather;if(!doc.project.settings?.sky?.weather||want===storm||!canvas.parentElement)return;
    stopStorm?.();storm=want;stopStorm=want?startStorm(canvas.parentElement,()=>paused,{storm:want==='storm',sky:0}):undefined;
  };
  stage.head=(entityId,speaker)=>{
    const g=game!,who=actors(0).find(c=>entityId?c.id===entityId:c.name===speaker);
    if(!who||!canvas.isConnected)return;
    const box=canvas.getBoundingClientRect(),cell=box.width/g.map.width;
    return {x:box.left+(who.x+.5)*cell,y:box.top+who.y*cell};
  };
  const update=()=>{
    const g=game!,state=g.sim.state();draw();
    logList.replaceChildren(...log.slice(-6).reverse().map(l=>h('li',{},l)));
    if(!state.agents[selected])selected=g.playerId;
    const agent=state.agents[selected],object=g.map.objects?.find(o=>o.id===target),type=g.rules.objectTypes.find(t=>t.id===object?.type);
    const give=(fn:()=>void)=>{try{fn();update();}catch(e){app.message(e);}};
    info.replaceChildren(
      h('h2',{},`${names().get(selected)??''} · mapa ${g.mapId}`),h('p',{className:'muted'},`turno ${state.world.tick}`),
      ...doc.rules.attributes.map(a=>h('div',{className:'row'},a.id,h('progress',{max:a.max,value:agent.attributes[a.id]??a.initial}),String(agent.attributes[a.id]??a.initial))),
      h('p',{},'Inventário: '+(Object.entries(agent.inventory).filter(x=>x[1]).map(([k,v])=>`${k} ×${v}`).join(', ')||'vazio')),
      h('p',{},'Habilidades: '+(Object.entries(agent.skills).map(([k,v])=>`${k} nv ${skillLevel(v)}`).join(', ')||'nenhuma')),
      ...(Object.keys(agent.states).length?[h('p',{},'Estados: '+Object.entries(agent.states).map(([k,v])=>`${k}=${v}`).join(', '))]:[]));
    if(!orders)return;
    info.append(h('h2',{},object&&type?type.label:'Ordens: clique num objeto'),
      h('div',{className:'row'},...(object&&type?type.interactions.flatMap(a=>[
        h('button',{type:'button',onclick:()=>give(()=>{g.sim.order({kind:'interact',agentId:selected,objectId:object.id,interaction:a.id,priority,repeat});})},a.label),
        h('button',{type:'button',onclick:()=>give(()=>{g.sim.order({kind:'interact',objectId:object.id,interaction:a.id,priority,repeat});})},a.label+' (qualquer um)')]):[])),
      h('ul',{},...state.orders.slice(-8).reverse().map(o=>{const i=o.input;return h('li',{},`${i.kind==='move'?`ir para ${i.x},${i.y}`:i.kind==='fish'?`pescar em ${i.waterX},${i.waterY}`:i.kind==='build'?`construir ${i.siteId}`:`${i.interaction} em ${i.objectId}${i.repeat>1?` (${o.completed}/${i.repeat})`:''}`} · ${o.status}${o.reason?': '+o.reason:''} `,
        o.status==='queued'||o.status==='active'?iconButton('erase','Cancelar ordem',()=>{g.sim.cancel(o.seq);update();}):null);})));
  };
  const run=async(eventId:string,owner?:string)=>{
    if(!eventId||eventRunning())return;
    try{await playEvent(eventId,doc.recipes,entityIds(doc.project),line=>{
      // Ambient light is shown on the test screen; other camera effects are listed.
      const light=/^luz ambiente (#\w+)/.exec(line);if(light){ambient=light[1];draw();}
      log.push(line);
    },owner);}catch(e){app.message(e);}
    if(saveRequested){saveRequested=false;try{saveNow();}catch(e){app.message(e);}}
    if(canvas.isConnected)update();
  };
  const authoredItem=(id:string)=>doc.project.economy?.items.find(i=>i.id===id);
  const itemName=(id:string)=>{const entry=authoredItem(id);return (entry?fishDisplay(entry).name:fishArt(id)?.name)??({madeira:'Madeira',pedra:'Pedra',planta:'Planta'} as Record<string,string>)[id]??id;};
  const itemIcon=(id:string)=>authoredItem(id)?.icon??fishArt(id)?.icon??({madeira:'🪵',pedra:'🪨',planta:'🌿'} as Record<string,string>)[id]??'📦';
  const itemView=(id:string)=>({name:itemName(id),icon:itemIcon(id),image:authoredItem(id)?.image??fishArt(id)?.image});
  const bagOf=(id:string)=>Object.entries(game!.sim.state().agents[id]?.inventory??{}).filter(x=>x[1]>0)
    .map(([item,count])=>({id:item,...itemView(item),locked:game!.sim.state().agents[id]?.locked?.[item]??0,count}));
  const handle=async(events:GameEvent[])=>{
    for(const e of events){
      if(e.type==='region.entered'){log.push(`entrou em ${e.regionId}`);if(e.eventId)await run(e.eventId,e.regionId);}
      else if(e.type==='event.trigger')await run(e.eventId,e.owner);
      else if(e.type==='action.effect')void actionEffect(e.effectId,e.entityId);
      else if(e.type==='items.collected'){loot.add(e.entityId,e.at,e.items,e.from);log.push((names().get(e.entityId)??e.entityId)+' pegou '+e.items.map(i=>itemName(i.item)+' +'+i.count).join(', '));}
      else if(e.type==='items.missing'){need.add(e.entityId,e.items);sounds.play('falta',400);log.push((names().get(e.entityId)??e.entityId)+' precisa de '+e.items.map(i=>itemName(i.item)).join(', '));}
      else if(e.type==='prop.transition'){propFx.push({source:e.source,direction:e.direction,started:performance.now()});sounds.play('arvore-cai');}
      else if(e.type==='map.entered'){loot.clear();need.clear();propFx.length=0;log.push('foi para '+e.mapId);}
      else if(e.type==='order.failed')log.push('não deu: '+e.reason);
      else if(e.type==='cook.burnt'){sounds.play('escapou');log.push((names().get(e.entityId)??e.entityId)+' queimou o prato');}
      else if(e.type==='fish.missed'){fx.missed(e.entityId);sounds.play('escapou');log.push('o peixe escapou');}
    }
    if(canvas.isConnected)update();
  };
  const menu=h('dialog',{className:'sim-menu ui-overlay'}) as HTMLDialogElement;
  const step=async()=>{if(!(intro&&!intro.camp)&&!eventRunning()&&!menu.open&&!paused&&!hud?.busy())try{
    await handle(game!.tick());hud?.update();workSounds();}catch(e){app.message(e);}};
  /** Tool strokes and fishing, from what each character is doing this turn. */
  const workSounds=()=>{
    const sim=game!.sim,orders=sim.state().orders;
    for(const c of game!.characters()){
      sounds.fishing(c.id,sim.fishing(c.id)?.phase);
      if(c.eating){sounds.eat(c.id);continue;}
      if(sim.activity(c.id).state!=='working')continue;
      const input=orders.find(o=>o.status==='active'&&o.assignee===c.id)?.input;
      if(input?.kind==='interact')sounds.work(c.id,input.interaction);else if(input?.kind==='build')sounds.work(c.id,'construir');
    }
  };
  const act=async()=>{
    const result=game!.interact();
    if(result.kind==='event'){
      if(game!.characters().some(c=>c.id===result.owner))game!.face(result.owner,'player');
      await run(result.eventId,result.owner);
    }
    else{log.push(result.kind==='order'?result.label+'…':result.reason);update();}
  };
  // Same menus as the game, so pause and inventory can be tried here.
  const ui=uiOf(doc.project);
  const openMenu=(id:string)=>{
    const screen=ui.screens.find(s=>s.id===id&&s.kind==='menu');if(!screen)return;
    const g=game!,agent=g.sim.state().agents[g.playerId];
    const view=renderScreen(ui,screen,(a:ButtonAction)=>{
      if(a.kind==='screen'){openMenu(a.target);return;}
      menu.close();
      if(a.kind==='event')void run(a.target);
      else if(a.kind!=='resume')bar.querySelector<HTMLButtonElement>(`[data-menu=${a.kind}]`)?.click();
    });
    view.update({name:names().get(g.playerId)??'',map:g.mapId,title:doc.project.title,inventory:agent?.inventory??{},
      attributes:doc.rules.attributes.map(a=>({id:a.id,value:agent?.attributes[a.id]??a.initial,max:a.max}))});
    menu.replaceChildren(view.root);if(!menu.open)menu.showModal();menu.querySelector('button')?.focus();
  };
  const pauseScreen=ui.screens.find(s=>s.kind==='menu'&&s.openWith==='menu');
  // Games with the HUD use the engine's fixed pause menu, unless the project drew its own.
  const fixedPause=!!doc.project.economy&&(!pauseScreen||JSON.stringify(pauseScreen)===JSON.stringify(defaultUi().screens.find(s=>s.id===pauseScreen.id)));
  const stopTest=()=>{stopSimulation();if(document.fullscreenElement)void document.exitFullscreen();app.go('scene');};
  const openPause=()=>{
    if(hud?.busy())return;
    paused=true;start();
    // Next turn of the event loop: the key that asked for pause must not close it right away.
    if(fixedPause){setTimeout(()=>hud?.show('pause'));return;}
    if(pauseScreen){openMenu(pauseScreen.id);return;}
    menu.replaceChildren(h('div',{className:'panel'},
      h('h2',{},'Pausa'),
      h('button',{type:'button',onclick:()=>{menu.close();paused=false;start();}},'Continuar'),
      ...(app.player?[]:[h('button',{type:'button',className:'danger',onclick:()=>{menu.close();stopTest();}},'Sair do teste')])));
    if(!menu.open)menu.showModal();menu.querySelector('button')?.focus();
  };
  listeners=new AbortController();
  document.addEventListener('fullscreenchange',()=>{
    if(!document.fullscreenElement&&canvas.isConnected&&!menu.open)openPause();
  },{signal:listeners.signal});
  addEventListener('blur',()=>{if(playerPrefs().pauseOnBlur&&canvas.isConnected&&!menu.open&&!paused&&!eventRunning())openPause();},{signal:listeners.signal});

  // Camera: close to the characters, zoom with limits, smooth pan by
  // screen edge, WASD/arrows or the right analog stick.
  const cam={x:0,y:0,zoom:1.55,tx:0,ty:0,tzoom:1.55,keys:new Set<string>(),mx:-1,my:-1,placed:false};
  /** Zoom is limited by the size of a tile on screen, so it feels the same on any map size. */
  const TILE_MIN=34,TILE_START=56,TILE_MAX=96;
  const tileAt1=()=>canvas.offsetWidth/game!.map.width;
  // The view never leaves the map: zoom at least fills the screen, pan stops at the edges.
  const pan=(x:number,y:number,zoom:number)=>{
    const view=canvas.parentElement,w=canvas.offsetWidth,h=canvas.offsetHeight;
    if(!view||!w||!h)return {x,y};
    return {x:limitPan(x,view.clientWidth,canvas.offsetLeft,w,zoom),y:limitPan(y,view.clientHeight,canvas.offsetTop,h,zoom)};
  };
  const clampCam=()=>{
    const view=canvas.parentElement,w=canvas.offsetWidth,h=canvas.offsetHeight;
    const fill=view&&w&&h?Math.max(1,view.clientWidth/w,view.clientHeight/h):1,base=w?tileAt1():0;
    if(base){const least=Math.max(fill,TILE_MIN/base);cam.tzoom=Math.max(least,Math.min(Math.max(least,TILE_MAX/base),cam.tzoom));}
    const p=pan(cam.tx,cam.ty,cam.tzoom);cam.tx=p.x;cam.ty=p.y;};
  addEventListener('keydown',e=>{if(canvas.isConnected)cam.keys.add(e.key.toLowerCase());},{signal:listeners.signal});
  addEventListener('keyup',e=>cam.keys.delete(e.key.toLowerCase()),{signal:listeners.signal});
  canvas.addEventListener('wheel',e=>{e.preventDefault();cam.tzoom*=e.deltaY<0?1.1:.9;clampCam();},{passive:false});
  // Edge scroll only over the map itself, so reaching for a HUD button does not move the camera.
  addEventListener('pointermove',e=>{const map=canvas.contains(e.target as Node)||e.target===canvas.parentElement;cam.mx=map?e.clientX/innerWidth:-1;cam.my=map?e.clientY/innerHeight:-1;},{signal:listeners.signal});
  document.documentElement.addEventListener('pointerleave',()=>{cam.mx=cam.my=-1;},{signal:listeners.signal});
  /** The first look is at the people, not at the middle of the sea. */
  const placeCam=()=>{
    const g=game!;canvas.style.width='min(100%,calc((100dvh - 20px) * '+g.map.width+' / '+g.map.height+'))';canvas.style.aspectRatio=g.map.width+' / '+g.map.height;
    if(cam.placed||!canvas.offsetWidth)return;
    const people=g.characters().filter(c=>!c.hidden);
    const at=g.observer&&people.length?{x:people.reduce((n,c)=>n+c.x,0)/people.length,y:people.reduce((n,c)=>n+c.y,0)/people.length}:g.position;
    cam.tzoom=TILE_START/tileAt1();clampCam();cam.zoom=cam.tzoom;
    cam.tx=(.5-(at.x+.5)/g.map.width)*cam.zoom*100;cam.ty=(.5-(at.y+.5)/g.map.height)*cam.zoom*100;clampCam();cam.x=cam.tx;cam.y=cam.ty;cam.placed=true;
    canvas.style.transform=`translate(${cam.x}%,${cam.y}%) scale(${cam.zoom})`;
  };
  const moveCam=(seconds:number)=>{
    placeCam();if(paused||menu.open||drag)return;
    let dx=(cam.keys.has('d')||cam.keys.has('arrowright')?1:0)-(cam.keys.has('a')||cam.keys.has('arrowleft')?1:0);
    let dy=(cam.keys.has('s')||cam.keys.has('arrowdown')?1:0)-(cam.keys.has('w')||cam.keys.has('arrowup')?1:0);
    if(cam.mx>=0&&cam.mx<.04)dx-=1;if(cam.mx>.96)dx+=1;
    if(cam.my>=0&&cam.my<.04)dy-=1;if(cam.my>.96)dy+=1;
    const pad=navigator.getGamepads?.()[0];
    if(pad){const ax=pad.axes[2]??0,ay=pad.axes[3]??0;if(Math.abs(ax)>.18)dx+=ax;if(Math.abs(ay)>.18)dy+=ay;}
    const across=canvas.offsetWidth||1;cam.tx-=dx*850/across*100*seconds;cam.ty-=dy*700/(canvas.offsetHeight||1)*100*seconds;clampCam();
    const k=1-Math.exp(-seconds*6);
    cam.x+=(cam.tx-cam.x)*k;cam.y+=(cam.ty-cam.y)*k;cam.zoom+=(cam.tzoom-cam.zoom)*k;
    // While zooming the drawn zoom lags the target, so the drawn pan is limited too.
    Object.assign(cam,pan(cam.x,cam.y,cam.zoom));
    canvas.style.transform=`translate(${cam.x}%,${cam.y}%) scale(${cam.zoom})`;
  };
  let last=0,cell='',warmed=0;
  /* Opening scene: a black veil with a skip button over the view; the camera follows the newcomer. */
  const veil=h('div',{className:'intro-layer',hidden:true});
  const endIntro=()=>{intro=undefined;music();stopIntroRain?.();stopIntroRain=undefined;veil.remove();viewport.classList.remove('in-intro');cam.placed=false;shown.clear();};
  const arrive=()=>{
    const g=game!,at=doc.project.settings!.start!.intro!.walk;
    intro!.camp=true;shown.clear();stopIntroRain?.();stopIntroRain=undefined;
    try{g.sim.order({kind:'move',agentId:g.playerId,x:at.x,y:at.y,priority:60});}catch(e){app.message(e);}
  };
  const playIntro=(seconds:number)=>{
    const plan=doc.project.settings?.start?.intro;if(!intro||!plan)return false;
    // Paused, the veil steps aside so the pause menu can be used.
    veil.hidden=paused;viewport.classList.toggle('in-intro',!paused);
    if(!intro.camp&&!stopIntroRain&&viewport.isConnected)stopIntroRain=startStorm(viewport,()=>paused,{storm:true,sky:0,first:1.4});
    if(!paused)intro.ms+=seconds*1000;
    let f=introFrame(plan,intro.ms);
    if(f.done){endIntro();return false;}
    if(f.camp&&!intro.camp)arrive();
    if(intro.ms>=INTRO.clear)music();
    veil.style.backgroundColor='rgba(0,0,0,'+f.black.toFixed(3)+')';
    placeCam();if(!cam.placed)return true;
    const g=game!,at=intro.camp?shown.get(g.playerId)??g.position:{x:f.actor.x,y:f.actor.y-2};
    cam.tzoom=TILE_START/tileAt1();clampCam();cam.zoom=cam.tzoom;
    cam.tx=(.5-(at.x+.5)/g.map.width)*cam.zoom*100;cam.ty=(.5-(at.y+.5)/g.map.height)*cam.zoom*100;clampCam();cam.x=cam.tx;cam.y=cam.ty;
    canvas.style.transform=`translate(${cam.x}%,${cam.y}%) scale(${cam.zoom})`;
    return true;
  };
  const loop=(now:number)=>{
    const seconds=last?Math.min(.1,(now-last)/1000):0;last=now;
    if(canvas.isConnected&&seen&&now-warmed>120){warmed=now;warmScene(doc.project,game!.map,seen);}
    if(menu.open||!canvas.isConnected)padCursor.frame(0,false,look);
    if(canvas.isConnected&&!menu.open){
      const vx=(input?.isDown('right')?1:0)-(input?.isDown('left')?1:0),vy=(input?.isDown('down')?1:0)-(input?.isDown('up')?1:0);
      if((vx||vy)&&!paused&&!hud?.busy()&&!hud?.placingItem()&&!hud?.build?.active()&&!eventRunning()&&!document.querySelector('dialog[open]')){
        try{const result=game!.walk(vx,vy,seconds,input?.isDown('run'));if(result.events.length)void handle(result.events);}catch(e){app.message(e);}
        const here=game!.mapId+game!.position.x+','+game!.position.y;if(here!==cell){cell=here;update();}
      }
      if(!paused&&!intro)parallels?.sync(game!.parallelPages(),now);
      if(!paused&&!intro&&!eventRunning()&&!document.querySelector('dialog[open]')){const due=game!.poll();if(due.length)void handle(due);}
      if(!hud?.orderAgent()||paused||eventRunning()||menu.open)tip.hidden=true;
      pointerLook();if(!playIntro(seconds))moveCam(seconds);draw(seconds,false);place();hud?.frame();
      padCursor.frame(seconds,!paused&&!eventRunning()&&!hud?.busy()&&!hud?.build?.placing(),look);
    }
    frame=requestAnimationFrame(loop);
  };
  const start=()=>{clearInterval(timer);timer=paused?0:window.setInterval(()=>void step(),speed);};
  const playButton=()=>iconButton(paused?'play':'pause',paused?'Continuar':'Pausar',()=>{paused=!paused;start();app.render();});
  // Same action map as the game; the mouse selects on the map.
  const controls=controlsOf(doc.project);
  const directions=['up','down','left','right'];
  input=new Input(controls,{ignore:'input,select,textarea',press:action=>{
    if(dialogInput(document.getElementById('dialogue') as HTMLDialogElement,action))return;
    if(hud?.takes(action))return;
    if(menu.open){if(action==='cancel'||action==='menu')menu.close();else dialogInput(menu,action);return;}
    if(action==='cancel'){if(eventRunning())cancelEvent();else openPause();return;}
    if(action==='menu'&&fixedPause){if(!eventRunning())openPause();return;}
    if(paused||eventRunning())return;
    const opens=ui.screens.find(s=>s.kind==='menu'&&s.openWith===action);
    if(opens){openMenu(opens.id);return;}
    // Directions are read every frame by the loop.
    if(directions.includes(action))return;
    if(action==='interact'){if(!game!.observer)void act();}
    else{const custom=controls.actions.find(x=>x.id===action);if(custom?.eventId&&custom.when!=='release')void run(custom.eventId);}
  },release:action=>{const custom=controls.actions.find(x=>x.id===action);if(!paused&&custom?.eventId&&custom.when==='release'&&!eventRunning())void run(custom.eventId);}});
  // Small buttons over the head of the clicked character; clicking elsewhere lets it go on.
  let bubble:HTMLElement|undefined;
  const release=()=>{bubble?.remove();bubble=undefined;game!.attend(null);};
  const place=()=>{
    if(!bubble)return;
    const g=game!,who=shown.get(g.attending??'');
    if(!who){release();return;}
    const cell=canvas.getBoundingClientRect().width/g.map.width;
    bubble.style.left=canvas.offsetLeft+(who.x+.5)*cell+'px';bubble.style.top=canvas.offsetTop+(who.y+.25)*cell+'px';
  };
  const choose=(id:string)=>{
    release();const g=game!;g.attend(id);const at=shown.get(id);if(at)at.facing='down';
    const card=h('div',{className:'npc-info'});card.hidden=true;
    bubble=h('div',{className:'npc-actions'},card,h('div',{},
      iconButton('open','Mochila',()=>{card.textContent='Mochila: '+(bagOf(id).map(i=>i.name+' ×'+i.count).join(', ')||'vazia');card.hidden=!card.hidden;}),
      iconButton('info','Info',()=>{card.textContent=(names().get(id)??id)+' · '+g.activityOf(id);card.hidden=!card.hidden;}),
      iconButton('book','Diálogo',()=>{const talk=g.talkTo(id);if(talk)void run(talk.eventId,talk.owner);else{card.textContent='Sem diálogo.';card.hidden=false;}})));
    // With the HUD, the card on the left replaces the small buttons.
    if(hud)bubble.style.display='none';
    canvas.parentElement?.append(bubble);place();hud?.update();
  };
  // While an order is being given, the cursor says what a click on water will do.
  const usesOf=(object:{type:string}|undefined)=>object?game!.rules.objectTypes.find(t=>t.id===object.type)?.interactions??[]:[];
  /** What the character being ordered could do at this cell. A new kind of order adds its label here. */
  const actionAt=(p:{x:number;y:number}):string=>{
    const g=game!,site=g.buildAt(p);
    if(site)return g.buildSites().find(s=>s.id===site)?.done?'':'🔨 Construir';
    const placed=g.placementAt(p);
    if(placed)return g.placementActions(placed.id).some(a=>a.recipe)?'🍳 Cozinhar':g.placementActions(placed.id).map(a=>a.label).join(' · ')||(g.placementStatus(placed.id)??'');
    if(isWater(g.map,p))return '🎣 Pescar';
    const art=taggedAt(doc.project,g.map,p);
    return usesOf(g.map.objects?.find(o=>o.id===art)??g.map.objects?.find(o=>key(o)===key(p))).map(a=>a.label).join(' · ');
  };
  // The cursor says what a click here will do.
  const cursors=createCursors(action=>{const item=game?.rules.tools?.[action];return doc.project.economy?.items.find(i=>i.id===item)?.image;});
  let hover:{cell:Point;x:number;y:number}|undefined,looked=0;
  const whoAt=(x:number,y:number)=>game!.characters().filter(c=>!c.hidden&&!c.inside).map(c=>({id:c.id,at:shown.get(c.id)??c}))
    .filter(c=>Math.abs(x-c.at.x-.5)<.45&&y>c.at.y-.15&&y<c.at.y+1).sort((a,b)=>b.at.y-a.at.y)[0];
  const padCursor=createPadCursor(canvas);listeners.signal.addEventListener('abort',()=>padCursor.dispose());
  const look=():string=>{
    const g=game!;
    if(hud?.gifting())return cursors('gift');
    if(!hover||eventRunning()||menu.open||hud?.busy()||hud?.holding())return cursors('normal');
    if(hud?.build?.placing())return cursors('normal','',hud.build.invalid());
    if(hud?.placingItem())return cursors('normal');
    const p=hover.cell,who=whoAt(hover.x,hover.y),site=g.buildAt(p),id=g.objectAt(p);
    const art=taggedAt(doc.project,g.map,p),object=g.map.objects?.find(o=>o.id===art)??g.map.objects?.find(o=>key(o)===key(p));
    if(!hud?.orderAgent())return cursors(who||site||id||usesOf(object).length||object?.type==='tag-banco'?'hand':'normal');
    if(drag&&key(drag.a)!==key(drag.b))return cursors('area');
    if(site||g.emptyPlot(p))return cursors('hand');
    if(!id&&isWater(g.map,p))return cursors('tool','pescar');
    const actions=(!g.placementAt(p)&&usesOf(object).length?usesOf(object):id?g.actionsAt(id):[]).map(a=>a.id);
    const tool=actions.find(a=>g.rules.tools?.[a]);
    if(tool)return cursors('tool',tool);
    if(actions.length)return cursors('hand');
    if(g.clearingCells(p,p).length)return cursors('tool','rocar');
    if(g.preparationCells(p,p).length)return cursors('tool','preparar');
    return cursors('normal','',!g.canWalk(p));
  };
  const pointerLook=()=>{
    const now=performance.now();if(now-looked<80)return;looked=now;
    const view=canvas.parentElement;if(!view)return;
    canvas.style.cursor=look();
    const gift=hud?.gifting();view.style.setProperty('--cur-normal',cursors(gift?'gift':'normal'));view.style.setProperty('--cur-hand',cursors(gift?'gift':'hand'));
  };
  canvas.onpointerleave=()=>{tip.hidden=true;over=undefined;hover=undefined;};
  canvas.onpointermove=e=>{
    const g=game!,edge=canvas.getBoundingClientRect(),size=edge.width/g.map.width;
    hover={cell:cellAt(canvas,e,g.map),x:(e.clientX-edge.left)/size,y:(e.clientY-edge.top)/size};
    if(hud?.build?.placing()){tip.hidden=true;const at=cellAt(canvas,e,g.map);if(e.buttons&1)hud.build.drag(at);else hud.build.endDrag();hud.build.hover(at);draw();return;}
    over=cellAt(canvas,e,g.map);
    if(hud?.placingItem()){tip.hidden=true;draw();return;}
    hud?.build?.focus(g.buildAt(cellAt(canvas,e,g.map))??'');
    if(drag&&drag.pointer===e.pointerId){tip.hidden=true;drag.b=cellAt(canvas,e,g.map);draw();return;}
    const who=hud?hud.orderAgent():g.attending??undefined;
    const label=!who||!g.observer&&who===g.playerId||paused||eventRunning()||menu.open||hud?.busy()?'':actionAt(cellAt(canvas,e,g.map));
    if(!tip.isConnected)canvas.parentElement?.append(tip);
    tip.hidden=!label;tip.textContent=label;
    tip.style.left=e.clientX+'px';tip.style.top=e.clientY+24+'px';
  };
  const showActions=(ordering:string,a:Point,b:Point)=>{
    const g=game!,single=key(a)===key(b),id=g.objectAt(b),options:{label:string;run:()=>void}[]=[];
    const finish=(fn:()=>unknown)=>()=>{fn();sounds.play('ordem');hud?.finishOrder();update();};
    try{
      // A click on open water goes straight to fishing.
      if(single&&!id&&isWater(g.map,b)){release();g.fish(ordering,b);sounds.play('ordem');selected=ordering;log.push((names().get(ordering)??ordering)+' vai pescar');hud?.finishOrder();update();hud?.update();return;}
      // Rocks, trees and other map objects, clicked on any cell their art covers.
      if(single&&!g.placementAt(b)){
        const art=taggedAt(doc.project,g.map,b),object=g.map.objects?.find(o=>o.id===art)??g.map.objects?.find(o=>key(o)===key(b)),uses=usesOf(object);
        if(object&&uses.length){
          const work=uses.map(use=>({label:use.label,run:finish(()=>{g.sim.order({kind:'interact',agentId:ordering,objectId:object.id,interaction:use.id,priority:100});g.attend(null);selected=ordering;log.push(use.label+'…');})}));
          if(work.length===1){release();work[0].run();hud?.update();}else hud?.chooseOrderActions(work,'');
          return;
        }
      }
      if(single&&id){
        const actions=g.actionsAt(id);
        // A cooking station opens the recipe book.
        if(hud&&actions.some(a=>a.recipe)){
          const bag=g.sim.state().agents[ordering]?.inventory??{};
          const order=(action:string)=>finish(()=>g.orderPlacement(ordering,id,action));
          const book=()=>hud!.cook({slots:g.rules.recipeSlots??30,
            recipes:actions.filter(a=>a.recipe).map(a=>({...itemView(a.gives[0]?.item??''),id:a.id,label:a.label,
              needs:a.requires.map(r=>({...itemView(r.item),have:bag[r.item]??0,count:r.count})),run:order(a.id)}))});
          // Cooking is chosen first; the station's other actions never sit inside the book.
          const others=actions.filter(a=>!a.recipe).map(a=>({label:a.label,run:order(a.id)}));
          if(others.length)hud.chooseOrderActions([{label:'Cozinhar',run:book},...others],'');else book();
          return;
        }
        options.push(...actions.map(action=>({label:action.label,run:finish(()=>g.orderPlacement(ordering,id,action.id))})));
        const batch=g.batchTargets(id);if(batch.length>1)options.push({label:'Regar tudo ('+batch.length+')',run:finish(()=>g.orderBatch(ordering,batch))});
        hud?.chooseOrderActions(options,g.placementStatus(id)??(options.length?'':'Sem ações disponíveis'));
        return;
      }
      const cells=g.areaCells(a,b),prepare=g.preparationCells(a,b);
      const cut=g.clearingCells(a,b);
      if(cut.length)options.push({label:'Roçar grama alta ('+cut.length+')',run:finish(()=>g.clearArea(ordering,a,b))});
      if(prepare.length)options.push({label:'Preparar solo ('+prepare.length+')',run:finish(()=>g.prepareArea(ordering,a,b))});
      // Multiple disconnected crops may be selected in the same dragged rectangle.
      const all=new Map<string,{id:string;action:string}>();
      for(const cell of cells){const own=g.placementAt(cell);if(own)for(const t of g.batchTargets(own.id,a,b))all.set(t.id,t);}
      if(all.size)options.push({label:'Regar tudo ('+all.size+')',run:finish(()=>g.orderBatch(ordering,[...all.values()]))});
      if(single)options.push({label:'Ir até aqui',run:finish(()=>{g.direct(ordering,b);g.attend(null);})});
      hud?.chooseOrderActions(options,options.length?'':'Selecione grama livre ou plantações.');
    }catch(err){app.message(err);}
  };
  canvas.onpointercancel=()=>{drag=undefined;draw();};
  canvas.onpointerup=e=>{
    hud?.build?.endDrag();
    if(!drag||drag.pointer!==e.pointerId)return;
    const {a,agent}=drag,b=cellAt(canvas,e,game!.map);drag=undefined;
    if(hud?.orderAgent()===agent){area={a,b};showActions(agent,a,b);}
    draw();
  };
  canvas.onpointerdown=e=>{
    tip.hidden=true;
    const g=game!,p=cellAt(canvas,e,g.map),box=canvas.getBoundingClientRect(),cell=box.width/g.map.width;
    if(e.button!==0||paused||eventRunning()||menu.open||hud?.busy())return;
    const yard=hud?.decorating();
    if(yard){const home=g.houseList().find(h=>h.id===yard.house);
      // Clicks outside the house's ground do nothing while decorating it.
      if(home&&p.x>=home.x&&p.y>=home.y&&p.x<home.x+HOUSE_GROUND.w&&p.y<home.y+HOUSE_GROUND.h)hud!.decorClick(p.x-home.x,p.y-home.y);
      update();return;}
    if(hud?.build?.placing()){hud.build.click(p);canvas.setPointerCapture(e.pointerId);update();return;}
    const site=g.buildAt(p);
    if(site){
      const at=g.buildSites().find(s=>s.id===site)!,builder=hud?.orderAgent()??g.attending??'';
      if(at.done){if((at.building.house||at.building.shelter)&&builder&&g.houseView(site).house.owner===builder){release();try{g.goHome(builder);sounds.play('ordem');log.push((names().get(builder)??builder)+' vai para casa');}catch(err){app.message(err);}update();}else if(at.building.house){const house=g.houseView(site).house,asked=hud?.orderAgent();
        if(asked&&!house.owner&&!g.housed().includes(asked))hud!.offerHouse(site,asked);
        else{if(asked)app.message(new Error(house.owner?'Esta casa já tem morador.':(names().get(asked)??asked)+' já tem casa.'));hud?.show('house',site);}}else if(at.building.shelter){release();hud?.show('shelter',site);}else if(at.building.opens)hud?.show(at.building.opens);return;}
      hud?.build?.focus(site);
      if(builder&&(g.observer||builder!==g.playerId)){
        release();try{g.assignBuilder(site,builder);sounds.play('ordem');log.push((names().get(builder)??builder)+' vai construir');}catch(err){app.message(err);}
        hud?.finishOrder();update();hud?.update();
      }else{release();hud?.build?.assign(site);}
      return;
    }
    const onSomeone=()=>{const x=(e.clientX-box.left)/cell,y=(e.clientY-box.top)/cell;
      return g.characters().filter(c=>!c.hidden&&!c.inside&&(g.observer||c.id!==g.playerId)).map(c=>({id:c.id,at:shown.get(c.id)??c}))
        .find(c=>Math.abs(x-c.at.x-.5)<.6&&y>c.at.y-.4&&y<c.at.y+1.1);};
    // Something in hand goes to whoever is clicked; on free ground it is set down.
    if(hud?.holding()){
      const to=onSomeone();
      if(to){try{hud.offer(to.id);sounds.play('ordem');update();}catch(err){app.message(err);}return;}
      if(!hud.placingItem()){update();return;}
    }
    const planting=hud?.placingItem();
    if(planting){try{g.placeItem(planting,p);sounds.play('colocar');hud?.finishPlacement();update();app.message('Item colocado.');}catch(err){app.message(err);}return;}
    const ordering=hud?.orderAgent();
    if(ordering){drag={a:p,b:p,pointer:e.pointerId,agent:ordering};try{canvas.setPointerCapture(e.pointerId);}catch{/* the controller's cursor has no real pointer */}draw();return;}
    try{if(g.playerCollect(p)){update();hud?.update();app.message('Colheita no seu inventário.');return;}}catch(err){app.message(err);return;}
    const x=(e.clientX-box.left)/cell,y=(e.clientY-box.top)/cell;
    // Hit test against what is drawn: the sprite is taller than its cell and may be mid-step.
    const who=g.characters().filter(c=>!c.hidden&&!c.inside).map(c=>({id:c.id,at:shown.get(c.id)??c}))
      .filter(c=>Math.abs(x-c.at.x-.5)<.45&&y>c.at.y-.15&&y<c.at.y+1).sort((a,b)=>b.at.y-a.at.y)[0];
    // A click on an empty hole offers the seeds that fit it.
    if(hud&&!who&&g.emptyPlot(p)){
      const seeds=g.plantables(p);
      if(!seeds.length){app.message('Você não tem sementes para plantar.');return;}
      hud.plant(seeds.map(x=>({...itemView(x.item),count:x.count,run:()=>{g.placeItem(x.item,p);sounds.play('colocar');update();}})));
      return;
    }
    // Tagged art is picked by any cell it covers, not only its base.
    // With a character picked, a click on water sends it fishing.
    const angler=g.attending??'';
    if(!hud&&!who&&angler&&(g.observer||angler!==g.playerId)&&isWater(g.map,p)){
      release();try{g.fish(angler,p);sounds.play('ordem');selected=angler;log.push((names().get(angler)??angler)+' vai pescar');}catch(err){app.message(err);}
      update();return;
    }
    const art=taggedAt(doc.project,g.map,p),object=g.map.objects?.find(o=>o.id===art)??g.map.objects?.find(o=>key(o)===key(p));
    if(who&&(g.observer||who.id!==g.playerId)){selected=who.id;choose(who.id);}
    else{
      // A click that only closes the buttons gives no new order.
      const closing=!!bubble,chosen=g.attending;release();
      if(who)selected=who.id;
      else if(object){
        target=object.id;
        if(object.type==='tag-banco'&&!chosen&&!closing&&hud){
          hud.chooseRest(id=>{g.sim.order({kind:'interact',agentId:id,objectId:object.id,interaction:'descansar',priority:100});sounds.play('ordem');log.push((names().get(id)??id)+' vai descansar');update();});
          update();return;
        }
        // Tagged art: the character picked goes and uses it.
        const use=isTagged(object)?g.rules.objectTypes.find(t=>t.id===object.type)?.interactions[0]:undefined;
        if(!hud&&use&&g.observer&&chosen){try{g.sim.order({kind:'interact',agentId:chosen,objectId:object.id,interaction:use.id,priority:100});log.push(use.label+'…');}catch(err){app.message(err);}}
      }
      // Without a controlled character, the one picked walks to where you click. With the HUD, orders
      // are given only through "Ordem": a click outside just closes the card and keeps the tasks.
      else if(g.observer){if(chosen&&!hud){try{g.direct(chosen,p);}catch(err){app.message(err);}}}
      else if(orders&&!closing){try{g.sim.order({kind:'move',agentId:selected,x:p.x,y:p.y,priority});}catch(err){app.message(err);}}
    }
    hud?.finishOrder();update();
  };
  const number=(value:number,label:string,max:number,set:(n:number)=>void)=>h('label',{className:'row'},label,h('input',{type:'number',min:'0',max:String(max),value:String(value),className:'short',onchange:e=>set(Math.max(0,Math.min(max,Math.trunc(Number((e.target as HTMLInputElement).value)||0))))}));
  const bar=h('div',{className:'row tools'},iconButton('back','Voltar ao editor',()=>{if(document.fullscreenElement)void document.exitFullscreen();app.go('scene');},{},true),
    iconButton('screens','Tela cheia 1080p',()=>{if(document.fullscreenElement)void document.exitFullscreen();else void document.documentElement.requestFullscreen();}, {},true),playButton(),
    iconButton('down','Avançar um turno',()=>void step()),select([['600','lento'],['300','normal'],['80','rápido']],String(speed),v=>{speed=Number(v);start();}),
    iconButton('restart','Reiniciar',()=>{fresh();app.render();}),
    iconButton('save','Salvar partida',()=>{try{localStorage.setItem(SAVE,JSON.stringify(game!.save(eventRunner().snapshot())));app.message('Partida salva.');}catch(e){app.message(e);}}),
    iconButton('open','Carregar partida',()=>{try{const raw=localStorage.getItem(SAVE);if(!raw)throw Error('Nenhum save.');const saved=JSON.parse(raw) as GameSave;game=new Game(doc.project,doc.rules,saved);restoreEventState(saved.events);intro=undefined;app.render();app.message('Partida carregada.');}catch(e){app.message(e);}}),
    ...(game!.observer?[]:[iconButton('hand','Interagir (E)',()=>void act(),{},true)]),
    ...(orders?[number(priority,'Prioridade',100,n=>priority=n),number(repeat,'Repetir',999,n=>repeat=Math.max(1,n))]:[]));
  for(const [kind,label] of [['save','Salvar partida'],['open','Carregar partida'],['restart','Reiniciar']] as const){
    const b=bar.querySelector<HTMLElement>(`[aria-label="${label}"],[title="${label}"]`);if(b)b.dataset.menu=kind==='open'?'load':kind;
  }
  if(fixedPause)bar.append(iconButton('pause','Menu (Esc)',openPause,{},true));
  else if(pauseScreen)bar.append(iconButton('pause','Menu (Esc)',()=>openMenu(pauseScreen.id),{},true));
  applyPause=value=>{if(value)parallels?.stop();start();};
  update();start();frame=requestAnimationFrame(loop);
  if(pending){const id=pending;pending='';queueMicrotask(()=>void run(id));}
  const viewport=h('div',{className:'viewport play-viewport'},canvas);
  if(intro){const skip=h('button',{type:'button',onclick:()=>{if(!intro!.camp)arrive();endIntro();}},'Pular');veil.append(skip);viewport.append(veil);viewport.classList.add('in-intro');veil.hidden=false;}
  const economy=doc.project.economy;
  if(economy){
    const speeds=['300','80'];
    const settings=doc.project.hud??{};
    const ruleSkills=[...new Set(doc.rules.objectTypes.flatMap(t=>t.interactions.flatMap(a=>a.skill?[a.skill]:[])))];
    // Things gathered from the map are not in every catalogue; the screens still name and draw them.
    const found=[['peixe','Sardinha','🐟'],['madeira','Madeira','🪵'],['pedra','Pedra','🪨'],['planta','Planta','🌿']].filter(([id])=>!economy.items.some(i=>i.id===id))
      .map(([id,name,icon])=>({id,name,icon,category:'material' as const,image:fishArt(id)?.image}));
    hud=mountHud(viewport,{economy:{...economy,items:[...economy.items.map(fishDisplay),...found]},canPlace:true,colors:settings.colors,peopleLabel:settings.peopleLabel,skills:(()=>{
      // Every skill the game trains appears on the sheet, even if the project's list leaves it out.
      const names:Record<string,string>={cooking:'Culinária',pesca:'Pesca'},listed=settings.skills??[];
      return [...listed,...(listed.length?[...ruleSkills.filter(id=>id in names),'pesca']:[...ruleSkills,'pesca']).filter((id,i,all)=>all.indexOf(id)===i&&!listed.some(k=>k.id===id)).map(id=>({id,name:names[id]??id}))];
    })(),store:()=>game!.store!,
      exchange:(id,from,moves,gift)=>game!.exchangeItems(id,from,moves,gift),
      lock:(id,item,on)=>game!.lockItem(id,item,on),
      tools:Object.values(doc.rules.tools??{}),
      eat:(id,item)=>game!.eat(id,item),
      transfer:(from,moves)=>game!.transferItems(from,moves),sell:(from,item,count)=>game!.sellItem(from,item,count),
      money:(currency,delta)=>sounds.play(`${currency==='shells'?'concha':'moeda'}-${delta>0?'ganha':'gasta'}`),
      usedIn:item=>doc.rules.objectTypes.filter(t=>t.interactions.some(a=>a.requires.some(r=>r.item===item))).map(t=>t.label),
      people:()=>{const g=game!,state=g.sim.state();return g.characters().filter(c=>!c.hidden&&(g.observer||c.id!==g.playerId)).map(c=>{
        const agent=state.agents[c.id],model=g.modelOf(c.id);
        return {id:c.id,name:c.name,bag:bagOf(c.id),inventory:agent?.inventory,portrait:model?.portrait,activity:c.label||g.activityOf(c.id),progress:c.progress,work:workOf(c),talks:!!g.talkTo(c.id),important:!!g.talkTo(c.id)?.important,
          skills:Object.entries(agent?.skills??{}).map(([name,xp])=>({id:name,name,xp,level:skillLevel(xp)})),
          condition:g.sim.condition(c.id),missing:c.needs?.map(n=>itemName(n.item)),
          needs:doc.rules.attributes.map(a=>({name:a.id,value:agent?.attributes[a.id]??a.initial,max:a.max}))};});},
      hovered:()=>hover&&whoAt(hover.x,hover.y)?.id,
      profile:id=>{const p=game!.likesOf(id);return {about:p?.about,traits:p?.traits,tastes:game!.tastesKnown(id)};},
      bond:(from,to)=>game!.bond(from,to).label,
      reacted:(id,item)=>{const t=game!.tastesKnown(id).find(k=>k.item===item);rumble('presente');app.message(`${names().get(id)??id} ${TASTE_REACTION[t?.taste??'neutral']}: ${itemName(item)}.`);},
      anchor:id=>{const g=game!,who=shown.get(id),box=canvas.getBoundingClientRect(),frame=viewport.getBoundingClientRect();
        // No name over someone who is behind a closed door.
        const d=doors.get(id);if(!who||!box.width||d?.entering&&doorMotion(true,performance.now()-d.start).done)return;
        const cell=box.width/g.map.width;return {x:box.left-frame.left+who.x*cell,y:box.top-frame.top+who.y*cell,cell};},
      clock:()=>({day:game!.day,hour:game!.hour,sky:doc.project.settings?.sky?({clear:isNight(game!.hour)?'🌙':'☀️',rain:'🌧️',storm:'⛈️'})[game!.weather]:undefined}),
      zoom:by=>{cam.tzoom*=by>0?1.2:1/1.2;clampCam();},
      focus:id=>{const g=game!,who=g.characters().find(c=>c.id===id);if(!who)return;
        cam.tx=(.5-(who.x+.5)/g.map.width)*cam.tzoom*100;cam.ty=(.5-(who.y+.5)/g.map.height)*cam.tzoom*100;clampCam();},
      paused:()=>paused,togglePause:()=>{paused=!paused;start();},
      speed:()=>speeds.indexOf(String(speed)),setSpeed:i=>{speed=Number(speeds[i]);paused=false;start();},
      selected:()=>game!.attending??undefined,rename:(id,name)=>{game!.rename(id,name);update();},select:id=>{selected=id;choose(id);},release:()=>release(),
      talk:id=>{const t=game!.talkTo(id);if(t)void run(t.eventId,t.owner);},
      openMenu:openPause,error:e=>app.message(e),
      menu:{save:()=>{try{saveNow();}catch(e){app.message(e);}},resume:()=>{paused=false;start();},
        restart:()=>{if(confirm('Recomeçar do início? O que não foi salvo se perde.')){fresh();paused=false;app.render();}},
        exit:app.player?{label:'Sair para o início',run:()=>{if(confirm('Sair? O que não foi salvo se perde.'))location.reload();}}:{label:'Sair do teste',run:stopTest}},
      buy:(currency,offer,to)=>game!.buyItem(currency,offer,to),
      shelter:id=>{const s=game!.shelterList().find(t=>t.id===id);return s&&{name:s.name,inside:s.inside,owner:game!.characters().find(c=>c.id===s.owner)?.name};},
      houses:{view:id=>game!.houseView(id),act:(id,action)=>{game!.houseAct(id,action);sounds.play('colocar');update();},
        stock:()=>game!.houseStock,buy:item=>{game!.buyForHouse(item);sounds.play('coletar');update();},demolish:id=>{game!.demolishHouse(id);sounds.play('colocar');update();},housed:()=>game!.housed(),low:id=>(game!.houseList().find(h=>h.id===id)?.y??0)>game!.map.height/2,
        coins:()=>game!.store?.money[economy.currencies[0]?.id??'']??0,people:()=>game!.characters().map(c=>({id:c.id,name:c.name}))},
      build:economy.buildings?.length||economy.items.some(i=>i.piece)?{
        ...fenceHost(),
        stock:(item,carried)=>{const g=game!,store=g.store!;return (store.inventory[item]??0)+(store.warehouse[item]??0)+(carried?Object.values(g.sim.state().agents).reduce((n,a)=>n+(a.inventory[item]??0),0):0);},
        buildings:()=>economy.buildings??[],sites:()=>game!.buildSites(),
        check:(id,at)=>game!.buildProblem(id,at),place:(id,at)=>{const site=game!.placeBuilding(id,at);sounds.play('colocar');update();return site;},
        assign:(site,ids)=>{const g=game!,now=g.buildSites().find(s=>s.id===site)?.team??[];
          release();for(const o of g.sim.state().orders)if((o.status==='queued'||o.status==='active')&&o.input.kind==='build'&&o.input.siteId===site&&!ids.includes(o.input.agentId))g.sim.cancel(o.seq);
          for(const id of ids)if(!now.includes(id))g.assignBuilder(site,id);
          update();},
        item:itemView,
        art:b=>{if(b.house)return yardPicture(newHouse(),false).toDataURL();const pack=doc.project.packs?.find(q=>q.id===b.pack),prop=pack?.props.find(q=>q.id===b.prop),image=pack?.images.find(i=>i.id===prop?.image);
          return prop&&image&&image.columns===prop.w&&image.rows===prop.h?image.src:undefined;},
        origin:()=>{const g=game!,box=canvas.getBoundingClientRect(),frame=viewport.getBoundingClientRect();if(!box.width)return;
          return {x:box.left-frame.left,y:box.top-frame.top,cell:box.width/g.map.width,width:g.map.width,height:g.map.height};}
      }:undefined,
      blocked:()=>menu.open||eventRunning()||!!document.querySelector('dialog[open]')});
    // shop.open events use the same shop, money and containers as the HUD.
    const screen=hud;
    stage.actions.openShop=async(shop,signal)=>{if(!sellsFrom(economy,shop))return false;await screen.openShop(shop,signal);return true;};
  }
  // The dark margin around the map also counts as "outside".
  viewport.addEventListener('pointerdown',e=>{if(e.target===viewport)release();});
  viewport.addEventListener('click',e=>{if((e.target as Element).closest?.('button'))sounds.play('clique');},true);
  const startup=findRecipe(doc.recipes,doc.project.scene.startEffectsId??'');
  if(!doc.project.settings?.sky?.weather&&startup?.steps.some(s=>s.action==='weather.set'&&s.weather==='rain'))
    requestAnimationFrame(()=>{stopStorm=startStorm(viewport,()=>paused);});
  return [h('div',{className:'stage play-stage'},bar,viewport,h('p',{className:'muted'},'Usa os controles definidos em Sistemas; duas direções juntas andam na diagonal, Esc pausa. Toque e clique para andar: no ▶ Play.'),menu),h('div',{className:'panel debug'},h('h3',{},'Debug'),info,logList)];
}
