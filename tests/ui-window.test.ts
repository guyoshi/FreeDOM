import test from 'node:test';
import assert from 'node:assert/strict';
import {editUi,themes,uiOf,uiSchema} from '../packages/core/ui.ts';
import type {Screen,Ui} from '../packages/core/ui.ts';
import {planWindow,selectedRow,unknownItems,discardBlock,discardAsk,inventoryRows} from '../packages/core/ui-window.ts';
import {inventoryScreen,inventoryData,inventoryAnswers} from '../packages/core/inventory-window.ts';
import type {WindowData} from '../packages/core/ui-window.ts';
import {discard,keptCount,newStore} from '../packages/core/storage.ts';
import {economySchema} from '../packages/core/storage.ts';

/** Um catálogo pequeno de mentira, com uma colheita, um material e uma ferramenta guardada. */
const economy=economySchema.parse({
  currencies:[{id:'moeda',name:'Moeda',icon:'M',initial:0}],
  items:[
    {id:'maca',name:'Maçã',icon:'A',category:'crop',price:3,description:'Colheita da horta.'},
    {id:'madeira',name:'Madeira',icon:'W',category:'material'},
    {id:'machado',name:'Machado',icon:'X',category:'tool',keep:'ferro'}
  ],
  inventory:{slots:12,start:{maca:3,madeira:2}},warehouse:{slots:20}});
const catalogue:WindowData['items']=economy.items.map(i=>({id:i.id,name:i.name,category:i.category,description:i.description,price:i.price,keep:i.keep}));
const data:WindowData={inventory:{maca:3,madeira:2,machado:1},items:catalogue,kept:{ferro:1}};
const plain={name:'none',durationMs:0,delayMs:0} as const;
/** A janela do pedido: três filtros no topo, itens à esquerda, detalhe à direita e descartar. */
const windowScreen:Screen={
  id:'inventario',name:'Inventário',kind:'menu',groups:[
    {id:'filtros',anchor:'top',direction:'row',panel:false,animation:{...plain},widgets:[
      {id:'abas',type:'filters',of:'itens',tabs:[{id:'tudo',label:'Tudo'},{id:'colheita',label:'Colheita',category:'crop'},{id:'material',label:'Material',category:'material'}]}]},
    {id:'esquerda',anchor:'left',direction:'column',panel:true,animation:{...plain},widgets:[{id:'itens',type:'list',bind:'inventory'}]},
    {id:'direita',anchor:'right',direction:'column',panel:true,animation:{...plain},widgets:[{id:'ficha',type:'detail',of:'itens'}]},
    {id:'rodape',anchor:'bottom',direction:'row',panel:false,animation:{...plain},widgets:[
      {id:'descartar',type:'button',label:'Descartar',action:{kind:'discard',of:'itens',ask:true}}]}
  ]};
const uiOfScreen=(screen:Screen):Ui=>uiSchema.parse({theme:{...themes.Noite},screens:[screen]});

test('a janela do inventário é só dado e passa no validador',()=>{
  const ui=uiOfScreen(windowScreen);
  assert.equal(ui.screens[0].groups.length,4);
  // Referência quebrada é recusada com nome: filtro e detalhe apontam para uma lista que precisa existir.
  const broken={...windowScreen,id:'quebrada',groups:[{...windowScreen.groups[1],widgets:[{id:'ficha',type:'detail' as const,of:'nao-existe'}]}]};
  assert.throws(()=>uiOfScreen(broken as Screen),/Lista inexistente/);
  // Duas abas com o mesmo id também.
  const twice={...windowScreen,id:'repetida',groups:[{...windowScreen.groups[0],widgets:[{id:'abas',type:'filters' as const,of:'itens',tabs:[{id:'a',label:'A'},{id:'a',label:'B'}]}]}]};
  assert.throws(()=>uiOfScreen(twice as Screen),/Filtro repetido/);
});

test('as linhas vêm do inventário de verdade, na ordem do catálogo',()=>{
  const plan=planWindow(windowScreen,data);
  assert.deepEqual(plan.lists.itens.rows.map(r=>[r.id,r.count]),[['maca',3],['madeira',2],['machado',1]]);
  // Nada de item que o jogador não tem, e nada de item fora do catálogo.
  assert.deepEqual(unknownItems({...data,inventory:{maca:1,sumiu:2}}),['sumiu']);
  assert.deepEqual(planWindow(windowScreen,{...data,inventory:{maca:1}}).lists.itens.rows.map(r=>r.id),['maca']);
});

