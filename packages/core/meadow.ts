/** Prado vivo (plano visual, Fase G): folhas de capim decorativas que balançam no vento
 *  compartilhado (docs/WIND.md), desenhadas numa SpriteGPULayer do Phaser — milhares de
 *  folhas num só desenho, animadas pelo shader, sem custo por quadro. Nada aqui é
 *  interativo: ninguém clica, colhe ou tropeça numa folha; por isso podem morar numa
 *  camada GPU, enquanto o que se joga continua sprite normal. Puro e determinístico: a
 *  mesma regra, o mesmo mapa e o mesmo vento dão sempre as mesmas folhas. Opt-in: um
 *  projeto sem `settings.meadow` fica exatamente como estava. */
import type {Scene} from './model.ts';

/** Regras do prado, como o jogo configura em `settings.meadow`. */
export type MeadowRules={/** Materiais (pacote:material) cujas células ganham folhas. */
  materials:string[];
  /** Folhas por célula de capim, em média, 0,02 a 1. Padrão 0,4. */
  density?:number;
  /** Tamanho da folha como fração da célula, 0,1 a 0,8. Padrão 0,4. */
  size?:number;
  /** Opacidade geral, 0,1 a 1. Padrão 0,88. */
  alpha?:number;
  /** Cores das folhas (hex), sorteadas por célula. Padrão: verdes de capim. */
  colors?:string[];
  /** Teto de folhas de uma camada; acima disso elas são espaçadas por igual. Padrão 12000. */
  cap?:number};
/** Uma folha do prado, em pixels do mapa; `frame` é o desenho do atlas (0..MEADOW_FRAMES-1). */
export type MeadowBlade={x:number;y:number;size:number;frame:number;color:string;alpha:number;
  /** Ângulo de repouso com o vento, em radianos (positivo inclina para o leste). */
  lean:number;
  /** Quanto a folha balança em volta do repouso, em radianos; 0 com movimento reduzido. */
  sway:number;
  /** Segundos de um balanço inteiro. */
  period:number;
  /** Onde no ciclo ela começa, 0 a 1. */
  phase:number};
/** Quantos desenhos tem o atlas de folhas ('meadow-blades' no Phaser). */
export const MEADOW_FRAMES=3;
export const MEADOW_DEFAULTS={density:.4,size:.4,alpha:.88,cap:12000,
  colors:['#67902a','#77a238','#5b8124','#86b143'] as readonly string[]} as const;
/** Regras já completas, com os padrões preenchidos e os materiais num conjunto. */
export type MeadowPlan={materials:Set<string>;colors:readonly string[];density:number;size:number;alpha:number;cap:number};
/** As regras do prado do projeto, ou undefined quando o jogo não optou (ausente ou sem materiais). */
export function meadowRulesOf(project:{settings?:{meadow?:MeadowRules}}):MeadowPlan|undefined{
  const own=project.settings?.meadow;if(!own||!Array.isArray(own.materials)||!own.materials.length)return undefined;
  const pick=(value:number|undefined,fallback:number,low:number,high:number)=>
    typeof value==='number'&&Number.isFinite(value)?Math.max(low,Math.min(high,value)):fallback;
  const colors=Array.isArray(own.colors)&&own.colors.length?own.colors:MEADOW_DEFAULTS.colors;
  return {materials:new Set(own.materials),colors,density:pick(own.density,MEADOW_DEFAULTS.density,.02,1),
    size:pick(own.size,MEADOW_DEFAULTS.size,.1,.8),alpha:pick(own.alpha,MEADOW_DEFAULTS.alpha,.1,1),
    cap:Math.round(pick(own.cap,MEADOW_DEFAULTS.cap,16,30000))};
}
/** O vento em degraus grosseiros (rumo em 8 setores, força em 5 faixas): a camada GPU só é
 *  repovoada quando o degrau muda, não a cada sopro. */
export function meadowWindStep(sample:{x:number;y:number;speed:number}|undefined):string{
  if(!sample||sample.speed<=.001)return 'calm';
  const sector=(Math.round((Math.atan2(sample.y,sample.x)+Math.PI)/(Math.PI/4))%8+8)%8;
  const force=Math.min(4,Math.floor(Math.max(0,Math.min(1,sample.speed))*4.999));
  return sector+'.'+force;
}
/** A resposta do capim ao vento, no formato que o construtor usa. */
export type MeadowWind={x:number;lean:number;sway:number;speed:number};
const hash=(x:number,y:number,n:number)=>{const v=Math.sin(x*127.1+y*311.7+n*74.7)*43758.5453;return v-Math.floor(v);};
/** As folhas de capim de um mapa inteiro, sempre as mesmas para a mesma regra, mapa e vento.
 *  Só células com material do prado ganham folha; `motion` false zera o balanço (movimento
 *  reduzido) e deixa a folha só com o repouso do vento. */
export function meadowBlades(plan:MeadowPlan,map:Pick<Scene,'width'|'height'|'materials'>,tile:number,wind:MeadowWind|undefined,motion=true):MeadowBlade[]{
  const grid=map.materials;if(!grid||tile<=0)return [];
  const lean=(wind?.x??0)*(wind?.lean??0),freq=Math.max(.05,wind?.sway??1),speed=Math.max(0,Math.min(1,wind?.speed??0));
  const out:MeadowBlade[]=[];
  for(let y=0;y<map.height;y++)for(let x=0;x<map.width;x++){
    const ref=grid[y*map.width+x];if(!ref||!plan.materials.has(ref))continue;
    let count=hash(x,y,1)<plan.density?1:0;
    if(hash(x,y,2)<plan.density*.45)count++;
    for(let i=0;i<count;i++){
      const size=tile*plan.size*(.72+hash(x+i,y+i,5)*.5);
      const frame=Math.floor(hash(x+i,y,6)*MEADOW_FRAMES)%MEADOW_FRAMES;
      const color=plan.colors[Math.floor(hash(x,y+i,7)*plan.colors.length)%plan.colors.length]!;
      const period=(1.5+hash(x+i,y,8)*1.3)/freq;
      out.push({x:(x+.14+hash(x+i,y,3)*.72)*tile,y:(y+.2+hash(x,y+i,4)*.62)*tile,
        size,frame,color,alpha:plan.alpha*(.62+.38*hash(x+i,y,9)),
        lean:lean+(hash(x,y+i,10)-.5)*.09,
        sway:motion?(.03+.05*(hash(x+i,y,11)*.5+.5)+speed*.05*freq):0,
        period,phase:hash(x,y+i,12)});
    }
  }
  if(out.length<=plan.cap)return out;
  // Above the cap: keep them evenly spread over the whole map instead of only its first rows.
  const stride=Math.ceil(out.length/plan.cap);
  const kept:MeadowBlade[]=[];for(let i=0;i<out.length&&kept.length<plan.cap;i+=stride)kept.push(out[i]!);
  return kept;
}
