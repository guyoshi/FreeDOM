import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultUi,editUi,lookOf,messagesOf,speakerOf,stylesOf} from '../packages/core/ui.ts';
import {EventRunner} from '../packages/core/events.ts';
import {characterSchema} from '../packages/core/characters.ts';
const picture='data:image/png;base64,AAAA';
test('project look, built-in and own styles',()=>{
  let ui=defaultUi();
  assert.equal(lookOf(messagesOf(ui)).face,'left');assert.equal(lookOf(messagesOf(ui),'narrador').face,'none');assert.equal(lookOf(messagesOf(ui),'nada').style,'balloon');
  ui=editUi(ui,[{type:'messages.set',messages:{background:'#112233',styles:[{id:'grito',name:'Berro',fontSize:24},{id:'radio',name:'Rádio',italic:true}]}}]);
  assert.equal(lookOf(messagesOf(ui),'grito').fontSize,24);assert.equal(lookOf(messagesOf(ui),'radio').background,'#112233');
  assert.equal(stylesOf(messagesOf(ui)).length,5);
  ui=editUi(ui,[{type:'messages.set',messages:{background:undefined}}]);
  assert.equal(lookOf(messagesOf(ui)).background,undefined);
});
test('the speaker is found by id or name, with portrait, expression or sprite head',()=>{
  const scene={entities:[{id:'ana',name:'Ana',model:'m'},{id:'bia',name:'Bia',model:'s'},{id:'leo',name:'Leo'}]};
  const characters=[{id:'m',portrait:picture,expressions:[{id:'feliz',image:picture+'BB'}],voice:'blip' as const},
    {id:'s',sprite:{image:picture,width:96,height:192,frames:[{x:32,y:0,w:32,h:48}],animations:[{id:'idle-down',frames:[0]}]}}];
  const project={scene,characters};
  assert.equal(speakerOf(project,'ana','?').portrait,picture);assert.equal(speakerOf(project,undefined,'Ana','feliz').portrait,picture+'BB');
  assert.equal(speakerOf(project,'bia','Bia').sheet!.size,32);assert.equal(speakerOf(project,'leo','Leo').portrait,undefined);
  characterSchema.parse({id:'m',name:'M',speed:3,scale:1,portrait:picture,voice:'soft',nameColor:'#ffffff'});
});
test('a line carries its style and expression to the screen',async()=>{
  const seen:unknown[]=[];
  const port={showDialogue:async(...a:unknown[])=>{seen.push(a[4]);},focusCamera:async()=>{},resetCamera:async()=>{},wait:async()=>{}};
  await new EventRunner().run({id:'x',steps:[{action:'dialogue.show',speaker:'Ana',text:'oi',look:'grito',expression:'feliz'},{action:'dialogue.show',speaker:'Ana',text:'oi'}]},port as never,[]);
  assert.deepEqual(seen,[{look:'grito',expression:'feliz'},undefined]);
});
