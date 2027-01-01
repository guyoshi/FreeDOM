/** Lixo e reciclagem do `Game`: o saco que o morador enche, a lixeira, a tempestade que traz
 *  detrito, a entrega no centro de reciclagem e o que cada saco rende.
 *
 *  Vive aqui, e não dentro da classe, só para o bloco de regras (`game.ts`) ficar menor. Cada
 *  função recebe o jogo (`g`) e alcança o estado interno dele de propósito; as portas tipadas
 *  continuam na classe (`game.wasteView()` chama `wasteView(game)`). */
import {HOUSE_PATH} from './houses.ts';
import {distance,isHomeBin,binKey,homeBinContent,wasteCategory,contentYield} from './waste.ts';
import {beside,doorOf} from './construction.ts';
import {findPath} from './pathfinding.ts';
import {pickCells} from './renewal.ts';
import {defaultRoutine} from './residents.ts';
import {accepts} from './storage.ts';
import {TICK_MS} from './game.ts';

/** O próprio `Game` (a classe é o estado; aqui só se lê e escreve nele). */
type WasteHost=any;

/** A resident chooses the bin of their own house when nearby, otherwise a close outdoor
 * bin. If there is no usable bin, real, pickable litter appears on a free ground cell. */
export function disposeWaste(g:WasteHost,id:string,at:{x:number;y:number},kind?:string){
  const rules=g.project.settings?.waste;if(!rules)return;
  const capacity=rules.capacity;
  const home=g.builds.find((b:{done:boolean;mapId:string;building:string;id:string})=>b.done&&b.mapId===g.mapId&&g.blueprint(b.building)?.house&&g.houses.homes[b.id]?.owner===id);
  const house=home&&g.houses.homes[home.id],entrance=home&&{x:home.x+HOUSE_PATH[0].x,y:home.y+HOUSE_PATH[0].y};
  if(house&&entrance&&distance(at,entrance)<=rules.homeRadius){
    for(const s of house.furniture.filter((s:{item:string})=>isHomeBin(s.item))){
      const cell=binKey(s.x,s.y),count=homeBinContent(house,s.x,s.y);
      if(count>=capacity)continue;
      (house.binWaste??={})[cell]=count+1;
      const hkey=home.id+':'+cell;g.addBinContent(hkey,kind??rules.litter[0]);
      if(count+1>=capacity&&!g.waste.bags[id]){
        // Full means one bag. Without a recycler the character keeps the bag.
        g.waste.bags[id]=1;house.binWaste[cell]=0;
        const content=g.waste.binContent[hkey];if(content){g.waste.bagContent[id]=content;delete g.waste.binContent[hkey];}
      }
      g.remap();return;
    }
  }
  const bins=g.builds.filter((b:{done:boolean;mapId:string;building:string;x:number;y:number})=>b.done&&b.mapId===g.mapId&&b.building==='lixeira'&&
    distance(at,{x:b.x,y:b.y})<=rules.radius).sort((a:{x:number;y:number},b:{x:number;y:number})=>distance(at,a)-distance(at,b));
  for(const bin of bins){
    const count=g.waste.bins[bin.id]??0;
    if(count>=capacity)continue;
    g.waste.bins[bin.id]=count+1;
    g.addBinContent(bin.id,kind??rules.litter[0]);
    if(count+1>=capacity&&!g.waste.bags[id]){
      g.waste.bags[id]=1;g.waste.bins[bin.id]=0;
      const content=g.waste.binContent[bin.id];if(content){g.waste.bagContent[id]=content;delete g.waste.binContent[bin.id];}
    }
    g.remap();return;
  }
  const ref=kind??rules.litter[g.waste.seq%rules.litter.length],point=g.near(g.map,at);
  if(!point)return;
  const [pack,prop]=ref.split(':');
  (g.changesOf().addedProps??=[]).push({id:'trash-'+g.day+'-'+(++g.waste.seq),pack,prop,x:point.x,y:point.y});
  g.remap();
}
/** Eating and finished cooking/work generate waste. Storms additionally bring scattered
 * rubbish ashore; ordinary tidal debris already comes from the daily renewal system. */
