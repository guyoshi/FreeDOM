/** Tarefas dos moradores e pausas do `Game`: a lista do que cada um tem de fazer, o passo a
 *  passo de cada tarefa (colher, cozinhar, construir, andar), a mochila que enche e a ida ao
 *  armazém, o descanso e a pausa pedida pelo jogador.
 *
 *  Vive aqui, e não dentro da classe, só para o bloco de regras (`game.ts`) ficar menor. Cada
 *  função recebe o jogo (`g`) e alcança o estado interno dele de propósito; as portas tipadas
 *  continuam na classe (`game.tasksOf(id)` chama `tasksOf(game, id)`). */
import {GATHER_MAX,around} from './gather.ts';
import {MOVE_LINGER_TICKS} from './simulation.ts';
import {beside} from './construction.ts';
import {findPath} from './pathfinding.ts';
import {LOW,PECKISH} from './needs.ts';
import {BAG_SLOTS} from './fishing.ts';
import type {Point} from './model.ts';
import type {Task,TaskView} from './duties.ts';
import type {GameEvent} from './game.ts';

/** O próprio `Game` (a classe é o estado; aqui só se lê e escreve nele). */
type TaskHost=any;

/** What a character has to do, first to last, for the screens. */
export function tasksOf(g:TaskHost,agentId:string):TaskView[]{
  const list=g.duties[agentId]??[],c=g.sim.condition(agentId),resting=!!g.breaks[agentId];
  // Rest sent by the player is a task on the menu too, first while it lasts, even
  // though it is not queued: it suspends the queue and the queue goes on after it.
  const rest=g.rules.needs&&g.sim.ordersView.find((o:any)=>(o.status==='active'||o.status==='queued')&&!o.auto&&(o.assignee??o.input.agentId)===agentId&&o.input.kind==='interact'&&o.input.interaction===g.rules.needs!.rest.interaction);
  const seat=rest&&rest.input.kind==='interact'?g.map.objects?.find((o:any)=>o.id===(rest.input as {objectId:string}).objectId):undefined;
  const head:TaskView[]=rest?[{id:-rest.seq,action:g.rules.needs!.rest.interaction,left:1,now:true,resting:true,
    area:seat?{x:seat.x,y:seat.y,w:1,h:1}:{x:0,y:0,w:1,h:1},progress:c?.energy??0}]:[];
  return [...head,...list.map((t:any,i:number)=>{
    const mine=t.seq?g.sim.ordersView.find((o:any)=>o.seq===t.seq):undefined,step=mine?.status==='active'?g.sim.activity(agentId).progress:0;
    const site=t.site&&g.builds.find((b:any)=>b.id===t.site),left=t.list?.length??(t.kind==='gather'?undefined:1);
    const stuck=i?undefined:c?.starving?'food' as const:c?.exhausted?'sleep' as const:t.full!==undefined?'bag' as const:mine?.waited?'missing' as const:undefined;
    return {id:t.id,action:t.action,...(t.item?{item:t.item}:{}),...(left===undefined?{}:{left}),now:i===0&&!head.length,area:{...t.area},
      progress:site?site.progress/Math.max(1,site.total):t.total?Math.min(1,(t.total-(t.list?.length??1)+(t.storing?0:step))/t.total):step,
      ...(stuck?{stuck}:{}),...(i===0&&resting?{resting}:{}),...(t.storing?{storing:true}:{})};
  })];
}
/** Who has a free place among their tasks. */
export function roomForTask(g:TaskHost,agentId:string){
  if((g.duties[agentId]?.length??0)>=g.taskSlotsOf(agentId))throw Error('A fila de tarefas está cheia.');
  const no=g.sim.refusal(agentId);if(no)throw Error('Não vai agora: está '+no);
}
export function addSteps(g:TaskHost,agentId:string,action:string,list:{id:string;action:string}[],cells:readonly Point[],item?:string){
  const xs=cells.map(p=>p.x),ys=cells.map(p=>p.y),x=Math.min(...xs),y=Math.min(...ys);
  g.addTask(agentId,{kind:'steps',action,list,...(item?{item}:{}),at:{x:cells[0].x,y:cells[0].y},area:{x,y,w:Math.max(...xs)-x+1,h:Math.max(...ys)-y+1},total:list.length});
}
/** A new task goes to the end of the list; the first one starts at once. */
export function addTask(g:TaskHost,agentId:string,part:Omit<Task,'id'|'mapId'|'seq'|'target'|'skip'>,first?:string){
  g.actorCell(agentId);g.roomForTask(agentId);
  const list=g.duties[agentId]??=[],id=Math.max(0,...Object.values(g.duties).flat().map((t:any)=>t.id))+1;
  const task:Task={...part,id,mapId:g.mapId,seq:0,target:'',skip:[]};list.push(task);
  if(g.breaks[agentId]?.held)delete g.breaks[agentId];
  if(list.length===1&&!g.breaks[agentId]){
    const problem=g.nextStep(agentId,task,first);
    if(problem){g.dropTask(agentId,task);throw Error(problem);}
  }
  g.watch(agentId);g.releaseHold();
}
export function watch(g:TaskHost,agentId:string){
  const task=g.duties[agentId]?.[0];
  // Nowhere to put things: lives on meanwhile, and may eat some of it.
  if(task&&!g.breaks[agentId]&&task.full===undefined)g.sim.onDuty.add(agentId);else g.sim.onDuty.delete(agentId);
}
/** Things some task still has to get to. What someone only waits beside is free for others. */
export function pending(g:TaskHost,except?:Task,by?:string):Set<string>{
  const out=new Set<string>();if(!Object.keys(g.duties).length)return out;
  const waiting=new Set(g.sim.ordersView.flatMap((o:any)=>o.waited&&o.status==='active'?[o.seq]:[]));
  for(const [who,list] of Object.entries<any>(g.duties))if(who!==by)for(const t of list)if(t!==except&&t.mapId===g.mapId)for(const x of t.list??[])if(!(x.id===t.target&&waiting.has(t.seq)))out.add(x.id);
  return out;
}
export function dropTask(g:TaskHost,agentId:string,task:Task){
  const list=g.duties[agentId];if(!list)return;
  list.splice(list.indexOf(task),1);if(!list.length){delete g.duties[agentId];delete g.breaks[agentId];}
  // Ground marked to be dug or cut and never reached goes back to what it was.
  const marks=[g.project.economy?.groundPreparation?.item,g.project.economy?.groundClearing?.item],left=new Set(task.list?.map(t=>t.id)),n=g.planted.length;
  if(left.size)g.planted=g.planted.filter((p:any)=>!(left.has(p.id)&&p.stage===0&&marks.includes(p.item)));
  if(n!==g.planted.length)g.remap();
  g.watch(agentId);
}
/** Stops the step under way; the task starts it again when its turn comes. */
export function suspend(g:TaskHost,agentId:string){const task=g.duties[agentId]?.[0];if(!task?.seq)return;g.sim.cancel(task.seq);task.seq=0;delete task.storing;}
export function cancelTask(g:TaskHost,agentId:string,id:number){
  // The rest on the menu: cancelling it lets the queued tasks go on.
  if(id<0){g.sim.cancel(-id);g.watch(agentId);return;}
  const task=g.duties[agentId]?.find((t:any)=>t.id===id);if(!task)return;
  if(task===g.duties[agentId][0])g.suspend(agentId);
  g.dropTask(agentId,task);
}
/** Puts a task in another place of the list; the first one is done now. */
export function moveTask(g:TaskHost,agentId:string,id:number,to:number){
  const list=g.duties[agentId],from=list?.findIndex((t:any)=>t.id===id)??-1;if(from<0)return;
  to=Math.max(0,Math.min(list.length-1,to));if(to===from)return;
  if(!to||!from)g.suspend(agentId);
  list.splice(to,0,...list.splice(from,1));g.watch(agentId);
}
/** Lets a character see to its needs: the tasks wait and go on by themselves once it is well. */
/** Sets a character free: the tasks are kept and wait until the player says to go on, or gives a new one. */
export function release(g:TaskHost,agentId:string){
  if(!g.duties[agentId]?.length)return;
  g.suspend(agentId);g.breaks[agentId]={night:!!g.breaks[agentId]?.night,held:true};g.watch(agentId);
}
export function released(g:TaskHost,agentId:string){return !!g.breaks[agentId]?.held;}
export function takeBreak(g:TaskHost,agentId:string){
  if(!g.duties[agentId]?.length||g.breaks[agentId])return;
  const c=g.sim.condition(agentId),night=g.inBedHours(agentId);
  if(!c?.hungry&&!g.sim.canRest(agentId))throw Error('Não há lugar para descansar. Construa um banco ou uma cama.');
  g.suspend(agentId);g.breaks[agentId]={night};g.watch(agentId);g.releaseHold();
}
export function endBreak(g:TaskHost,agentId:string){
  if(!g.breaks[agentId])return;
  // Still too weak: it goes on by itself once it is well.
  delete g.breaks[agentId].held;
  const no=g.sim.refusal(agentId);if(no)throw Error('Não vai agora: está '+no);
  delete g.breaks[agentId];g.watch(agentId);
}
export function onBreak(g:TaskHost,agentId:string){return !!g.breaks[agentId];}
/** Whether a pause would do this one good now. */
export function wantsBreak(g:TaskHost,agentId:string){const c=g.sim.condition(agentId);return !!g.duties[agentId]?.length&&!!c&&(c.hungry||c.tired||g.inBedHours(agentId));}
export function inBedHours(g:TaskHost,agentId:string){const e=g.map.entities.find((e:any)=>e.id===agentId);return !!e&&!!g.daily?.bedtime(e.model??agentId,g.hour,g.day);}
/** Orders the next piece of a task; answers why the task is over when there is none. */
export function nextStep(g:TaskHost,agentId:string,task:Task,first?:string):string{
  const me=g.sim.entities.find((e:any)=>e.id===agentId);if(!me)return 'não está aqui';
  const go=(id:string,interaction:string)=>{task.seq=g.sim.order({kind:'interact',agentId,objectId:id,interaction,priority:100});task.target=id;return '';};
  try{
    if(task.kind==='gather'){
      if(!task.list&&task.skip.length>=GATHER_MAX)return 'terminou por aqui';
      const wanted=task.list&&new Set(task.list.map(t=>t.id)),skip=new Set(task.skip),far=(t:Point)=>Math.abs(t.x-me.x)+Math.abs(t.y-me.y);
      // The piece pointed at first is always reached, however far the resident stands:
      // the radius only limits the pieces taken after it, around that first spot.
      const pointed=first??(task.first&&!skip.has(task.first)?task.first:undefined);
      const found=g.gatherTargets(task.gather!,(at:any)=>!!wanted||around(task.at,at),task).filter((t:any)=>(!wanted||wanted.has(t.id))&&!skip.has(t.id))
        .sort((p:any,q:any)=>Number(q.id===pointed)-Number(p.id===pointed)||far(p)-far(q)||(p.id<q.id?-1:1));
      if(task.list){const there=new Set(found.map((t:any)=>t.id));task.list=task.list.filter((t:any)=>there.has(t.id));}
      // Pointed first but filtered out (busy or pending elsewhere): go to it anyway.
      if(pointed&&!found.some((t:any)=>t.id===pointed)){const direct=g.gatherTargets(task.gather!,()=>true).find((t:any)=>t.id===pointed);if(direct)found.unshift(direct);}
      return found[0]?go(found[0].id,found[0].interaction):task.list?'terminou a área':'não há mais nada por perto';
    }
    if(task.kind==='steps'){
      let problem='terminou';
      while(task.list!.length){
        const t=task.list![0],action=g.actionAt(t.id,t.action);
        // Out of ingredients halfway through a batch: enough for now, the next task goes on.
        if(action?.recipe&&task.list!.length<task.total){const bag=g.sim.agentsView[agentId]?.inventory??{};if(action.requires.some((r:any)=>(bag[r.item]??0)<r.count))return 'faltaram ingredientes';}
        if(action&&!g.sim.ordersView.some((o:any)=>(o.status==='active'||o.status==='queued')&&!o.waited&&!o.auto&&o.input.kind==='interact'&&o.input.objectId===t.id))
          try{return go(t.id,t.action);}catch(err){problem=(err as Error).message;}
        task.list!.shift();
      }
      return problem;
    }
    if(task.kind==='fish'){
      const spot=g.shoreFor(agentId,task.at);
      task.seq=g.sim.order({kind:'fish',agentId,x:spot.stand.x,y:spot.stand.y,waterX:spot.water.x,waterY:spot.water.y,priority:100});
    }else if(task.kind==='build'){
      if(!g.builds.some((b:any)=>b.id===task.site&&!b.done))return 'terminou';
      task.seq=g.sim.order({kind:'build',agentId,siteId:task.site!,priority:100});
    }else task.seq=g.sim.order({kind:'move',agentId,x:task.at.x,y:task.at.y,priority:100,linger:MOVE_LINGER_TICKS});
    return '';
  }catch(err){return (err as Error).message;}
}
/** Walks to the nearest warehouse with a full bag. False when there is none to reach or it takes nothing. */
export function goStore(g:TaskHost,agentId:string,task:Task):boolean{
  const stock=g.stock(),areas=stock?.spots?.()??[],me=g.actorCell(agentId),map=g.map,walls=g.walls(map);
  if(!areas.length||!g.storable(agentId).length)return false;
  const path=findPath(me,p=>areas.some((a:any)=>beside(a,p)),map.width,map.height,new Set(),(a,b)=>walls.canStep(a,b));
  if(!path)return false;
  const to=path.at(-1)??me;task.storing=true;
  task.seq=g.sim.order({kind:'move',agentId,x:to.x,y:to.y,priority:100});return true;
}
/** What leaves the bag at the warehouse: never tools or what the player keeps there. Food only if nothing else can go. */
export function storable(g:TaskHost,agentId:string):[string,number][]{
  const a=g.sim.agentsView[agentId],stock=g.stock();if(!a||!stock)return [];
  const tools=new Set(Object.values(g.rules.tools??{})),items=g.project.economy!.items,used=g.reserved(agentId);
  // What the queued recipes will use stays in the bag too.
  const all=Object.entries(a.inventory as Record<string,number>).map(([item,n]):[string,number]=>[item,n-Math.max(a.locked?.[item]??0,used[item]??0)]).filter(([item,n])=>n>0&&!tools.has(item)&&stock.accepts(item));
  const goods=all.filter(([item])=>!items.find((i:any)=>i.id===item)?.eat);
  return goods.length?goods:all;
}
export function bagRoom(g:TaskHost,agentId:string){return Object.values((g.sim.agentsView[agentId]?.inventory??{}) as Record<string,number>).filter(n=>n>0).length<BAG_SLOTS;}
export function taskTick(g:TaskHost,events:GameEvent[]){
  for(const [agentId,list] of Object.entries<any>(g.duties)){
    const task=list[0];if(task.mapId!==g.mapId||!g.sim.agent(agentId))continue;
    const orders=g.sim.ordersView,c=g.sim.condition(agentId),open=(o:(typeof orders)[number])=>o.status==='queued'||o.status==='active';
    const own=orders.filter((o:any)=>open(o)&&o.seq!==task.seq&&(o.assignee??o.input.agentId)===agentId);
    // At the end of its strength it goes to rest, as anyone would; what was asked is kept for later.
    if(c?.exhausted)g.breaks[agentId]??={night:false};
    const pause=g.breaks[agentId];
    if(pause){
      if(pause.held||c&&(c.exhausted||c.starving||c.food<PECKISH||c.energy<LOW)||own.length||g.sim.eating(agentId)||pause.night&&g.inBedHours(agentId)){g.suspend(agentId);g.watch(agentId);continue;}
      delete g.breaks[agentId];
    }
    g.watch(agentId);
    const mine=task.seq?orders.find((o:any)=>o.seq===task.seq):undefined;
    if(mine&&open(mine))continue;
    if(c?.starving){task.seq=0;continue;}
    const end=(reason='')=>{g.dropTask(agentId,task);if(reason&&task.gather)events.push({type:'gather.ended',entityId:agentId,reason});};
    const drop=()=>{if(task.kind==='steps'){const at=task.list!.findIndex((t:any)=>t.id===task.target);if(at>=0)task.list!.splice(at,1);}else if(task.list)task.list=task.list.filter((t:any)=>t.id!==task.target);else task.skip.push(task.target);};
    if(mine){
      task.seq=0;
      if(task.storing){
        delete task.storing;
        const at=g.sim.entities.find((e:any)=>e.id===agentId)!,stock=g.stock()!;
        if(stock.spots!().some((a:any)=>beside(a,at)))for(const [item,n] of g.storable(agentId)){stock.add(item,n);g.sim.changeItem(agentId,item,-n);}
        if(!g.bagRoom(agentId))task.full=g.beat;
      }else if(mine.status==='failed'&&mine.reason==='mochila cheia'){if(!g.goStore(agentId,task))task.full=g.beat;}
      else if(mine.status==='failed'&&mine.reason==='espera esgotada'){end(task.gather?'faltou ferramenta':'');continue;}
      else if(mine.status==='done'||mine.status==='failed'){
        if(task.kind!=='gather'&&task.kind!=='steps'){end();continue;}
        drop();
      }
    }
    if(task.seq)continue;
    if(task.full!==undefined){
      // Full with nowhere to leave it: looks again now and then, or as soon as there is room.
      if(g.bagRoom(agentId))delete task.full;
      else{if((g.beat-task.full)%40===39&&g.goStore(agentId,task))delete task.full;g.watch(agentId);continue;}
    }
    // Whatever else it was sent to do goes first: a bench, its house, a fright.
    if(own.some((o:any)=>!o.auto))continue;
    const over=g.nextStep(agentId,task);if(over)end(over);
  }
}