test('os três filtros contam e estreitam a lista; o detalhe segue a linha escolhida',()=>{
  const all=planWindow(windowScreen,data);
  assert.deepEqual(all.filters.abas.tabs.map(t=>[t.id,t.count,t.active]),[['tudo',3,true],['colheita',1,false],['material',1,false]]);
  // A primeira linha já vem escolhida, e o detalhe mostra nome, quantidade e a linha do item.
  assert.equal(all.lists.itens.selected,'maca');
  assert.equal(all.details.ficha.row?.name,'Maçã');
  assert.deepEqual(all.details.ficha.lines,['3 unidades','Colheita da horta.']);
  // Trocar o filtro estreita a lista e escolhe de novo dentro do que sobrou.
  const material=planWindow(windowScreen,data,{filter:{itens:'material'}});
  assert.deepEqual(material.lists.itens.rows.map(r=>r.id),['madeira']);
  assert.equal(material.details.ficha.row?.name,'Madeira');
  // Escolher outra linha muda o detalhe, e a escolha sobrevive enquanto ela estiver na lista.
  const picked=planWindow(windowScreen,data,{selected:{itens:'machado'}});
  assert.equal(picked.details.ficha.row?.id,'machado');
  // O machado não tem descrição escrita neste catálogo de teste: o detalhe mostra só a quantidade.
  assert.deepEqual(picked.details.ficha.lines,['1 unidade']);
  // Filtro que esconde a escolhida não deixa o detalhe apontando para o vazio.
  const hidden=planWindow(windowScreen,data,{filter:{itens:'colheita'},selected:{itens:'machado'}});
  assert.equal(hidden.lists.itens.selected,'maca');
  // Lista vazia: o detalhe diz o que a tela mandou dizer, em vez de ficar em branco.
  const empty=planWindow(windowScreen,{...data,inventory:{}});
  assert.equal(empty.lists.itens.rows.length,0);
  assert.deepEqual(empty.details.ficha.lines,['Nada aqui ainda.']);
  assert.equal(empty.buttons.descartar.enabled,false);
});

test('o botão de descarte só acende quando pode, e a regra é a do motor',()=>{
  const plan=planWindow(windowScreen,data);
  assert.equal(plan.buttons.descartar.enabled,true);
  // Machado é a última ferramenta do grupo guardado: o botão apaga e diz por quê.
  const last=planWindow(windowScreen,data,{selected:{itens:'machado'}});
  assert.equal(last.buttons.descartar.enabled,false);
  assert.match(last.buttons.descartar.why??'',/última/);
  // Com outra ferramenta do mesmo grupo no armazém, já pode.
  const two=planWindow(windowScreen,{...data,kept:{ferro:2}},{selected:{itens:'machado'}});
  assert.equal(two.buttons.descartar.enabled,true);
  // A conta do motor bate com a da tela: mesma quantidade guardada, mesma recusa.
  const store={...newStore(economy),inventory:{maca:3,madeira:2,machado:1}};
  assert.equal(keptCount(store,economy,'ferro'),1);
  assert.throws(()=>discard(store,economy,'inventory',{machado:1}),/última/);
  assert.equal(discardBlock(data,{id:'machado',name:'Machado',count:1,category:'tool'}),'Esta é a sua última: não dá para descartar.');
});

test('descartar tira do inventário de verdade e não mexe em dinheiro',()=>{
  const store={...newStore(economy),money:{moeda:7},inventory:{maca:3,madeira:2}};
  const after=discard(store,economy,'inventory',{maca:2});
  assert.deepEqual(after.inventory,{maca:1,madeira:2});
  assert.equal(after.money.moeda,7);
  // Tudo ou nada: uma quantidade que não existe não deixa a outra metade aplicada.
  assert.throws(()=>discard(store,economy,'inventory',{maca:1,madeira:99}),/Não há essa quantidade/);
  assert.deepEqual(store.inventory,{maca:3,madeira:2});
  // Descartar tudo de um item tira o espaço, como vender.
  assert.deepEqual(discard(store,economy,'inventory',{madeira:2}).inventory,{maca:3});
  // E depois de descartar, a linha some da janela: o estado é o mesmo dos dois lados.
  const plan=planWindow(windowScreen,{...data,inventory:after.inventory});
  assert.deepEqual(plan.lists.itens.rows.map(r=>[r.id,r.count]),[['maca',1],['madeira',2]]);
  // Teste negativo: descartar sem item escolhido não é permitido (não há o que tirar).
  assert.equal(discardBlock(data,undefined),'Escolha um item.');
});

