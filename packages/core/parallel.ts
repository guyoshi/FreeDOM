/** Keeps "parallel" pages looping while they are active, without blocking the player. */
import {EventCancelled} from './events.ts';
import type {EventRunner} from './events.ts';
export type ParallelPage={key:string;eventId:string;owner:string};
export class Parallels{
  private jobs=new Map<string,{runner?:EventRunner;next:number;reported?:boolean}>();
  private base:EventRunner;private start:(page:ParallelPage,runner:EventRunner)=>Promise<void>;private report:(error:unknown)=>void;
  constructor(base:EventRunner,start:(page:ParallelPage,runner:EventRunner)=>Promise<void>,report:(error:unknown)=>void){this.base=base;this.start=start;this.report=report;}
  sync(pages:readonly ParallelPage[],now:number){
    const active=new Set(pages.map(p=>p.key));
    for(const [key,job] of this.jobs)if(!active.has(key)){job.runner?.cancel();this.jobs.delete(key);}
    for(const page of pages){
      const job=this.jobs.get(page.key)??{next:0};this.jobs.set(page.key,job);
      if(job.runner||now<job.next)continue;
      const runner=job.runner=this.base.fork();
      // At most twice a second, so a page without "wait" cannot spin.
      job.next=now+500;
      // A blocked path often clears up: try again later, but complain only once.
      void this.start(page,runner).catch(e=>{if(e instanceof EventCancelled)return;job.next=now+3000;if(!job.reported){job.reported=true;this.report(e);}}).finally(()=>{job.runner=undefined;});
    }
  }
  stop(){for(const job of this.jobs.values())job.runner?.cancel();this.jobs.clear();}
}
