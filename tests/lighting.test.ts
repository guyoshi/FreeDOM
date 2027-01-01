import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {advanceHour,daylight,lightGrade,lampLevel,fireflyLevel,lampFlicker,LAMP_FLICKER_PATTERN,OccluderGrid,sceneOccluders,shadowWedges,duskSilhouette,duskTints,duskSpriteShade,ambientDarkness,sunHeight,sunRim,sunRimTint,cloudShade,beamSweep} from '../packages/core/lighting.ts';
import {skyColor} from '../packages/core/weather.ts';
import {editScene} from '../packages/core/scene-editor.ts';
import {benchmarkProject} from '../packages/core/benchmark-map.ts';
import {validateRecipe} from '../packages/core/events.ts';
test('day/night wraps and interpolates continuously',()=>{
 assert.equal(daylight(24),daylight(0));assert.equal(daylight(12),'#ffffff');assert.notEqual(daylight(6),daylight(5));assert.equal(advanceHour(23,2000,24000),1);
});
test('night is dark slate, only slightly blue and readable, in game and title alike',()=>{
 const rgb=(c:string)=>[1,3,5].map(k=>parseInt(c.slice(k,k+2),16));
 for(const hour of [0,2,5,21.5,23]){
  const [r,g,b]=rgb(skyColor(hour,'clear'));
  assert.ok(b<116&&r<72&&g<88,`hour ${hour} stays night: ${skyColor(hour,'clear')}`);
  assert.ok(b-r<52,`hour ${hour} is only slightly blue: ${skyColor(hour,'clear')}`);
 }
 assert.equal(skyColor(12,'clear'),'#ffffff','midday unchanged');
 const midnight=rgb(skyColor(0,'clear'));
 assert.ok(midnight[0]+midnight[1]+midnight[2]>24+34+51+40,'midnight clearly lighter than the old #182233: '+skyColor(0,'clear'));
 const dusk=rgb(skyColor(18.75,'clear'));assert.ok(dusk[0]>dusk[2],'sunset stays warm');
});
test('sunset is a dusty warm evening, silhouettes what stands near-black with a top light, then mauve into the same dark night',()=>{
 const rgb=(c:string)=>[1,3,5].map(k=>parseInt(c.slice(k,k+2),16));
 const peak=rgb(skyColor(19.15,'clear'));
 assert.ok(peak[0]>195&&peak[1]>120&&peak[1]<170&&peak[2]<140,'warm amber-rose peak, not fire red: '+skyColor(19.15,'clear'));
 assert.ok(peak[0]-peak[2]>60&&peak[0]-peak[2]<120,'red over blue taken down a step (Gui, 01/01/2027): '+(peak[0]-peak[2]));
 // Golden -> apricot -> dusty peak -> mauve -> night, gradual, no jump.
 const hours=[17.5,18.35,18.9,19.55,20.15,20.75,21.25];
 const spread=hours.map(h=>{const c=rgb(skyColor(h,'clear'));return c[0]-c[2];});
 assert.ok(spread[1]>85&&spread[2]>85&&spread[3]>75,'warm plateau holds through the peak: '+spread);
 for(let i=1;i<hours.length;i++){
  const a=rgb(skyColor(hours[i-1],'clear')),b=rgb(skyColor(hours[i],'clear'));
  assert.ok(Math.max(...a.map((v,j)=>Math.abs(v-b[j])))<120,'no colour jump '+hours[i-1]+'->'+hours[i]);
 }
 const purple=rgb(skyColor(20.15,'clear'));
 assert.ok(purple[2]>purple[1]&&purple[0]>=purple[2],'mauve after the peak: '+skyColor(20.15,'clear'));
 // The peak is a plateau, held long enough to notice before night.
 for(const hour of [18.9,19.15,19.55])
  assert.ok(duskSilhouette(skyColor(hour,'clear'))>.9,'near-full silhouette held at '+hour);
 // Silhouette strength follows the ambient: none golden/night, full at peak.
 assert.equal(duskSilhouette(skyColor(12,'clear')),0);
 assert.ok(duskSilhouette(skyColor(17.5,'clear'))<.1,'golden hour barely silhouettes');
 assert.ok(duskSilhouette(skyColor(18.4,'clear'))>.25,'orange already darkens bodies');
 assert.ok(duskSilhouette(skyColor(19.15,'clear'))>.9,'near-full silhouette at the softer red peak');
 assert.ok(duskSilhouette(skyColor(20.15,'clear'))<.3,'purple lets the silhouette go');
 assert.equal(duskSilhouette(skyColor(23,'clear')),0,'night keeps its own look');
 // Almost black, but visible: a white sprite part under body tint + peak
 // ambient is a near-black shape, far darker than the warm-lit ground
 // (the ground takes only the ambient, never the sprite tint). The canopy
 // keeps a warm top light: the last of the sun on its crown.
 const body=duskTints(1).body;
 assert.deepEqual(body,[26,21,24],'body tint falls almost to black: '+body);
 const over=(c:number[])=>c.map((v,i)=>Math.round(v*peak[i]/255));
 const figure=over(body),sand=over([236,213,154]);
 const lum=(c:number[])=>.35*c[0]+.45*c[1]+.2*c[2];
 assert.ok(lum(figure)>11&&lum(figure)<30,'figure is almost black, not crushed flat: '+figure);
 assert.ok(lum(sand)-lum(figure)>90,'figure stands against the warm ground: '+figure+' vs '+sand);
 assert.ok(lum(over(duskTints(1).canopyTop))>lum(figure)+60,'canopy keeps a warm top light: '+over(duskTints(1).canopyTop));
 assert.deepEqual(duskTints(0).body,[255,255,255],'no tint by day');
 // The canvas twin (title diorama): standing sprites dim almost to black,
 // canopies a little less, and by day nothing changes.
 assert.equal(duskSpriteShade(0).brightness,1);
 assert.ok(Math.abs(duskSpriteShade(1).brightness-.12)<1e-9,'canvas body almost black');
 assert.ok(Math.abs(duskSpriteShade(1,true).brightness-.22)<1e-9,'canvas canopy keeps a rim');
 const canvas=readFileSync(new URL('../packages/studio/canvas.ts',import.meta.url),'utf8');
 assert.match(canvas,/if\(!def\.ground\)spriteShade\(tree\)/,'ground props never take the silhouette');
 assert.match(canvas,/Lit art is the light itself/,'lit art emerges from the silhouette');
 assert.match(canvas,/else spriteShade\(\);/,'canvas residents silhouette like Phaser ones');
 assert.ok(duskTints(1).canopyTop[0]>duskTints(1).body[0]+100,'canopy keeps a warm top light');
 // Lamps and fires already read as warm points at the peak, before night.
 assert.ok(ambientDarkness(skyColor(19.15,'clear'))>.3,'the evening is already dim enough for lamps');
 assert.equal(ambientDarkness('#ffffff'),0);
 assert.ok(ambientDarkness(skyColor(23,'clear'))>.68&&ambientDarkness(skyColor(23,'clear'))<.8,'night readable, still night');
 // Dawn has its own identity: pale rose and gold, never the evening red,
 // so sunrise does not read as sunset run backwards. A project sun still
 // moves the dusk peak.
 const dawn=rgb(skyColor(6.2,'clear'));
 assert.ok(dawn[0]-dawn[2]<110,'dawn stays pale: '+skyColor(6.2,'clear'));
 assert.ok(dawn[0]-dawn[2]<peak[0]-peak[2]-15,'dawn visibly less warm than dusk');
 assert.ok(duskSilhouette(skyColor(6.2,'clear'))<.45,'no hard silhouette at dawn');
 for(const hour of [5.8,6,6.45,7]){
  const c=rgb(skyColor(hour,'clear'));
  assert.ok(c[0]-c[2]<130,`morning ${hour} never turns vivid red: ${skyColor(hour,'clear')}`);
 }
 assert.ok(duskSilhouette(skyColor(20.9,'clear',{dawn:5.5,dusk:21}))>.9,'custom dusk moves the red peak');
 // The dusk grade owns the peak; night grade only closes after the purple.
 assert.equal(lightGrade(19.15).grade,'dusk');
 assert.ok(lightGrade(19.15).gradeAmount>.4,'strong red ramp at the peak');
 assert.equal(lightGrade(21).grade,'night');
 assert.equal(lightGrade(6.2).grade,'dawn','dawn has its own softer grade');
 assert.ok(lightGrade(6.2).gradeAmount<lightGrade(19.15).gradeAmount,'dawn ramp weaker than dusk');
});
test('grid rays stop at exact obstacle edge, ignore cells beyond radius and support all directions',()=>{
 const g=new OccluderGrid(8,8,32,[{x:3,y:2},{x:1,y:2}]);const p={x:80,y:80};
 assert.equal(g.ray(p,0,100),16);assert.equal(g.ray(p,Math.PI,100),16);assert.equal(g.ray(p,Math.PI/2,100),100);assert.equal(g.ray(p,0,10),10);
 assert.ok(shadowWedges(g,p,100).length>0);assert.equal(shadowWedges(new OccluderGrid(8,8,32,[]),p,100).length,0);
});
test('occluder authoring is independent of collisions and legacy trees are preserved',()=>{
 const p=benchmarkProject(16),next=editScene(p,[{type:'occluder.set',x:3,y:4,enabled:true}]);
 assert.equal(next.scene.blocked.length,0);assert.ok(sceneOccluders(next.scene).has(3,4));
 assert.ok(sceneOccluders(next.scene).count>=sceneOccluders(p.scene).count);
});
test('scene transitions can only be terminal and direct',()=>{
 const transition={action:'scene.transition',sceneId:'preview-b',durationMs:500,style:'crossfade'};
 validateRecipe({id:'a',steps:[transition]});
 assert.throws(()=>validateRecipe({id:'a',steps:[transition,{action:'fx.clear'}]}),/final action/);
 assert.throws(()=>validateRecipe({id:'a',steps:[{action:'event.call',recipeId:'b'}]},[],[{id:'b',steps:[transition]}]),/direct recipes/);
});

