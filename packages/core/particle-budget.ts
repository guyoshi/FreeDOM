/** Teto global de partículas decorativas e orçamento por camada (Fase Final do plano visual,
 *  31/12/2026). Nada aqui muda regra, save ou simulação: só limita quantas partículas cada camada
 *  decorativa pode ter ao mesmo tempo. O teto global é maior que a soma dos tetos por camada, então
 *  nenhuma camada depende de sorte para caber; `particleBudgetTotal()` soma e o teste cobra.
 *  As camadas caras (pólen/vagalumes e folhas do prado) vivem em SpriteGPULayer: um desenho só,
 *  sem trabalho por quadro; a chuva é um emissor do Phaser 4; a chuva de reserva (sem Phaser) é o
 *  canvas 2D de `weather-fx`. */
import {effectLimits} from './effects.ts';
export const PARTICLE_BUDGET={
  /** Teto de tudo somado ao mesmo tempo (folhas, pólen/vagalumes, chuva, estrelas). */
  global:40000,
  layers:{
    /** Folhas do prado na camada GPU; o projeto ainda pode pedir um teto menor em settings.meadow.cap. */
    meadowBlades:16000,
    /** Pólen, vagalumes e brilhos na camada GPU. */
    ambientSpecks:12000,
    /** Gotas de chuva vivas na tela do Phaser (`SkyScene`). */
    rain:900,
    /** Faíscas e estilhaços das estrelas cadentes (`SkyScene`). */
    meteorSparks:260,
    /** Chuva do canvas de reserva sem Phaser (`weather-fx`): tempestade e chuva. */
    fallbackStorm:460,
    fallbackRain:260,
    /** Partículas de uma receita `weather.set` (o mesmo teto de `effectLimits`). */
    effectWeather:effectLimits.weatherParticles
  }
} as const;
export type ParticleLayer=keyof typeof PARTICLE_BUDGET.layers;
/** O que cabe numa camada. */
export function particleBudget(layer:ParticleLayer){return PARTICLE_BUDGET.layers[layer];}
/** A soma dos tetos de todas as camadas (tem de caber no teto global). */
export function particleBudgetTotal(){
  return Object.values(PARTICLE_BUDGET.layers).reduce((sum,n)=>sum+n,0);
}
/** Gotas de chuva por rajada do emissor do Phaser: a quantidade cresce com a intensidade, a
 *  tempestade e a largura da tela, encolhe com clima reduzido (30%) e nunca passa do que o teto
 *  de gotas vivas permite — rajada a cada `frequencyMs` e uma gota durando o tempo de cair a tela
 *  toda na velocidade de queda (`fall` acelera a queda, então a gota dura menos). */
export function rainBurstCount(input:{intensity:number;storm:boolean;reduced:boolean;width:number;height:number;frequencyMs?:number;fall?:number}):number{
  const {intensity,storm,reduced,width,height}=input,frequency=Math.max(1,input.frequencyMs??30),fall=Math.max(.1,input.fall??1);
  const wanted=Math.max(0,intensity)*(storm?15:8)*(reduced?.3:1)*Math.min(1.6,Math.max(0,width)/1280);
  const lifeSeconds=Math.max(.01,(height+60)/(900*fall));
  const ceiling=Math.max(0,Math.floor(PARTICLE_BUDGET.layers.rain*(frequency/1000)/lifeSeconds));
  return Math.max(0,Math.min(Math.round(wanted),ceiling));
}
