/** Clima de verdade sobre o canvas do jogo: chuva, clarão e trovão (luz antes do som). */
export function startStorm(host:HTMLElement,paused:()=>boolean=()=>false){
  const fx=document.createElement('canvas');fx.className='weather-fx';
  host.append(fx);
  const g=fx.getContext('2d')!;
  const drops=Array.from({length:220},()=>({x:Math.random(),y:Math.random(),v:.55+Math.random()*.5}));
  let flash=0,raf=0,alive=true;
  const rain=new Audio('audio/amb/chuva.ogg');rain.loop=true;rain.volume=.5;
  rain.play().catch(()=>{});
  const thunder=()=>{
    if(!alive)return;
    if(paused()){setTimeout(thunder,1000);return;}
    flash=1;
    setTimeout(()=>{if(alive){const t=new Audio('audio/trovao.ogg');t.volume=.9;t.play().catch(()=>{});}},650);
    setTimeout(thunder,5000+Math.random()*10000);
  };
  const first=setTimeout(thunder,1400);
  let last=performance.now();
  const frame=(now:number)=>{
    if(!alive)return;
    const held=paused(),dt=held?0:Math.min(.05,(now-last)/1000);last=now;
    if(held!==rain.paused){if(held)rain.pause();else rain.play().catch(()=>{});}
    const w=fx.width=host.clientWidth,h=fx.height=host.clientHeight;
    g.clearRect(0,0,w,h);
    g.fillStyle='rgba(40,55,85,.28)';g.fillRect(0,0,w,h);
    g.strokeStyle='rgba(190,215,255,.55)';g.lineWidth=1.4;g.beginPath();
    for(const d of drops){
      d.y+=d.v*dt;d.x+=dt*.08;
      if(d.y>1){d.y=-.02;d.x=Math.random();}
      const x=d.x*w,y=d.y*h;g.moveTo(x,y);g.lineTo(x-3,y+13);
    }
    g.stroke();
    if(flash>0){g.fillStyle=`rgba(238,244,255,${flash*.75})`;g.fillRect(0,0,w,h);flash=Math.max(0,flash-dt*5);}
    raf=requestAnimationFrame(frame);
  };
  raf=requestAnimationFrame(frame);
  return ()=>{alive=false;cancelAnimationFrame(raf);clearTimeout(first);rain.pause();fx.remove();};
}
