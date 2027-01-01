/** Ferramentas de desenvolvimento (modo DEV) do `Game`: preencher itens, moedas, marcos, clima,
 *  visitante, garrafa, obras, lavoura, moradores e o que o Diagnóstico lê.
 *
 *  Vivem aqui, e não dentro da classe, só para o bloco de regras (`game.ts`) ficar menor: são
 *  ferramentas de sessão, não regra de jogo. Cada função recebe o jogo (`g`) e alcança o estado
 *  interno dele de propósito — `DevHost` é a instância do `Game`, sem sombra de tipo.
 *  As portas tipadas continuam na classe: `game.devSetHour(...)` chama `devSetHour(game, ...)`. */
import {pickCells} from './renewal.ts';
import {visitAsk,visitAsks} from './visit.ts';
import {newTraining} from './training.ts';
import {patchOverrides,absHour,devMoney,devItems,type DevOverrides} from './dev-mode.ts';
import {farmSpecies} from './farm-animals.ts';
import {FIRST_STEPS,FIRST_STEP_PARTS,newFirstSteps} from './first-steps.ts';
import {defaultRoutine} from './residents.ts';

/** O próprio `Game` (a classe é o estado; aqui só se lê e escreve nele). */
type DevHost=any;

/** Patch the session overrides; one duration re-arms the single expiry. */
export function devSetOverrides(g:DevHost,patch:Partial<DevOverrides>,durationHours?:number|null){
  g.devOver=patchOverrides(g.devOver,patch,absHour(g.day,g.hour),durationHours);
  g.windCache=undefined;g.tideLow=undefined;
  return g.devOverrides;
}
export function devClearOverrides(g:DevHost){g.devOver={};g.windCache=undefined;g.tideLow=undefined;}
/** Freeze only the clock; residents keep simulating. */
export function devFreezeClock(g:DevHost,on:boolean){g.devClockFrozen=on;}
export function devDayLengthMs(g:DevHost){return g.clock?.dayLengthMs??(g.project.routine??defaultRoutine).dayLengthMs;}
/** Jump the hour without simulating the hours in between. */
export function devSetHour(g:DevHost,hour:number){
  const h=((hour%24)+24)%24;
  if(g.clock)g.clock.hour=h;else g.routineHour=h;
  g.lastHour=h;g.tideLow=undefined;
  if(g.dark(h))g.nightfall(true);
}
export function devMoneyAdd(g:DevHost,currency:string,mode:'set'|'add',value:number){
  if(!g.store)throw Error('Este jogo não tem economia.');
  if(!g.project.economy?.currencies.some((c:{id:string})=>c.id===currency))
    throw Error('Moeda desconhecida: '+currency);
  return devMoney(g.store.money,currency,mode,value);
}
export function devGiveItem(g:DevHost,item:string,count:number,side:'inventory'|'warehouse'='inventory'){
  if(!g.store)throw Error('Este jogo não tem economia.');
  if(!g.project.economy?.items.some((i:{id:string})=>i.id===item))
    throw Error('Item desconhecido: '+item);
  const n=devItems(g.store[side],item,count);
  if(count>0)g.found('item:'+item,count);
  return n;
}
/** Market shelf straight to full, or emptied, on every market site. */
export function devMarket(g:DevHost,fill:boolean){
  if(!g.store)throw Error('Este jogo não tem economia.');
  let touched=0;
  for(const {site,market} of g.marketSites()){
    const shelf=(g.store.market??={})[site]??={};
    for(const product of market.products){
      shelf[product.item]=fill?(product.capacity??99):0;touched++;
    }
  }
  return touched;
}
/** Tools: mend every worn tool, or wear them all out at once. */
export function devTools(g:DevHost,mend:boolean){
  let touched=0;
  for(const c of g.characters()){
    const wear=g.sim.wearCounts(c.id);
    if(mend){const worn=Object.keys(wear);g.sim.mendTools(c.id,worn);touched+=worn.length;}
    else{
      const agent=g.sim.agentState(c.id);if(!agent)continue;
      agent.wear??={};
      for(const item of Object.values(g.rules.tools??{}) as string[])
        if(agent.inventory[item]>0){agent.wear[item]=999999;touched++;}
      g.sim.setAgent(c.id,agent);
    }
  }
  return touched;
}
/** Learn every recipe and discover the whole collection book. */
export function devLearnAll(g:DevHost){
  let learned=0;g.metricsMuted++;
  try{
    for(const r of g.rules.pot?.recipes??[])if(g.learnRecipe(r.id))learned++;
    for(const entry of g.collectionBook())
      if(!entry.known){g.found(entry.key);learned++;}
  }finally{g.metricsMuted--;}
  return learned;
}
/** Advance one milestone by hand (goals ignored), or all of them. */
export function devMilestone(g:DevHost,all=false){
  const rules=g.milestoneRules;
  if(!rules)throw Error('Este jogo não tem marcos.');
  const before=g.milestones.reached;
  g.milestones.reached=all?rules.list.length+1
    :Math.min(rules.list.length+1,before+1);
  if(g.milestones.reached>before){g.milestones.news=Math.min(g.milestones.reached,rules.list.length);
    g.grantMilestones(g.milestones.news);}
  return g.milestones.reached;
}
/** Primeiros passos: learn them all, or start them over. */
export function devFirstSteps(g:DevHost,learn:boolean){
  if(learn){
    for(const id of FIRST_STEPS)g.learnStep(id);
    for(const part of FIRST_STEP_PARTS)g.learnPart(part);
  }else g.firstSteps=newFirstSteps();
  return g.firstStepHint();
}
/** Force a visitor now, choosing who when asked. */
export function devVisitor(g:DevHost,who?:string){
  const rules=g.project.settings?.visitors;
  if(!rules)throw Error('Este jogo não tem visitantes.');
  const picked=who&&g.away.includes(who)?who:g.away[0];
  if(!picked)throw Error('Ninguém esperando para visitar.');
  const early=rules.spots.filter((s:{early?:boolean})=>s.early);
  const spots=g.visits.joined||!early.length?rules.spots:early;
  const asks=visitAsks(rules);
  g.visits.now={who:picked,spot:spots[0].id,day:g.day,
    ...(asks?visitAsk(rules,0):{})};
  g.rebuild();
  return g.visitor;
}
export function devAway(g:DevHost){return [...g.away].map((id:string)=>({id,
  name:g.names[id]??g.definition(id)?.name??id}));}
