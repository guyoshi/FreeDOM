/** Small scenes residents act out on their own, only while free. Pure choosing; the game
 * applies what each one does. The list and its limits come from the game's data. */
import {z} from 'zod';
export const sceneKinds=['food','gather','sit','show','comfort','teach','story','peace'] as const;
export type SceneKind=typeof sceneKinds[number];
export const scenesSchema=z.strictObject({perDay:z.number().int().min(1).max(20),/** Days before the same kind happens again. */ every:z.number().int().min(1).max(30),
  list:z.array(z.strictObject({kind:z.enum(sceneKinds),/** Friendship it is worth. */ points:z.number().int().min(0).max(30),label:z.string().min(1).max(60),
    /** Signs said in turn, the one who starts first. */ signs:z.array(z.string().min(1).max(8)).min(2).max(8),
    /** Where the two go afterwards, and doing what. */ then:z.strictObject({at:z.array(z.string()).min(1).max(6),label:z.string().min(1).max(60)}).optional(),
    /** What may be brought back. */ items:z.array(z.string()).max(12).optional()})).max(40)});
export type Scenes=z.infer<typeof scenesSchema>;
export type SceneLog={day:number;count:number;kinds:Record<string,number>;pairs:Record<string,number>};
export const sceneLogSchema=z.strictObject({day:z.number().int(),count:z.number().int().min(0),kinds:z.record(z.string(),z.number().int()),pairs:z.record(z.string(),z.number().int())});
export const newLog=():SceneLog=>({day:0,count:0,kinds:{},pairs:{}});
export type SceneHost={day:number;hour:number;
  /** Who could take part right now. */ people:string[];
  /** Whether this pair fits this kind of scene, `a` starting it. */ fits(kind:SceneKind,a:string,b:string):boolean;
  pair(a:string,b:string):string};
/** The next scene, or nothing. `roll` breaks the tie between everything that fits. */
export function pickScene(rules:Scenes,log:SceneLog,host:SceneHost,roll:number){
  if(log.day===host.day&&log.count>=rules.perDay)return;
  const found:{scene:Scenes['list'][number];a:string;b:string}[]=[];
  for(const scene of rules.list){
    if(host.day-(log.kinds[scene.kind]??-1e9)<rules.every)continue;
    for(const a of host.people)for(const b of host.people)
      if(a!==b&&log.pairs[host.pair(a,b)]!==host.day&&host.fits(scene.kind,a,b))found.push({scene,a,b});
  }
  if(!found.length)return;
  // By kind first, so a scene that fits many pairs does not crowd out the rest.
  const kinds=[...new Set(found.map(f=>f.scene.kind))],kind=kinds[Math.floor(roll*kinds.length)%kinds.length],of=found.filter(f=>f.scene.kind===kind);
  return of[Math.floor(roll*997)%of.length];
}
export function played(log:SceneLog,day:number,kind:SceneKind,pair:string){
  if(log.day!==day){log.day=day;log.count=0;}
  log.count++;log.kinds[kind]=day;log.pairs[pair]=day;
}
