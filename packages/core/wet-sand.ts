/** Areia molhada da costa: a faixa de areia colada na água fica levemente
 *  mais escura, e a maré visual — um ciclo lento, só desenho, sem regra de
 *  coleta nem de bloqueio — alarga e escurece essa faixa quando desce, e a
 *  encolhe e clareia quando sobe. Margem de rio molha igual, só mais fraco.
 *  Aqui moram as contas puras; quem pinta é o chão (pack-ground), e a fase
 *  da maré anda em degraus para o cache de pedaços do chão só repintar a
 *  costa de vez em quando, nunca a cada quadro. */
import type {Project,Scene} from './model.ts';

/** Material de areia pelo nome final da referência (pack:areia, pack:sand). */
export const isSandRef=(ref:string|undefined)=>!!ref&&/:(areia|sand)$/.test(ref);

/** Duração padrão do ciclo completo da maré visual, em segundos. */
export const TIDE_SECONDS=120;
/** Degraus da maré por ciclo: o chão repinta a costa uma vez por degrau. */
export const TIDE_STEPS=16;

type ShoreArt=NonNullable<Project['settings']>['shoreArt'];
/** Força da areia molhada do projeto: 0 desliga, 1 é o padrão. */
export const wetSandStrength=(art:ShoreArt)=>art?.wetSand??1;
/** Período do ciclo da maré do projeto, em milissegundos. */
export const tidePeriodMs=(art:ShoreArt)=>(art?.tideSeconds??TIDE_SECONDS)*1000;

/** Degrau atual da maré (0..TIDE_STEPS-1): a chave que o cache do chão usa. */
export function tideStep(now:number,periodMs:number):number{
  const stepMs=Math.max(1,periodMs)/TIDE_STEPS;
  return ((Math.floor(now/stepMs)%TIDE_STEPS)+TIDE_STEPS)%TIDE_STEPS;
}
/** Nível da maré no degrau: 0 maré baixa (faixa larga e escura), 1 maré alta
 *  (faixa estreita e clara). Quantizado no centro do degrau, para todo pedaço
 *  pintado dentro do mesmo degrau sair igual. */
export function tideLevel(now:number,periodMs:number):number{
  const phase=(tideStep(now,periodMs)+.5)/TIDE_STEPS;
  return .5-.5*Math.cos(phase*Math.PI*2);
}

/** Hora do jogo informada pela simulação: com ela a maré visual segue o dia (baixa ao
 *  meio-dia, alta à noite); sem ela, vale o ciclo por tempo real de antes. */
let tideHour:number|undefined;
export function setTideHour(hour:number|undefined){tideHour=hour;}
/** Maré pela hora do jogo (0..24): alta de manhã e à noite (pesca boa), baixa à tarde
 *  (hora de trabalho), descendo e subindo de mansinho (~2h de jogo de cada lado), sem pular. */
export function tideAtHour(hour:number):number{
  const h=((hour%24)+24)%24,ease=(a:number,b:number,x:number)=>{const f=Math.min(1,Math.max(0,(x-a)/(b-a)));return f*f*(3-2*f);};
  if(h<11||h>=18)return 1;          // manhã e noite: maré alta (pesca boa)
  if(h<13)return 1-ease(11,13,h);   // desce em ~2h (início da tarde)
  if(h<=16)return 0;                // maré baixa à tarde (trabalho)
  return ease(16,18,h);             // sobe em ~2h (fim de tarde/noite)
}
/** Degrau da maré pela hora (0..TIDE_STEPS-1), para o cache do chão. */
export const tideStepAtHour=(hour:number)=>Math.min(TIDE_STEPS-1,Math.floor(tideAtHour(hour)*TIDE_STEPS));
/** Nível da maré para pintar: usa a hora do jogo quando informada; senão o tempo real. */
export const tideNow=(now:number,periodMs:number)=>tideHour===undefined?tideLevel(now,periodMs):tideAtHour(tideHour);
/** Degrau da maré para o cache: hora do jogo quando informada; senão o tempo real. */
export const tideStepNow=(now:number,periodMs:number)=>tideHour===undefined?tideStep(now,periodMs):tideStepAtHour(tideHour);

/** Water by the material name (sea, river, lake). */
export const isWaterRef=(ref:string|undefined)=>!!ref&&/:(agua|mar|rio|lago|lagoa|water)$/.test(ref);
/** Fraction of a sunken prop's art, from the bottom up, that the water covers: ~0.30 at low tide,
 *  ~0.52 at high tide. So the wreck reads as sunk and sinks a bit more when the tide rises. */
export function waterline(tide:number){return .30+.22*Math.min(1,Math.max(0,tide));}
/** How much the high tide covers the lowest sand next to the sea: 0 below ~0.7 of the tide, up
 *  to 1 at full high tide. Presentation only for now (no path is blocked, so nobody is trapped). */
export function tideFlood(tide:number){return tide<.7?0:Math.min(1,(tide-.7)/.3);}
/** Pesca pela maré: na cheia os peixes chegam mais perto e mordem melhor; na baixa, mais difícil. */
export function tideFishing(tide:number){
  if(tide>=.75)return {chance:.05,wait:.9};
  if(tide<=.25)return {chance:-.05,wait:1.15};
  return {chance:0,wait:1};
}

/** Quão molhada uma célula está, de 0 (seca) ao alpha do véu marrom.
 *  `sea`/`river` são a distância em células até a água mais perto (1 é a
 *  célula colada nela); fora da areia é sempre 0, e a força desvanece em
 *  1–2 células conforme a maré. */
