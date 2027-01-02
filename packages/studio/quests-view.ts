/** Editor de missões (Lote D, item D6): passos, objetivos e recompensa numa tela só, sobre as
 *  mesmas funções puras da linha de comando (`core/quest-screen.ts`). Os objetivos falam a língua dos
 *  marcos e passam pelo mesmo auditor; a recompensa é escrita como o criador lê. */
import {editQuests,questMarco,questProblems,questScreen} from '../core/quest-screen.ts';
import type {QuestCommand} from '../core/quest-screen.ts';
import {goalKindNames,goalKinds,newQuest,newStep} from '../core/quests.ts';
import type {Quest,QuestReward,QuestStep} from '../core/quests.ts';
import type {Goal} from '../core/milestones.ts';
import {history} from './store.ts';
import {h,select,iconButton} from './dom.ts';
import {nextId} from './scene-view.ts';
import type {App} from './main.ts';

let current='';
/** "madeira:5, pedra:2" → {madeira:5,pedra:2}; vazio → undefined. */
function readPairs(text:string):Record<string,number>|undefined{
  const out:Record<string,number>={};
  for(const part of text.split(',').map(x=>x.trim()).filter(Boolean)){
    const [key,count='1']=part.split(':');
    const name=(key??'').trim().toLowerCase().replace(/\s+/g,'-'),n=Math.max(1,Math.trunc(Number(count)||1));
    if(name)out[name]=n;
  }
  return Object.keys(out).length?out:undefined;
}
const pairsText=(map:Record<string,number>|undefined)=>Object.entries(map??{}).map(([k,v])=>`${k}:${v}`).join(', ');
const readList=(text:string)=>text.split(',').map(x=>x.trim()).filter(Boolean);

export function questsView(app:App):Node[]{
  const {project}=history.current,quests=project.quests??[];
  if(!quests.some(q=>q.id===current))current=quests[0]?.id??'';
  const quest=quests.find(q=>q.id===current);
  const run=(...commands:QuestCommand[])=>app.commit(d=>{d.project=editQuests(d.project,commands);});
  const marks=project.settings?.milestones?.list??[];
  const marcos=[['0','sempre'] as const,...marks.map((m,i)=>[String(i+1),`marco ${i+1} — «${m.name}»`] as const)];
  const side=h('div',{className:'panel side'},h('h3',{},'Missões'),
    h('p',{className:'muted'},'Passos com objetivos e uma recompensa. As ações de evento usam o id da missão e o id do passo.'),
    ...quests.map(q=>{
      const b=h('button',{type:'button',className:'item',textContent:`${q.name} (${q.steps.length})`,onclick:()=>{current=q.id;app.render();}});
      b.setAttribute('aria-pressed',String(q.id===current));return b;
    }),
    iconButton('new','Nova missão',()=>{
      const id=nextId('missao',quests.map(q=>q.id));
      if(app.commit(d=>{d.project=editQuests(d.project,[{type:'quest.put',quest:newQuest(id,'Missão nova')}]);})){current=id;app.render();}
    },{},true));
  if(!quest)return [side,h('div',{className:'panel wide'},h('p',{className:'muted'},'Nenhuma missão ainda. Crie a primeira em “Nova missão”.'))];
  const screen=questScreen(project).quests.find(q=>q.id===quest.id),problems=questProblems(project,quest);
  const field=(value:string,placeholder:string,aria:string,set:(v:string)=>void)=>h('input',{value,placeholder,ariaLabel:aria,
    onchange:e=>{const v=(e.target as HTMLInputElement).value.trim();if(v!==value)set(v);}});
  const count=(value:number,aria:string,set:(v:number)=>void)=>h('input',{type:'number',className:'short',min:'1',max:'999',value:String(value),ariaLabel:aria,
    onchange:e=>set(Math.max(1,Math.trunc(Number((e.target as HTMLInputElement).value)||1)))});
  return [side,h('div',{className:'panel wide'},
    h('h2',{},quest.name),
    h('p',{className:'muted'},`${quest.id} · ${quest.steps.length} passo(s) · recompensa: ${screen?.reward??'sem recompensa'}`),
    ...(problems.length?[h('div',{className:'card'},h('strong',{},'O que não fecha:'),...problems.map(p=>h('p',{className:'muted'},p)))]:[]),
    h('div',{className:'row'},
      h('label',{},'Nome',field(quest.name,'Nome da missão','Nome da missão',v=>{if(v)run({type:'quest.text',id:quest.id,name:v});})),
      h('label',{},'Resumo',field(quest.summary??'','Resumo','Resumo da missão',v=>run({type:'quest.text',id:quest.id,summary:v||null})))),
    h('div',{className:'row'},
      h('label',{},'Quem dá',select([['','—'] as const,...(project.characters??[]).map(c=>[c.id,c.name] as const)],quest.giver??'',v=>run({type:'quest.text',id:quest.id,giver:v||null}))),
      h('label',{},'Abre em',select(marcos,String(quest.from??0),v=>run({type:'quest.text',id:quest.id,from:v==='0'?null:Number(v)}))),
      quest.from!==undefined?h('small',{className:'muted'},questMarco(project,quest.from)):null),
    ...quest.steps.flatMap((step,index)=>stepRows(quest,step,index,run)),
    iconButton('new','Novo passo',()=>run({type:'step.put',quest:quest.id,step:newStep(nextId('passo',quest.steps.map(s=>s.id)),'Passo novo')}),{},true),
    ...rewardRows(quest,screen?.reward??'sem recompensa',run))];
}

