/** Platform-independent ownership/lease tracker. Actual load and disposal supplied by adapter.
 * Shared resources remain alive until the last owner releases them. */
export class ResourceLeases<T>{
  private readonly entries=new Map<string,{value:T;count:number}>();
  private readonly create:(key:string)=>T;private readonly dispose:(key:string,value:T)=>void;
  constructor(create:(key:string)=>T,dispose:(key:string,value:T)=>void){this.create=create;this.dispose=dispose;}
  acquire(key:string){
    let entry=this.entries.get(key);
    if(!entry){entry={value:this.create(key),count:0};this.entries.set(key,entry);}
    entry.count++;
    const value=entry.value;let released=false;
    return {value,release:()=>{if(released)return;released=true;const e=this.entries.get(key)!;if(--e.count===0){this.entries.delete(key);this.dispose(key,e.value);}}};
  }
  snapshot(){return [...this.entries].map(([key,e])=>({key,owners:e.count}));}
}
