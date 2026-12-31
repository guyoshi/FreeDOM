/** Vista distante do chão: o pedaço nasce no tamanho em que vai aparecer.
 *  Escala da vista (pixels de canvas por pixel do mapa) vira um nível
 *  quantizado — 1, 1/2, 1/4, 1/8 — com histerese, para o zoom parado na
 *  fronteira não repintar o mapa inteiro a cada quadro. Puro, sem DOM:
 *  quem pinta é `packages/runtime-phaser/ground-cache.ts`. */
export type LodLevel=0|1|2|3;
export const LOD_SCALES=[1,.5,.25,.125] as const;
/** Fronteira entre níveis: abaixo dela o nível mais grosso já tem pixel
 *  suficiente para a tela (ilha inteira a ~0,21 cai no 1/4). */
const EDGE:readonly number[]=[.75,.375,.1875];
export function lodForScale(scale:number,previous?:LodLevel):LodLevel{
  const s=Number.isFinite(scale)&&scale>0?scale:1;
  let level:LodLevel=s>=EDGE[0]!?0:s>=EDGE[1]!?1:s>=EDGE[2]!?2:3;
  if(previous===undefined||previous===level)return level;
  /* Salto de zoom por mais de uma faixa (vista distante → perto, ou o
     contrário) troca na hora: a histerese é só para o zoom parado na
     fronteira entre vizinhos. Sem isto, voltar de 1/4 para escala 0,75
     ficava preso no nível grosso esticado — chão borrado de perto. */
  if(Math.abs(level-previous)>1)return level;
  /* Histerese de ~15%: só troca de nível quando a escala passou da
     fronteira com folga, nos dois sentidos. */
  if(level>previous&&s>=EDGE[previous]!*.85)return previous;
  if(level<previous&&s<=EDGE[level]!*1.18)return previous;
  return level;
}
/** Escala em que o pedaço nasce. Vista distante usa o LOD; vista próxima
 *  acompanha os pixels reais da tela, quantizada em 1, 1,5 ou 2. Sem isto,
 *  um tile de 48px era pintado em 48px e esticado para os 56px do zoom
 *  normal (64px no título): sprites nítidos, chão/praia embaçados. Pintar
 *  um degrau acima e reduzir na tela mantém borda, espuma e areia molhada
 *  na resolução em que aparecem, sem repintar a cada pixel de zoom. */
export function groundPaintScale(scale:number,level:LodLevel):number{
  if(level>0)return LOD_SCALES[level];
  const s=Number.isFinite(scale)&&scale>0?scale:1;
  return Math.max(1,Math.min(2,Math.ceil(s*2)/2));
}
/** Bytes de um pedaço na conta unificada: terra (+água) no CPU e a cópia
 *  que a tela (Phaser/GPU) guarda da mesma imagem; máscaras só no CPU
 *  (1 pixel por célula do recorte, nunca sobem como textura própria). */
export function pieceBytes(cellsW:number,cellsH:number,tile:number,level:LodLevel,water:boolean,maskCells=0,paintScale:number=LOD_SCALES[level]){
  const k=paintScale;
  const px=Math.ceil(cellsW*tile*k)*Math.ceil(cellsH*tile*k)*4;
  return px*(water?2:1)*2+maskCells*4;
}
/** Teto duro da conta unificada (pedaços + máscaras + cópia GPU +
 *  scratch/pathLayers/swatches/cores). A tela atual é protegida e pode
 *  passar dele sozinha; todo o resto sai, do menos usado para o mais,
 *  sem parar no primeiro pedaço recente. Vista próxima cheia (~12
 *  pedaços) e ilha inteira em 1/4 (~119 pedaços, ~32 MB só de CPU)
 *  cabem; ilha inteira cheia (~513 MB de CPU) não nasce mais. */
export const GROUND_BUDGET=160*1024*1024;
export type TrimEntry={key:string;bytes:number;protected?:boolean};
/** Quais entradas saem, na ordem LRU dada, até caber no teto (com folga
 *  `room` para o que vai nascer). Protegida nunca sai; recente sem
 *  proteção sai igual — é isso que segura o teto. */
export function trimPlan(entries:readonly TrimEntry[],held:number,budget=GROUND_BUDGET,room=0):string[]{
  const out:string[]=[];let total=held;
  for(const entry of entries){
    if(total+room<=budget)break;
    if(entry.protected)continue;
    out.push(entry.key);total-=entry.bytes;
  }
  return out;
}
/** Ordem de aquecimento: o anel em volta da vista, primeiro para onde a
 *  câmera está indo (projeção na direção), depois o mais perto do centro.
 *  Sem direção, só distância ao centro. */
export function warmOrder<T extends {cx:number;cy:number}>(chunks:readonly T[],view:{x:number;y:number;w:number;h:number},chunk:number,dir={x:0,y:0}):T[]{
  const mx=view.x+view.w/2,my=view.y+view.h/2,len=Math.hypot(dir.x,dir.y);
  const ux=len?dir.x/len:0,uy=len?dir.y/len:0;
  return [...chunks].sort((a,b)=>{
    const ax=(a.cx+.5)*chunk-mx,ay=(a.cy+.5)*chunk-my,bx=(b.cx+.5)*chunk-mx,by=(b.cy+.5)*chunk-my;
    const ahead=(bx*ux+by*uy)-(ax*ux+ay*uy);
    if(Math.abs(ahead)>.01)return ahead;
    return Math.hypot(ax,ay)-Math.hypot(bx,by);
  });
}
