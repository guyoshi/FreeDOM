/** Transparência suave do que esconde alguém: árvore, carimbo alto ou construção
 *  atrás de quem passa não salta de opaco para translúcido num quadro só.
 *  Cada objeto guarda o alpha atual e anda até o alvo com suavização
 *  exponencial pelo tempo decorrido (não por quadro), então o ritmo é o mesmo
 *  a 30 ou a 120 fps: em ~200 ms a transição está quase completa, e um quadro
 *  longo (aba voltando, máquina lenta) nunca passa do alvo. Genérico: quem
 *  desenha diz a chave do objeto e o alpha alvo; aqui só mora o andar. */
export class OcclusionFade{
  private entries=new Map<string,{alpha:number;target:number;at:number}>();
  /** Tempo característico da suavização: aos 200 ms restam ~4% do caminho. */
  private tauMs:number;
  constructor(tauMs=60){this.tauMs=tauMs;}
  /** Alpha de agora para `key` rumo a `target`, avançando desde a última chamada. */
  alpha(key:string,target:number,now:number):number{
    let entry=this.entries.get(key);
    if(!entry){
      /* Primeira vez que o objeto aparece: nasce opaco e desce suave se já
         estiver escondendo alguém, em vez de surgir já translúcido. */
      entry={alpha:1,target,at:now};this.entries.set(key,entry);
      if(this.entries.size>1024)this.sweep(now);
    }
    const dt=Math.max(0,now-entry.at);
    entry.target=target;entry.at=now;
    if(dt>0&&entry.alpha!==target){
      entry.alpha+=(target-entry.alpha)*(1-Math.exp(-dt/this.tauMs));
      if(Math.abs(target-entry.alpha)<.004)entry.alpha=target;
    }
    return entry.alpha;
  }
  /** Algum objeto ainda andando? Quem pula desenho com cena igual usa isto
   *  para continuar redesenhando até assentar. Entrada velha (objeto fora de
   *  tela, mapa trocado) não segura o desenho para sempre. */
  busy(now:number):boolean{
    for(const entry of this.entries.values())
      if(entry.alpha!==entry.target&&now-entry.at<1000)return true;
    return false;
  }
  /** Esquece o que já assentou há tempo, para a lista não crescer sem fim. */
  private sweep(now:number){
    for(const [key,entry] of this.entries)
      if(entry.alpha===entry.target&&now-entry.at>5000)this.entries.delete(key);
  }
}

/** Alpha de uma árvore sob o mouse: dá para ver quem está atrás dela. */
export const HOVER_TREE_ALPHA=.35;
/** Alpha de quem esconde um morador sem o mouse por cima. */
export const HIDING_ALPHA=.55;

/** Uma árvore de pacote: alta e cortável, da categoria árvore, ou com fruta
 *  na copa. É a mesma leitura que o balanço no vento e a Coleção usam. */
export function isTreeProp(def:{h:number;tags?:readonly string[];category?:string;fruit?:unknown;id?:string;name?:string}):boolean{
  if(def.fruit)return true;
  if(def.h<2)return false;
  if(def.tags?.includes('cortavel'))return true;
  const words=((def.category??'')+' '+(def.id??'')+' '+(def.name??''))
    .normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
  return /arvore|laranjeira|macieira|carvalho|pinheiro|palmeira|coqueiro|tree/.test(words);
}

/** O ponto (em células) cai dentro do retângulo desenhado do objeto? */
export function pointInBounds(point:{x:number;y:number},bounds:{left:number;top:number;w:number;bottom:number}):boolean{
  return point.x>=bounds.left&&point.x<bounds.left+bounds.w&&point.y>=bounds.top&&point.y<bounds.bottom;
}

/** Alvo do fade: o mouse por cima manda (mais transparente, para enxergar e
 *  clicar em quem está atrás); sem mouse, quem esconde alguém esmaece menos. */
export function occluderTarget(hovered:boolean,hiding:boolean,hidingAlpha=HIDING_ALPHA):number{
  return hovered?HOVER_TREE_ALPHA:hiding?hidingAlpha:1;
}

/** Quem está atrás desta árvore, na coluna do clique: o clique atravessa a
 *  copa desvanecida e chega no morador, mesmo acima da cabeça dele.
 *  `actors` já vem filtrado (visível, fora de casa); devolve o da frente. */
export function actorBehindTree<T extends {x:number;y:number}>(
  actors:readonly T[],click:{x:number;y:number},
  bounds:{left:number;top:number;w:number;bottom:number},baseY:number):T|undefined{
  if(!pointInBounds(click,bounds))return undefined;
  return actors
    .filter(a=>a.x+.5>bounds.left&&a.x+.5<bounds.left+bounds.w&&a.y+.5>bounds.top&&a.y+.5<baseY+1
      &&Math.abs(click.x-a.x-.5)<.6&&click.y>a.y-1.6&&click.y<a.y+1.1)
    .sort((a,b)=>b.y-a.y)[0];
}