test('a tela do inventário sobrevive ao uiOf e é montada por comandos',()=>{
  // 01/01: uiOf jogava fora a tela chamada `inventory`. Agora o que foi escrito é o que se vê.
  const declared:Ui=uiOfScreen({...windowScreen,id:'inventory'});
  assert.equal(uiOf({ui:declared}).screens[0].id,'inventory');
  // A mesma janela montada por comandos, do jeito que a CLI e o Studio fazem (tudo ou nada).
  const built=editUi(uiOfScreen({id:'hud',name:'HUD',kind:'hud',groups:[
    {id:'status',anchor:'top-left',direction:'column',panel:true,animation:{...plain},widgets:[{id:'who',type:'text',text:'{nome}'}]}]}),
    [{type:'screen.put',screen:{id:'inventario',name:'Inventário',kind:'menu',groups:[]}},
     {type:'group.put',screen:'inventario',group:windowScreen.groups[0]!},
     {type:'group.put',screen:'inventario',group:windowScreen.groups[1]!},
     {type:'group.put',screen:'inventario',group:windowScreen.groups[2]!},
     {type:'group.put',screen:'inventario',group:windowScreen.groups[3]!}]);
  const made=built.screens.find(s=>s.id==='inventario')!;
  assert.deepEqual(planWindow(made,data).lists.itens.rows.map(r=>r.id),['maca','madeira','machado']);
  assert.equal(selectedRow(planWindow(made,data),'itens')?.id,'maca');
  // Um comando inválido no meio do lote não muda nada.
  assert.throws(()=>editUi(built,[{type:'widget.put',screen:'inventario',group:'nao-existe',widget:{id:'x',type:'text',text:'x'}}]),/Grupo inexistente/);
});

test('a quantidade (− +) é do jogador e o descarte respeita o que ela pede',()=>{
  // A mesma janela, com o passo de quantidade no detalhe e um botão de vender que só o jogo responde.
  const screen:Screen={...windowScreen,id:'loja',groups:[
    ...windowScreen.groups.slice(0,3).map((g,i)=>i===2?{...g,widgets:[{id:'ficha',type:'detail' as const,of:'itens',amount:true}]}:g),
    {id:'rodape',anchor:'bottom',direction:'row',panel:false,animation:{...plain},widgets:[
      {id:'descartar',type:'button',label:'Descartar',action:{kind:'discard',of:'itens',ask:true}},
      {id:'vender',type:'button',label:'Vender',action:{kind:'host',do:'sell',of:'itens'}}]}]};
  const ui=uiOfScreen(screen);
  // Sem escolha: um. Com escolha: o número pedido, limitado ao que existe (nunca zero nem além).
  const one=planWindow(screen,data);
  assert.equal(one.lists.itens.amount,1);
  assert.equal(one.details.ficha.amount,1);
  assert.equal(planWindow(screen,data,{amount:{itens:3}}).details.ficha.amount,3);
  assert.equal(planWindow(screen,data,{amount:{itens:99}}).details.ficha.amount,3,'não passa do que a linha tem');
  assert.equal(planWindow(screen,data,{amount:{itens:0}}).details.ficha.amount,1,'nunca zero');
  // Descartar 3 de 3 maçãs vale; numa pilha de 2 o passo para em 2 (nunca pede o que não há).
  assert.equal(planWindow(screen,data,{amount:{itens:3}}).buttons.descartar.enabled,true);
  const clamped=planWindow(screen,data,{selected:{itens:'madeira'},amount:{itens:3}});
  assert.equal(clamped.lists.itens.amount,2,'a quantidade carrega no máximo a pilha');
  assert.equal(clamped.buttons.descartar.enabled,true,'descartar os 2 que há vale');
  // Pedir mais do que existe é recusado pela regra do motor (quem chama `discard` direto).
  assert.equal(discardBlock(data,{id:'maca',name:'Maçã',count:3,category:'crop'},4),'Não há essa quantidade.');
  // O botão de hospedeiro fica apagado até o jogo responder, e obedece a resposta dele.
  assert.equal(one.buttons.vender.enabled,false);
  assert.match(one.buttons.vender.why??'',/não respondeu/);
  assert.equal(planWindow(screen,data,{},{vender:{enabled:true}}).buttons.vender.enabled,true);
  const nope=planWindow(screen,data,{},{vender:{enabled:false,why:'A Loja está sem moedas por hoje.'}});
  assert.equal(nope.buttons.vender.enabled,false);
  assert.equal(nope.buttons.vender.why,'A Loja está sem moedas por hoje.');
  // Referência quebrada no botão de hospedeiro também é recusada com nome.
  const bad={...screen,id:'ma',groups:[...screen.groups.slice(0,3),{...screen.groups[3]!,widgets:[{id:'vender',type:'button' as const,label:'Vender',action:{kind:'host' as const,do:'sell' as const,of:'fantasma'}}]}]};
  assert.throws(()=>uiOfScreen(bad as Screen),/Lista inexistente/);
  assert.equal(ui.screens[0].groups.length,4);
});

