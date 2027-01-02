/** D6 — missões como tela visual: objetivos, passos e recompensa legíveis e editáveis num lugar só,
 *  com o mesmo validador (`validateProject`) no Studio e na linha de comando. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {editQuests,questMarco,questProblems,questScreen} from '../packages/core/quest-screen.ts';
import {goalText,newQuest,newStep,rewardText} from '../packages/core/quests.ts';
import {economySchema} from '../packages/core/storage.ts';
import {validateWorkspace} from '../packages/core/authoring.ts';
import {projectSettings} from '../packages/core/model.ts';
import {newGame} from './fixtures/island-game.ts';
import {run} from '../tools/quests.ts';

/** Projeto pequeno com economia, uma personagem e dois marcos, para pendurar missões. */
function workspace(){
  const w=newGame('farm','Missões',20,14);
  w.project.economy=economySchema.parse({
    currencies:[{id:'coins',name:'Moedas',icon:'M',initial:0}],
    items:[{id:'madeira',name:'Madeira',icon:'m',category:'material'},{id:'pedra',name:'Pedra',icon:'p',category:'material'}],
    inventory:{slots:20},warehouse:{slots:60}
  });
  w.project.characters=[{id:'ana',name:'Ana',speed:5,scale:1}];
  w.project.settings={...projectSettings(w.project),milestones:{list:[{name:'Primeiro vizinho'},{name:'Mãos à obra'}]}};
  return validateWorkspace(w);
}
/** A colheita: dois passos, objetivos variados e uma recompensa. */
function withQuest(){
  return editQuests(workspace().project,[
    {type:'quest.put',quest:{id:'colheita',name:'A colheita',summary:'A Ana precisa de ajuda na horta',steps:[newStep('inicio','Falar com a Ana')]}},
    {type:'quest.text',id:'colheita',giver:'ana',from:2},
    {type:'goal.put',quest:'colheita',step:'inicio',at:0,goal:{label:'Colher morangos',kind:'tally',count:5,of:'harvest'}},
    {type:'step.put',quest:'colheita',step:newStep('entrega','Levar a colheita')},
    {type:'goal.put',quest:'colheita',step:'entrega',at:0,goal:{label:'Guardar madeira',kind:'stock',count:10,items:['madeira']}},
    {type:'reward.set',quest:'colheita',reward:{items:{madeira:5},money:{coins:100},unlocks:['offer:bolo']}}
  ]);
}

test('a missão numa tela: passos, objetivos escritos, recompensa e marco em palavras',()=>{
  const project=withQuest(),screen=questScreen(project),quest=screen.quests[0]!;
  assert.equal(quest.id,'colheita');assert.equal(quest.name,'A colheita');
  assert.equal(quest.summary,'A Ana precisa de ajuda na horta');
  assert.equal(quest.giver,'ana');
  assert.equal(quest.from,2);
  assert.equal(quest.marco,'marco 2 — «Mãos à obra»','o marco aparece pelo nome');
  assert.deepEqual(quest.steps.map(s=>`${s.id}:${s.name}`),['inicio:Falar com a Ana','entrega:Levar a colheita']);
  assert.deepEqual(quest.steps[0]!.goals,['Colher morangos — 5 contador do jogo (harvest)']);
  assert.deepEqual(quest.steps[1]!.goals,['Guardar madeira — 10 itens guardados [madeira]']);
  assert.equal(quest.reward,'5 × madeira, 100 coins, desbloqueia offer:bolo');
  assert.deepEqual(quest.problems,[],'a missão do exemplo fecha');
  assert.deepEqual(screen.problems,[]);
  // As peças soltas que a tela e a linha de comando usam.
  assert.equal(goalText({label:'Ter casas',kind:'houses',count:2,of:'2'}),'Ter casas — 2 casas (2)');
  assert.equal(rewardText(undefined),'sem recompensa');
  assert.equal(questMarco(project,undefined),'sempre');
  assert.equal(questMarco(project,9),'marco 9');
});

