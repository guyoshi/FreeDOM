/** Organic (curved) terrain borders: pure geometry over painted cells. Collision stays per cell. */
/** The third value marks a point kept on the grid (painted with the square brush). */
export type Point2=[number,number,boolean?];
/** Cells of padding around the map, so terrain that reaches the edge runs off it without a border. */
const PAD=2;

/** Closed outlines around the cells where `inside` is true, in tile units.
 * `smooth` 0 keeps the grid shape, 1 turns stairs into long curves. As a function
 * it answers per cell: a point curves as much as the smoothest cell touching it. */
export function outlines(width:number,height:number,inside:(x:number,y:number)=>boolean,smooth:number|((x:number,y:number)=>number),detail=1):Point2[][]{
  const at=(x:number,y:number)=>x>=-PAD&&y>=-PAD&&x<width+PAD&&y<height+PAD&&inside(Math.max(0,Math.min(width-1,x)),Math.max(0,Math.min(height-1,y)));
  // Directed sides between inside and outside cells; two cells touching by a corner give two exits.
  const next=new Map<string,Point2[]>();
  const side=(x:number,y:number,to:Point2)=>{const k=x+','+y,list=next.get(k);if(list)list.push(to);else next.set(k,[to]);};
  for(let y=-PAD;y<height+PAD;y++)for(let x=-PAD;x<width+PAD;x++)if(at(x,y)){
    if(!at(x,y-1))side(x,y,[x+1,y]);
    if(!at(x+1,y))side(x+1,y,[x+1,y+1]);
    if(!at(x,y+1))side(x+1,y+1,[x,y+1]);
    if(!at(x-1,y))side(x,y+1,[x,y]);
  }
  const steps=(v:number)=>Math.round(Math.max(0,Math.min(1,v))*6),loops:Point2[][]=[];
  const around=(v:number)=>[Math.floor(v-.001),Math.floor(v+.001)];
  const passesAt=(x:number,y:number)=>typeof smooth==='number'?steps(smooth):
    Math.max(...around(x).flatMap(cx=>around(y).map(cy=>steps(smooth(cx,cy)))));
  while(next.size){
    let key=next.keys().next().value!,points:Point2[]=[];
    for(let list=next.get(key);list;list=next.get(key)){
      const to=list.pop()!;if(!list.length)next.delete(key);
      points.push(to);key=to[0]+','+to[1];
    }
    // More points per side make the rounding tighter, so thin shapes (paths) do not vanish.
    if(detail>1)points=points.flatMap((p,i)=>{const b=points[(i+1)%points.length];
      return Array.from({length:detail},(_,k):Point2=>[p[0]+(b[0]-p[0])*k/detail,p[1]+(b[1]-p[1])*k/detail]);});
    const passes=points.map(([x,y])=>passesAt(x,y));
    points=points.map(([x,y],i):Point2=>passes[i]?[x,y]:[x,y,true]);
    for(let pass=0;pass<6;pass++)points=points.map((p,i):Point2=>{
      if(pass>=passes[i])return p;
      const a=points[(i-1+points.length)%points.length],b=points[(i+1)%points.length];
      return [(a[0]+2*p[0]+b[0])/4,(a[1]+2*p[1]+b[1])/4];
    });
    loops.push(points);
  }
  return loops;
}

/** How far, in cells, an inner terrain melts into its neighbour on each side of
 * the border. The blend is centred on the outline: full colour this far inside,
 * half and half on the line itself, gone this far outside. */
export const TERRAIN_BLEND_REACH=1.5;
/** Alpha of the inner terrain at a signed distance from its border, in cells
 * (positive inside). A smootherstep, so the colour arrives and leaves with no
 * visible kink at either end of the ramp (creator's note, 31/12/2026: the seam
 * between the two grasses was still far too abrupt). */
export function terrainBlendAlpha(insideCells:number,reach=TERRAIN_BLEND_REACH):number{
  const u=Math.max(0,Math.min(1,(insideCells/reach+1)/2));
  return u*u*u*(u*(u*6-15)+10);
}

/** Land materials from the outermost (most exposed to water) to the innermost. */
export function nestingOrder(cells:readonly string[],width:number,height:number,land:readonly string[],water:(ref:string)=>boolean):string[]{
  const exposure=(ref:string)=>{
    let own=0,wet=0;
    cells.forEach((c,i)=>{
      if(c!==ref)return;own++;
      const x=i%width,y=Math.floor(i/width);
      if([[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>x+dx>=0&&y+dy>=0&&x+dx<width&&y+dy<height&&water(cells[(y+dy)*width+x+dx])))wet++;
    });
    return own?wet/own:0;
  };
  return [...land].sort((a,b)=>exposure(b)-exposure(a));
}

type XY={x:number;y:number};
/** The same curve the renderer draws through the points of a path, as samples. */
export function curveSamples(points:readonly XY[],steps=16):Point2[]{
  const out:Point2[]=[];
  for(let i=0;i<points.length-1;i++){
    const p0=points[Math.max(0,i-1)],p1=points[i],p2=points[i+1],p3=points[Math.min(points.length-1,i+2)];
    for(let k=0;k<=steps;k++){
      const t=k/steps,u=1-t;
      const at=(a:number,b:number,c:number,d:number)=>u*u*u*b+3*u*u*t*(b+(c-a)/6)+3*u*t*t*(c-(d-b)/6)+t*t*t*c;
      out.push([at(p0.x,p1.x,p2.x,p3.x),at(p0.y,p1.y,p2.y,p3.y)]);
    }
  }
  return out;
}
/** Path ends that touch no other path: these fade out instead of stopping short. */
export function freeEnds(paths:readonly {width:number;points:readonly XY[]}[]):XY[]{
  const curves=paths.map(p=>curveSamples(p.points));
  return paths.flatMap((path,i)=>[path.points[0],path.points[path.points.length-1]].filter(end=>
    !paths.some((other,j)=>j!==i&&curves[j].some(([x,y])=>Math.hypot(x-end.x,y-end.y)<=(other.width+path.width)/2))));
}

type CurvedScene={width:number;materials?:string[];overlays?:string[];borders?:Record<string,{smooth:number}>;straight?:{x:number;y:number}[];curves?:{x:number;y:number;smooth:number;layer?:'overlay'}[]};
/** Maps saved with the first organic borders (per material) become per-cell curves. */
export function migrateBorders(s:CurvedScene){
  if(!s.borders&&!s.straight)return;
  const straight=new Set((s.straight??[]).map(c=>c.x+','+c.y)),curves=s.curves??[];
  for(const [layer,cells] of [[undefined,s.materials],['overlay',s.overlays]] as const)cells?.forEach((ref,i)=>{
    const border=s.borders?.[ref],x=i%s.width,y=Math.floor(i/s.width);
    if(border&&border.smooth>0&&!straight.has(x+','+y))curves.push({x,y,smooth:border.smooth,...(layer?{layer}:{})});
  });
  if(curves.length)s.curves=curves;
  delete s.borders;delete s.straight;
}