/** Put a bottle on the shore now, wherever the dawn would put it. */
export function devBottle(g:DevHost){
  const rules=g.project.settings?.bottles;
  if(!rules)throw Error('Este jogo não tem garrafas.');
  if(g.bottle.at)throw Error('Já há uma garrafa na praia.');
  const [pack,prop]=rules.prop.split(':');
  const mapId=g.project.scene.id,{free,width}=g.freeGround(mapId,rules.on);
  const [cell]=pickCells(g.project.id+':bottle:dev:'+g.day+':'+g.bottle.count,free,1);
  if(cell===undefined)throw Error('Sem praia livre para a garrafa.');
  const at={mapId,x:cell%width,y:Math.floor(cell/width)};
  (g.changesOf(mapId).addedProps??=[]).push(
    {id:'bottle-'+g.day+'-dev',pack,prop,x:at.x,y:at.y});
  g.bottle.at=at;g.bottle.day=g.day;g.remap();
  g.bottleNews.push({type:'arrived',first:!g.bottle.count});
  return at;
}
/** Encontro: bring two residents together for a chat right now. */
export function devEncounter(g:DevHost,a:string,b:string){
  const cellA=g.actorCell(a),cellB=g.actorCell(b);
  const near={x:cellA.x+1,y:cellA.y};
  if(g.canWalk(near))g.sim.place(b,near);
  else g.sim.place(a,{x:cellB.x+1,y:cellB.y});
  g.face(a,'player');g.face(b,'player');
  const fight=g.chatted(a,b,0.5,true);
  g.daily?.express(a,'👋');g.daily?.express(b,'👋');
  return {fight};
}
/** Real fog reveal (permanent, confirmed by the host) for one area. */
export function devRevealFog(g:DevHost,id?:string){
  const closed=g.fogClosed();
  const fog=id?closed.find((f:{id:string})=>f.id===id):closed[0];
  if(!fog)throw Error('Nenhuma névoa fechada neste mapa.');
  (g.fogState.revealed??=[]).push(fog.id);
  g.fogPending.push({id:fog.id,guest:g.playerId});
  g.remap();
  return fog.id;
}
export function devFogAreas(g:DevHost){return (g.project.settings?.fog??[]).map((f:{id:string;map?:string})=>({id:f.id,
  closed:g.fogClosed(f.map??g.project.scene.id).some((c:{id:string})=>c.id===f.id)}));}
/** Finish every unfinished build on this map, paid or not. */
export function devFinishBuilds(g:DevHost){
  let done=0;
  for(const b of g.builds)if(b.mapId===g.mapId&&!b.done){
    b.progress=b.total;b.paid=true;b.done=true;done++;
  }
  if(done){g.finished=true;g.remap();}
  return done;
}
/** Grow every planted crop to its last stage. */
export function devGrowCrops(g:DevHost){
  let grown=0;
  for(const p of g.planted){
    const stages=g.project.economy?.items.find((i:{id:string})=>i.id===p.item)
      ?.placement?.stages;
    if(!stages||stages.length<2)continue;
    if(p.stage<stages.length-1||p.remaining!==undefined){
      p.stage=stages.length-1;delete p.remaining;grown++;
    }
  }
  if(grown)g.remap();
  return grown;
}
/** Renewal now: forget the waiting days and run the dawn renewal. */
export function devRenew(g:DevHost){
  for(const key of Object.keys(g.taken))g.taken[key]=g.day-9999;
  for(const f of g.felled){f.day=g.day-9999;if(f.young)f.young.day=g.day-9999;}
  g.renew();
  return true;
}
/** A farm animal of the chosen species, on free ground near the player. */
export function devFarmAnimal(g:DevHost,speciesId:string){
  const def=g.farmSpeciesOf(speciesId);
  if(!def)throw Error('Espécie desconhecida: '+speciesId);
  const at=g.animalSpot(def);
  if(!at)throw Error('Sem lugar livre perto para o animal.');
  return g.addFarmAnimal(speciesId,at);
}
export function devFarmSpecies(g:DevHost){return farmSpecies(g.project.settings?.farmAnimals)
  .map((s:{id:string;name:string})=>({id:s.id,name:s.name}));}
