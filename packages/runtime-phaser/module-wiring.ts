/** Fiação do runtime: quais subsistemas o Phaser cria e alimenta neste projeto.
 *  Sai da regra pura de `core/module-gate.ts`; o jogo lê daqui e não liga o que está desligado. */
import {moduleGate,type ModuleSelectionInput} from '../core/module-gate.ts';

export type Wiring={
  /** Cues, mixer, trovão: som e música (sem áudio o jogo não baixa nem toca som). */
  audio:boolean;
  /** Ambiente, luzes, sombras e ciclo dia/noite. */
  lighting:boolean;
  /** Explosões de partículas e clima (chuva, neve, poeira). */
  particles:boolean;
  /** Filtros de câmera e materiais por objeto. */
  filters:boolean;
  /** Tremor, flash e zoom de câmera disparados por evento; seguir o jogador continua sempre. */
  camera:boolean;
};

/** Tudo ligado — é o padrão de quem não mexe em módulos. */
export const wiringAll:Wiring={audio:true,lighting:true,particles:true,filters:true,camera:true};

export function runtimeWiring(selection:ModuleSelectionInput):Wiring{
  const on=new Set(moduleGate(selection).on);
  return {audio:on.has('audio'),lighting:on.has('lighting'),particles:on.has('particles'),filters:on.has('filters'),camera:on.has('camera')};
}

/** Quais liga/desliga caíram, em ordem, para relatório e teste. */
export function wiringOff(w:Wiring):(keyof Wiring)[]{
  const keys:(keyof Wiring)[]=['audio','lighting','particles','filters','camera'];
  return keys.filter(k=>!w[k]);
}
