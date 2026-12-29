/** Who was asked for something it cannot do yet, and what is missing. Any "items.missing" event
 *  lands here; the pile over the head shows it. */
export const NEED_LIFE=3000;

export function createNeedFx(){
  const shown=new Map<string,{items:readonly {item:string;count:number}[];at:number;held?:boolean}>();
  let dirty=false;
  const alive=(now:number)=>{for(const [owner,b] of shown)if(!b.held&&now-b.at>=NEED_LIFE)shown.delete(owner);return shown;};
  return {
    add(owner:string,items:readonly {item:string;count:number}[]){shown.set(owner,{items,at:performance.now()});},
    /** Keeps the balloon up for as long as the character is waiting; pass nothing when it stops. */
    hold(owner:string,items?:readonly {item:string;count:number}[]){
      const b=shown.get(owner);
      if(items)shown.set(owner,{items,at:b?.at??performance.now(),held:true});
      else if(b?.held)shown.delete(owner);
    },
    /** True while a balloon is up, plus one last frame to wipe it. */
    busy(){const moving=alive(performance.now()).size>0,was=dirty;dirty=moving;return moving||was;},
    clear(){shown.clear();},
    /** What this character is being told it lacks, if anything. */
    current(owner:string){return alive(performance.now()).get(owner)?.items;}
  };
}
