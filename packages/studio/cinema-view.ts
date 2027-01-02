/** Editor de cutscene (Lote D, item D3): a linha do tempo — fala, câmera, espera e efeito — montada em
 *  tela sobre as mesmas funções puras da linha de comando (`core/cutscene.ts`). A cutscene é uma
 *  receita de evento: roda no jogo com o mesmo executor e é pulável. */
import {addCue,cueLabels,cueSchema,cueStep,effectCues,effectLabels,moveCue,newCutscene,removeCue,setSkippable,timelineOf} from '../core/cutscene.ts';
import type {Cue,TimelineRow} from '../core/cutscene.ts';
import type {DraftRecipe} from '../core/event-editor.ts';
import {history,entityIds} from './store.ts';
import {h,button,iconButton,select} from './dom.ts';
import {nextId} from './scene-view.ts';
import type {App} from './main.ts';

let current='';
const dec=(n:number)=>n.toFixed(2).replace(/\.?0+$/,'').replace('.',',');
const whole=(value:string,fallback:number)=>{const n=Number(value.replace(',','.'));return Number.isFinite(n)?Math.round(n):fallback;};
const loose=(value:string,fallback:number)=>{const n=Number(value.replace(',','.'));return Number.isFinite(n)?n:fallback;};

export function cinemaView(app:App):Node[]{
  const doc=history.current,entities=entityIds(doc.project);
  const list=doc.recipes.filter(r=>r.skippable===true||timelineOf(r).rows.length>0);
  if(!list.some(r=>r.id===current))current=list[0]?.id??'';
  const recipe=doc.recipes.find(r=>r.id===current);
  const edit=(change:(r:DraftRecipe)=>void)=>app.commit(d=>{const target=d.recipes.find(r=>r.id===current);if(target)change(target);});
  const side=h('div',{className:'panel side'},h('h3',{},'Cinema'),
    h('p',{className:'muted'},'Fala, câmera, espera e efeito, em ordem. O jogador pode pular.'),
    ...list.map(r=>{
      const b=h('button',{type:'button',className:'item',textContent:r.id,onclick:()=>{current=r.id;app.render();}});
      b.setAttribute('aria-pressed',String(r.id===current));return b;}),
    iconButton('new','Nova cutscene',()=>{
      const id=nextId('cena',doc.recipes.map(r=>r.id));
      if(app.commit(d=>{d.recipes.push(newCutscene(id));})){current=id;app.render();}
    },{},true));
  if(!recipe)return [side,h('div',{className:'panel wide'},h('p',{className:'muted'},'Nenhuma cutscene ainda. Crie a primeira em “Nova cutscene”.'))];
  const timeline=timelineOf(recipe);
  const put=(row:TimelineRow,cue:Cue)=>edit(r=>{r.steps[row.step]=cueStep(cueSchema.parse(cue));});
  const rowOf=(row:TimelineRow)=>{
    const cue=row.cue;
    const head=h('div',{className:'row'},h('strong',{},`${row.position+1}. ${cueLabels[cue.kind]}`),
      iconButton('up','Subir',()=>edit(r=>moveCue(r,row.position,row.position-1)),{disabled:row.position===0}),
      iconButton('down','Descer',()=>edit(r=>moveCue(r,row.position,row.position+1)),{disabled:row.position===timeline.rows.length-1}),
      iconButton('trash','Remover',()=>edit(r=>removeCue(r,row.position))));
    if(cue.kind==='fala')return h('div',{className:'step'},head,h('div',{className:'row'},
      h('label',{},'Quem fala',h('input',{value:cue.speaker,onchange:e=>{const speaker=(e.target as HTMLInputElement).value.trim();if(speaker)put(row,{...cue,speaker});}})),
      h('label',{},'Fala',h('input',{value:cue.text,onchange:e=>{const text=(e.target as HTMLInputElement).value.trim();if(text)put(row,{...cue,text});}}))));
    if(cue.kind==='camara')return h('div',{className:'step'},head,h('div',{className:'row'},
      h('label',{},'Em quem',select(entities.map(e=>[e,e] as const),cue.entityId,v=>put(row,{...cue,entityId:v}))),
      h('label',{},'Zoom',h('input',{type:'number',className:'short',min:'1',max:'3',step:'0.1',value:String(cue.zoom),onchange:e=>put(row,{...cue,zoom:Math.min(3,Math.max(1,loose((e.target as HTMLInputElement).value,cue.zoom)))})})),
      h('label',{},'Duração (ms)',h('input',{type:'number',className:'short',min:'0',step:'100',value:String(cue.durationMs),onchange:e=>put(row,{...cue,durationMs:whole((e.target as HTMLInputElement).value,cue.durationMs)})}))));
    if(cue.kind==='espera')return h('div',{className:'step'},head,h('label',{},'Segundos',
      h('input',{type:'number',className:'short',min:'0',step:'0.1',value:String(cue.durationMs/1000),onchange:e=>put(row,{...cue,durationMs:whole((e.target as HTMLInputElement).value,cue.durationMs/1000)*1000})})));
    const chroma=cue.effect==='flash'?'#ffffff':'#000000';
    return h('div',{className:'step'},head,h('div',{className:'row'},
      h('label',{},'Efeito',select(effectCues.map(e=>[e,effectLabels[e]] as const),cue.effect,v=>put(row,{...cue,effect:v as typeof cue['effect']}))),
      h('label',{},'Duração (ms)',h('input',{type:'number',className:'short',min:'0',step:'100',value:String(cue.durationMs),onchange:e=>put(row,{...cue,durationMs:whole((e.target as HTMLInputElement).value,cue.durationMs)})})),
      cue.effect==='shake'
        ?h('label',{},'Força',h('input',{type:'number',className:'short',min:'0',max:'0.08',step:'0.005',value:String(cue.intensity??0.01),onchange:e=>put(row,{...cue,intensity:Math.min(.08,Math.max(0,loose((e.target as HTMLInputElement).value,cue.intensity??0.01)))})}))
        :h('label',{},'Cor',h('input',{type:'color',value:cue.color??chroma,onchange:e=>put(row,{...cue,color:(e.target as HTMLInputElement).value})}))));
  };
  const first=entities[0]??'jogador';
  const add=(cue:unknown)=>edit(r=>{addCue(r,cue);});
  return [side,h('div',{className:'panel wide'},
    h('h2',{},recipe.id),
    h('p',{className:'muted'},`${timeline.rows.length} marca(s) · ≈ ${dec(timeline.seconds)} s${timeline.others?` · ${timeline.others} outro(s) passo(s) na receita`:''}`),
    h('label',{className:'row'},h('input',{type:'checkbox',checked:recipe.skippable===true,onchange:e=>edit(r=>setSkippable(r,(e.target as HTMLInputElement).checked))}),'O jogador pode pular (aparece “Pular”)'),
    ...timeline.rows.map(rowOf),
    h('div',{className:'row'},'Adicionar:',
      button('Fala',()=>add({kind:'fala',speaker:'Alguém',text:'Olá!'})),
      button('Câmera',()=>add({kind:'camara',entityId:first,zoom:1.5,durationMs:800})),
      button('Espera',()=>add({kind:'espera',durationMs:1000})),
      button('Efeito',()=>add({kind:'efeito',effect:'shake',durationMs:400,intensity:.01}))),
    h('p',{className:'muted'},'Para tocar no jogo, chame este evento pelo id (Chamar evento, na aba Eventos) ou ponha num gatilho de área; é pulável pelo botão “Pular”.'))];
}
