/** Pure presentation geometry for construction sites. Nothing here changes collision or work. */
export type SitePieceKind='rope-h'|'rope-v'|'stake'|'soil'|'wood'|'stone'|'foundation'|'frame'|'sign'|'bar';
export type SitePiece={kind:SitePieceKind;x:number;y:number;w:number;h:number};
export const siteProgress=(progress:number)=>Math.round(Math.max(0,Math.min(1,Number.isFinite(progress)?progress:0))*40)/40;
export const sitePhase=(progress:number)=>progress>=.75?3:progress>=.5?2:progress>=.25?1:0;
export function sitePieces(w:number,h:number,progress:number,paid:boolean):SitePiece[]{
  if(!(w>0&&h>0))return [];
  const parts:SitePiece[]=[],put=(kind:SitePieceKind,x:number,y:number,wide:number,high:number)=>{
    if(wide>0&&high>0)parts.push({kind,x,y,w:wide,h:high});
  };
  const p=sitePhase(progress),edge=.12,r=.036,left=edge,right=w-edge,top=edge,bottom=h-edge;
  // Soil marks are sparse, not an opaque rectangle. Tiny plots stay legible.
  if(w>=2&&h>=2){put('soil',.3,.46,.68,.38);put('soil',w-1.08,h-.83,.78,.39);
    if(w>=4&&h>=3)put('soil',w*.64,h*.28,.83,.43);}
  if(p>=1){
    const x=.33,y=h-.50,wide=w-.66;
    if(wide>.25)put('foundation',x,y,wide,.19);
    if(h>=2){put('foundation',x,.36,wide,.19);put('foundation',x,.55,.18,h-1.08);put('foundation',w-.51,.55,.18,h-1.08);}
  }
  if(p>=2&&w>=2){put('frame',.30,Math.max(.22,h-.98),.47,.66);put('frame',w-.77,Math.max(.22,h-.98),.47,.66);
    if(h>=3)put('frame',w-.77,.28,.47,.66);}
  if(p>=2&&w<2)put('frame',.12,Math.max(.16,h-.54),.24,.38);
  put('rope-h',left,top-r/2,right-left,r);
  put('rope-h',left,bottom-r/2,right-left,r);
  put('rope-v',left-r/2,top,r,bottom-top);
  put('rope-v',right-r/2,top,r,bottom-top);
  for(const x of [left,right])for(const y of [top,bottom]){
    // The feet and top are kept entirely within the marked footprint.
    put('stake',Math.max(0,Math.min(w-.2,x-.10)),Math.max(0,Math.min(h-.31,y-.16)),.2,.31);
  }
  // Piles appear only once the real materials have been paid. They are scenery, not new items.
  if(paid&&w>=2&&h>=2&&p<3){put('wood',.28,.27,.39,.25);put('stone',w-.60,h-.46,.30,.23);}
  const signW=Math.min(.70,w*.69),signH=Math.min(.72,h*.63),barW=Math.min(.82,w*.76),barH=Math.min(.12,h*.12);
  put('sign',(w-signW)/2,(h-signH-barH-.05)/2,signW,signH);
  put('bar',(w-barW)/2,(h+signH-barH+.05)/2,barW,barH);
  return parts;
}