/** Um passo: nome, ajuda e os objetivos dele (rótulo, medida, quantos, de, itens). */
function stepRows(quest:Quest,step:QuestStep,index:number,run:(...c:QuestCommand[])=>void):Node[]{
  const put=(patch:Partial<QuestStep>)=>run({type:'step.put',quest:quest.id,step:{...step,...patch}});
  const goalOf=(at:number,patch:Partial<Goal>)=>{
    const goal=structuredClone(step.goals[at]!),next={...goal,...patch};
    if(!next.of)delete next.of;
    if(!next.items?.length)delete next.items;
    run({type:'goal.put',quest:quest.id,step:step.id,at,goal:next});
  };
  const input=(value:string,placeholder:string,aria:string,set:(v:string)=>void)=>
    h('input',{className:'short',value,placeholder,ariaLabel:aria,onchange:e=>set((e.target as HTMLInputElement).value.trim())});
  return [
    h('div',{className:'step'},
      h('div',{className:'row'},h('strong',{},`Passo ${index+1}`),h('small',{},step.id),
        iconButton('up','Subir passo',()=>run({type:'step.move',quest:quest.id,step:step.id,by:-1}),{disabled:index===0}),
        iconButton('down','Descer passo',()=>run({type:'step.move',quest:quest.id,step:step.id,by:1}),{disabled:index===quest.steps.length-1}),
        iconButton('trash','Remover passo',()=>run({type:'step.remove',quest:quest.id,step:step.id}))),
      h('div',{className:'row'},
        h('label',{},'Nome do passo',h('input',{value:step.name,ariaLabel:'Nome do passo',onchange:e=>{const v=(e.target as HTMLInputElement).value.trim();if(v)put({name:v});}})),
        h('label',{},'Ajuda',h('input',{value:step.hint??'',placeholder:'uma linha de ajuda',ariaLabel:'Ajuda do passo',
          onchange:e=>{const v=(e.target as HTMLInputElement).value.trim();put(v?{hint:v}:{hint:undefined});}}))),
      ...step.goals.map((goal,at)=>h('div',{className:'row'},
        h('input',{value:goal.label,placeholder:'o que fazer',ariaLabel:'Objetivo '+(at+1),
          onchange:e=>{const v=(e.target as HTMLInputElement).value.trim();if(v)goalOf(at,{label:v});}}),
        select(goalKinds.map(k=>[k,goalKindNames[k]] as const),goal.kind,v=>goalOf(at,{kind:v as Goal['kind']})),
        h('input',{type:'number',className:'short',min:'1',max:'999',value:String(goal.count),ariaLabel:'Quantos',
          onchange:e=>goalOf(at,{count:Math.max(1,Math.trunc(Number((e.target as HTMLInputElement).value)||1))})}),
        input(goal.of??'','de (opcional)','De quem ou do quê',v=>goalOf(at,{of:v})),
        input((goal.items??[]).join(', '),'itens (a,b)','Itens do objetivo',v=>goalOf(at,{items:readList(v)})),
        iconButton('trash','Remover objetivo',()=>run({type:'goal.remove',quest:quest.id,step:step.id,at})))),
      iconButton('new','Novo objetivo',()=>run({type:'goal.put',quest:quest.id,step:step.id,goal:{label:'Construir',kind:'built',count:1}}),{},true))
  ];
}

/** A recompensa: itens, moedas e desbloqueios, cada um escrito como nome:quantos. */
function rewardRows(quest:Quest,today:string,run:(...c:QuestCommand[])=>void):Node[]{
  const now={items:pairsText(quest.reward?.items),money:pairsText(quest.reward?.money),unlocks:(quest.reward?.unlocks??[]).join(', ')};
  const setField=(field:'items'|'money'|'unlocks',value:string)=>{
    const next={...now,[field]:value},items=readPairs(next.items),money=readPairs(next.money),unlocks=readList(next.unlocks);
    const reward:QuestReward|null=items||money||unlocks.length
      ?{...(items?{items}:{}),...(money?{money}:{}),...(unlocks.length?{unlocks}:{})}:null;
    run({type:'reward.set',quest:quest.id,reward});
  };
  const box=(field:'items'|'money'|'unlocks',placeholder:string,aria:string)=>
    h('input',{value:now[field],placeholder,ariaLabel:aria,onchange:e=>setField(field,(e.target as HTMLInputElement).value.trim())});
  return [h('h3',{},'Recompensa'),
    h('p',{className:'muted'},`Hoje: ${today}. Itens e moedas vão como nome:quantos, separados por vírgula.`),
    h('div',{className:'row'},
      h('label',{},'Itens',box('items','madeira:5, pedra:2','Itens da recompensa')),
      h('label',{},'Moedas',box('money','coins:100','Moedas da recompensa')),
      h('label',{},'Desbloqueios',box('unlocks','offer:bolo, house:casa','Desbloqueios da recompensa')))];
}
