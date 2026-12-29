/** Order queue: priorities, assignment, reservations and cancellation. No movement or rendering. */
import * as z from 'zod';
const id=z.string().regex(/^[a-z][a-z0-9_-]*$/),int=z.number().int();
export const orderInputSchema=z.discriminatedUnion('kind',[
  z.strictObject({kind:z.literal('move'),agentId:id,x:int.min(0),y:int.min(0),priority:int.min(0).max(100).default(50),/** Ticks to stay at the destination before the order ends (player's go-there orders). */linger:int.min(0).max(10000).optional()}),
  z.strictObject({kind:z.literal('build'),agentId:id,siteId:id,priority:int.min(0).max(100).default(50)}),
  z.strictObject({kind:z.literal('fish'),agentId:id,x:int.min(0),y:int.min(0),waterX:int.min(0),waterY:int.min(0),priority:int.min(0).max(100).default(50)}),
  z.strictObject({kind:z.literal('interact'),agentId:id.optional(),objectId:id,interaction:id,priority:int.min(0).max(100).default(50),repeat:int.min(1).max(999).default(1)})
]);
export type OrderInput=z.input<typeof orderInputSchema>;
export const orderSchema=z.strictObject({
  seq:int.min(1),input:orderInputSchema,auto:z.boolean(),
  status:z.enum(['queued','active','done','cancelled','failed']),
  assignee:id.optional(),/** Ticks standing beside the task without what it needs. */ waited:int.min(1).optional(),continuation:z.boolean().optional(),notBefore:int.min(0).optional(),progress:int.min(0),completed:int.min(0),stuck:int.min(0),reason:z.string()
});
export type Order=z.infer<typeof orderSchema>;
export class TaskQueue{
  orders:Order[];nextSeq:number;
  constructor(orders:Order[]=[],nextSeq=1){this.orders=orders;this.nextSeq=nextSeq;}
  add(input:OrderInput,auto=false,notBefore?:number):Order{
    const o:Order={seq:this.nextSeq++,input:orderInputSchema.parse(input),auto,...(notBefore===undefined?{}:{continuation:true,notBefore}),status:'queued',progress:0,completed:0,stuck:0,reason:''};
    this.orders.push(o);return o;
  }
  private open(o:Order){return o.status==='queued'||o.status==='active';}
  activeFor(agentId:string){return this.orders.find(o=>o.status==='active'&&o.assignee===agentId);}
  hasOpenFor(agentId:string){return this.orders.some(o=>this.open(o)&&(o.assignee??o.input.agentId)===agentId);}
  /** An object is reserved while an active order works on it. */
  reservedBy(objectId:string){return this.orders.find(o=>o.status==='active'&&!o.waited&&o.input.kind==='interact'&&o.input.objectId===objectId);}
  finish(o:Order,status:'done'|'cancelled'|'failed',reason=''){
    o.status=status;o.reason=reason;
    // Bounded history keeps saves small.
    const closed=this.orders.filter(x=>!this.open(x));
    if(closed.length>50)this.orders.splice(this.orders.indexOf(closed[0]),1);
  }
  cancel(seq:number){const o=this.orders.find(o=>o.seq===seq);if(!o||!this.open(o))return false;this.finish(o,'cancelled','cancelled');return true;}
  private release(o:Order){o.status='queued';o.assignee=undefined;o.progress=0;o.stuck=0;o.waited=undefined;}
  /** Higher priority first, then age. Strictly higher priority preempts the current order. */
  assign(agentIds:readonly string[],available:(o:Order)=>boolean){
    const queued=()=>this.orders.filter(o=>o.status==='queued').sort((a,b)=>b.input.priority-a.input.priority||Number(!!b.continuation)-Number(!!a.continuation)||a.seq-b.seq);
    for(const agent of [...agentIds].sort()){
      const current=this.activeFor(agent);
      const next=queued().find(o=>{
        if(o.input.agentId&&o.input.agentId!==agent)return false;
        if(current&&o.input.priority<=current.input.priority)return false;
        if(!available(o))return false;
        if(o.input.kind!=='interact')return true;
        const holder=this.reservedBy(o.input.objectId);
        return !holder||holder===current;
      });
      if(!next)continue;
      if(current)this.release(current);
      next.status='active';next.assignee=agent;next.reason='';
    }
  }
}
