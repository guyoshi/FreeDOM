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
