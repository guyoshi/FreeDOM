/** D7 — localização: os textos do projeto (falas e interface) fora do código, numa tabela por idioma
 *  com queda para pt-BR, lidos e editados no painel do Studio e na linha de comando, pelo mesmo
 *  validador (`validateProject`). */
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {localize,textCatalog,textTranslator} from '../packages/core/localization.ts';
import {activeLanguage,editLocalization,localizationScreen} from '../packages/core/localization-screen.ts';
import {economySchema} from '../packages/core/storage.ts';
import {validateWorkspace} from '../packages/core/authoring.ts';
import {projectSettings} from '../packages/core/model.ts';
import {newGame} from './fixtures/island-game.ts';
import {run} from '../tools/lang.ts';

const RECIPES=[{id:'ola',steps:[{action:'dialogue.show',speaker:'Ana',text:'Bom dia, ilha!'},{action:'wait',durationMs:100},{action:'dialogue.show',speaker:'Ana',text:'Vamos colher?'}]}];

/** Projeto pequeno com uma fala, um item, uma missão, um marco, uma tela e uma personagem. */
function workspace(){
  const w=newGame('farm','Idiomas',20,14);
  w.project.economy=economySchema.parse({
    currencies:[{id:'coins',name:'Moedas',icon:'M',initial:0}],
    items:[{id:'madeira',name:'Madeira',icon:'m',category:'material',description:'Serve para construir.'}],
    inventory:{slots:20},warehouse:{slots:60}
  });
  w.project.characters=[{id:'ana',name:'Ana',speed:5,scale:1}];
  w.project.settings={...projectSettings(w.project),language:'en-GB',milestones:{list:[{name:'Primeiro vizinho'}]}};
  w.project.quests=[{id:'colheita',name:'A colheita',summary:'Ajuda na horta',steps:[{id:'inicio',name:'Falar com a Ana',goals:[{label:'Colher morangos',kind:'tally',count:5,of:'harvest'}]}]}];
  w.project.ui={theme:{panel:'#2a2450',border:'#5b51a0',text:'#f4f1ff',accent:'#ffc94d',button:'#3d3672',radius:14,borderWidth:3,font:'system'},screens:[
    {id:'pause',name:'Pausa',kind:'menu',groups:[{id:'main',anchor:'center',direction:'column',panel:true,animation:{name:'pop',durationMs:260,delayMs:0},
      widgets:[{id:'title',type:'text',text:'Pausa'},{id:'resume',type:'button',label:'Continuar',action:{kind:'resume'}}]}]}
  ]};
  const ws=validateWorkspace({...w,recipes:RECIPES});
  return ws;
}

test('o catálogo dá uma chave a cada texto do projeto: falas, itens, missões, marcos, telas e nomes',()=>{
  const ws=workspace(),entries=textCatalog(ws.project,ws.recipes);
  const key=(k:string)=>entries.find(e=>e.key===k);
  assert.deepEqual(key('fala:ola:1'),{key:'fala:ola:1',where:'fala',label:'Fala 1 de ola',text:'Bom dia, ilha!'});
  assert.equal(key('fala:ola:2')!.text,'Vamos colher?','a segunda fala tem chave própria');
  assert.equal(key('item:madeira:name')!.text,'Madeira');
  assert.equal(key('item:madeira:description')!.text,'Serve para construir.');
  assert.equal(key('missao:colheita:name')!.text,'A colheita');
  assert.equal(key('missao:colheita:passo:inicio:objetivo:1')!.text,'Colher morangos');
  assert.equal(key('marco:1:name')!.text,'Primeiro vizinho');
  assert.equal(key('tela:pause:title:text')!.text,'Pausa');
  assert.equal(key('tela:pause:resume:label')!.text,'Continuar');
  assert.equal(key('personagem:ana:name')!.text,'Ana');
  assert.equal(new Set(entries.map(e=>e.key)).size,entries.length,'nenhuma chave repetida');
});

test('a queda é para pt-BR: sem tradução o jogo mostra o texto original',()=>{
  const loc={fallback:'pt-BR',translations:{'en-GB':{'item:madeira:name':'Wood'},'pt-BR':{'item:madeira:name':'Madeira (base)'}}};
  assert.equal(localize(loc,'en-GB','item:madeira:name','Madeira'),'Wood');
  assert.equal(localize(loc,'en-GB','marco:1:name','Primeiro vizinho'),'Primeiro vizinho','sem tradução, o original');
  assert.equal(localize(loc,'pt-BR','item:madeira:name','Madeira'),'Madeira (base)','o idioma de queda também pode ter tabela');
  assert.equal(localize(loc,'fr-FR','item:madeira:name','Madeira'),'Madeira (base)','idioma sem tabela cai na queda (pt-BR)');
  assert.equal(localize({fallback:'pt-BR',translations:{'en-GB':{}}},'fr-FR','item:madeira:name','Madeira'),'Madeira','sem tabela de queda, o texto original');
  assert.equal(localize(undefined,'en-GB','x','texto'),'texto');
  // O motor traduz por texto de origem: acha a chave pela frase e devolve a tradução.
  const entries=textCatalog(workspace().project,RECIPES);
  const tr=textTranslator(loc,'en-GB',entries);
  assert.equal(tr('Madeira'),'Wood');
  assert.equal(tr('Bom dia, ilha!'),'Bom dia, ilha!','sem tradução da fala, fica a fala em português');
  assert.equal(textTranslator(loc,'pt-BR',entries)('Madeira'),'Madeira (base)');
  assert.equal(textTranslator(undefined,'en-GB',entries)('Madeira'),'Madeira');
});

