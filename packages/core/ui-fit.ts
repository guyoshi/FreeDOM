/** "Cabe na tela?" (Lote D, item D4): a mesma tela do jogo em 1280×720, 1920×1080 e 2560×1440.
 *
 *  A conta usa os mesmos números do estilo (`runtime-phaser/ui.css`): margem 10, buraco entre
 *  colchetes 6, letra 14, retrato 40, barra 54+6+90, casa de inventário 40, folga do botão 16+16,
 *  largura de quebra do texto 340. A tela cresce junto com a janela (`--ui-zoom` = largura/1920,
 *  mínimo 0,6), então a conta já devolve os pixels multiplicados por esse fator.
 *
 *  Não é medição de navegador: é a conferência que o Studio e a linha de comando usam para dizer
 *  "cabe" ou "não cabe" enquanto a tela é montada, com a mesma conta nos dois lugares. */
import {uiScale} from './display.ts';
import type {Group,Screen,Ui,Widget} from './ui.ts';

export type Viewport={id:string;width:number;height:number};
/** Os três tamanhos de janela que o Lote D manda conferir. */
export const viewports:readonly Viewport[]=[
  {id:'1280x720',width:1280,height:720},
  {id:'1920x1080',width:1920,height:1080},
  {id:'2560x1440',width:2560,height:1440}
];

/** Os números do estilo, num lugar só, para a conta e o CSS não se apartarem. */
export const metrics={pad:10,gap:6,cellGap:8,groupGap:6,boxPad:10,letter:14,textWidth:340,portrait:40,slot:40,slotGap:4,barLabel:54,barTrack:90,barGap:6,buttonPadX:16,buttonPadY:8,charWidth:7,line:1.3,
  /** Janela por dados (docs/UI-WINDOW.md): linha da lista, coluna da lista, aba do filtro e detalhe. */
  listWidth:170,rowHeight:26,tabPadX:18,tabHeight:24,detailWidth:200};
const fontOf={small:11,normal:14,title:20} as const;
type Size={w:number;h:number};
export type FitOptions={/** Quantas barras o HUD desenha (uma por atributo do projeto). */bars?:number;/** Espessura da borda do tema. */borderWidth?:number};
export type FitBox={id:string;anchor:string;x:number;y:number;width:number;height:number};
export type FitProblem={kind:'cortado'|'sobra'|'sobreposição';group:string;text:string};
export type ScreenFit={screen:string;kind:'hud'|'menu';viewport:string;zoom:number;boxes:FitBox[];problems:FitProblem[]};

