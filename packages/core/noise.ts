/** Deterministic value noise for presentation only: water glints and heat
 *  shimmer. No renderer, no randomness — the same cell and phase always give
 *  the same value, so ground pieces can be cached and tests can pin it. */
const hash=(x:number,y:number)=>{
 let n=Math.imul(x|0,374761393)+Math.imul(y|0,668265263);
 n=Math.imul(n^(n>>>13),1274126177);
 return ((n^(n>>>16))>>>0)/4294967295;
};
const fade=(f:number)=>f*f*(3-2*f);
/** Smooth noise in 0..1 over the plane; neighbouring points stay close. */
export function valueNoise(x:number,y:number):number{
 const xi=Math.floor(x),yi=Math.floor(y),xf=fade(x-xi),yf=fade(y-yi);
 const top=hash(xi,yi)+(hash(xi+1,yi)-hash(xi,yi))*xf;
 const bottom=hash(xi,yi+1)+(hash(xi+1,yi+1)-hash(xi,yi+1))*xf;
 return top+(bottom-top)*yf;
}
/** Two octaves: broad patches with a little detail, still in 0..1. */
export function fbm(x:number,y:number):number{
 return valueNoise(x,y)*.65+valueNoise(x*2.13+7.3,y*2.13+3.1)*.35;
}
/** How much a water cell glints at a phase (0..7 of the water beat).
 *  Sparse on purpose: most cells stay 0, a few catch the light, and the
 *  pattern drifts slowly instead of flickering cell by cell. */
export function waterGlint(x:number,y:number,phase:number):number{
 const drift=phase*.35;
 const n=fbm(x*.55+drift,y*.55-drift*.6);
 return n<.72?0:Math.min(1,(n-.72)/.28);
}
/** How much a shallow water cell catches the light as a caustic at a phase (0..7 of the
 *  water beat). Sparse soft patches that drift slowly, so a sunlit bottom shimmers in
 *  broken shapes instead of a flat pattern. Most cells stay 0. */
export function waterCaustic(x:number,y:number,phase:number):number{
 const drift=phase*.45;
 const n=fbm(x*.8+drift,y*.8+drift*.35+3.7);
 return n<.62?0:Math.min(1,(n-.62)/.3);
}
/** Weak heat displacement for a point, -1..1, rising with time. The shader
 *  mirrors this shape; strength stays the caller's, capped in lightGrade. */
export function heatNoise(x:number,y:number,time:number):number{
 return fbm(x*3+time*.15,y*3-time*.9)*2-1;
}