test('traduzir é tudo ou nada, e o que falta aparece dito',()=>{
  const ws=workspace(),before=JSON.stringify(ws.project);
  const next=editLocalization(ws.project,[
    {type:'text.set',language:'en-GB',key:'tela:pause:title:text',text:'Paused'},
    {type:'text.set',language:'en-GB',key:'tela:pause:resume:label',text:'Continue'},
    {type:'text.set',language:'en-GB',key:'fala:ola:1',text:'Good morning, island!'},
    {type:'text.set',language:'en-GB',key:'item:madeira:name',text:'Wood'},
    {type:'text.set',language:'en-GB',key:'item:madeira:name',text:'Timber'}
  ]);
  assert.equal(JSON.stringify(ws.project),before,'o projeto original fica intacto');
  assert.equal(next.localization!.fallback,'pt-BR');
  assert.deepEqual(next.localization!.translations['en-GB']!['tela:pause:title:text'],'Paused');
  assert.equal(next.localization!.translations['en-GB']!['item:madeira:name'],'Timber','a última escrita vence');
  const screen=localizationScreen(next,'en-GB',ws.recipes);
  assert.equal(screen.language,'en-GB');
  assert.equal(activeLanguage(next),'en-GB','o idioma escolhido no projeto é o que vale');
  const row=(k:string)=>screen.keys.find(x=>x.key===k)!;
  assert.equal(row('tela:pause:title:text').translation,'Paused');
  assert.equal(row('tela:pause:title:text').done,true);
  assert.equal(row('marco:1:name').done,false,'sem tradução');
  assert.equal(row('marco:1:name').translation,undefined);
  assert.ok(screen.problems.some(p=>p.includes('texto(s) sem tradução em en-GB')),'o que falta é dito: '+screen.problems.join(' | '));
  assert.equal(localizationScreen(next,'pt-BR',ws.recipes).keys.every(k=>k.done),true,'em português tudo está pronto');
  // Sem tradução alguma em pt-BR, o "check" fica limpo.
  const only=editLocalization(next,[{type:'text.remove',language:'en-GB',key:'marco:1:name'}]);
  assert.ok(localizationScreen(only,'en-GB',ws.recipes).problems.some(p=>p.includes('sem tradução')));
  // Chave que não existe no projeto: o painel avisa.
  const stray=editLocalization(next,[{type:'text.set',language:'en-GB',key:'coisa:que:nao:existe',text:'x'}]);
  assert.ok(localizationScreen(stray,'en-GB',ws.recipes).problems.some(p=>p.includes('chave que não existe no projeto: coisa:que:nao:existe')));
  // Traduzir no idioma de queda não faz sentido; texto vazio não passa.
  assert.throws(()=>editLocalization(next,[{type:'text.set',language:'pt-BR',key:'tela:pause:title:text',text:'Pausa'}]),/é o de queda: o texto original mora no projeto/);
  assert.throws(()=>editLocalization(next,[{type:'text.set',language:'en-GB',key:'tela:pause:title:text',text:''}]),/Too small|min/i);
});

test('CLI: lista, mostra o que falta, traduz (ensaio por padrão, --apply grava) e confere',()=>{
  const dir=mkdtempSync(join(tmpdir(),'freedom-lang-')),file=join(dir,'idiomas.freedom.json');
  writeFileSync(file,JSON.stringify(workspace(),null,2),'utf8');
  const keys=run(['keys',file]);
  assert.equal(keys.exit,0);
  assert.match(keys.text,/fala:ola:1 — Bom dia, ilha!/);
  assert.match(keys.text,/\(13 texto\(s\) · idioma en-GB · queda pt-BR\)/);
  const json=JSON.parse(run(['keys',file,'--json']).text);
  assert.equal(json.language,'en-GB');assert.equal(json.fallback,'pt-BR');
  // O que falta, dito com a chave e o português.
  const missing=run(['missing',file]);
  assert.match(missing.text,/Faltam 13 de 13 em en-GB/);
  assert.match(missing.text,/marco:1:name — Primeiro vizinho/);
  assert.equal(run(['check',file]).exit,1,'sem as traduções, o check acusa');
  // Ensaio: diz o que faria e não grava.
  const dry=run(['set',file,'tela:pause:title:text','Paused']);
  assert.equal(dry.exit,0);
  assert.match(dry.text,/^ENSAIO \(nada gravado\) — tela:pause:title:text em en-GB: Paused/);
  assert.equal(JSON.parse(readFileSync(file,'utf8')).project.localization,undefined,'o ensaio não gravou');
  // Grava duas traduções e confere a leitura de volta.
  run(['set',file,'tela:pause:title:text','Paused','--apply']);
  assert.match(run(['set',file,'tela:pause:resume:label','Continue','--apply']).text,/^gravado: tela:pause:resume:label/);
  const after=JSON.parse(readFileSync(file,'utf8'));
  assert.equal(after.project.localization.translations['en-GB']['tela:pause:resume:label'],'Continue');
  assert.match(run(['keys',file]).text,/✓ tela:pause:title:text — Pausa  →  Paused/);
  // Remover volta a mostrar o português.
  assert.match(run(['remove',file,'tela:pause:title:text','--apply']).text,/volta a mostrar o português/);
  assert.equal(JSON.parse(readFileSync(file,'utf8')).project.localization.translations['en-GB']['tela:pause:title:text'],undefined);
  // Uso errado (2) e chave/arquivo que não existe (3).
  assert.equal(run([]).exit,2);
  assert.equal(run(['set',file,'tela:pause:title:text','X','--lang','xx-YY']).exit,2);
  assert.equal(run(['set',file,'nao:existe','X']).exit,3);
  assert.equal(run(['keys',join(dir,'nao-existe.freedom.json')]).exit,3);
});


