import test from 'node:test';
import assert from 'node:assert/strict';
import {EventRunner,validateRecipe} from '../packages/core/events.ts';
import type {EventPort} from '../packages/core/events.ts';
import {newStep} from '../packages/core/event-editor.ts';
import {editUi,defaultUi,messagesOf} from '../packages/core/ui.ts';
const port=(log:unknown[],answer:boolean):EventPort=>({
  showDialogue:async(...a)=>{log.push(['say',a[0],a[3]]);},focusCamera:async()=>{},resetCamera:async()=>{},wait:async()=>{},
  showPopup:async t=>{log.push(['popup',t]);},confirmPopup:async()=>answer,showToast:(t,s)=>{log.push(['toast',t,s]);}
});
test('popups, confirmations and alerts run and branch on the answer',async()=>{
  const library=[{id:'sim',steps:[{action:'toast.show',text:'Bom sono',style:'success'}]}];
  const root={id:'cama',steps:[{action:'popup.confirm',title:'Dormir?',text:'Fim do dia',confirmLabel:'Sim',cancelLabel:'Não',storeAs:'dormir'},{action:'event.if',key:'dormir',equals:true,then:'sim'}]};
  for(const answer of [true,false]){
    const log:unknown[]=[];await new EventRunner().run(root,port(log,answer),[],library);
    assert.deepEqual(log,answer?[['toast','Bom sono','success']]:[]);
  }
});
test('a balloon can name its speaker and the editor creates valid new steps',async()=>{
  const log:unknown[]=[];
  await new EventRunner().run({id:'a',steps:[{action:'dialogue.show',speaker:'Tavares',text:'Oi',entityId:'lina'}]},port(log,true),['lina']);
  assert.deepEqual(log,[['say','Tavares','lina']]);
  for(const id of ['popup.show','popup.confirm','toast.show'])validateRecipe({id:'x',steps:[newStep(id,{entityIds:[],recipeIds:[]})]});
});
test('message settings have defaults and are edited by command',()=>{
  const ui=defaultUi();assert.equal(messagesOf(ui).style,'balloon');
  assert.equal(editUi(ui,[{type:'messages.set',messages:{speed:0}}]).messages!.speed,0);
  assert.throws(()=>editUi(ui,[{type:'messages.set',messages:{speed:-1}}]));
});
import {parseMarkup,revealDelays} from '../packages/core/markup.ts';
import {actionCatalogue,actionCategories} from '../packages/core/events.ts';
test('text tags make pages, pauses and effects; unknown tags stay written',()=>{
  const [a,b]=parseMarkup('Oi[wait=1] [highlight]Tavares[/highlight][page]Fim [x]');
  assert.equal(a.chars.map(c=>c.c).join(''),'Oi Tavares');assert.equal(a.waits[2],1);assert.equal(a.chars[3].fx,'highlight');
  assert.equal(b.chars.map(c=>c.c).join(''),'Fim [x]');
  const times=revealDelays(a,10);assert.ok(times[2]-times[1]>1);assert.deepEqual(revealDelays(b,0),b.chars.map(()=>0));
});
test('variables fill texts and every action belongs to a known group',async()=>{
  const log:string[]=[];
  await new EventRunner().run({id:'a',steps:[{action:'state.set',key:'ouro',value:5},{action:'toast.show',text:'Ouro: {ouro} {nada}',style:'info'}]},{...port([],true),showToast:t=>{log.push(t);}});
  assert.deepEqual(log,['Ouro: 5 {nada}']);
  for(const a of actionCatalogue())assert.ok(actionCategories.includes(a.category)&&a.category!=='Outros',a.id);
});
import {iconOf} from '../packages/core/ui.ts';
test('[icon=id] takes the place of one letter and finds the item picture',()=>{
  const [page]=parseMarkup('Pegue o [icon=vara-de-pesca]![wait=x]');
  assert.deepEqual(page.chars[8],{c:'\ufffc',icon:'vara-de-pesca'});assert.equal(page.chars.length,9+1+8);
  assert.equal(parseMarkup('[highlight][icon=maca][/highlight]')[0].chars[0].fx,'highlight');
  assert.equal(parseMarkup('[icon]')[0].chars.length,6);
  assert.equal(revealDelays(page,10).length,page.chars.length);
  const project={economy:{items:[{id:'maca',name:'Maçã',icon:'🍎',image:'data:image/png;base64,AA'},{id:'vara',name:'Vara',icon:'🎣'}]}};
  assert.equal(iconOf(project,'maca')?.image,'data:image/png;base64,AA');assert.deepEqual(iconOf(project,'vara'),{name:'Vara',icon:'🎣',image:undefined});
  assert.equal(iconOf(project,'nada'),undefined);assert.equal(iconOf({},'maca'),undefined);
});
