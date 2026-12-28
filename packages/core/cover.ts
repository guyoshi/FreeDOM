/** Centered crop of a source that covers a target of another proportion without stretching. */
export function coverCrop(sourceW:number,sourceH:number,targetW:number,targetH:number){
  const scale=Math.max(targetW/sourceW,targetH/sourceH),w=targetW/scale,h=targetH/scale;
  return {x:(sourceW-w)/2,y:(sourceH-h)/2,w,h};
}
