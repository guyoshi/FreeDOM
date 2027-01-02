/** Inspeção legível do jogo (Lote E, item E3): monta, do estado que a simulação sem tela já devolve,
 *  uma vista curta e nomeada — quem está no mapa e o que carrega, o que faz, o armazém, as moedas, as
 *  obras com o que falta, a colheita, os animais e o marco do momento. Onde há nome no projeto, usa
 *  o nome que o jogador vê; onde não há, mostra o id, sem inventar. Só lê: nada aqui muda o jogo. */
import type {Game} from './game.ts';
import type {Project} from './model.ts';

type Counts=Record<string,number>;
export type InspectCount={item:string;name:string;count:number};
export type InspectPerson={id:string;name:string;activity:string;
  food:number|null;energy:number|null;mood:number|null;
  hungry:boolean;starving:boolean;tired:boolean;nowhereToRest:boolean;
  bag:InspectCount[];tasks:string[]};
export type InspectSite={name:string;progress:number;done:boolean;hoursLeft:number;needBuilders:number;
  missing:InspectCount[]};
export type InspectView={
  when:{day:number;hour:number;weather:string|null;season:string|null};
  people:InspectPerson[];
  store:{measured:boolean;coins:{id:string;name:string;amount:number}[];warehouse:InspectCount[];
    bag:InspectCount[];slots:number|null;note?:string};
  sites:InspectSite[];
  crops:InspectCount[];
  animals:{species:string;count:number}[];
  milestones:{reached:number;total:number;next:{name:string;goals:string[]}|null}|null;
  totals:{people:number;tasks:number;sites:number;crops:number;animals:number}};

const named=(id:string,names:Record<string,string>)=>names[id]??id;
const counts=(bag:Counts|undefined,names:Record<string,string>):InspectCount[]=>
  Object.entries(bag??{}).filter(([,n])=>n>0).map(([item,count])=>({item,name:named(item,names),count}))
    .sort((a,b)=>b.count-a.count||a.item.localeCompare(b.item));

/** A vista legível do estado. `project` é opcional: com ele saem os nomes dos itens e das moedas. */
export function inspectView(state:ReturnType<Game['inspectState']>,project?:Project):InspectView{
  const names:Record<string,string>={};
  for(const item of project?.economy?.items??[])names[item.id]=item.name;
  const currencyName:Record<string,string>={};
  for(const c of project?.economy?.currencies??[])currencyName[c.id]=c.name;
  const store=state.economy.store;
  const people:InspectPerson[]=state.residents.map(r=>({
    id:r.id,name:r.name,activity:r.activity,
    food:r.needs?.food??null,energy:r.needs?.energy??null,mood:r.needs?.mood??null,
    hungry:!!r.needs?.hungry,starving:!!r.needs?.starving,tired:!!r.needs?.tired,
    nowhereToRest:!!r.needs?.nowhereToRest,
    bag:counts(r.inventory as Counts,names),
    tasks:(r.tasks??[]).map(t=>`${t.action}${t.item?` ${named(t.item,names)}`:''}`+
      `${t.total>1?` ${t.seq??0}/${t.total}`:''}`)}));
  const sites:InspectSite[]=state.construction.map(b=>({name:b.name,progress:b.progress,done:b.done,
    hoursLeft:b.hoursLeft,needBuilders:b.needBuilders,
    missing:counts(b.missing as Counts,names)}));
  const cropCount=new Map<string,number>();
  for(const c of state.crops)cropCount.set(c.item,(cropCount.get(c.item)??0)+1);
  const animalCount=new Map<string,number>();
  for(const a of state.animals)animalCount.set(a.species,(animalCount.get(a.species)??0)+1);
  const view=state.progression.milestones;
  const next=view&&!view.open?view.list[view.reached]:undefined;
  return {
    when:{day:state.climate.day,hour:state.climate.hour,weather:state.climate.weather??null,
      season:state.climate.season??null},
    people,
    store:{measured:!!store,
      coins:store?Object.entries(store.money).map(([id,amount])=>({id,name:currencyName[id]??id,amount}))
        .sort((a,b)=>b.amount-a.amount):[],
      warehouse:counts(store?.warehouse as Counts,names),
      bag:counts(store?.inventory as Counts,names),
      slots:state.inventory.slots??null,
      ...(store?{}:{note:'este projeto não tem economia: sem armazém nem moedas'})},
    sites,
    crops:[...cropCount].map(([item,count])=>({item,name:named(item,names),count}))
      .sort((a,b)=>b.count-a.count||a.item.localeCompare(b.item)),
    animals:[...animalCount].map(([species,count])=>({species,count}))
      .sort((a,b)=>b.count-a.count||a.species.localeCompare(b.species)),
    milestones:view?{reached:view.reached,total:view.list.length,
      next:next&&next.name&&next.name!=='???'?{name:next.name,
        goals:(next.goals??[]).map(g=>`${g.label} ${g.have}/${g.count}`)}:null}:null,
    totals:{people:state.residents.length,
      tasks:Object.values(state.tasks).reduce((n,list)=>n+list.length,0),
      sites:sites.length,crops:state.crops.length,animals:state.animals.length}};
}