test('a cola do inventário: a tela declarada, os dados da partida e as respostas do jogo',()=>{
  const ui=uiOfScreen(windowScreen);
  // A tela do inventário é achada pelo que ela é (lista + detalhe), não pelo nome.
  assert.equal(inventoryScreen(ui)?.id,'inventario');
  assert.equal(inventoryScreen(uiOfScreen({...windowScreen,id:'x',name:'X',kind:'hud'})),undefined,'tela de HUD não abre janela');
  // Os dados da janela saem do store e do catálogo do projeto, com a conta de guardados do motor.
  const store={...newStore(economy),inventory:{maca:3,madeira:2,machado:1}};
  const data=inventoryData(store,economy);
  assert.deepEqual(data.kept,{ferro:1});
  assert.deepEqual(inventoryRows(data).map(r=>[r.id,r.count]),[['maca',3],['madeira',2],['machado',1]]);
  assert.equal(data.items.find(i=>i.id==='maca')?.description,'Colheita da horta.');
  assert.ok(data.items.find(i=>i.id==='machado')?.description,'item sem linha escrita ganha a linha do motor');
  // As respostas por botão: cada ação pede o que só o jogo sabe, e o que não responder fica apagado.
  const withHosts:Screen={...windowScreen,id:'loja',groups:[...windowScreen.groups.slice(0,3),{id:'rodape',anchor:'bottom',direction:'row',panel:false,animation:{...plain},widgets:[
    {id:'vender',type:'button',label:'Vender',action:{kind:'host',do:'sell',of:'itens'}},
    {id:'presentear',type:'button',label:'Presentear',action:{kind:'host',do:'gift',of:'itens'}},
    {id:'maos',type:'button',label:'Pegar na mão',action:{kind:'host',do:'take',of:'itens'}},
    {id:'chao',type:'button',label:'Colocar no chão',action:{kind:'host',do:'place',of:'itens'}},
    {id:'armazem',type:'button',label:'Armazém',action:{kind:'host',do:'open',of:'itens'}}]}]};
  const answers=inventoryAnswers(withHosts,{sell:item=>item==='maca'?{ok:true}:{ok:false,why:'A Loja não compra isto.'},
    gift:false,take:item=>item==='machado',place:()=>false,open:true},()=> 'maca');
  assert.equal(answers.vender!.enabled,true);
  assert.equal(answers.presentear!.enabled,false);assert.match(answers.presentear!.why??'',/Escolha quem/);
  assert.equal(answers.maos!.enabled,false);
  assert.equal(answers.chao!.enabled,false);
  assert.equal(answers.armazem!.enabled,true);
  // E o plano já usa essas respostas: botão sem resposta alguma continua apagado com a dica.
  const plan=planWindow(withHosts,data,{},{vender:answers.vender!});
  assert.equal(plan.buttons.vender.enabled,true);
  assert.equal(plan.buttons.maos.enabled,false);assert.match(plan.buttons.maos.why??'',/não respondeu/);
});

test('a pergunta do descarte: só aparece quando há o que perder',()=>{
  const data={inventory:{maca:5,ferro:1},items:[{id:'maca',name:'Maçã',category:'crop',keep:'fruta'},{id:'ferro',name:'Ferro',category:'material',keep:'metal'}],kept:{fruta:5,metal:1}};
  const maca={id:'maca',name:'Maçã',count:5,category:'crop'},ferro={id:'ferro',name:'Ferro',count:1,category:'material'};
  // Com sobra, a janela pergunta — e diz exatamente o que se perde.
  const ask=discardAsk(data,maca,2)!;
  assert.equal(ask.title,'Jogar fora?');
  assert.match(ask.body,/2 Maçã/);assert.equal(ask.ok,'Jogar fora');assert.equal(ask.cancel,'Deixar como está');
  assert.match(discardAsk(data,maca,1)!.body,/1 Maçã/);
  // O último do grupo guardado não pergunta: o motor já barra, e a janela só mostra o motivo.
  assert.ok(discardBlock(data,ferro,1));
  assert.equal(discardAsk(data,ferro,1),undefined);
  // Nada escolhido ou quantidade zero: nada a perguntar.
  assert.equal(discardAsk(data,undefined,1),undefined);
  assert.equal(discardAsk(data,maca,0),undefined);
});

