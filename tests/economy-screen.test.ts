/** D5 — economia como tela visual: oferta, preço, custo e desbloqueio lidos e editados num lugar
 *  só, com o mesmo validador (`validateProject`) no Studio e na linha de comando. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {economyScreen,editEconomy,marcoOf,parseStacks,stacksText} from '../packages/core/economy-screen.ts';
import {economySchema} from '../packages/core/storage.ts';
import {validateWorkspace} from '../packages/core/authoring.ts';
import {projectSettings} from '../packages/core/model.ts';
import {newGame} from './fixtures/island-game.ts';
import {run} from '../tools/economy.ts';

/** Um projeto pequeno com economia e dois marcos: madeira, pedra e uma cerca de peça. */
function workspace(){
  const w=newGame('farm','Economia',20,14);
  w.project.economy=economySchema.parse({
    currencies:[{id:'coins',name:'Moedas',icon:'M',initial:0},{id:'shells',name:'Conchas',icon:'S',initial:0}],
    items:[
      {id:'madeira',name:'Madeira',icon:'m',category:'material',price:14},
      {id:'pedra',name:'Pedra',icon:'p',category:'material',price:12},
      {id:'cerca',name:'Cerca',icon:'c',category:'crafted',piece:{group:'cercas',shape:'fence',cost:[{item:'madeira',count:2}]}}
    ],
    inventory:{slots:20},warehouse:{slots:60},
    shop:{title:'Loja',currency:'coins',offers:[{item:'madeira',name:'Madeira',price:20,count:5}],
      shelf:{currency:'shells',from:2,weekly:2,
        upgrades:[{id:'bolso',name:'Bolso extra',detail:'Mais lugar na mochila',kind:'pockets',prices:[3,5]}],
        rare:{price:12,items:['cerca']},fullMoon:{price:9,items:['cerca']}}},
    buildings:[{id:'casa',name:'Casa',icon:'C',category:'casas',w:3,h:3,cost:[{item:'madeira',count:12}],hours:2,builders:1,pack:'ilha',prop:'casa'}]
  });
  w.project.settings={...projectSettings(w.project),milestones:{list:[{name:'Primeiro vizinho'},{name:'Mãos à obra'}]}};
  return validateWorkspace(w);
}

test('a economia inteira numa tela: oferta, preço, custo e desbloqueio com o marco em palavras',()=>{
  const w=workspace(),s=economyScreen(w.project);
  assert.equal(s.currency,'coins');
  assert.deepEqual(s.currencies.map(c=>c.id),['coins','shells']);
  assert.deepEqual(s.offers,[{item:'madeira',name:'Madeira',price:20,count:5}]);
  const priced=(what:string)=>s.prices.filter(p=>p.what===what).map(p=>`${p.id}=${p.price}`);
  assert.deepEqual(priced('Item'),['madeira=14','pedra=12']);
  assert.deepEqual(priced('Melhoria'),['bolso=3'],'a melhoria mostra o primeiro preço');
  assert.equal(s.prices.find(p=>p.id==='bolso')!.note,'preços: 3 → 5');
  assert.deepEqual(priced('Rara'),['rara=12']);
  assert.deepEqual(priced('Lua cheia'),['lua=9']);
  assert.deepEqual(s.costs.map(c=>`${c.what} ${c.id}: ${stacksText(c.items)}${c.hours?` (${c.hours} h)`:''}`),
    ['Obra casa: madeira:12 (2 h)','Peça cerca: madeira:2']);
  const unlock=(key:string)=>s.unlocks.find(u=>u.key===key)!;
  assert.equal(unlock('prateleira').from,2);
  assert.equal(unlock('prateleira').marco,'marco 2 — «Mãos à obra»','o marco aparece pelo nome, não pelo número');
  assert.equal(unlock('melhoria:bolso').marco,'sempre');
  assert.equal(unlock('oferta:madeira').what,'Oferta');
  assert.equal(unlock('obra:casa').what,'Obra');
  assert.deepEqual(s.problems,[],'a economia do exemplo fecha sem problema');
  assert.equal(marcoOf(w.project,9),'marco 9','sem nome na Jornada, fica só o número');
  assert.equal(parseStacks('madeira:2, pedra:3')[1]!.count,3);
});