export function wasteTick(g:WasteHost,events:{type:string;seq?:number}[]){
  const rules=g.project.settings?.waste;if(!rules)return;
  const state=g.stateView,people=state.world.entities.filter((e:{id:string})=>!!state.agents[e.id]),present=new Set(people.map((e:{id:string})=>e.id));
  for(const e of people){
    const eating=!!g.sim.eating(e.id);
    if(eating&&!g.waste.eating[e.id])g.disposeWaste(e.id,e,'detritos:casca');
    g.waste.eating[e.id]=eating;
  }
  for(const id of Object.keys(g.waste.eating))if(!present.has(id))delete g.waste.eating[id];
  for(const event of events){
    if(event.type!=='order.done')continue;
    const order=state.orders.find((o:{seq:number})=>o.seq===event.seq),input=order?.input;
    if(!input||input.kind!=='interact'||!/(receita|cozinhar|fabricar|fundir|forjar|cortar|serrar)/i.test(input.interaction))continue;
    const id=order?.assignee??input.agentId,at=id&&people.find((e:{id:string})=>e.id===id);
    if(id&&at)g.disposeWaste(id,at,'detritos:embalagem');
  }
  if(g.weather==='storm'&&g.map.weatherExposed!==false){
    const stamp=g.day+':'+Math.floor(g.hour/12);
    if(g.waste.stormStamp!==stamp){
      g.waste.stormStamp=stamp;
      const mapId=g.project.scene.id,{free,width}=g.freeGround(mapId,['ilha:areia']);
      const cells=pickCells(g.project.id+':lixo-tempestade:'+stamp,free,rules.stormCount);
      const additions=g.changesOf(mapId).addedProps??=[];
      for(const [n,cell] of cells.entries()){
        const [pack,prop]=rules.storm[n%rules.storm.length].split(':');
        additions.push({id:'trash-storm-'+stamp.replace(':','-')+'-'+n,pack,prop,x:cell%width,y:Math.floor(cell/width)});
      }
      g.changesOf(mapId).addedProps=additions;if(cells.length)g.remap();
    }
  }
  g.haulWaste();
}
/** Sealed bags stay with residents while no recycling centre exists. Once one is built
 * residents physically walk to its entrance and deliver the bag to the processing queue. */
