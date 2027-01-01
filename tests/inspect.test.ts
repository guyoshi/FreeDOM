import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {InspectRegistry,filterInspectEntity,trimInspect} from '../packages/core/inspect.ts';

test('registro: lê as seções pedidas, avisa a que não existe e isola erros',()=>{
  const reg=new InspectRegistry()
    .register('view',()=>({zoom:56}),'Câmera')
    .register('quebrada',()=>{throw Error('sem dado');})
    .register('mundo',()=>({pessoas:[{id:'ana'}]}));
  assert.deepEqual(reg.ids(),['view','quebrada','mundo']);
  const all=reg.read();
  assert.equal(all.length,3);
  assert.deepEqual(all[0],{id:'view',label:'Câmera',data:{zoom:56}});
  assert.deepEqual(all[1].data,{error:'sem dado'},'erro de uma seção não derruba as outras');
  assert.deepEqual(all[2].data,{pessoas:[{id:'ana'}]});
  assert.deepEqual(reg.read(['mundo']).map(s=>s.id),['mundo']);
  assert.deepEqual(reg.read(['nao-existe'])[0].data,{error:'seção não registrada'});
  assert.throws(()=>reg.register('Mau Nome',()=>({})));
});

test('limite: corta listas compridas e conta o que ficou de fora',()=>{
  const data={pessoas:Array.from({length:9},(_,i)=>({id:'p'+i})),camada:{itens:[1,2,3,4]},dia:3};
  const cut=trimInspect(data,2) as {pessoas:{id:string}[];camada:{itens:number[]};dia:number;_cut:Record<string,{shown:number;total:number}>};
  assert.equal(cut.pessoas.length,2);
  assert.equal(cut.pessoas[0].id,'p0');
  assert.deepEqual(cut.camada.itens,[1,2]);
  assert.equal(cut.dia,3);
  assert.deepEqual(cut._cut,{'pessoas':{shown:2,total:9},'camada.itens':{shown:2,total:4}});
  assert.deepEqual(trimInspect(data,0),data,'limite 0 não mexe em nada');
  const reg=new InspectRegistry().register('mundo',()=>({pessoas:data.pessoas}));
  const answer=reg.answer(['mundo'],3);
  assert.equal(typeof answer.at,'number');
  assert.equal((answer.sections[0].data as {pessoas:unknown[]}).pessoas.length,3);
});

test('ui: botão só de ícone entra na lista pelo nome acessível (label)',()=>{
  /* A barra do jogo é feita de ícones sem texto: sem o aria-label, quem lê a página não
     enxerga "Construir", "Moradores (N)" nem "Loja (L)" (achado na ilha, fase 5). */
  const view=readFileSync('packages/studio/sim-view.ts','utf8');
  assert.ok(view.includes("b.getAttribute('aria-label')"),'a seção ui lê o aria-label do botão');
  assert.ok(view.includes("filter(b=>b.text||b.testid||b.label||b.getAttribute('role')==='button')"),
    'botão sem texto entra pelo label — ou pelo papel de botão, quando só tem imagem (o rosto do morador)');
});

test('ui: o botão traz a classe (cls), que separa dois "Construir" na mesma tela',()=>{
  /* A janela de construir tem o "Construir" da barra e o do projeto; a casa e o menu têm "Sair"
     cada um. O texto e o nome acessível são iguais: sem a classe, quem lê a tela não sabe qual
     é qual (achado no cenário de construção da ilha, fase 5). */
  const view=readFileSync('packages/studio/sim-view.ts','utf8');
  assert.ok(view.includes('const cls=(b.className'),'a seção ui lê a classe do botão');
  assert.ok(view.includes('testid:b.dataset.testid??null,cls,'),'a classe sai na lista de botões');
});

test('ponto do mapa: o pixel sai da caixa do mapa, não do centro da tela',()=>{
  /* Numa ilha o .world é do tamanho do mapa inteiro: converter pelo centro da caixa jogava o
     clique para fora da janela (achado na fase 5). O pixel tem de sair da própria caixa. */
  const view=readFileSync('packages/studio/sim-view.ts','utf8');
  assert.ok(view.includes('rect.left+wx*cellX'),'freedomScreenOf usa a caixa do mapa');
  assert.ok(!/rect\.left\+rect\.width\/2\+\(wx-cam\.x\)/.test(view),'não usa mais o centro da tela com a câmera');
});

test('a página do jogo publica a inspeção somente leitura com as seções genéricas',()=>{
  const view=readFileSync('packages/studio/sim-view.ts','utf8');
  assert.match(view,/from '\.\.\/core\/inspect\.ts'/);
  for(const name of ['freedomInspect:','freedomScreenOf:','freedomInspectRegistry'])
    assert.ok(view.includes(name),name+' precisa existir em sim-view.ts');
  for(const section of [".register('view'",".register('world'",".register('ui'",".register('runLog'",".register('residents'",".register('inventory'",".register('tasks'",".register('progression'",".register('climate'"])
    assert.ok(view.includes(section),section+' (seção genérica do motor)');
});

test('filtro por entidade: acha em lista aninhada, avisa ausência e não muda sem filtro',()=>{
  const reg=new InspectRegistry()
    .register('residents',()=>[{id:'ana',name:'Ana',bag:[{item:'machado',qty:1},{item:'pedra',qty:3}]},{id:'beto',name:'Beto',bag:[]}])
    .register('economy',()=>({caixa:120,estoque:[{item:'machado',qty:2},{item:'pedra',qty:9}]}))
    .register('climate',()=>({dia:3,chuva:false}))
    .register('quebrada',()=>{throw Error('sem dado');});
  const semFiltro=reg.answer(['residents'],0);
  assert.ok(Array.isArray(semFiltro.sections[0].data),'sem --entity o formato é o de sempre');
  const ana=reg.answer(undefined,0,'ana');
  const residents=ana.sections[0].data as {_entity:{found:boolean;cut:number};items:{id:string;bag:unknown[]}[]};
  assert.equal(residents._entity.found,true);
  assert.equal(residents._entity.cut,1,'beto saiu da lista e entrou na conta');
  assert.deepEqual(residents.items.map(x=>x.id),['ana']);
  assert.equal(residents.items[0].bag.length,2,'o objeto que casa volta inteiro');
  const economy=ana.sections[1].data as {_entity:{found:boolean}};
  assert.equal(economy._entity.found,false,'seção sem a entidade volta vazia avisada');
  assert.deepEqual(Object.keys(economy),['_entity']);
  assert.deepEqual((ana.sections[2].data as {_entity:{found:boolean}})._entity.found,false);
  assert.deepEqual(ana.sections[3].data,{error:'sem dado'},'erro de seção continua erro, sem derrubar as outras');
  const machado=reg.answer(['economy','residents'],0,'machado');
  const eco=machado.sections[0].data as {estoque:{item:string}[];_entity:{found:boolean;cut:number}};
  assert.deepEqual(eco.estoque.map(x=>x.item),['machado'],'casa por item em lista aninhada');
  assert.equal(eco._entity.cut,1);
  const porNome=filterInspectEntity([{id:'ana',name:'Ana'}],'ana') as {items:unknown[]};
  assert.equal(porNome.items.length,1,'casa por id e por name sem diferenciar maiúsculas');
  const ausente=filterInspectEntity({pessoas:[{id:'ana'}]},'ninguem') as {_entity:{found:boolean;cut:number}};
  assert.deepEqual(ausente._entity,{id:'ninguem',found:false,cut:1});
});