import {createWorkspace,editWorkspace,validateWorkspace} from '../packages/core/authoring.ts';
test('scene startup effect binding survives workspace export and refuses a missing or narrative recipe',()=>{
 const w=createWorkspace({id:'test-map',title:'Map',width:16,height:16});
 const commands=[{type:'recipes.replace',recipes:[{id:'fx',steps:[{action:'daynight.set',enabled:true,dayLengthMs:1000,startHour:12}]}]},{type:'scene.edit',commands:[{type:'scene.effects.set',recipeId:'fx'}]}];
 const next=editWorkspace(w,commands).workspace;
 assert.equal(validateWorkspace(JSON.parse(JSON.stringify(next))).project.scene.startEffectsId,'fx');
 assert.throws(()=>validateWorkspace({...next,recipes:[]}),/Missing scene startup/);
 assert.throws(()=>validateWorkspace({...next,recipes:[{id:'fx',steps:[{action:'dialogue.show',speaker:'A',text:'Hi'}]}]}),/presentation actions/);
});

test('camera grade: bloom and ramp at night and dusk, off in plain daylight',()=>{
 const noon=lightGrade(12);assert.equal(noon.grade,'none');assert.equal(noon.bloom,0);assert.equal(noon.shimmer,0);
 const night=lightGrade(23);assert.equal(night.grade,'night');assert.ok(night.bloom>.4&&night.gradeAmount>0);
 const dusk=lightGrade(18);assert.equal(dusk.grade,'dusk');assert.ok(dusk.bloom>0&&dusk.bloom<night.bloom);
});
test('heat-wave sky is saturated yellow with strong shimmer, gone by evening and in rain',()=>{
 const hot=lightGrade(13,{heat:true});assert.equal(hot.grade,'heat');
 assert.ok(Math.abs(hot.gradeAmount-.55)<.01&&Math.abs(hot.shimmer-.30)<.01,'grade and shimmer well up');
 assert.equal(lightGrade(20,{heat:true}).shimmer,0);
 const plain=skyColor(13,'clear'),yellow=skyColor(13,'clear',undefined,true);
 assert.notEqual(yellow,plain);
 const [r,g,b]=[1,3,5].map(k=>parseInt(yellow.slice(k,k+2),16));
 assert.ok(r>=g&&g>b,'yellow: red and green over blue');
 assert.equal(skyColor(13,'rain',undefined,true),skyColor(13,'rain'));
 assert.equal(skyColor(23,'clear',undefined,true),skyColor(23,'clear'));
});

