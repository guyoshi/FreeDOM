/** Small animals seen around the map. They are scenery: no collision, no save data.
 *  Every one has a fixed home worked out from the map, and where it is follows only the clock,
 *  so looking away and back never makes one appear out of nowhere. Only homes near the view are worked out. */
import {z} from 'zod';

const ref=z.string().regex(/^[\w-]+:([\w-]+|\*)$/);
const frames=z.array(z.number().int().min(0).max(63)).min(1).max(32);
export const creatureSchema=z.strictObject({
  id:z.string().min(1),
  behavior:z.enum(['hive','flit','hover','crawl','hop','bask','walk','gull','bird','swim']),
  /** Pack prop (pack:prop) holding a horizontal strip of square frames facing right. Without it nothing is drawn. */
  sheet:ref.optional(),
  move:frames.default([0]),rest:frames.default([0]),fps:z.number().min(1).max(30).default(8),
  /** Width on screen, in cells. */ size:z.number().min(.1).max(4).default(.5),
  /** Where homes are: scenery, or a kind of ground. */
  near:z.array(ref).max(64).optional(),ground:z.enum(['shallow','fresh','bank','shore','sand','wet']).optional(),
  /** Share of the possible homes that are taken. */ density:z.number().min(0).max(1),
  perHome:z.number().int().min(1).max(12).default(1),
  /** Scenery that bees also visit. */ visits:z.array(ref).max(64).optional(),
  when:z.enum(['day','night','any']).default('any'),
  /** Stays out in the rain. */ rain:z.boolean().default(false),
});
export type Creature=z.infer<typeof creatureSchema>;

export type CreatureMap={width:number;height:number;materials?:readonly (string|null|undefined)[];overlays?:readonly (string|null|undefined)[];packProps?:readonly {pack:string;prop:string;x:number;y:number}[]};
export type Critter={kind:string;key:string;/** Centre of its feet, in cells. */x:number;y:number;/** Height above that point. */lift:number;
  frame:number;flip:boolean;alpha:number;size:number};
export type WildState={map:CreatureMap;view:{x:number;y:number;w:number;h:number};time:number;dark:boolean;raining:boolean;
  actors?:readonly {x:number;y:number;hidden?:boolean}[]};

type Spot={x:number;y:number};
/** How far from home an animal can be seen. */
const REACH=8,BUCKET=8;
export const hash=(a:number,b:number,c=0)=>{const n=Math.sin(a*127.1+b*311.7+c*74.7)*43758.5453;return n-Math.floor(n);};
const salt=(id:string)=>[...id].reduce((n,c)=>(n*31+c.charCodeAt(0))%997,7);
const smooth=(n:number)=>{const s=Math.max(0,Math.min(1,n));return s*s*(3-2*s);};
const mix=(a:Spot,b:Spot,s:number)=>({x:a.x+(b.x-a.x)*s,y:a.y+(b.y-a.y)*s});
const matches=(refs:readonly string[],p:{pack:string;prop:string})=>refs.includes(p.pack+':'+p.prop)||refs.includes(p.pack+':*');

/** What an animal does when someone walks up: how close is too close, how far it goes and how high. Missing: it does not care. */
const SHY:Partial<Record<Creature['behavior'],{near:number;far:number;up:number}>>={
  bird:{near:1.8,far:1.5,up:3},flit:{near:1.3,far:1.6,up:1.4},hive:{near:1.3,far:1.5,up:1.2},hover:{near:1.3,far:1.8,up:.8},
  bask:{near:1.8,far:2.8,up:0},hop:{near:1.5,far:1.8,up:.5},walk:{near:1.5,far:2,up:0},gull:{near:2.2,far:3,up:2.5},
};
/** Share of the birds that do not mind people. */
const BOLD=.5;
/** Seconds that a startled animal stays away. */
const AWAY=6,BURST=4;