test('editar missão, passo, objetivo e recompensa: tudo ou nada, pelo mesmo validador',()=>{
  const project=withQuest(),before=JSON.stringify(project);
  const next=editQuests(project,[
    {type:'quest.text',id:'colheita',name:'A grande colheita',summary:null,from:null},
    {type:'step.move',quest:'colheita',step:'entrega',by:-1},
    {type:'step.put',quest:'colheita',step:{id:'festa',name:'Festa na vila',hint:'Leve a Ana com você',goals:[{label:'Ter moradores',kind:'residents',count:3}]}},
    {type:'goal.put',quest:'colheita',step:'inicio',goal:{label:'Falar com a Ana',kind:'tally',count:1,of:'conversas'}},
    {type:'goal.remove',quest:'colheita',step:'inicio',at:0},
    {type:'reward.set',quest:'colheita',reward:{items:{pedra:2}}}
  ]);
  const quest=questScreen(next).quests[0]!;
  assert.equal(quest.name,'A grande colheita');
  assert.equal(quest.summary,undefined,'summary null tira o resumo');
  assert.equal(quest.from,undefined,'from null volta a “sempre”');
  assert.equal(quest.marco,'sempre');
  assert.deepEqual(quest.steps.map(s=>s.id),['entrega','inicio','festa'],'o passo subiu e o novo entrou no fim');
  assert.deepEqual(quest.steps[1]!.goals,['Falar com a Ana — 1 contador do jogo (conversas)'],'o primeiro objetivo saiu e o novo ficou');
  assert.equal(quest.steps[2]!.hint,'Leve a Ana com você');
  assert.equal(quest.reward,'2 × pedra');
  assert.equal(JSON.stringify(project),before,'o projeto original fica intacto');
  // O que não fecha: nada muda e a mensagem diz o porquê.
  assert.throws(()=>editQuests(project,[{type:'quest.text',id:'nao-existe',name:'X'}]),/Missão inexistente: nao-existe/);
  assert.throws(()=>editQuests(project,[{type:'step.remove',quest:'colheita',step:'nao-existe'}]),/Passo inexistente: nao-existe/);
  assert.throws(()=>editQuests(project,[{type:'goal.remove',quest:'colheita',step:'inicio',at:0}]),/O passo precisa de pelo menos um objetivo/);
  assert.throws(()=>editQuests(project,[{type:'step.remove',quest:'colheita',step:'entrega'},{type:'step.remove',quest:'colheita',step:'inicio'}]),/pelo menos um passo/);
  // Dois passos com o mesmo id não passam no validador do projeto.
  const dup=newQuest('outra','Outra');
  dup.steps.push({...dup.steps[0]!});
  assert.throws(()=>editQuests(project,[{type:'quest.put',quest:dup}]),/Passo repetido na missão outra/);
});

test('o que não fecha numa missão: objetivos pelo auditor dos marcos, recompensa e personagem',()=>{
  const project=withQuest();
  const bad=editQuests(project,[
    {type:'quest.text',id:'colheita',giver:'ze',from:9},
    {type:'goal.put',quest:'colheita',step:'inicio',at:0,goal:{label:'Contar abóboras',kind:'tally',count:3,of:'aboboras'}},
    {type:'goal.put',quest:'colheita',step:'inicio',goal:{label:'Céus',kind:'weather',count:5}},
    {type:'reward.set',quest:'colheita',reward:{items:{fantasma:2},money:{dolares:10}}}
  ]);
  const problems=questProblems(bad,bad.quests![0]!);
  assert.ok(problems.some(p=>p.includes('A colheita » Falar com a Ana')&&p.includes('nenhum sistema alimenta esse contador')),
    'o objetivo de contador que ninguém alimenta é acusado pelo auditor dos marcos: '+problems.join(' | '));
  assert.ok(problems.some(p=>p.includes('só existem 4 céus')),'cinco céus não existem');
  assert.ok(problems.some(p=>p.includes('dá um item que não existe: fantasma')));
  assert.ok(problems.some(p=>p.includes('dá uma moeda que não existe: dolares')));
  assert.ok(problems.some(p=>p.includes('personagem que não existe: ze')));
  assert.ok(problems.some(p=>p.includes('abre no marco 9, mas a Jornada tem 2 marco(s)')));
  // O validador do projeto aceita (o defeito é de conteúdo, não de forma): é a tela que avisa.
  assert.ok(questScreen(bad).problems.length>0);
});