test('lamps fade across dusk and dawn instead of switching',()=>{
 assert.equal(lampLevel(12),0);assert.equal(lampLevel(23),1);assert.equal(lampLevel(2),1);
 const dusk=[18,18.5,19,19.5].map(h=>lampLevel(h));
 assert.ok(dusk[0]<dusk[1]&&dusk[1]<dusk[2]&&dusk[2]<dusk[3],'dusk rises gradually: '+dusk);
 const dawn=[5,5.5,6,6.5,7].map(h=>lampLevel(h));
 assert.ok(dawn[0]>dawn[2]&&dawn[2]>dawn[4]&&dawn[4]===0,'dawn falls gradually: '+dawn);
});
test('fireflies wait for a real night, long after the lamps fade in',()=>{
 assert.ok(lampLevel(19)>.5,'lamps are already coming on at dusk');
 for(const hour of [18,18.75,19,19.75,20,20.2])assert.equal(fireflyLevel(hour),0,'no fireflies at '+hour);
 assert.ok(fireflyLevel(20.6)>0&&fireflyLevel(20.6)<1,'they fade in only as the sky closes');
 assert.equal(fireflyLevel(21),1);assert.equal(fireflyLevel(0),1);assert.equal(fireflyLevel(4),1);
 assert.ok(fireflyLevel(4.4)>0&&fireflyLevel(4.4)<1,'they leave before dawn lightens');
 for(const hour of [4.8,5,6,12])assert.equal(fireflyLevel(hour),0,'no fireflies at '+hour);
 assert.equal(fireflyLevel(21.2,{dawn:7,dusk:20}),0,'custom dusk moves the gate with it');
 assert.equal(fireflyLevel(22,{dawn:7,dusk:20}),1);
 assert.equal(fireflyLevel(5.8,{dawn:7,dusk:20}),0,'custom dawn moves the leaving time too');
});
test('the faulty-lamp blink is rare, short and follows the asked pattern',()=>{
 assert.equal(LAMP_FLICKER_PATTERN,'111101001010110010111111');
 let blinked=0,total=0;
 for(let lamp=0;lamp<40;lamp++)for(let bucket=0;bucket<40;bucket++){
   total++;let saw=false;
   for(let ms=0;ms<90000;ms+=500)if(lampFlicker('lamp-'+lamp,bucket*90000+ms)<1)saw=true;
   if(saw)blinked++;
 }
 assert.ok(blinked/total<.12,'only a small chance per lamp window: '+blinked+'/'+total);
 assert.ok(blinked>0,'some lamp does blink eventually');
});
test('the sun is high at noon and down at night',()=>{
 assert.ok(sunHeight(12)>.99);assert.ok(sunHeight(9)>.5&&sunHeight(9)<.95);
 assert.equal(sunHeight(3),0);assert.equal(sunHeight(22),0);assert.equal(sunHeight(6),0,'at its rise the sun is on the horizon');
 assert.ok(sunHeight(7.05,{dawn:7,dusk:20})>0&&sunHeight(6,{dawn:7,dusk:20})===0,'custom hours move with it');
});
test('the low sun rim: lit side follows the sun, strong at sunset, absent at noon and in rain',()=>{
 const evening=sunRim(18.3),morning=sunRim(6.9),noon=sunRim(12),night=sunRim(23);
 assert.equal(evening.side,-1,'the evening sun lights the west (left) side');
 assert.equal(morning.side,1,'the morning sun lights the east (right) side');
 assert.ok(evening.strength>.6,'golden hour to the red peak keeps a strong rim');
 assert.ok(noon.strength===0&&noon.side===0,'no rim at noon');
 assert.ok(night.strength===0,'no rim at night');
 for(const hour of [6.2,7,17.5,18.9,19.1]){
   const clear=sunRim(hour).strength;assert.ok(sunRim(hour,{sky:'cloudy'}).strength<=clear*.3,'cloudy softens it, hour '+hour);
   assert.ok(sunRim(hour,{sky:'rain'}).strength<=clear*.15,'rain has almost none');
   assert.ok(sunRim(hour,{sky:'storm'}).strength<=clear*.06,'a storm has none');
 }
 // The tint only ever dims, never brightens above white: a multiply tint, not a painted glow.
 for(const k of [0,.5,1])for(const c of sunRimTint(k))assert.ok(c>=0&&c<=255);
 assert.ok(sunRim(19.15).strength>.4,'the red peak keeps its rim');
 assert.ok(sunRim(20.5).strength===0,'the rim is gone once the purple closes');
});
test('light grade carries the rim along with the hour and the sky',()=>{
 assert.equal(lightGrade(12).rim.strength,0);
 assert.equal(lightGrade(19.15).rim.side,-1);
 assert.ok(lightGrade(19.15).rim.strength>.4);
 assert.ok(lightGrade(19.15,{sky:'storm'}).rim.strength<.05);
 assert.equal(lightGrade(6.6).rim.side,1);
});
test('cloud shadows: only under a sunlit clouded sky, strongest in a storm, gone at night',()=>{
 assert.equal(cloudShade(12,'clear'),0);
 assert.ok(cloudShade(12,'cloudy')>0&&cloudShade(12,'rain')>cloudShade(12,'cloudy')&&cloudShade(12,'storm')>cloudShade(12,'rain'));
 assert.ok(cloudShade(12,'storm')>.8);
 assert.equal(cloudShade(23,'storm'),0,'no sun, no shadow of clouds');
 assert.ok(cloudShade(6.1,'storm')<cloudShade(12,'storm'),'fades as the sun drops');
});
test('the lighthouse beam preset turns steadily with the clock',()=>{
 const a=beamSweep(0),b=beamSweep(2250),c=beamSweep(9000);
 assert.ok(Math.abs(a.angle)<1e-9&&Math.abs(b.angle-Math.PI/2)<1e-9&&Math.abs(c.angle)<1e-9,'a full turn comes back to the start');
 assert.equal(a.strength,1);assert.equal(beamSweep(0,{strength:2}).strength,1);
});