export function wetSandAlpha(cell:{sand:boolean;sea:number;river:number;tide:number;strength?:number}):number{
  if(!cell.sand)return 0;
  const strength=cell.strength??1;
  if(strength<=0)return 0;
  const tide=Math.min(1,Math.max(0,cell.tide));
  /* Maré baixa: alcance ~2,5 células e véu mais forte. Maré alta: alcance
     ~1,2 célula (só a areia colada na espuma) e véu leve. */
  const seaReach=1.2+(1-tide)*1.3,seaPeak=.16+(1-tide)*.16;
  const fall=(distance:number,reach:number,peak:number)=>{
    if(!Number.isFinite(distance))return 0;
    const x=Math.min(1,Math.max(0,1-Math.max(0,distance-.7)/reach));
    return peak*Math.pow(x,1.5);
  };
  /* Rio não tem maré: margem sempre estreita e mais fraca que a do mar. */
  const river=fall(cell.river,1.2,.16)*.5;
  return Math.max(fall(cell.sea,seaReach,seaPeak),river)*strength;
}

/** Distância em células de cada célula até a água do mar e até a do rio,
 *  separadas (Infinity longe demais para importar). Chamfer em duas passadas:
 *  vizinho reto vale 1, diagonal vale √2. */
export function waterDistances(grid:readonly string[],width:number,height:number,
  kindOf:(ref:string)=>'sea'|'river'|undefined):{sea:Float32Array;river:Float32Array}{
  const sea=new Float32Array(width*height).fill(Infinity),
    river=new Float32Array(width*height).fill(Infinity),diag=Math.SQRT2;
  for(let i=0;i<width*height;i++){
    const kind=grid[i]?kindOf(grid[i]):undefined;
    if(kind==='sea')sea[i]=0;else if(kind==='river')river[i]=0;
  }
  for(const dist of [sea,river]){
    for(let y=0;y<height;y++)for(let x=0;x<width;x++){
      const i=y*width+x;let best=dist[i];
      if(x>0)best=Math.min(best,dist[i-1]+1);
      if(y>0){best=Math.min(best,dist[i-width]+1);
        if(x>0)best=Math.min(best,dist[i-width-1]+diag);
        if(x<width-1)best=Math.min(best,dist[i-width+1]+diag);}
      dist[i]=best;
    }
    for(let y=height-1;y>=0;y--)for(let x=width-1;x>=0;x--){
      const i=y*width+x;let best=dist[i];
      if(x<width-1)best=Math.min(best,dist[i+1]+1);
      if(y<height-1){best=Math.min(best,dist[i+width]+1);
        if(x<width-1)best=Math.min(best,dist[i+width+1]+diag);
        if(x>0)best=Math.min(best,dist[i+width-1]+diag);}
      dist[i]=best;
    }
  }
  return {sea,river};
}

const shoreCache=new WeakMap<readonly string[],boolean>();
/** O mapa tem areia perto de água? Guardado por grade de materiais, para quem
 *  decide redesenho não varrer o mapa a cada quadro. */
export function hasWetShore(project:Project,scene:Scene):boolean{
  const grid=scene.materials??[];
  let found=shoreCache.get(grid);
  if(found!==undefined)return found;
  const water=new Set((project.packs??[]).flatMap(p=>p.materials.filter(m=>m.blocked).map(m=>p.id+':'+m.id)));
  found=false;
  outer:for(let y=0;y<scene.height;y++)for(let x=0;x<scene.width;x++){
    if(!isSandRef(grid[y*scene.width+x]))continue;
    for(let dy=-3;dy<=3&&!found;dy++)for(let dx=-3;dx<=3;dx++){
      const nx=x+dx,ny=y+dy;
      if(nx>=0&&ny>=0&&nx<scene.width&&ny<scene.height&&water.has(grid[ny*scene.width+nx])){found=true;break outer;}
    }
  }
  shoreCache.set(grid,found);
  return found;
}
/** Degrau da maré para entrar numa assinatura de desenho: muda só quando a
 *  faixa molhada muda de verdade, e só em mapa com costa de areia. */
export function shoreTideKey(project:Project,scene:Scene,now:number):number{
  const art=project.settings?.shoreArt;
  if(wetSandStrength(art)<=0||!hasWetShore(project,scene))return -1;
  return tideStepNow(now,tidePeriodMs(art));
}

/** O que a maré baixa deixa na areia exposta: sal, conchas, estrela-do-mar e coral — só os que o
 *  jogo já tem (e que já nascem na praia pelo renascimento diário, de onde vem o chão `on`).
 *  Instalado na memória, como o lixo: não precisa regravar o JSON do jogo. */
export function installTideDrops(project:Project):void{
  const rules=project.settings?.renewal;
  if(!rules||rules.tide)return;
  const wanted:[string,number,number][]=[['ingredientes:sal',2,4],['natureza-extra:concha-partida',1,3],
    ['natureza-extra:concha-ribada-fosca',1,3],['natureza-extra:estrela-mar-ocre',1,2],['natureza-extra:coral-marfim',1,2]];
  const have=new Set((project.packs??[]).flatMap(p=>p.props.map(d=>p.id+':'+d.id)));
  const drops=rules.drops??[],tide:{prop:string;on:string|string[];perTide:number;max:number}[]=[];
  for(const [prop,perTide,max] of wanted){
    if(!have.has(prop))continue;
    const on=drops.find(d=>d.prop===prop)?.on;
    if(on)tide.push({prop,on,perTide,max});
  }
  if(tide.length)rules.tide=tide as NonNullable<typeof rules.tide>;
}
