/** Clima de verdade sobre o canvas do jogo: chuva, clarão e trovão (luz antes do som).
 * Mudanças de tempo entram e saem em transição suave (intensidade 0→1). */
import {loadAudioPrefs} from '../core/audio-prefs.ts';
import {playerPrefs} from '../runtime-phaser/prefs.ts';
export function startStorm(host:HTMLElement,paused:()=>boolean=()=>false){
  const fx=document.createElement('canvas');fx.className='weather-fx';
  host.append(fx);
  const g=fx.getContext('2d')!;
  const drops=Array.from({length:460},()=>({x:Math.random(),y:Math.random(),v:.6+Math.random()*.55}));
  let flash=0,raf=0,alive=true,intensity=0,target=1;
  const rain=new Audio('audio/amb/chuva.ogg');rain.loop=true;rain.volume=0;
  rain.play().catch(()=>{});
  const thunder=()=>{
    if(!alive||target===0)return;
    if(paused()){setTimeout(thunder,1000);return;}
    flash=1;
    setTimeout(()=>{if(alive&&target>0){
      const t=new Audio('audio/trovao.ogg');
      // Cada trovão soa um pouco diferente: pitch e volume variam levemente.
      t.playbackRate=.88+Math.random()*.24;
      (t as HTMLAudioElement & {preservesPitch?:boolean}).preservesPitch=false;
      const volume=loadAudioPrefs(localStorage);
      t.volume=(.65+Math.random()*.35)*volume.master*volume.sfx;
      t.play().catch(()=>{});
    }},650);
    // Trovão é raro: a cada 18–40 segundos.
    setTimeout(thunder,18000+Math.random()*22000);
  };
  const first=setTimeout(thunder,6000+Math.random()*8000);
  let last=performance.now();
  const frame=(now:number)=>{
    if(!alive)return;
    const held=paused(),dt=held?0:Math.min(.05,(now-last)/1000);last=now;
    // Transição de tempo: intensidade sobe/desce devagar (~3s).
    intensity+=Math.sign(target-intensity)*Math.min(Math.abs(target-intensity),dt/3);
    if(held!==rain.paused){if(held)rain.pause();else rain.play().catch(()=>{});}
    const volume=loadAudioPrefs(localStorage),prefs=playerPrefs();
    rain.volume=.55*intensity*volume.master*volume.ambience;
    const w=fx.width=host.clientWidth,h=fx.height=host.clientHeight;
    g.clearRect(0,0,w,h);
    // Céu bem escuro de tempestade, proporcional à intensidade.
    g.fillStyle=`rgba(22,30,52,${.48*intensity})`;g.fillRect(0,0,w,h);
    g.fillStyle=`rgba(10,14,28,${.22*intensity})`;g.fillRect(0,0,w,h*.45);
    const shown=Math.floor(drops.length*intensity*(prefs.weather==='reduced'?.3:1));
    g.strokeStyle='rgba(190,215,255,.6)';g.lineWidth=1.4;g.beginPath();
    for(let i=0;i<shown;i++){const d=drops[i];
      d.y+=d.v*dt;d.x+=dt*.1;
      if(d.y>1){d.y=-.02;d.x=Math.random();}
      const x=d.x*w,y=d.y*h;g.moveTo(x,y);g.lineTo(x-4,y+16);
    }
    g.stroke();
    if(flash>0){if(prefs.motion)g.fillStyle=`rgba(238,244,255,${flash*.8*intensity})`;g.fillRect(0,0,w,h);flash=Math.max(0,flash-dt*5);}
    if(target===0&&intensity<=0){alive=false;cancelAnimationFrame(raf);rain.pause();fx.remove();return;}
    raf=requestAnimationFrame(frame);
  };
  raf=requestAnimationFrame(frame);
  // Parar também é transição: a chuva some aos poucos antes de remover.
  return ()=>{target=0;clearTimeout(first);};
}