test('editar oferta, preço, custo e desbloqueio: tudo ou nada, pelo mesmo validador',()=>{
  const w=workspace(),before=JSON.stringify(w.project);
  const next=editEconomy(w.project,[
    {type:'offer.put',item:'pedra',price:30,count:3},
    {type:'offer.price',item:'madeira',price:18},
    {type:'item.price',item:'pedra',price:11},
    {type:'upgrade.prices',id:'bolso',prices:[4,7,9]},
    {type:'cost.set',what:'obra',id:'casa',items:[{item:'madeira',count:10},{item:'pedra',count:6}]},
    {type:'unlock.set',what:'oferta',id:'pedra',from:1},
    {type:'unlock.set',what:'prateleira',id:'prateleira',from:null},
    {type:'currency.initial',id:'shells',amount:3}
  ]);
  const s=economyScreen(next);
  assert.deepEqual(s.offers.map(o=>`${o.item}:${o.price}×${o.count}`),['madeira:18×5','pedra:30×3'],'a oferta nova entra e a antiga muda de preço');
  assert.equal(s.prices.find(p=>p.id==='pedra'&&p.what==='Item')!.price,11);
  assert.equal(s.prices.find(p=>p.id==='bolso')!.note,'preços: 4 → 7 → 9');
  assert.deepEqual(s.costs.find(c=>c.id==='casa')!.items,[{item:'madeira',count:10},{item:'pedra',count:6}]);
  assert.equal(s.unlocks.find(u=>u.key==='oferta:pedra')!.marco,'marco 1 — «Primeiro vizinho»');
  assert.equal(s.unlocks.find(u=>u.key==='prateleira')!.from,undefined,'null volta a “sempre”');
  assert.equal(s.currencies.find(c=>c.id==='shells')!.initial,3);
  assert.equal(JSON.stringify(w.project),before,'o projeto original fica intacto');
  // Comando que não fecha: nada muda e a mensagem diz o porquê.
  assert.throws(()=>editEconomy(w.project,[{type:'offer.price',item:'madeira',price:18},{type:'offer.price',item:'nao-existe',price:1}]),/Oferta inexistente: nao-existe/);
  assert.throws(()=>editEconomy(w.project,[{type:'item.price',item:'madeira',price:-5}]),/Too small|greater than/i,'preço negativo não passa no validador');
  assert.throws(()=>editEconomy(w.project,[{type:'cost.set',what:'obra',id:'nao-existe',items:[{item:'madeira',count:1}]}]),/Custo inexistente/);
  assert.throws(()=>editEconomy(w.project,[{type:'unlock.set',what:'melhoria',id:'nao-existe',from:1}]),/Melhoria inexistente/);
  // A loja cheia (60 ofertas é o máximo) avisa em português, não com o erro cru do validador.
  const cheia=structuredClone(w.project),offers=cheia.economy!.shop!.offers;
  while(offers.length<60)offers.push({item:'madeira',name:'Madeira',price:1,count:1});
  assert.throws(()=>editEconomy(cheia,[{type:'offer.put',item:'pedra',price:5,count:1}]),/já tem 60 ofertas \(o máximo\)/);
});

test('o que não fecha aparece na tela antes de dar problema no jogo',()=>{
  const w=workspace(),eco=structuredClone(w.project.economy!);
  eco.shop!.offers.push({item:'fantasma',name:'Fantasma',price:5,count:1});
  eco.shop!.offers.push({item:'madeira',name:'Madeira',price:9,count:1});
  eco.buildings![0]!.cost.push({item:'nao-existe',count:1});
  w.project.economy=eco;
  w.project.settings!.milestones!.offers={madeira:9};
  const s=economyScreen(w.project);
  assert.ok(s.problems.some(p=>p.includes('usa um item que não está no catálogo (fantasma)')));
  assert.ok(s.problems.some(p=>p.includes('aparece duas vezes')));
  assert.ok(s.problems.some(p=>p.includes('item que não existe: nao-existe')));
  assert.ok(s.problems.some(p=>p.includes('mas a Jornada tem 2 marco(s)')),'marco além da Jornada é acusado');
});

test('CLI: mostra, confere e edita (ensaio por padrão, --apply grava pelo validador)',()=>{
  const dir=mkdtempSync(join(tmpdir(),'freedom-economy-')),file=join(dir,'economia.freedom.json');
  writeFileSync(file,JSON.stringify(workspace(),null,2),'utf8');
  const ok=run(['check',file]);
  assert.equal(ok.exit,0);
  assert.match(ok.text,/Economia conferida: 1 oferta\(s\), 5 preço\(s\), 2 custo\(s\), 6 desbloqueio\(s\)/);
  const show=run(['show',file,'--json']);
  assert.equal(JSON.parse(show.text).offers[0].price,20);
  assert.match(run(['show',file]).text,/Desbloqueios por marco \(1\): .*marco 2 — «Mãos à obra»/);
  // Ensaio: diz o que faria e não grava.
  const dry=run(['offer',file,'pedra','30','3']);
  assert.equal(dry.exit,0);assert.match(dry.text,/^ENSAIO \(nada gravado\) — oferta pedra: preço 30, 3 por compra/);
  assert.equal(JSON.parse(readFileSync(file,'utf8')).project.economy.shop.offers.length,1,'o ensaio não gravou');
  // Gravação: as quatro coisas numa só rodada de comandos.
  assert.match(run(['offer',file,'pedra','30','3','--apply']).text,/^gravado: oferta pedra/);
  run(['price',file,'pedra','11','--apply']);
  run(['cost',file,'obra','casa','madeira:10, pedra:6','--apply']);
  assert.match(run(['unlock',file,'oferta','pedra','1','--apply']).text,/abre em marco 1 — «Primeiro vizinho»/);
  const s=economyScreen(JSON.parse(readFileSync(file,'utf8')).project);
  assert.deepEqual(s.offers.map(o=>`${o.item}:${o.price}×${o.count}`),['madeira:20×5','pedra:30×3']);
  assert.equal(s.prices.find(p=>p.id==='pedra'&&p.what==='Item')!.price,11);
  assert.deepEqual(s.costs.find(c=>c.id==='casa')!.items,[{item:'madeira',count:10},{item:'pedra',count:6}]);
  assert.equal(s.unlocks.find(u=>u.key==='oferta:pedra')!.from,1);
  assert.deepEqual(s.problems,[]);
  // Uso errado e alvo que não existe.
  assert.equal(run(['offer',file,'pedra']).exit,2);
  assert.equal(run(['cost',file,'parede','casa','madeira:1']).exit,2);
  assert.equal(run(['offer',file,'fantasma','10','--apply']).exit,3);
  assert.equal(run(['take-offer',file,'nao-existe']).exit,3);
  assert.equal(run(['show',join(dir,'nao-existe.freedom.json')]).exit,3);
  assert.equal(run([]).exit,2);
});