export function haulWaste(g:WasteHost){
  const rules=g.project.settings?.waste;if(!rules)return;
  const state=g.stateView,open=(status:string)=>status==='active'||status==='queued';
  for(const [id,count] of Object.entries(g.waste.bags) as [string,number][]){
    if(!count)continue;
    const at=state.world.entities.find((e:{id:string})=>e.id===id);if(!at)continue;
    const centre=g.builds.find((b:{done:boolean;mapId:string;id:string;building:string})=>b.done&&b.mapId===g.mapId&&!!g.blueprint(b.building)?.recycle&&
      g.blueprint(b.building)?.recycle?.items.some((i:{item:string})=>i.item===rules.bag));
    if(!centre)continue;
    const route=g.waste.routes[id];
    if(route){
      const order=state.orders.find((o:{seq:number})=>o.seq===route.seq);
      if(order&&open(order.status))continue;
      delete g.waste.routes[id];
      if(order?.status==='done'&&distance(at,doorOf(g.areaOf(centre)))<=3){
        g.queueBag(centre.id,rules.bag,count,id);
        delete g.waste.bags[id];continue;
      }
    }
    if(state.orders.some((o:any)=>(o.assignee??o.input.agentId)===id&&open(o.status)&&!o.auto)||g.duties[id]?.length)continue;
    const map=g.map,from={x:at.x,y:at.y},area=g.areaOf(centre),walls=g.walls(map);
    const path=findPath(from,(p:{x:number;y:number})=>beside(area,p),map.width,map.height,new Set(),(a:any,b:any)=>walls.canStep(a,b));
    if(!path)continue;
    const to=path.at(-1)??from;
    if(beside(area,from)){
      g.queueBag(centre.id,rules.bag,count,id);delete g.waste.bags[id];continue;
    }
    try{g.waste.routes[id]={site:centre.id,seq:g.sim.order({kind:'move',agentId:id,x:to.x,y:to.y,priority:55})};}
    catch{/* Carry the sealed bag until a route exists. */}
  }
}
/** Read-only garbage counts for the HUD and debugging. */
export function wasteView(g:WasteHost){
  return {bins:{...g.waste.bins},bags:{...g.waste.bags},
    homes:Object.fromEntries(Object.entries(g.houses.homes).map(([id,h]:[string,any])=>[id,{...(h.binWaste??{})}]))};
}
/** Used things go one by one through every recycling building; what comes out goes to the warehouse (or the inventory) and the money to the till. */
export function recycle(g:WasteHost,events:{type:string;seq?:number}[]){
  const store=g.store;if(!store||!g.project.economy?.buildings?.some((b:{recycle?:unknown})=>b.recycle))return;
  const done=new Set(events.flatMap(e=>e.type==='order.done'?[e.seq]:[]));
  if(done.size)for(const o of g.sim.ordersView){
    const input=o.input,who=o.assignee??o.input.agentId;if(!done.has(o.seq)||input.kind!=='interact'||!input.objectId.startsWith('tag-p-')||!who)continue;
    const site=input.objectId.slice(6),rules=g.recycler(site);if(!rules)continue;
    const bag=g.sim.agentsView[who]?.inventory??{};
    for(const i of rules.items)if(!i.byHand&&bag[i.item]>0){g.queueWaste(site,i.item,bag[i.item]);g.sim.changeItem(who,i.item,-bag[i.item]);}
  }
  const hour=(g.clock?.dayLengthMs??(g.project.routine??defaultRoutine).dayLengthMs)/24;
  for(const [site,job] of Object.entries(g.recycling) as [string,any][]){
    const rules=g.recycler(site),item=Object.keys(job.queue)[0],rule=rules?.items.find((i:{item:string})=>i.item===item);
    if(!rules||!rule){if(item)delete job.queue[item];if(!rules||!Object.keys(job.queue).length)delete g.recycling[site];continue;}
    job.progress=Math.min(1,job.progress+TICK_MS/(hour*rules.hours));
    if(job.progress<1)continue;
    // No room for what comes out: it waits, finished, until there is.
    // A warehouse with no room (or not built yet) leaves it in the inventory.
    // The bag remembers what went into it: a recycling centre sorts it by content. A bag with no
    // record (taken by the player, or from an older save) still gets the building's plain reward.
    const bagItem=g.project.settings?.waste?.bag??'saco-lixo';
    const content=item===bagItem&&job.bags?.length?job.bags[0]:undefined;
    const yieldOf=content?contentYield(content,g.project.settings?.waste?.content):undefined;
    const byContent=!!yieldOf&&(yieldOf.gives.length>0||yieldOf.money>0);
    const gives=byContent?yieldOf!.gives:rule.gives,money=byContent?yieldOf!.money:(rule.money?.amount??0);
    const currency=rule.money?.currency??g.project.economy?.currencies?.[0]?.id;
    const after={warehouse:{...store.warehouse},inventory:{...store.inventory}},room={warehouse:g.warehouseSlots(),inventory:g.inventorySlots()};
    if(!gives.every((gv:{item:string;count:number})=>{const side=(['warehouse','inventory'] as const).find(x=>accepts(after[x],room[x],gv.item));if(side)after[side][gv.item]=(after[side][gv.item]??0)+gv.count;return !!side;}))continue;
    store.warehouse=after.warehouse;store.inventory=after.inventory;
    if(money&&currency)store.money[currency]=(store.money[currency]??0)+money;
    if(content&&job.bags?.length)job.bags.shift();
    job.progress=0;if(--job.queue[item]<=0)delete job.queue[item];
    if(!Object.keys(job.queue).length)delete g.recycling[site];
  }
}
export function recycler(g:WasteHost,site:string){const b=g.builds.find((b:{id:string;done:boolean})=>b.id===site&&b.done);return b&&g.blueprint(b.building)?.recycle;}
export function queueWaste(g:WasteHost,site:string,item:string,count:number){const job=g.recycling[site]??={queue:{},progress:0};job.queue[item]=(job.queue[item]??0)+count;}
export function addBinContent(g:WasteHost,key:string,ref:string){const cat=wasteCategory(ref),slot=g.waste.binContent[key]??={};slot[cat]=(slot[cat]??0)+1;}
export function queueBag(g:WasteHost,site:string,bag:string,count:number,id:string){g.queueWaste(site,bag,count);const content=g.waste.bagContent[id];if(content&&Object.keys(content).length){const job=g.recycling[site]??={queue:{},progress:0};(job.bags??=[]).push(content);delete g.waste.bagContent[id];}}
/** Whether a resident has anything to leave there. */
export function hasWaste(g:WasteHost,site:string,agentId:string){const bag=g.sim.agentsView[agentId]?.inventory??{};return !!g.recycler(site)?.items.some((i:{byHand?:boolean;item:string})=>!i.byHand&&bag[i.item]>0);}
/** The recycling screen: what can go in, what is waiting and how far the current piece is. */
export function recyclingView(g:WasteHost,site:string){
  const rules=g.recycler(site),store=g.store;if(!rules||!store)return undefined;
  const job=g.recycling[site],now=job&&Object.keys(job.queue)[0];
  return {items:rules.items.map((i:{item:string})=>({...i,have:(store.inventory[i.item]??0)+(store.warehouse[i.item]??0),waiting:job?.queue[i.item]??0})),
    now,progress:job?.progress??0,full:!!job&&job.progress>=1};
}
/** Puts items in, from the inventory first and then the warehouse. */
export function recycleItem(g:WasteHost,site:string,item:string,count:number){
  const rules=g.recycler(site),store=g.store;
  if(!rules?.items.some((i:{item:string})=>i.item===item)||!store)throw Error('Isto não pode ser reciclado.');
  const own=store.inventory[item]??0,kept=store.warehouse[item]??0;
  if(!Number.isInteger(count)||count<1||count>own+kept)throw Error('Quantidade inválida: '+item);
  const mine=Math.min(count,own);
  for(const [side,n] of [['inventory',mine],['warehouse',count-mine]] as const)if(n){if(store[side][item]===n)delete store[side][item];else store[side][item]-=n;}
  g.queueWaste(site,item,count);
}