/** Resident presets and adjustments. Ability choices are never reset:
 * points and XP can grow, a chosen ability stays chosen. */
export function devResident(g:DevHost,id:string,preset:'descansado'|'faminto'|'cansado'|'feliz'|'triste'|'rico'){
  g.actorCell(id);
  const needs=g.rules.needs;
  if(needs){
    const set=(attr:string,share:number)=>{
      const rule=g.rules.attributes.find((a:{id:string})=>a.id===attr);
      if(rule)g.sim.changeAttribute(id,attr,Math.round(rule.max*share),false);
    };
    if(preset==='descansado'){set(needs.energy,1);set(needs.food,1);}
    if(preset==='faminto')set(needs.food,0.05);
    if(preset==='cansado')set(needs.energy,0.05);
  }
  if(preset==='feliz'){g.sim.feel(id,'cheer',500);g.sim.bonusTrust(id,50);}
  if(preset==='triste')g.sim.feel(id,'upset',500);
  if(preset==='rico')g.purses[id]=(g.purses[id]??0)+500;
  return g.sim.condition(id);
}
export function devResidentAdjust(g:DevHost,id:string,what:'energia'|'comida'|'humor'|'confianca'|'bolsa'|'pontos',delta:number){
  g.actorCell(id);
  const needs=g.rules.needs;
  if(what==='energia'&&needs)g.sim.changeAttribute(id,needs.energy,delta,true);
  else if(what==='comida'&&needs)g.sim.changeAttribute(id,needs.food,delta,true);
  else if(what==='humor')g.sim.feel(id,delta>=0?'cheer':'upset',Math.abs(delta));
  else if(what==='confianca')g.sim.bonusTrust(id,delta);
  else if(what==='bolsa')g.purses[id]=Math.max(0,(g.purses[id]??0)+delta);
  else if(what==='pontos'){
    const agent=g.sim.agentState(id);
    if(agent){agent.train??=newTraining();
      agent.train.points=Math.max(0,agent.train.points+delta);
      g.sim.setAgent(id,agent);}
  }
  return g.sim.condition(id);
}
/** Relationship between two residents, by points and/or bond label. */
export function devRelation(g:DevHost,a:string,b:string,points:number){
  const key=g.pairKey(a,b);
  const now=g.friends[key]??{points:0,day:g.day,talks:0};
  g.friends[key]={...now,points:Math.max(-100,Math.min(100,points))};
  return g.heartsBetween(a,b);
}
/** Force the resident's next request/present/scene to be ready now. */
export function devResidentScene(g:DevHost,id:string,kind:'pedido'|'presente'|'conversa'){
  g.actorCell(id);
  const model=g.modelOf(id)?.id??id;
  if(kind==='pedido'){
    const list=g.project.daily?.requests?.[model]??[];
    const q=list[0];
    if(!q)throw Error('Este morador não tem pedidos configurados.');
    const prize=q.reward;
    g.sim.setState(id,'r',[q.item,q.count,prize?0:q.money??0,
      prize?.item??'',prize?.count??0].join('|'));
    g.daily?.express(id,'❗');
  }else if(kind==='presente'){
    const lists=g.project.daily?.presents;
    const gift=(lists?.[model]??lists?.todos)?.[0];
    if(!gift)throw Error('Este morador não tem presente configurado.');
    g.sim.setState(id,'p',gift.item+'|'+gift.count);
    g.daily?.express(id,'🎁 Tenho uma coisa pra você!');
  }else{
    g.daily?.express(id,'💬');
  }
  return true;
}
/** Bring a resident to a free cell beside the camera focus (the player). */
export function devBring(g:DevHost,id:string){
  g.actorCell(id);
  const here=g.position;
  for(let r=1;r<=6;r++)for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){
    if(Math.max(Math.abs(dx),Math.abs(dy))!==r)continue;
    const at={x:here.x+dx,y:here.y+dy};
    if(g.canWalk(at)&&g.sim.place(id,at))return at;
  }
  throw Error('Sem lugar livre perto para trazer o morador.');
}
/** What the Diagnóstico tab reads: state, save size, run log tail. */
export function devState(g:DevHost){
  const save=g.save();
  return {day:g.day,hour:g.hour,mapId:g.mapId,
    residents:g.characters().length,weather:g.weather,
    cloudy:g.cloudy,heatwave:g.heatwave,tide:g.tide,
    fullMoon:g.fullMoon,meteors:g.meteorShower,
    overrides:g.devOverrides,frozenClock:g.devClockFrozen,
    money:{...(g.store?.money??{})},
    saveBytes:JSON.stringify(save).length,
    log:g.run.summary()};
}
