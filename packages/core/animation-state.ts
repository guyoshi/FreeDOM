/** Poses e troca de estado de um personagem: que estados existem, qual quadro é o de descanso
 *  (de pé) e em que quadro um estado começa ao ser entrado. Dado puro, sem renderizador: vale
 *  igual para o jogo, o Studio e a linha de comando. */
import type {Clip} from './characters.ts';

/** Os estados de um personagem, com o nome que o criador lê (o mesmo no Studio e na CLI). */
export const motionLabels={
  idle:'Parado',walk:'Andando',work:'Trabalhando',collect:'Colhendo',sleep:'Dormindo',eat:'Comendo',
  celebrate:'Comemorando',sit:'Sentado',tired:'Cansado',sad:'Triste',carry:'Carregando',wave:'Acenando',
  fish:'Pescando',talk:'Falando',surprise:'Surpreso'
} as const;
export const motions=Object.keys(motionLabels) as (keyof typeof motionLabels)[];
export type Motion=typeof motions[number];
/** Aceita o nome interno (walk) ou o rótulo (Andando), sem acento e em minúscula. */
export function motionFromLabel(text:string):Motion|undefined{
  const want=text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
  return motions.find(m=>m===want||motionLabels[m].normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()===want);
}

/** Onde um estado começa: no quadro de descanso do ciclo, ou no primeiro quadro do clipe. */
export const entryModes=['rest','first'] as const;
export type EntryMode=typeof entryModes[number];
/** Regra por estado; o que não estiver escrito segue o padrão (defaultEntry). */
export type Entry=Partial<Record<Motion,EntryMode>>;
/** Parado e andando começam no quadro de descanso: o corpo não pula de pose ao partir nem ao parar. */
export const defaultEntry:Entry={idle:'rest',walk:'rest'};

/** Quadro de descanso de um ciclo: o que o ciclo repete (numa caminhada de [0,1,2,1] é o 1, o pé
 *  no chão). Quando cada quadro aparece uma vez só, é o primeiro — a pose inicial do clipe. */
export function restFrame(clip:Pick<Clip,'frames'>):number{
  const times=new Map<number,number>();
  for(const f of clip.frames)times.set(f,(times.get(f)??0)+1);
  let rest=clip.frames[0],most=0;
  for(const f of clip.frames){
    const n=times.get(f)!;
    if(n>most){rest=f;most=n;}
  }
  return rest;
}

/** Regra de entrada desse estado, com o padrão quando nada foi dito. */
export function entryMode(entry:Entry|undefined,motion:Motion):EntryMode{
  return entry?.[motion]??defaultEntry[motion]??'first';
}

/** Posição dentro do clipe por onde o estado começa. */
export function startAt(clip:Pick<Clip,'frames'>,motion:Motion,entry?:Entry):number{
  if(entryMode(entry,motion)==='first')return 0;
  const at=clip.frames.indexOf(restFrame(clip));
  return at<0?0:at;
}

/** Quadros na ordem de tocar, começando numa posição: girar o ciclo para começar no descanso mostra
 *  a mesma caminhada e pára onde começou. */
export function playOrder<T>(frames:readonly T[],start:number):T[]{
  if(!frames.length)return [];
  const k=((start%frames.length)+frames.length)%frames.length;
  return k?[...frames.slice(k),...frames.slice(0,k)]:[...frames];
}

/** O estado dono de um clipe: 'walk-left' é andando. */
export function motionOf(clipId:string):Motion{
  return clipId.slice(0,Math.max(0,clipId.lastIndexOf('-'))) as Motion;
}
