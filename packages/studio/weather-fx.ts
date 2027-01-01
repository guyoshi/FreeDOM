/** Clima de verdade sobre o canvas do jogo: chuva, céu escuro e trovoadas.
 * Mudanças de tempo entram e saem em transição suave (intensidade 0→1).
 * Cada trovoada segue o plano puro de core/lightning.ts: clarão em dois
 * pulsos primeiro (em cerca de 1/3, o raio desenhado caindo na vista), e o
 * trovão só 650–1300ms depois. Clima reduzido: sem clarão nem raio desenhado.
 * A tela Phaser é resolvida a cada quadro — nunca uma referência velha
 * capturada quando a chuva começou, que deixaria só o som sem piscar. */
import {loadAudioPrefs} from '../core/audio-prefs.ts';
import {lightningPlan} from '../core/lightning.ts';
import {playerPrefs} from '../runtime-phaser/prefs.ts';
import {routeMuffled} from './muffled-audio.ts';
import {PARTICLE_BUDGET} from '../core/particle-budget.ts';
export type StormScreen={rain(source:object,state?:{intensity:number;storm:boolean;sky:number;reduced:boolean;paused:boolean;fall?:number}):void;flash(strength:number):void;bolt?(x:number):void};
export function startStorm(host:HTMLElement,paused:()=>boolean=()=>false,/** sky: how much the rain layer itself darkens (0 when the world is already tinted). */ options:{storm?:boolean;sky?:number;/** The Phaser screen, or a getter resolved every frame: rain, flash and the drawn bolt happen there. */ screen?:StormScreen|(()=>StormScreen|undefined);/** How much faster the drops fall with the game speed (never denser). */fall?:()=>number;/** Seconds until the first thunder. */first?:number;/** Heard through walls: 1 outside, lower inside a house or shelter. */muffle?:()=>number;/** Menu pause: the rain keeps sounding, muffled, while the world holds still. */audibleWhenPaused?:()=>boolean}={}){
  const fx=document.createElement('canvas');fx.className='weather-fx';
  const screenNow=():StormScreen|undefined=>typeof options.screen==='function'?options.screen():options.screen;
  const source={};
  if(!options.screen)host.append(fx);
  const g=fx.getContext('2d')!;
  const drops=Array.from({length:options.storm?PARTICLE_BUDGET.layers.fallbackStorm:PARTICLE_BUDGET.layers.fallbackRain},()=>({x:Math.random(),y:Math.random(),v:.6+Math.random()*.55}));
  let raf=0,alive=true,intensity=0,target=1;
  const rain=new Audio('audio/amb/chuva.ogg');routeMuffled(rain);rain.loop=true;rain.volume=0;
  rain.play().catch(()=>{});
  let last=performance.now(),next=options.first??2+Math.random()*4,flash=0;
  let lastScreen:StormScreen|undefined;
  const sky=options.sky??1;
  const frame=(now:number)=>{
    if(!alive)return;
    const held=paused(),dt=held?0:Math.max(0,Math.min(.05,(now-last)/1000));last=now;
    // Transição de tempo: intensidade sobe/desce devagar (~3s).
    intensity+=Math.sign(target-intensity)*Math.min(Math.abs(target-intensity),dt/3);
    const audible=!held||!!options.audibleWhenPaused?.();
    if(audible===rain.paused){if(audible)rain.play().catch(()=>{});else rain.pause();}
    const volume=loadAudioPrefs(localStorage),prefs=playerPrefs();
    const muffle=options.muffle?.()??1;
    rain.volume=Math.max(0,Math.min(1,.8*intensity*muffle*volume.master*volume.ambience));
    // A tela de agora, a cada quadro: se ela trocou, a chuva sai da velha.
    const screen=screenNow();
    if(screen!==lastScreen){lastScreen?.rain(source);lastScreen=screen;}
    if(screen){
      screen.rain(source,{intensity,storm:!!options.storm,sky:options.sky??1,reduced:prefs.weather==='reduced',paused:held,fall:options.fall?.()??1});
    }else if(!options.screen){
    const w=host.clientWidth,h=host.clientHeight,half=prefs.quality==='leve'?.5:1;
    if(fx.width!==Math.round(w*half)||fx.height!==Math.round(h*half)){fx.width=Math.round(w*half);fx.height=Math.round(h*half);}
    g.setTransform(half,0,0,half,0,0);
    g.clearRect(0,0,w,h);
    // Céu bem escuro de tempestade, proporcional à intensidade.
    if(sky){g.fillStyle=`rgba(22,30,52,${.48*intensity*sky})`;g.fillRect(0,0,w,h);
    g.fillStyle=`rgba(10,14,28,${.22*intensity*sky})`;g.fillRect(0,0,w,h*.45);}
    const shown=Math.floor(drops.length*intensity*(prefs.weather==='reduced'?.3:1));
    g.strokeStyle='rgba(190,215,255,.6)';g.lineWidth=1.4;g.beginPath();
    for(let i=0;i<shown;i++){const d=drops[i];
      const fall=options.fall?.()??1;d.y+=d.v*dt*fall;d.x+=dt*.1*fall;
      if(d.y>1){d.y=-.02;d.x=Math.random();}
      const x=d.x*w,y=d.y*h;g.moveTo(x,y);g.lineTo(x-4,y+16);
    }
    g.stroke();
    }
    if(options.storm&&target){
      next-=dt;
      if(next<=0){
        next=6+Math.random()*10;
        const plan=lightningPlan(Math.random,{reduced:prefs.weather==='reduced'||!prefs.motion});
        // Clarão garantido, em dois pulsos, antes de qualquer som: na tela
        // Phaser de agora ou, sem ela neste quadro, no canvas de reserva.
        if(plan.pulses.length){
          if(screen){screen.flash(.85);if(plan.visible)screen.bolt?.(plan.boltX);}
          else{if(!fx.isConnected)host.append(fx);flash=1;}
        }
        const thunder=new Audio('audio/trovao.wav');routeMuffled(thunder);thunder.volume=Math.max(0,Math.min(1,muffle*volume.master*volume.ambience));
        setTimeout(()=>{if(alive&&target)thunder.play().catch(()=>{});},plan.thunderDelayMs);
      }
      if(flash>0){const w=host.clientWidth,h=host.clientHeight;
        if(fx.width!==w||fx.height!==h){fx.width=w;fx.height=h;}
        g.setTransform(1,0,0,1,0,0);if(options.screen)g.clearRect(0,0,w,h);
        const age=1-flash,pulse=age<.18?.85:age<.3?.15:age<.45?.65:Math.max(0,.65-(age-.45)*1.4);
        g.fillStyle=`rgba(238,243,255,${pulse})`;g.fillRect(0,0,w,h);
        flash-=dt*1.6;if(flash<=0){flash=0;g.clearRect(0,0,w,h);if(options.screen)fx.remove();}}
    }
    if(target===0&&intensity<=0){alive=false;cancelAnimationFrame(raf);rain.pause();lastScreen?.rain(source);fx.remove();return;}
    raf=requestAnimationFrame(frame);
  };
  raf=requestAnimationFrame(frame);
  // Parar também é transição: a chuva some aos poucos antes de remover.
  // Com `now`, corta na hora (pular a cutscene cai claro e silencioso, sem vazar tempestade).
  return (now?:boolean)=>{target=0;if(now&&alive){alive=false;cancelAnimationFrame(raf);rain.pause();lastScreen?.rain(source);fx.remove();}};
}
