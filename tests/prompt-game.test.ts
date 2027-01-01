/** C3 — do pedido ao protótipo: 17 passos, um pedido em português e o mesmo em inglês, e um jogo
 *  que abre e se joga de verdade. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {PROTOTYPE_REQUEST_EN,PROTOTYPE_REQUEST_PT,promptGenre,prototypeFromPrompt,specFromPrompt} from '../packages/core/prompt-game.ts';
import {validateWorkspace} from '../packages/core/authoring.ts';
import {Game} from '../packages/core/game.ts';
import {run} from '../tools/prompt.ts';

const ORDER=['pedido','intencao','capacidades','lacunas','modulos','molde','ficha','ficha-conferida','mapa','pessoas','coisas','eventos','interface','arte','simulacao','validacao','relatorio'];

test('os 17 passos, na ordem, com tempo em cada um',()=>{
  const r=prototypeFromPrompt(PROTOTYPE_REQUEST_PT);
  assert.deepEqual(r.steps.map(s=>s.id),ORDER,'os 17 passos da missão (Fase 8)');
  assert.ok(r.steps.every(s=>s.ms>=0),'todo passo mede o seu tempo');
  assert.equal(r.request.language,'pt');
  assert.equal(r.spec.genre,'aventura','a ilha com chave, portão e tesouro cai no molde Aventura');
  assert.equal(r.steps.find(s=>s.id==='interface')!.status,'reused','a interface é a do motor');
  assert.equal(r.steps.find(s=>s.id==='arte')!.status,'reused','a arte é o tileset base');
  assert.deepEqual(r.gaps,[],'nada do pedido ficou de fora');
});

test('o mesmo pedido em inglês dá o mesmo jogo',()=>{
  const pt=prototypeFromPrompt(PROTOTYPE_REQUEST_PT),en=prototypeFromPrompt(PROTOTYPE_REQUEST_EN);
  assert.equal(en.request.language,'en');
  assert.equal(en.spec.genre,pt.spec.genre);
  assert.deepEqual(en.summary.things,pt.summary.things,'o mesmo mapa de coisas');
  assert.deepEqual(en.summary.recipes,pt.summary.recipes,'as mesmas receitas');
  assert.deepEqual(en.summary.items,pt.summary.items,'os mesmos itens');
  assert.deepEqual(en.steps.map(s=>s.id),pt.steps.map(s=>s.id));
});

test('o protótipo do pedido valida e se joga: a chave abre o portão',()=>{
  const r=prototypeFromPrompt(PROTOTYPE_REQUEST_PT);
  assert.deepEqual(validateWorkspace(JSON.parse(JSON.stringify(r.workspace))),r.workspace,'o validador aceita o projeto');
  const g=new Game(r.workspace.project,r.workspace.rules),events:any[]=[];
  const step=(n:number)=>{for(let i=0;i<n;i++)events.push(...g.tick());};
  const bag=()=>g.sim.agentsView['voce'].inventory;
  g.useObject('voce','bau-chave','abrir');step(120);
  assert.equal(bag().chave,1,'o baú entrega a chave');
  g.useObject('voce','portao','abrir');step(200);
  assert.ok(events.some(e=>e.type==='action.effect'&&e.effectId==='vitoria'),'o portão abre com a chave');
  assert.equal(bag().chave,0,'a chave é gasta no portão');
});

test('pedido sem molde: a ficha monta o mínimo e o baú entrega o prêmio',()=>{
  const r=prototypeFromPrompt('Faça um jogo com um baú que dá um prêmio');
  assert.equal(r.spec.genre,undefined,'um baú sozinho não puxa o molde Aventura');
  assert.equal(r.steps.find(s=>s.id==='molde')!.status,'skipped');
  assert.deepEqual(r.summary.things,['bau']);
  assert.deepEqual(r.summary.items,['premio']);
  assert.equal(r.summary.player?.name,'Você');
  const g=new Game(r.workspace.project,r.workspace.rules);
  g.useObject('voce','bau','abrir');
  for(let i=0;i<120;i++)g.tick();
  assert.equal(g.sim.agentsView['voce'].inventory.premio,1,'o baú entrega o prêmio');
});

test('regras de vida ditas no pedido valem no jogo',()=>{
  const r=prototypeFromPrompt('Quero uma colônia com moradores que plantam e cozinham, sem fome e sem sono');
  assert.equal(r.spec.genre,'colonia');
  assert.equal(r.summary.hunger,false,'sem fome');
  assert.equal(r.summary.sleep,false,'sem sono');
  assert.deepEqual(r.summary.people,['Você','Bia','Téo'],'os moradores do molde continuam');
});

test('o que o motor não faz vira lacuna, nunca promessa',()=>{
  const r=prototypeFromPrompt('Um jogo de corrida com combate');
  assert.equal(r.steps.find(s=>s.id==='lacunas')!.status,'gap');
  assert.ok(r.gaps.some(g=>g.includes('combate')));
  assert.ok(r.gaps.some(g=>g.includes('corrida')));
  assert.equal(r.spec.genre,undefined,'nenhum molde serve');
  assert.equal(r.summary.player?.name,'Você','mesmo sem molde o protótipo tem jogador');
});

test('molde pelas palavras: aventura, colônia ou nenhum',()=>{
  assert.equal(promptGenre('uma aventura numa gruta'),'aventura');
  assert.equal(promptGenre('crie uma aventura'),'aventura');
  assert.equal(promptGenre('uma fazenda com moradores que colhem'),'colonia');
  assert.equal(promptGenre('um jogo com um baú'),undefined,'baú sozinho é pouco para escolher molde');
  assert.equal(specFromPrompt(PROTOTYPE_REQUEST_PT).name,'Ilha: Aventura');
});

test('CLI do pedido: uso, texto dos passos e arquivo jogável',()=>{
  assert.equal(run([]).exit,2,'sem pedido é uso errado');
  assert.equal(run(['--out']).exit,2,'--out sem caminho');
  const text=run([PROTOTYPE_REQUEST_PT]);
  assert.equal(text.exit,0);
  assert.match(text.text,/17\. Fechar o relatório/,'os 17 passos aparecem no texto');
  assert.match(text.text,/Feito em \d+(\.\d+)? ms/);
  const dir=mkdtempSync(join(tmpdir(),'freedom-prompt-')),file=join(dir,'jogo.freedom.json');
  const saved=run([PROTOTYPE_REQUEST_PT,'--out',file]);
  assert.equal(saved.exit,0);
  const workspace=JSON.parse(readFileSync(file,'utf8'));
  assert.deepEqual(validateWorkspace(workspace),workspace,'o arquivo gravado passa no validador');
});
