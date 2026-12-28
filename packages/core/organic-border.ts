/** Organic (curved) terrain borders: pure geometry over painted cells. Collision stays per cell. */
export type Point2=[number,number];
/** Cells of padding around the map, so terrain that reaches the edge runs off it without a border. */
const PAD=2;

/** Closed outlines around the cells where `inside` is true, in tile units.
 * `smooth` 0 keeps the grid shape (barely rounded), 1 turns stairs into long curves. */
export function outlines(width:number,height:number,inside:(x:number,y:number)=>boolean,smooth:number):Point2[][]{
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
  const passes=Math.round(Math.max(0,Math.min(1,smooth))*6),loops:Point2[][]=[];
  while(next.size){
    let key=next.keys().next().value!,points:Point2[]=[];
    for(let list=next.get(key);list;list=next.get(key)){
      const to=list.pop()!;if(!list.length)next.delete(key);
      points.push(to);key=to[0]+','+to[1];
    }
    for(let pass=0;pass<passes;pass++)points=points.map((p,i)=>{
      const a=points[(i-1+points.length)%points.length],b=points[(i+1)%points.length];
      return [(a[0]+2*p[0]+b[0])/4,(a[1]+2*p[1]+b[1])/4];
    });
    loops.push(points);
  }
  return loops;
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
