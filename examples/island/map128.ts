/** Draws the island: coast, rivers, a small lake, forests, quarry, beach and the arrival camp.
 * The layout was drawn for 128x128 and grows with SIZE; grain, lake and spacing do not.
 * Deterministic. `node examples/island/map128.ts <projeto.freedom.json> [--write]`. */
import {copyFileSync,mkdirSync,readFileSync,writeFileSync,constants} from 'node:fs';
import {basename,dirname,join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {validateWorkspace} from '../../packages/core/authoring.ts';

export const SIZE=192;
export const MAP_ID='ilha-192';
/** Where the residents arrive: south, just above the beach. */
export const CAMP={x:93,y:150};
const hash=(x:number,y:number,seed:number)=>{let h=Math.imul(x*374761393+y*668265263+seed*1442695041,1274126177);h^=h>>>13;h=Math.imul(h,1103515245);return ((h^(h>>>16))>>>0)/4294967296;};
const smooth=(n:number)=>n*n*(3-2*n);
function noise(x:number,y:number,scale:number,seed:number){
  const fx=x/scale,fy=y/scale,x0=Math.floor(fx),y0=Math.floor(fy),u=smooth(fx-x0),v=smooth(fy-y0);
  const a=hash(x0,y0,seed),b=hash(x0+1,y0,seed),c=hash(x0,y0+1,seed),d=hash(x0+1,y0+1,seed);
  return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v;
}
/** In 128-cell coordinates. Both rivers rise inland, so every bank can also be reached on foot around the source. */
const RIVERS:[number,number][][]=[
  [[60,36],[66,46],[76,50],[80,60],[90,66],[98,70],[112,74],[124,78]],
  [[44,62],[36,66],[32,76],[24,82],[20,94],[12,104]],
];

/** A small fresh-water lake beside the village ground. Same material as the rivers. */
export const LAKE={x:69,y:108,rx:7,ry:5};
export function drawIsland(input:unknown,SIZE_=SIZE){
  const k=SIZE_/128,mid=(SIZE_-1)/2,camp_={x:Math.round(62*k),y:Math.round(100*k)};
  const w=structuredClone(input) as any,p=w.project,s=p.scene;
  const n=SIZE_*SIZE_,materials:string[]=Array(n).fill('ilha:agua'),overlays:string[]=Array(n).fill('');
  const at=(x:number,y:number)=>y*SIZE_+x,inside=(x:number,y:number)=>x>=0&&y>=0&&x<SIZE_&&y<SIZE_;
  // Land: a round island with a ragged coast and a margin of open sea.
  const land=Array<boolean>(n).fill(false);
  for(let y=0;y<SIZE_;y++)for(let x=0;x<SIZE_;x++){
    const dx=(x-mid)/(57*k),dy=(y-mid)/(55*k),r=Math.hypot(dx,dy);
    land[at(x,y)]=r+(noise(x,y,17,3)-.5)*.34+(noise(x,y,6,5)-.5)*.1<.96&&x>3&&y>3&&x<SIZE_-4&&y<SIZE_-4;
  }
  const seaNear=(x:number,y:number,d:number)=>{for(let j=-d;j<=d;j++)for(let i=-d;i<=d;i++)if(i*i+j*j<=d*d&&(!inside(x+i,y+j)||!land[at(x+i,y+j)]))return true;return false;};
  for(let y=0;y<SIZE_;y++)for(let x=0;x<SIZE_;x++)if(land[at(x,y)])materials[at(x,y)]=seaNear(x,y,3+Math.floor(noise(x,y,9,11)*3))?'ilha:areia':'ilha:grama';
  for(const river of RIVERS)for(let q0=0;q0<river.length-1;q0++){
    const [ax,ay]=river[q0].map(v=>v*k),[bx,by]=river[q0+1].map(v=>v*k),steps=Math.ceil(Math.hypot(bx-ax,by-ay)*4);
    for(let q=0;q<=steps;q++){
      const t=q/steps,wob=(noise(q0*40+t*20,7,4,21)-.5)*2.4;
      const cx=ax+(bx-ax)*t+wob*.7,cy=ay+(by-ay)*t+wob*.7,r=q0===0&&t<.5?.8:1.25;
      for(let y=Math.floor(cy-r);y<=cy+r;y++)for(let x=Math.floor(cx-r);x<=cx+r;x++)
        if(inside(x,y)&&land[at(x,y)]&&(x-cx)**2+(y-cy)**2<=r*r)materials[at(x,y)]='ilha:rio';
    }
  }
  const lake=(x:number,y:number)=>{const c=SIZE_===SIZE?LAKE:{...LAKE,x:Math.round(46*k),y:Math.round(72*k)};return Math.hypot((x-c.x)/c.rx,(y-c.y)/c.ry)+(noise(x,y,4,81)-.5)*.35<1;};
  for(let y=0;y<SIZE_;y++)for(let x=0;x<SIZE_;x++)if(land[at(x,y)]&&lake(x,y))materials[at(x,y)]='ilha:rio';
  const curves:{x:number;y:number;smooth:number}[]=[];
  for(let y=1;y<SIZE_-1;y++)for(let x=1;x<SIZE_-1;x++){
    const own=materials[at(x,y)];
    if([[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1],[1,-1],[-1,1]].some(([i,j])=>materials[at(x+i,y+j)]!==own))curves.push({x,y,smooth:1});
  }
  // Scenery, placed with a minimum spacing so there is always a way through.
  const props:{x:number;y:number;id:string;pack:string;prop:string}[]=[],taken=new Uint8Array(n);
  const camp=(x:number,y:number)=>Math.hypot(x-camp_.x,y-camp_.y);
  const near=(x:number,y:number,d:number,test:(i:number)=>boolean)=>{for(let j=-d;j<=d;j++)for(let i=-d;i<=d;i++)if(inside(x+i,y+j)&&test(at(x+i,y+j)))return true;return false;};
  const free=(x:number,y:number,space:number)=>inside(x,y)&&!near(x,y,space,i=>!!taken[i]);
  const put=(x:number,y:number,pack:string,prop:string,space=1)=>{
    if(!free(x,y,space))return false;
    taken[at(x,y)]=1;props.push({x,y,id:'i-'+x+'-'+y,pack,prop});return true;
  };
  const order=Array.from({length:n},(_,i)=>i).sort((a,b)=>hash(a%SIZE_,Math.floor(a/SIZE_),31)-hash(b%SIZE_,Math.floor(b/SIZE_),31));
  const FRUIT:[string,string][]=[['cultivo-inicial','macieira'],['pomar-ilha','laranjeira'],['pomar-ilha','pereira'],['pomar-ilha','mangueira'],['pomar-ilha','ameixeira']];
  // Camp: two benches and a first tree of each kind of material within reach.
  put(camp_.x-3,camp_.y-2,'mobilia','banco');put(camp_.x+3,camp_.y-2,'mobilia','banco');
  put(camp_.x-5,camp_.y-1,'ilha','poste-lanterna');put(camp_.x+5,camp_.y-1,'ilha','poste-lanterna');
  put(camp_.x-9,camp_.y-5,'cultivo-inicial','macieira');put(camp_.x+10,camp_.y-6,'cultivo-inicial','pinheiro');
  put(camp_.x+8,camp_.y+1,'trabalho-ilha','rocha-comum');put(camp_.x+9,camp_.y-1,'trabalho-ilha','rocha-comum');
  for(const i of order){
    const x=i%SIZE_,y=Math.floor(i/SIZE_),m=materials[i],r=hash(x,y,41),pick=hash(x,y,43);
    if(camp(x,y)<8||m==='ilha:agua'||m==='ilha:rio')continue;
    const river=near(x,y,2,j=>materials[j]==='ilha:rio');
    if(m==='ilha:areia'){
      // Coconut palms belong to the beach.
      if(!river&&r<.07&&!near(x,y,1,j=>materials[j]==='ilha:agua'))put(x,y,'cultivo-inicial','coqueiro',2);
      else if(r<.09)put(x,y,'ilha','conchas',1);
      continue;
    }
    if(near(x,y,1,j=>materials[j]!=='ilha:grama')){if(river&&r<.22)put(x,y,'ilha','juncos',0);continue;}
    const quarry=Math.hypot((x-34*k)/(13*k),(y-38*k)/(10*k))+(noise(x,y,5,51)-.5)*.7;
    if(quarry<1){
      if(r<.05)put(x,y,'trabalho-ilha','rocha-rara',1);else if(r<.2)put(x,y,'trabalho-ilha','rocha-comum',1);else if(r<.24)put(x,y,'ilha','rochas',1);
      continue;
    }
    const north=Math.max(0,(58*k-y)/(40*k)),wood=noise(x,y,13,61)*.7+noise(x,y,5,63)*.3+north*.22;
    // Village ground, south and centre: open land left for houses and fields.
    const open=Math.hypot((x-60*k)/(24*k),(y-82*k)/(16*k))<1;
    if(wood>.57&&!open){
      if(r<.6){if(y<52*k+noise(x,y,8,65)*14&&pick<.8)put(x,y,'cultivo-inicial','pinheiro',1);else if(pick<.72)put(x,y,'ilha','arvore',1);else put(x,y,...FRUIT[Math.floor(noise(x,y,11,67)*FRUIT.length*1.6)%FRUIT.length],1);}
      else if(r<.66)put(x,y,'ilha',pick<.5?'cogumelos':'cogumelos-vermelhos',0);
      continue;
    }
    if(!open&&r<.04){put(x,y,...(pick<.5?['ilha','arvore'] as [string,string]:FRUIT[Math.floor(noise(x,y,11,67)*FRUIT.length*1.6)%FRUIT.length]),2);continue;}
    if(r>.99)put(x,y,'trabalho-ilha','rocha-comum',1);
    else if(r>.982)put(x,y,'ilha','arbusto',0);
    else if(r>.952&&noise(x,y,9,71)>.5)put(x,y,'ilha',pick<.5?'flores':'flores-campo',0);
    else if(noise(x,y,6,73)>.74&&!open&&camp(x,y)>12){overlays[i]='ilha:grama-alta';curves.push({x,y,smooth:1,layer:'overlay'} as any);}
  }
  s.width=s.height=SIZE_;
  s.tiles=Array(n).fill('');s.details=Array(n).fill('');s.materials=materials;s.overlays=overlays;s.curves=curves;
  s.packProps=props;s.paths=[];
  const spots=[[camp_.x-2,camp_.y],[camp_.x+1,camp_.y+1],[camp_.x+2,camp_.y-1]];
  s.entities.forEach((e:any,i:number)=>{const [x,y]=spots[i]??[camp_.x+i,camp_.y+2];e.x=x;e.y=y;});
  for(const r of s.regions??[]){r.x=camp_.x-(r.width>1?1:6);r.y=camp_.y-(r.width>1?4:4);}
  const oak=p.packs.find((q:any)=>q.id==='ilha')?.props.find((q:any)=>q.id==='arvore');
  if(oak&&!oak.tags?.length)oak.tags=['cortavel'];
  const lantern=p.packs.find((q:any)=>q.id==='ilha')?.props.find((q:any)=>q.id==='poste-lanterna');
  if(lantern)lantern.glow=4;
  // A new map id keeps saves of the small island from being loaded over this one.
  s.id=MAP_ID;
  // Benches are built straight from materials, like the campfire.
  if(p.economy&&!p.economy.items.some((q:any)=>q.id==='banco'))p.economy.items.push({id:'banco',name:'Banco',icon:'🪑',category:'other',
    piece:{group:'banco',shape:'single',cost:[{item:'madeira',count:4}],tab:'decoracao'},placement:{stages:[{pack:'mobilia',prop:'banco'}]}});
  p.settings={...p.settings,sky:{dayNight:true,weather:{periodHours:3,day:{rain:18,storm:7},night:{rain:20,storm:10}}}};
  return validateWorkspace(w);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  try{
    const path=process.argv[2];if(!path)throw Error('Selecione seu arquivo .freedom.json.');
    const result=drawIsland(JSON.parse(readFileSync(path,'utf8')));
    if(process.argv[3]!=='--write')console.log('Prévia validada: ilha 192x192 com '+result.project.scene.packProps!.length+' elementos. Nenhum arquivo alterado.');
    else{
      const backups=join(dirname(path),'backups');mkdirSync(backups,{recursive:true});
      const backup=join(backups,basename(path)+'.antes-ilha-192-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json');
      copyFileSync(path,backup,constants.COPYFILE_EXCL);writeFileSync(path,JSON.stringify(result,null,2)+'\n');
      console.log('Ilha desenhada. Backup: '+backup);
    }
  }catch(error){console.error(error instanceof Error?error.message:String(error));process.exitCode=1;}
}