export function createWildlife(){
  const scared=new Map<string,{at:number;x:number;y:number}>();
  let bursts:{at:number;x:number;y:number;id:string;seed:number}[]=[];
  const indexes=new Map<string,{props:CreatureMap['packProps'];length:number;cells:Map<string,Spot[]>}>();
  /** Scenery of some kinds, bucketed so only the neighbourhood is searched. */
  const around=(map:CreatureMap,name:string,refs:readonly string[],x0:number,y0:number,x1:number,y1:number)=>{
    let index=indexes.get(name);
    if(!index||index.props!==map.packProps||index.length!==(map.packProps?.length??0)){
      const cells=new Map<string,Spot[]>();
      for(const p of map.packProps??[])if(matches(refs,p)){const k=Math.floor(p.x/BUCKET)+','+Math.floor(p.y/BUCKET);let list=cells.get(k);if(!list)cells.set(k,list=[]);list.push({x:p.x,y:p.y});}
      indexes.set(name,index={props:map.packProps,length:map.packProps?.length??0,cells});
    }
    const out:Spot[]=[];
    for(let j=Math.floor(y0/BUCKET);j<=Math.floor(y1/BUCKET);j++)for(let i=Math.floor(x0/BUCKET);i<=Math.floor(x1/BUCKET);i++)
      for(const s of index.cells.get(i+','+j)??[])if(s.x>=x0&&s.x<=x1&&s.y>=y0&&s.y<=y1)out.push(s);
    return out;
  };
  const is=(map:CreatureMap,x:number,y:number,name:string)=>x>=0&&y>=0&&x<map.width&&y<map.height&&!!map.materials?.[y*map.width+x]?.endsWith(':'+name);
  const water=(map:CreatureMap,x:number,y:number)=>is(map,x,y,'agua')||is(map,x,y,'rio');
  const sides=[[1,0],[-1,0],[0,1],[0,-1]] as const;
  const fits=(map:CreatureMap,ground:NonNullable<Creature['ground']>,x:number,y:number)=>{
    if(map.overlays?.[y*map.width+x])return false;
    // Swamp mud, or any land a few steps from a river or lake: the trees there count too.
    if(ground==='wet'){
      if(water(map,x,y))return false;
      if(is(map,x,y,'lama'))return true;
      for(let j=-3;j<=3;j++)for(let i=-3;i<=3;i++)if(is(map,x+i,y+j,'rio'))return true;
      return false;
    }
    if(ground==='sand')return is(map,x,y,'areia');
    if(ground==='shallow')return water(map,x,y)&&sides.some(([a,b])=>x+a>=0&&y+b>=0&&x+a<map.width&&y+b<map.height&&!water(map,x+a,y+b));
    if(ground==='fresh')return is(map,x,y,'rio');
    if(ground==='shore')return is(map,x,y,'areia')&&sides.some(([a,b])=>is(map,x+a,y+b,'agua'));
    return !water(map,x,y)&&sides.some(([a,b])=>is(map,x+a,y+b,'rio'));
  };
  const frame=(k:Creature,moving:boolean,time:number,h:number)=>{const list=moving?k.move:k.rest;return list[Math.floor(time*(moving?k.fps:k.fps/4)+h*list.length)%list.length];};

  /** Where one animal is now. */
  function place(k:Creature,home:Spot,n:number,s:WildState):Critter{
    const h=hash(home.x,home.y,salt(k.id)+n*13),centre={x:home.x+.5,y:home.y+.5},t=s.time,key=`${k.id}:${home.x},${home.y}:${n}`;
    const base={kind:k.id,key,lift:0,alpha:1,size:k.size,flip:false};
    /** A step-by-step wander: go from the last stop to the next, then stay there. */
    const wander=(period:number,travel:number,stop:(i:number)=>Spot,height:number)=>{
      const turn=t/period+h,i=Math.floor(turn),life=turn-i,from=stop(i-1),to=stop(i),moving=life<travel&&(from.x!==to.x||from.y!==to.y),s2=smooth(life/travel);
      const at=mix(from,to,s2);
      return {at,moving,lift:moving?Math.sin(s2*Math.PI)*height:0,flip:to.x<from.x};
    };
    const nearby=(radius:number)=>(i:number)=>({x:centre.x+(hash(i,h*97,1)-.5)*radius*2,y:centre.y+(hash(i,h*97,2)-.5)*radius*2});
    if(k.behavior==='hive'){
      const orbit=(at:number)=>{const a=at*(1.8+h)+n*2.4;return {x:centre.x+Math.cos(a)*(.55+h*.5)+Math.sin(a*2.3)*.12,y:centre.y-.3+Math.sin(a)*.4+Math.cos(a*3.1)*.1};};
      const period=9+h*4,turn=t/period+h,i=Math.floor(turn),life=turn-i,start=(i-h)*period;
      const flowers=around(s.map,k.id+'/visits',k.visits??[],home.x-6,home.y-6,home.x+6,home.y+6).sort((a,b)=>a.y-b.y||a.x-b.x);
      const f=flowers.length?flowers[Math.floor(hash(i,h*97)*flowers.length)]:undefined,flower=f&&{x:f.x+.5,y:f.y+.4};
      let at=orbit(t),resting=false,flip=Math.sin(t*(1.8+h)+n*2.4)>0;
      if(flower){
        if(life>=.4&&life<.55){const from=orbit(start+.4*period);at=mix(from,flower,smooth((life-.4)/.15));flip=flower.x<from.x;}
        else if(life>=.55&&life<.8){at=flower;resting=true;}
        else if(life>=.8&&life<.95){const to=orbit(start+.95*period);at=mix(flower,to,smooth((life-.8)/.15));flip=to.x<flower.x;}
      }
      return {...base,...at,lift:resting?.1:.45,flip,frame:frame(k,!resting,t,h)};
    }
    if(k.behavior==='flit'){
      const spots=around(s.map,k.id,k.near??[],home.x-4,home.y-4,home.x+4,home.y+4).sort((a,b)=>a.y-b.y||a.x-b.x);
      const stop=(i:number)=>{const p=spots[Math.floor(hash(i,h*97)*spots.length)]??home;return {x:p.x+.5+(hash(i,n,h)-.5)*.4,y:p.y+.55};};
      const w=wander(4+h*3,.65,stop,.7);
      return {...base,...w.at,x:w.at.x+(w.moving?Math.sin(t*7+h*9)*.15:0),lift:w.lift+.2,flip:w.flip,frame:frame(k,w.moving,t,h)};
    }
    if(k.behavior==='bird'){
      // Sits in a crown and, now and then, flies over to another tree nearby.
      const spots=around(s.map,k.id,k.near??[],home.x-6,home.y-6,home.x+6,home.y+6).sort((a,b)=>a.y-b.y||a.x-b.x);
      const perch=(i:number)=>{const p=spots[Math.floor(hash(i,h*97)*spots.length)]??home;
        return {x:p.x+.5+(hash(i,n,h)-.5)*.6,y:p.y+.9,up:1.4+hash(i,h*53)*.6};};
      const period=10+h*9,turn=t/period+h,i=Math.floor(turn),from=perch(i-1),to=perch(i);
      const dist=Math.hypot(to.x-from.x,to.y-from.y),travel=Math.min(2.4,.8+dist*.2)/period,life=turn-i,moving=life<travel,p=smooth(life/travel);
      const at=mix(from,to,p),lift=from.up+(to.up-from.up)*p+(moving?Math.sin(p*Math.PI)*.8:0);
      return {...base,...at,lift,flip:to.x<from.x,frame:frame(k,moving,t,h)};
    }
    if(k.behavior==='hover'){
      const w=wander(2.2+h*2,.35,nearby(1.8),0);
      return {...base,...w.at,lift:.4+Math.sin(t*5+h*9)*.06,flip:w.flip,frame:frame(k,true,t,h)};
    }
    if(k.behavior==='crawl'){
      const a=t*.12*(1+h)+h*20;
      return {...base,x:centre.x+Math.cos(a)*.35,y:centre.y+.25+Math.sin(a)*.18,flip:Math.sin(a)>0,frame:frame(k,true,t*.3,h)};
    }
    if(k.behavior==='swim'){
      // Its sheet is centred, the others stand on their feet.
      const a=t*(.25+h*.25)+h*30+n*2;
      return {...base,x:centre.x+Math.cos(a)*.35,y:centre.y+Math.sin(a*1.4)*.25+k.size*.32,alpha:.65,flip:Math.sin(a)>0,frame:frame(k,true,t,h)};
    }
    if(k.behavior==='gull'){
      const period=18+h*14,turn=t/period+h,life=turn-Math.floor(turn),flying=life>.55,p=flying?(life-.55)/.45:0,a=smooth(p)*Math.PI*2,r=2.2+h*1.5;
      return {...base,x:centre.x+(Math.cos(a)-1)*r,y:centre.y+Math.sin(a)*r*.6,lift:Math.sin(p*Math.PI)*1.6,flip:flying?Math.sin(a)>0:h>.5,frame:frame(k,flying,t,h)};
    }
    const spec=k.behavior==='hop'?{period:6+h*5,travel:.1,radius:1.2,height:.5}
      :k.behavior==='bask'?{period:9+h*8,travel:.09,radius:1.5,height:0}
      :k.behavior==='walk'?{period:3+h*3,travel:.6,radius:1.4,height:0}
      :{period:3+h*4,travel:.25,radius:1.6,height:.5};
    const w=wander(spec.period,spec.travel,nearby(spec.radius),spec.height);
    return {...base,...w.at,lift:w.lift,flip:w.flip,frame:frame(k,w.moving,t,h)};
  }

  /** Runs from whoever comes close, then finds its way back to where it would have been. */
  function flee(k:Creature,c:Critter,s:WildState):Critter{
    const shy=SHY[k.behavior];if(!shy)return c;
    // Some birds are used to people and stay where they are.
    if(k.behavior==='bird'&&hash(salt(c.key),5)<BOLD)return c;
    let from=scared.get(c.key),since=from?s.time-from.at:Infinity;
    if(since<0||since>AWAY){
      const who=s.actors?.find(a=>!a.hidden&&Math.hypot(a.x+.5-c.x,a.y+.8-c.y)<shy.near);
      if(!who){if(from)scared.delete(c.key);return c;}
      const dx=c.x-who.x-.5,dy=c.y-who.y-.8,length=Math.hypot(dx,dy)||1;
      scared.set(c.key,from={at:s.time,x:dx/length,y:length>.01?dy/length:1});since=0;
    }
    const gone=since<.8?smooth(since/.8):since<3.5?1:1-smooth((since-3.5)/(AWAY-3.5)),dx=from!.x*shy.far;
    return {...c,x:c.x+dx*gone,y:c.y+from!.y*shy.far*gone,lift:c.lift+shy.up*gone,alpha:c.alpha*(shy.up>2?1-gone*.85:1),
      flip:since<3.5?dx<0:dx>0,frame:since<.8||since>3.5||shy.up>0?frame(k,true,s.time,0):c.frame};
  }

  return {
    /** Something was felled or broken there: animals of these kinds come out and get away. */
    startle(x:number,y:number,ids:readonly string[],time:number){
      for(const [n,id] of ids.entries())bursts.push({at:time,x:x+.5,y:y+.7,id,seed:hash(x+n,y,time)});
      bursts=bursts.slice(-24);
    },
    /** Every animal whose home is near the view. */
    list(kinds:readonly Creature[],s:WildState):Critter[]{
      const out:Critter[]=[],{map,view}=s;
      const x0=Math.max(0,Math.floor(view.x)-REACH),y0=Math.max(0,Math.floor(view.y)-REACH),x1=Math.min(map.width-1,Math.ceil(view.x+view.w)+REACH),y1=Math.min(map.height-1,Math.ceil(view.y+view.h)+REACH);
      for(const k of kinds){
        if((k.when==='day'&&s.dark)||(k.when==='night'&&!s.dark)||(s.raining&&!k.rain))continue;
        const seed=salt(k.id);
        const add=(home:Spot)=>{if(hash(home.x,home.y,seed)<k.density)for(let n=0;n<(k.perHome??1);n++)out.push(flee(k,place(k,home,n,s),s));};
        if(k.near)for(const home of around(map,k.id,k.near,x0,y0,x1,y1))add(home);
        else if(k.ground)for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)if(hash(x,y,seed)<k.density&&fits(map,k.ground,x,y))add({x,y});
      }
      bursts=bursts.filter(b=>s.time-b.at>=0&&s.time-b.at<BURST);
      for(const [n,b] of bursts.entries()){
        const k=kinds.find(x=>x.id===b.id);if(!k||(s.raining&&!k.rain))continue;
        // A tree felled far from water has no frog in it.
        if(k.ground==='wet'&&!fits(map,'wet',Math.floor(b.x),Math.floor(b.y)))continue;
        const age=s.time-b.at,up=SHY[k.behavior]?.up??0,turn=b.seed*Math.PI*2,dx=Math.cos(turn)*(up>.5?1.4:1),dy=Math.sin(turn)*.6;
        out.push({kind:k.id,key:'burst:'+n,x:b.x+dx*age,y:b.y+dy*age,lift:up>.5?.3+age*.8:k.behavior==='hop'?Math.abs(Math.sin(age*5))*.4:0,
          frame:frame(k,true,s.time,b.seed),flip:dx<0,alpha:Math.min(1,(BURST-age)/1.2),size:k.size});
      }
      return out.sort((a,b)=>a.y-b.y);
    },
  };
}