test('CLI: monta a missão em comando, mostra, confere, e só grava com --apply',()=>{
  const dir=mkdtempSync(join(tmpdir(),'freedom-quests-')),file=join(dir,'missoes.freedom.json');
  writeFileSync(file,JSON.stringify(workspace(),null,2),'utf8');
  assert.equal(run(['list',file,'--json']).exit,0);
  assert.match(run(['list',file]).text,/Nenhuma missão ainda/);
  // Monta do zero: missão, passo, dois objetivos, recompensa e marco.
  assert.match(run(['new',file,'colheita','A colheita']).text,/^ENSAIO \(nada gravado\) — missão nova: colheita/);
  assert.equal(JSON.parse(readFileSync(file,'utf8')).project.quests,undefined,'o ensaio não gravou');
  run(['new',file,'colheita','A colheita','--apply']);
  run(['goal',file,'colheita','inicio','Colher morangos','tally','5','--of','harvest','--apply']);
  run(['step',file,'colheita','entrega','Levar a colheita','--apply']);
  run(['goal',file,'colheita','entrega','Guardar madeira','stock','10','--items','madeira','--apply']);
  assert.match(run(['reward',file,'colheita','--items','madeira:5','--money','coins:100','--apply']).text,/recompensa 5 × madeira, 100 coins/);
  assert.match(run(['from',file,'colheita','2','--apply']).text,/abre em marco 2 — «Mãos à obra»/);
  run(['giver',file,'colheita','ana','--apply']);
  // A leitura mostra tudo o que foi montado.
  const show=run(['show',file,'colheita']);
  assert.equal(show.exit,0);
  assert.match(show.text,/A colheita \(colheita\) — 2 passo\(s\).*recompensa: 5 × madeira, 100 coins.*abre em marco 2 — «Mãos à obra».*dada por ana/);
  assert.match(show.text,/1\. Falar com a Ana|1\. Primeiro passo/);
  assert.match(show.text,/• Colher morangos — 5 contador do jogo \(harvest\)/);
  assert.match(show.text,/• Guardar madeira — 10 itens guardados \[madeira\]/);
  assert.equal(run(['check',file]).exit,0);
  assert.match(run(['check',file]).text,/1 missão\(ões\) conferida\(s\): colheita — tudo fecha/);
  // Um objetivo impossível vira problema no check (sai 1).
  run(['goal',file,'colheita','inicio','Contar abóboras','tally','3','--of','aboboras','--apply']);
  const bad=run(['check',file]);
  assert.equal(bad.exit,1);
  assert.match(bad.text,/nenhum sistema alimenta esse contador/);
  run(['drop',file,'colheita','inicio','3','--apply']);
  assert.equal(run(['check',file]).exit,0);
  // Uso errado (2) e alvo que não existe (3).
  assert.equal(run([]).exit,2);
  assert.equal(run(['goal',file,'colheita','inicio','X','medida-ruim','1']).exit,2);
  assert.equal(run(['reward',file,'colheita']).exit,2);
  assert.equal(run(['show',file,'nao-existe']).exit,3);
  assert.equal(run(['new',file,'colheita','Outra','--apply']).exit,3);
  assert.equal(run(['show',join(dir,'nao-existe.freedom.json'),'x']).exit,3);
});

