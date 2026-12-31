import test from 'node:test';
import assert from 'node:assert/strict';
import {checkDialogueCatalog,dialogueKeys,compareTexts,renderDialogueReport} from '../packages/core/dialogue-catalog.ts';
import type {CatalogWorld} from '../packages/core/dialogue-catalog.ts';

// A tiny game: two residents, one loose line each, a common line and some routine phrases.
const world:CatalogWorld={
  project:{
    characters:[{id:'ana'},{id:'bob'}],
    economy:{items:[{id:'maca'}]},
    daily:{
      talks:[
        {id:'oi-ana',kind:'loose',who:'ana',ask:'Oi!',answers:[]},
        {id:'oi-bob',kind:'loose',who:'bob',ask:'Oi.',answers:[]},
        {id:'comum',kind:'loose',ask:'Alguém em casa?',answers:[]},
        {id:'pergunta',kind:'loose',who:'ana',ask:'Sobre {eu}?',answers:[{text:'Sim.',effect:'none',reply:['Boa.','Legal.']}]},
        {id:'pedido-ana',kind:'request',who:'ana',ask:'Me traz {item}?',answers:[]},
        {id:'ensina',kind:'teach',item:'maca',ask:'Olha a [icon=maca].',answers:[]}],
      routines:{ana:{wakeSays:['Bom dia!','Acordei!'],mood:{says:{content:'Que dia!'}}},bob:{wakeSays:['Oi.'],mood:{says:{}}}},
      presentSays:{ana:['Toma: {item}.'],bob:['Toma.']},
      scenes:{list:[{kind:'sit',signs:['👋','😊']}]},
    }},
  rules:{tools:{}},
  recipes:[{id:'chegada-ana',steps:[{action:'dialogue.show',speaker:'Ana',text:'Cheguei.'}]}],
};
const situation=(id:string,extra:Record<string,unknown>={})=>({id,what:id,trigger:'algo',requires:'all',min:1,unit:'tree',inGame:true,state:'implemented',source:{where:'talk',kind:'loose'},...extra});
const catalog=(situations:unknown[])=>({version:1,title:'Teste',situations});

test('a common line is a fallback and never counts as a resident line',()=>{
  const report=checkDialogueCatalog(world,catalog([situation('talk.loose')]));
  const row=report.rows[0];
  assert.equal(row.residents.ana,2);assert.equal(row.residents.bob,1);assert.equal(row.generic,1);
  // Someone with no line of their own is a gap, even with the common line standing by.
  const short=structuredClone(world);
  (short.project!.daily!.talks as unknown[]).splice(1,1); // bob's own line goes away
  const bobline=checkDialogueCatalog(short,catalog([situation('talk.loose')]));
  assert.deepEqual(bobline.rows[0].gaps,['bob']);
  assert.ok(bobline.problems.some(p=>p.kind==='gap'&&p.detail.startsWith('bob')));
  assert.ok(renderDialogueReport(bobline).includes('bob (0)'));
});

test('situations of a profile only demand lines from those residents',()=>{
  const report=checkDialogueCatalog(world,catalog([situation('checagem',{requires:'profile',who:['bob'],unit:'line',source:{where:'routine',slot:'wake'}})]));
  assert.deepEqual(report.rows[0].gaps,[]);
  assert.deepEqual(report.rows[0].applicable,['bob']);
});

test('the catalogue itself is checked: repeated ids, unknown residents, unknown faces, bad variables',()=>{
  const report=checkDialogueCatalog(world,catalog([
    situation('igual'),situation('igual'),
    situation('quem',{who:['zeca'],requires:'character'}),
    situation('sem-quem',{requires:'profile'}),
    situation('pergunta',{vars:['motivo'],source:{where:'talk',kind:'loose',answers:true}}),
  ]));
  const details=report.problems.map(p=>p.kind+':'+p.detail).join('\n');
  assert.match(details,/identificador de situação repetido/);
  assert.match(details,/morador desconhecido em "who": zeca/);
  assert.match(details,/situação de perfil sem "who"/);
  assert.match(details,/variável \{eu\} não permitida nesta situação/);
});