/** Texto quebrado na largura de quebra: que largura ele pede e quantas linhas ocupa. */
function textSize(text:string,size:'small'|'normal'|'title'|undefined,zoom:number):Size{
  const font=fontOf[size??'normal'];
  const flat=text.replace(/\{[a-z0-9_-]+\}/gi,'XXXXXXX');
  const full=flat.length*metrics.charWidth*(font/metrics.letter)*zoom;
  const lineWidth=metrics.textWidth*zoom;
  const lines=Math.max(1,Math.ceil(full/lineWidth));
  return {w:Math.min(full,lineWidth),h:lines*font*metrics.line*zoom};
}
/** O tamanho que cada componente pede, com os mesmos números do estilo. */
function widgetSize(w:Widget,zoom:number,options:FitOptions):Size{
  if(w.type==='portrait')return {w:metrics.portrait*zoom,h:metrics.portrait*zoom};
  if(w.type==='text')return textSize(w.text,w.size,zoom);
  if(w.type==='bars'){
    const rows=w.attribute?1:Math.max(1,options.bars??3);
    return {w:(metrics.barLabel+metrics.barGap+metrics.barTrack)*zoom,h:rows*metrics.letter*metrics.line*zoom};
  }
  if(w.type==='inventory'){
    const cols=Math.min(w.slots,w.slots>8?5:4),rows=Math.ceil(w.slots/cols);
    return {w:(cols*metrics.slot+(cols-1)*metrics.slotGap)*zoom,h:(rows*metrics.slot+(rows-1)*metrics.slotGap)*zoom};
  }
  if(w.type==='list'){
    // Sem dados aqui: a lista pede o teto de linhas que a tela declarou (4 por padrão).
    const rows=Math.max(1,w.visible??4);
    return {w:metrics.listWidth*zoom,h:(rows*metrics.rowHeight+(rows-1)*metrics.slotGap)*zoom};
  }
  if(w.type==='filters'){
    const width=w.tabs.reduce((sum,t)=>sum+t.label.length*metrics.charWidth+metrics.tabPadX,0)+metrics.groupGap*Math.max(0,w.tabs.length-1);
    return {w:width*zoom,h:metrics.tabHeight*zoom};
  }
  if(w.type==='detail')return {w:metrics.detailWidth*zoom,h:3*metrics.letter*metrics.line*zoom};
  if(w.type==='button'){
    const line=metrics.letter*metrics.line;
    return {w:(w.label.length*8+metrics.buttonPadX*2+4)*zoom,h:(line+metrics.buttonPadY*2+4)*zoom};
  }
  // Tipos de componente que ainda não têm medida própria: palpite honesto.
  return {w:metrics.textWidth*.5*zoom,h:metrics.portrait*2*zoom};
}
/** Um grupo: os componentes em fila ou em coluna, mais a moldura quando tem painel. */
function groupSize(g:Group,zoom:number,options:FitOptions):Size{
  const kids=g.widgets.map(w=>widgetSize(w,zoom,options));
  const gap=metrics.groupGap*zoom*Math.max(0,kids.length-1);
  const body=g.direction==='column'
    ?{w:Math.max(0,...kids.map(k=>k.w)),h:kids.reduce((s,k)=>s+k.h,0)+gap}
    :{w:kids.reduce((s,k)=>s+k.w,0)+gap,h:Math.max(0,...kids.map(k=>k.h))};
  const frame=g.panel?(metrics.boxPad*2+(options.borderWidth??3)*2)*zoom:0;
  return {w:body.w+frame,h:body.h+frame};
}
type Rect={x:number;y:number;w:number;h:number};
/** As nove casas da grade: cada lado fica com a largura do que precisa e o meio com a sobra. */
function cells(viewport:{width:number;height:number},sides:{left:number;right:number;top:number;bottom:number}){
  const {pad,gap}=metrics,W=viewport.width,H=viewport.height;
  const innerW=Math.max(0,W-2*pad),innerH=Math.max(0,H-2*pad);
  const midX=pad+sides.left+gap,midW=Math.max(0,innerW-sides.left-sides.right-2*gap),rightX=midX+midW+gap;
  const midY=pad+sides.top+gap,midH=Math.max(0,innerH-sides.top-sides.bottom-2*gap),bottomY=midY+midH+gap;
  return {
    'top-left':{x:pad,y:pad,w:sides.left,h:sides.top},'top':{x:midX,y:pad,w:midW,h:sides.top},'top-right':{x:rightX,y:pad,w:sides.right,h:sides.top},
    'left':{x:pad,y:midY,w:sides.left,h:midH},'center':{x:pad,y:pad,w:innerW,h:innerH},'right':{x:rightX,y:midY,w:sides.right,h:midH},
    'bottom-left':{x:pad,y:bottomY,w:sides.left,h:sides.bottom},'bottom':{x:midX,y:bottomY,w:midW,h:sides.bottom},'bottom-right':{x:rightX,y:bottomY,w:sides.right,h:sides.bottom}
  } as Record<string,Rect>;
}
/** Mede uma tela numa janela: onde cada grupo cai e o que não cabe. */
export function fitScreen(screen:Screen,viewport:Viewport={...viewports[1]},options:FitOptions={}):ScreenFit{
  const zoom=uiScale(viewport.width);
  const sized=screen.groups.map(g=>({g,size:groupSize(g,zoom,options)}));
  const widest=(anchors:string[])=>Math.max(0,...sized.filter(x=>anchors.includes(x.g.anchor)).map(x=>x.size.w));
  const tallest=(anchors:string[])=>Math.max(0,...sized.filter(x=>anchors.includes(x.g.anchor)).map(x=>x.size.h));
  const rects=cells(viewport,{left:widest(['top-left','left','bottom-left']),right:widest(['top-right','right','bottom-right']),top:tallest(['top-left','top','top-right']),bottom:tallest(['bottom-left','bottom','bottom-right'])});
  const boxes:FitBox[]=[],problems:FitProblem[]=[];
  for(const [anchor,cell] of Object.entries(rects)){
    const stack=sized.filter(x=>x.g.anchor===anchor);if(!stack.length)continue;
    const total=stack.reduce((s,x)=>s+x.size.h,0)+metrics.cellGap*(stack.length-1);
    const align=anchor.endsWith('left')?'start':anchor.endsWith('right')?'end':'center';
    const justify=anchor.startsWith('top')?'start':anchor.startsWith('bottom')?'end':'center';
    let y=cell.y+(justify==='center'?(cell.h-total)/2:justify==='end'?cell.h-total:0);
    for(const item of stack){
      const x=cell.x+(align==='center'?(cell.w-item.size.w)/2:align==='end'?cell.w-item.size.w:0);
      boxes.push({id:item.g.id,anchor,x,y,width:item.size.w,height:item.size.h});
      y+=item.size.h+metrics.cellGap;
    }
  }
  for(const b of boxes){
    const tooWide=b.width>viewport.width,tooHigh=b.height>viewport.height;
    if(tooWide||tooHigh||b.x<0||b.y<0||b.x+b.width>viewport.width||b.y+b.height>viewport.height)
      problems.push({kind:tooWide||tooHigh?'sobra':'cortado',group:b.id,
        text:`${b.id} (${b.anchor}) precisa de ${Math.round(b.width)}×${Math.round(b.height)} e não cabe em ${viewport.width}×${viewport.height}`});
  }
  for(let i=0;i<boxes.length;i++)for(let j=i+1;j<boxes.length;j++){
    const a=boxes[i]!,b=boxes[j]!;
    const overX=Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x)>1;
    const overY=Math.min(a.y+a.height,b.y+b.height)-Math.max(a.y,b.y)>1;
    if(overX&&overY)problems.push({kind:'sobreposição',group:b.id,text:`${a.id} e ${b.id} ficam um sobre o outro em ${viewport.width}×${viewport.height}`});
  }
  return {screen:screen.id,kind:screen.kind,viewport:viewport.id,zoom,boxes,problems};
}
/** Todas as telas nos três tamanhos (ou nos que pedirem). */
export function fitUi(ui:Pick<Ui,'screens'>,options:FitOptions={},sizes:readonly Viewport[]=viewports):ScreenFit[]{
  return sizes.flatMap(v=>ui.screens.map(s=>fitScreen(s,v,options)));
}
export const fitsAll=(fits:readonly ScreenFit[])=>fits.every(f=>!f.problems.length);
/** Uma linha por tela e tamanho, como o criador lê no Studio e na linha de comando. */
export function fitLines(fits:readonly ScreenFit[]):string[]{
  return fits.map(f=>`Tela ${f.screen} em ${f.viewport}: ${f.problems.length?f.problems.map(p=>p.text).join('; '):'cabe'}`);
}
