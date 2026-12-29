/** Tells whether anything was painted on a canvas since the last reset, so a blank layer is not
 *  sent to the video card on every frame. */
const marks=['fill','stroke','fillRect','strokeRect','drawImage','fillText','strokeText','putImageData'] as const;
export function watchPaint(canvas:HTMLCanvasElement){
  let painted=false;
  const context=canvas.getContext('2d') as unknown as Record<string,(...args:unknown[])=>unknown>|null;
  if(context)for(const name of marks){
    const original=context[name];
    context[name]=function(this:unknown,...args:unknown[]){painted=true;return original.apply(this,args);};
  }
  return {reset(){painted=false;},get painted(){return painted;}};
}