test('texts are measured: unknown variable, unknown item, too long; faces when a resident has them',()=>{
  const bad:CatalogWorld=structuredClone(world);
  bad.project!.characters=[{id:'ana',expressions:[{id:'neutral'}]},{id:'bob'}];
  (bad.project!.daily!.talks as any[])[4]={id:'pedido-ana',kind:'request',who:'ana',ask:'Me traz {item} e {coisa} de [icon=banana]?',answers:[]};
  const report=checkDialogueCatalog(bad,catalog([situation('pedido',{vars:['item'],maxChars:20,requires:'character',who:['ana'],source:{where:'talk',kind:'request'}})]));
  const text=report.problems.filter(p=>p.kind==='text').map(p=>p.detail).join('\n');
  assert.match(text,/variável desconhecida \{coisa\}/);
  assert.match(text,/item desconhecido em \[icon=banana\]/);
  assert.match(text,/letras \(máximo 20\)/);
  const faces=checkDialogueCatalog(bad,catalog([situation('cara',{expressions:['sorrateira'],source:{where:'scene'}})]));
  assert.ok(faces.problems.some(p=>p.detail.includes('expressão que nenhum morador tem: sorrateira')));
});

test('lines nobody catalogues, and recipes nobody opens, show up as problems',()=>{
  const report=checkDialogueCatalog(world,catalog([situation('talk.loose',{source:{where:'talk',kind:'loose',answers:false}})]));
  const orphan=report.problems.filter(p=>p.kind==='orphan').map(p=>p.where).join(',');
  assert.match(orphan,/daily\.talks pergunta/);
  assert.match(orphan,/daily\.talks pedido-ana/);
  assert.match(orphan,/daily\.routines wake/);
  assert.deepEqual(report.problems.filter(p=>p.kind==='wired').map(p=>p.where),['receita chegada-ana']);
});

test('the same sentence in two mouths is named; the player answer is the same for everybody',()=>{
  const twin:CatalogWorld=structuredClone(world);
  (twin.project!.daily!.talks as any[])[1]={id:'oi-bob',kind:'loose',who:'bob',ask:'Oi!',answers:[]};
  (twin.project!.daily!.talks as any[])[3]={id:'pergunta',kind:'loose',who:'ana',ask:'Sobre {eu}?',answers:[{text:'Sim.',effect:'none',reply:'Boa.'}]};
  (twin.project!.daily!.talks as any[]).push({id:'pergunta-bob',kind:'loose',who:'bob',ask:'Outra coisa?',answers:[{text:'Sim.',effect:'none',reply:'Outra.'}]});
  const report=checkDialogueCatalog(twin,catalog([situation('talk.loose')]));
  const repeated=report.problems.filter(p=>p.kind==='repeat').map(p=>p.detail);
  assert.equal(repeated.length,1,repeated.join('\n'));
  assert.match(repeated[0],/a mesma frase em ana, bob: "oi!"/);
});

test('a declared state the texts do not back up is named, and lines without a trigger too',()=>{
  const report=checkDialogueCatalog(world,catalog([
    situation('prometida',{inGame:false,state:'planned'}),
    situation('mentirosa',{min:3}),
  ]));
  const details=report.problems.map(p=>p.kind+':'+p.where+':'+p.detail).join('\n');
  assert.match(details,/state:prometida:declarado "planned", medido "partial"/);
  assert.match(details,/wired:prometida:\d+ (falas|árvores) cadastradas/);
  assert.match(details,/state:mentirosa:declarado "implemented", medido "partial"/);
});

test('the greeting is read from the recipe it points to, and keys keep every text',()=>{
  const withGreeting:CatalogWorld=structuredClone(world);
  (withGreeting.project as any).settings={start:{greeting:{ana:'chegada-ana'}}};
  const report=checkDialogueCatalog(withGreeting,catalog([situation('chegada',{unit:'line',source:{where:'greeting'}})]));
  assert.equal(report.rows[0].residents.ana,1);assert.deepEqual(report.rows[0].gaps,['bob']);
  const keys=dialogueKeys(withGreeting);
  assert.equal(keys['talk.oi-ana.ask'],'Oi!');
  assert.equal(keys['talk.pergunta.answer.1.reply.2'],'Legal.');
  assert.equal(keys['routine.ana.wake.2'],'Acordei!');
  assert.equal(keys['routine.ana.mood.content'],'Que dia!');
  assert.equal(keys['present.bob.1'],'Toma.');
  assert.equal(keys['greeting.ana.1'],'Cheguei.');
  const diff=compareTexts(keys,{'talk.oi-ana.ask':'Hi!','talk.pergunta.ask':'About {quem}?','talk.pergunta.answer.1.text':'Yes.'});
  assert.ok(diff.missing.includes('routine.ana.wake.1'));
  assert.deepEqual(diff.placeholders.map(p=>p.key),['talk.pergunta.ask']);
});