const num=(n:number)=>String(Math.round(n*100)/100).replace('.',',');
const listOf=(items:InspectCount[])=>items.length?items.map(i=>`${i.name} ${i.count}`).join(', '):'—';
const needsOf=(p:InspectPerson)=>{
  const flags=[p.starving?'passando fome':p.hungry?'com fome':'',
    p.tired?'cansado':'',p.nowhereToRest?'sem onde dormir':''].filter(Boolean);
  const numbers=[p.food!==null?`fome ${num(p.food)}`:'',p.energy!==null?`energia ${num(p.energy)}`:'',
    p.mood!==null?`humor ${num(p.mood)}`:''].filter(Boolean);
  return [...numbers,...flags].join(' · ');
};

/** A vista em texto, para ler no terminal ou no relatório do agente. */
export function inspectText(view:InspectView):string{
  const out:string[]=[];
  out.push(`Dia ${view.when.day}, hora ${num(view.when.hour)}`+
    `${view.when.weather?` · clima ${view.when.weather}`:''}${view.when.season?` · estação ${view.when.season}`:''}`);
  out.push(`Gente (${view.totals.people}):`);
  for(const p of view.people){
    const bits=[p.activity,needsOf(p)].filter(Boolean).join(' · ');
    out.push(`  ${p.name} (${p.id}) — ${bits||'sem atividade'}`);
    out.push(`    mochila: ${listOf(p.bag)}${p.tasks.length?` · faz: ${p.tasks.join('; ')}`:''}`);
  }
  if(!view.people.length)out.push('  ninguém no mapa');
  if(!view.store.measured)out.push(`Economia: ${view.store.note??'sem economia'}`);
  else{
    out.push(`Carteira da vila: ${view.store.coins.length?view.store.coins.map(c=>`${c.name} ${c.amount}`).join(' · '):'—'}`);
    out.push(`Armazém (${view.store.warehouse.length} tipo(s)): ${listOf(view.store.warehouse)}`);
    out.push(`Mochila da vila${view.store.slots!==null?` (${view.store.slots} espaço(s))`:''}: ${listOf(view.store.bag)}`);
  }
  out.push(`Obras (${view.sites.length}):`);
  for(const s of view.sites)
    out.push(`  ${s.name} — ${s.done?'pronta':`${Math.round(s.progress*100)}%`}`+
      `${s.done?'':` · faltam ${num(s.hoursLeft)} h${s.needBuilders?` · faltam ${s.needBuilders} construtor(es)`:''}`}`+
      `${s.missing.length?` · falta: ${listOf(s.missing)}`:''}`);
  if(!view.sites.length)out.push('  nenhuma obra');
  out.push(`Colheita (${view.totals.crops}): ${listOf(view.crops)}`);
  out.push(`Animais (${view.totals.animals}): ${view.animals.length?view.animals.map(a=>`${a.species} ${a.count}`).join(', '):'—'}`);
  if(view.milestones)
    out.push(`Marcos: ${view.milestones.reached}/${view.milestones.total} alcançados`+
      `${view.milestones.next?` · próximo: ${view.milestones.next.name} (${view.milestones.next.goals.join(', ')||'sem metas'})`:''}`);
  return out.join('\n');
}
