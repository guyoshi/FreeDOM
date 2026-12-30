/** The background world heard through a wall or under the pause menu: a real
 * low-pass filter, not just less volume. Music, ambience loops, rain and
 * thunder all pass through one shared filter whose cutoff slides smoothly
 * between open air and muffled, so entering a house or pausing sounds like
 * the sound itself went behind something. Short effects and interface
 * clicks stay clear on purpose. */

/** Clarity 1 is open air, 0 is fully muffled. The cutoff moves on a log
 * scale, the way hearing does: pause (.25) lands near 900 Hz, inside a
 * house (.18) near 650 Hz, both together (.12) near 500 Hz. */
export function muffleCutoff(clarity:number){
  const k=Math.max(0,Math.min(1,clarity));
  return Math.round(320*Math.pow(18000/320,k));
}

let context:AudioContext|undefined,filter:BiquadFilterNode|undefined,clarity=1;
const routed=new WeakSet<HTMLAudioElement>();

function graph(){
  if(filter)return filter;
  const Ctor=globalThis.AudioContext??(globalThis as {webkitAudioContext?:typeof AudioContext}).webkitAudioContext;
  if(!Ctor)return undefined;
  try{
    context=new Ctor();
    filter=context.createBiquadFilter();
    filter.type='lowpass';filter.Q.value=.7;filter.frequency.value=muffleCutoff(clarity);
    filter.connect(context.destination);
    return filter;
  }catch{return undefined;}
}

/** Slide the shared filter towards a clarity (1 open, lower muffled). */
export function setMuffle(clarityWanted:number,seconds=.45){
  clarity=Math.max(0,Math.min(1,clarityWanted));
  const node=graph();if(!node||!context)return;
  if(context.state==='suspended')void context.resume().catch(()=>{});
  const now=context.currentTime,target=muffleCutoff(clarity);
  node.frequency.cancelScheduledValues(now);
  node.frequency.setValueAtTime(Math.max(40,node.frequency.value),now);
  node.frequency.exponentialRampToValueAtTime(target,now+Math.max(.05,seconds));
}

/** Send one background element through the shared filter. Same-origin and
 * data/blob sources only: a cross-origin file without CORS would go silent
 * through WebAudio, so those keep playing direct, volume-only. */
export function routeMuffled(element:HTMLAudioElement){
  if(routed.has(element))return;
  const node=graph();if(!node||!context)return;
  try{
    const src=element.currentSrc||element.src;
    if(src&&!/^(data:|blob:)/.test(src)&&new URL(src,location.href).origin!==location.origin)return;
    const source=context.createMediaElementSource(element);
    source.connect(node);routed.add(element);
    element.addEventListener('ended',()=>{try{source.disconnect();}catch{}},{once:true});
    if(context.state==='suspended')void context.resume().catch(()=>{});
  }catch{/* Direct playback still works; only the filter is lost. */}
}
