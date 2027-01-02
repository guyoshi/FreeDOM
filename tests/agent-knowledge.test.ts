import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,readdirSync,readFileSync,rmSync,utimesSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import {buildIndex,contextOf,editBatch,editProgression,editProgressionBatch,editProject,findSymbols,loadProject,outline,parseBatchOps,parseProgressionBatchOps,projectFields,queryProject,readSymbol,references,sanitize,undoEdit,undoLastEdit} from '../tools/agent/knowledge.ts';
import {run,EXIT,dropRepeatedInspection} from '../tools/freedom.ts';
import {parseLists,parseQueryFields,parseOutlineParts} from '../tools/agent/limits.ts';

function fixture(){
  const root=mkdtempSync(join(tmpdir(),'freedom-knowledge-'));
  mkdirSync(join(root,'packages','core'),{recursive:true});mkdirSync(join(root,'tests'),{recursive:true});mkdirSync(join(root,'docs'),{recursive:true});
  writeFileSync(join(root,'package.json'),JSON.stringify({version:'0.0.0',dependencies:{zod:'1'},devDependencies:{typescript:'1'}}));
  writeFileSync(join(root,'packages','core','fishing.ts'),'/** Pesca genérica. */\nexport class Fisher{ cast(){return 1;} }\nexport const castLine=()=>1;\n');
  writeFileSync(join(root,'tests','fishing.test.ts'),"import {castLine} from '../packages/core/fishing.ts';\ntest('pesca lança a linha',()=>castLine());\n");
  writeFileSync(join(root,'docs','FISHING.md'),'# Pesca\nUse `castLine`.\n');
  writeFileSync(join(root,'packages','core','lixo.tmp'),'export const nao=1;');
  return root;
}
test('índice incremental acha contexto, símbolo, método e referências sem temporários',async()=>{
  const root=fixture();
  try{
    const first=await buildIndex(root);assert.equal(first.reparsed,3);
    const second=await buildIndex(root);assert.equal(second.reused,3);assert.equal(second.reparsed,0);
    writeFileSync(join(root,'docs','FISHING.md'),'# Pesca e rio\nUse `castLine`.\n');
    const third=await buildIndex(root);assert.equal(third.reparsed,1);assert.equal(third.reused,2);
    assert.equal(contextOf(third,'pesca',5).results[0].path,'packages/core/fishing.ts');
    assert.equal(findSymbols(third,'Fisher.cast')[0].kind,'method');
    assert.match(readSymbol(root,third,'castLine')[0].code,/castLine/);
    assert.ok(references(root,third,'castLine').references.some(r=>r.kind==='test'));
  }finally{rmSync(root,{recursive:true,force:true});}
});
test('context --fields projeta o pedido, nomeia campo desconhecido e sem a opção a linha volta inteira',async()=>{
  const root=fixture();
  try{
    const index=await buildIndex(root);
    const inteiro=contextOf(index,'pesca',5);
    assert.ok(inteiro.results.length>0);
    assert.ok(Object.keys(inteiro.results[0]).includes('symbols'),'sem --fields a linha vem inteira, como antes');
    assert.equal((inteiro as {unknownFields?:string[]}).unknownFields,undefined,'sem projeção não há campo desconhecido');
    const magro=contextOf(index,'pesca',5,{fields:['path','responsibility']});
    for(const row of magro.results)for(const key of Object.keys(row))
      assert.ok(['path','responsibility'].includes(key),`campo fora do pedido: ${key}`);
    assert.equal(magro.results.length,inteiro.results.length,'a projeção não tira nem põe arquivo');
    assert.deepEqual(magro._cut,inteiro._cut,'o corte é o mesmo com ou sem projeção');
    const fundo=contextOf(index,'pesca',10,{fields:['path','symbols.0.qualified']});
    assert.ok(fundo.results.some(r=>typeof (r as Record<string,unknown>)['symbols.0.qualified']==='string'),
      'caminho com ponto e índice vale como no query --fields');
    const desconhecido=contextOf(index,'pesca',5,{fields:['path','naoExiste']});
    assert.deepEqual((desconhecido as {unknownFields?:string[]}).unknownFields,['naoExiste'],
      'campo que não existe em nenhuma linha mostrada volta nomeado');
    // A recusa é a mesma do query: nome proibido e teto, sem corte calado.
    const recusa=await run(['context','pesca','--fields','__proto__','--json']);
    assert.equal(recusa.exit,EXIT.USAGE);
    assert.match((JSON.parse(recusa.text) as {error:{message:string}}).error.message,/campo proibido/);
  }finally{rmSync(root,{recursive:true,force:true});}
});
test('code read --lines lê só o pedaço do símbolo e code outline --fields escolhe os campos do mapa',async()=>{
  const root=mkdtempSync(join(tmpdir(),'freedom-linhas-'));
  mkdirSync(join(root,'packages','core'),{recursive:true});
  writeFileSync(join(root,'package.json'),JSON.stringify({version:'0.0.0'}));
  const corpo=Array.from({length:40},(_,i)=>`  // linha ${i+1} do corpo`).join('\n');
  writeFileSync(join(root,'packages','core','big.ts'),
    `/** Peça grande para o teste. */\nexport class Big{\n${corpo}\n}\nexport const pequeno=()=>1;\n`);
  try{
    const index=await buildIndex(root,{full:true});
    const classe=findSymbols(index,'Big')[0];
    assert.ok(classe.endLine-classe.line>30,'a peça tem corpo para ler um pedaço');
    // sem --lines: símbolo inteiro, como antes, e nenhum _slice
    const inteiro=readSymbol(root,index,'Big')[0] as unknown as {code:string;_slice?:unknown};
    assert.equal(inteiro._slice,undefined,'sem --lines nada de _slice');
    assert.ok(inteiro.code.includes('linha 1 do corpo'));
    // com --lines: só as linhas pedidas, e _slice diz o que veio
    const pedacos=readSymbol(root,index,'Big',12000,{lines:{from:classe.line+10,to:classe.line+14}});
    const pedaco=pedacos[0] as unknown as {code:string;_slice:{asked:{from:number;to:number};from:number;to:number;clamped:boolean;symbol:{line:number;endLine:number}}};
    assert.equal(pedaco._slice.asked.from,classe.line+10);assert.equal(pedaco._slice.from,classe.line+10);
    assert.equal(pedaco._slice.to,classe.line+14);assert.equal(pedaco._slice.clamped,false);
    assert.equal(pedaco.code.split('\n').length,5,'cinco linhas pedidas, cinco linhas devolvidas');
    assert.ok(pedaco.code.includes('linha 10 do corpo'));
    assert.equal(pedaco.code.includes('linha 1 do corpo'),false,'o que está fora da faixa não sai');
    // faixa maior que o símbolo é presa a ele e diz que prendeu
    const largo=readSymbol(root,index,'Big',12000,{lines:{from:1,to:9999}})[0] as unknown as {_slice:{from:number;to:number;clamped:boolean}};
    assert.equal(largo._slice.from,classe.line);assert.equal(largo._slice.to,classe.endLine);assert.equal(largo._slice.clamped,true);
    // faixa que não toca o símbolo é erro com as linhas dele, não lista vazia calada
    assert.throws(()=>readSymbol(root,index,'pequeno',12000,{lines:{from:1,to:2}}),/ficam fora do símbolo pequeno/);
    // o teto de caracteres continua valendo dentro do pedaço
    const curto=readSymbol(root,index,'Big',40,{lines:{from:classe.line+10,to:classe.line+14}})[0] as unknown as {code:string;truncated:boolean};
    assert.equal(curto.code.length,40);assert.equal(curto.truncated,true);
    // outline: sem --fields o mapa é o de sempre; com --fields só os campos pedidos
    const cheio=outline(index,'packages/core/big.ts') as unknown as {symbols:Record<string,unknown>[]};
    assert.ok(cheio.symbols[0].signature!==undefined,'sem --fields o símbolo do mapa vem inteiro');
    const magro=outline(index,'packages/core/big.ts',{fields:['name','line']}) as unknown as {symbols:Record<string,unknown>[];unknownFields?:string[]};
    assert.deepEqual(Object.keys(magro.symbols[0]),['name','line']);
    assert.equal(magro.unknownFields,undefined);
    const desconhecido=outline(index,'packages/core/big.ts',{fields:['name','naoExiste']}) as unknown as {unknownFields?:string[]};
    assert.deepEqual(desconhecido.unknownFields,['naoExiste'],'campo que não existe em nenhum símbolo volta nomeado');
    // --parts escolhe as partes do mapa: sem ela vêm todas; com ela só as pedidas
    const soSimbolos=outline(index,'packages/core/big.ts',{parts:['symbols'],fields:['name','line']}) as unknown as Record<string,unknown>;
    assert.deepEqual(Object.keys(soSimbolos),['path','bytes','estimatedTokens','responsibility','symbols']);
    const soDependencias=outline(index,'packages/core/big.ts',{parts:['imports','importers']}) as unknown as Record<string,unknown>;
    assert.deepEqual(Object.keys(soDependencias),['path','bytes','estimatedTokens','responsibility','imports','importers']);
    assert.equal(soDependencias.symbols,undefined,'símbolo não pedido não entra');
    assert.deepEqual(parseOutlineParts('symbols, symbols'),{ok:true,value:['symbols']});
    assert.equal(parseOutlineParts('symbols,naoExiste').ok,false);
  }finally{rmSync(root,{recursive:true,force:true});}
});
test('lista grande de objetos vem resumida com o tamanho, --lists full devolve inteira, e o olhar da partida não repete bloco',async()=>{
  const quadros=Array.from({length:150},(_,i)=>({x:i*48,y:0,w:48,h:64}));
  const resumo=sanitize({sprite:{frames:quadros}}) as {sprite:{frames:{_summary:string;length:number;sample:unknown[]}}};
  assert.equal(resumo.sprite.frames.length,150,'o resumo diz quantos itens a lista tem de verdade');
  assert.equal(resumo.sprite.frames.sample.length,3,'mostra 3 de exemplo em vez de cortar em 80 calado');
  assert.match(resumo.sprite.frames._summary,/resumida/);
  // lista pequena passa inteira e lista grande de primitivos continua resumida a partir de 80
  assert.equal((sanitize({passos:[{a:1},{a:2}]}) as {passos:unknown[]}).passos.length,2);
  const primos=Array.from({length:200},(_,i)=>i);
  assert.deepEqual(sanitize(primos),{_summary:'lista grande omitida',length:200,sample:primos.slice(0,12)});
  // --lists full devolve as listas inteiras, sem resumir nem cortar
  const cheia=sanitize({sprite:{frames:quadros}},0,'full') as {sprite:{frames:unknown[]}};
  assert.equal(cheia.sprite.frames.length,150);
  assert.equal((sanitize(primos,0,'full') as unknown[]).length,200);
  assert.deepEqual(parseLists('summary'),{ok:true,value:'summary'});
  assert.deepEqual(parseLists('full'),{ok:true,value:'full'});
  assert.equal(parseLists('meio').ok,false,'valor fora dos dois modos é erro nomeado');
  // consulta de morador com sprite grande: o resumo vale na resposta do query
  const root=mkdtempSync(join(tmpdir(),'freedom-listas-'));
  const file=join(root,'demo.freedom.json');
  const demo=JSON.parse(readFileSync(new URL('../examples/demo/demo.freedom.json',import.meta.url),'utf8'));
  demo.project.characters=[{id:'ana',name:'Ana',speed:5,scale:1,
    sprite:{image:'data:image/png;base64,AAAA',width:48,height:128,anchor:{x:0.5,y:1},
      frames:Array.from({length:24},(_,i)=>({x:(i%4)*12,y:Math.floor(i/4)*16,w:12,h:16})),animations:[]}}];
  writeFileSync(file,JSON.stringify(demo));
  try{
    const loaded=loadProject(file);
    const curto=queryProject(loaded,'resident','ana',{},30);
    const spriteCurto=(curto.results[0].data as {sprite:{frames:{_summary?:string;length?:number;sample?:unknown[]}}}).sprite;
    assert.equal(spriteCurto.frames.length,24);assert.equal(spriteCurto.frames.sample?.length,3);
    const inteiro=queryProject(loaded,'resident','ana',{},30,{lists:'full'});
    const spriteInteiro=(inteiro.results[0].data as {sprite:{frames:unknown[]}}).sprite;
    assert.equal(spriteInteiro.frames.length,24,'--lists full traz os 24 quadros, não um resumo');
    assert.ok(JSON.stringify(inteiro).length>JSON.stringify(curto).length,'o resumo ocupa menos que a lista inteira');
  }finally{rmSync(root,{recursive:true,force:true});}
  // olhar da partida: o bloco repetido em outra parte da mesma resposta sai e é dito
  const metrics={partial:false,activeMs:1};
  const monta=():Record<string,unknown>=>({
    page:{title:'T',runLog:{summary:{entries:2},last:[{seq:1}]}},
    inspection:{sections:[
      {id:'progression',data:{milestones:[1,2],metrics:{...metrics}}},
      {id:'progressionMetrics',data:{...metrics}},
      {id:'runLog',data:{summary:{entries:2},entries:[{seq:1},{seq:2}]}},
    ]},
  });
  const d=monta();const saiu=dropRepeatedInspection(d);
  assert.equal(saiu.length,2);
  const secoes=(d.inspection as {sections:{id:string;data:Record<string,unknown>}[]}).sections;
  assert.equal(secoes[0].data.metrics,undefined,'as métricas repetidas saem quando a seção de métricas veio junto');
  assert.deepEqual(secoes[0].data.milestones,[1,2],'o resto da seção fica');
  assert.equal((d.page as Record<string,unknown>).runLog,undefined);
  // pedir só uma das partes não tira nada: não há repetição na resposta
  const soUm:Record<string,unknown>={page:{title:'T',runLog:{summary:{entries:2}}},
    inspection:{sections:[{id:'progression',data:{metrics:{...metrics}}}]}};
  assert.deepEqual(dropRepeatedInspection(soUm),[]);
  assert.ok((soUm.page as {runLog?:unknown}).runLog!==undefined);
  // métricas diferentes não são repetição: as duas ficam
  const diferentes:Record<string,unknown>={inspection:{sections:[
    {id:'progression',data:{metrics:{a:1}}},{id:'progressionMetrics',data:{a:2}}]}};
  assert.deepEqual(dropRepeatedInspection(diferentes),[]);
});
test('query omite base64 e listas grandes; edit dry-run/apply/undo valida e detecta concorrência',()=>{
  assert.match(String(sanitize('data:image/png;base64,'+'a'.repeat(100))),/omitido/);
  const root=mkdtempSync(join(tmpdir(),'freedom-edit-'));
  const file=join(root,'demo.freedom.json');
  const demo=JSON.parse(readFileSync(new URL('../examples/demo/demo.freedom.json',import.meta.url),'utf8'));
  demo.project.economy={currencies:[{id:'moeda',name:'Moeda',icon:'m',initial:0}],items:[{id:'tenda',name:'Tenda',icon:'t',price:10,category:'other'}],inventory:{slots:9,start:{}},warehouse:{slots:9,start:{}}};
  writeFileSync(file,JSON.stringify(demo));
  try{
    const loaded=loadProject(file);
    assert.equal((queryProject(loaded,'item','tenda').results[0].data as {price:number}).price,10);
    const dry=editProject(file,'item','tenda',[['price',700]]);
    assert.equal(dry.dryRun,true);assert.equal(JSON.parse(readFileSync(file,'utf8')).project.economy.items[0].price,10);
    assert.throws(()=>editProject(file,'item','tenda',[['price',700]],{apply:true,expectHash:'velho'}),/mudou/);
    const applied=editProject(file,'item','tenda',[['price',700]],{apply:true});
    assert.equal(applied.changes[0].before,10);assert.equal(JSON.parse(readFileSync(file,'utf8')).project.economy.items[0].price,700);
    undoEdit(file);assert.equal(JSON.parse(readFileSync(file,'utf8')).project.economy.items[0].price,10);
  }finally{rmSync(root,{recursive:true,force:true});}
});
test('query --fields projeta só o pedido, nomeia campo desconhecido, sugere id próximo e respeita --limit honesto',async()=>{
  const root=mkdtempSync(join(tmpdir(),'freedom-query-fields-'));
  const file=join(root,'demo.freedom.json');
  const demo=JSON.parse(readFileSync(new URL('../examples/demo/demo.freedom.json',import.meta.url),'utf8'));
  const many=Array.from({length:150},(_,i)=>({id:`semente${i}`,name:`Semente ${i}`,icon:'s',price:i+1,category:i%2?'seed':'material',description:`semente comum numero ${i}`}));
  demo.project.economy={currencies:[{id:'moeda',name:'Moeda',icon:'m',initial:0}],items:[...many,{id:'tenda',name:'Tenda',icon:'t',price:10,category:'other',description:'barraca de pano'},{id:'berry',name:'Mirtilo',icon:'b',price:17,category:'crop'}],inventory:{slots:9,start:{}},warehouse:{slots:9,start:{}}};
  writeFileSync(file,JSON.stringify(demo));
  try{
    const loaded=loadProject(file);
    // sem --fields a saída é a de sempre: entidade inteira sanitizada
    const full=queryProject(loaded,'item','tenda');
    assert.equal((full.results[0].data as {description:string}).description,'barraca de pano');
    assert.equal(full.unknownFields,undefined);assert.equal(full.suggestions,undefined);
    assert.deepEqual(full._cut,{shown:1,total:1,truncated:false});
    // com --fields, só os campos pedidos
    const slim=queryProject(loaded,'item','tenda',{},30,{fields:['price','category']});
    assert.deepEqual(slim.results[0].data,{price:10,category:'other'});
    assert.equal(JSON.stringify(slim).includes('barraca'),false);
    // a origem é campo da linha, não do dado: com --fields só volta se for pedida, e então
    // não vira campo desconhecido; sem --fields a linha continua id, origin, data
    assert.deepEqual(Object.keys(slim.results[0]),['id','data'],'sem pedir, a origem não volta');
    assert.equal(slim.unknownFields,undefined);
    const comOrigem=queryProject(loaded,'item','tenda',{},30,{fields:['origin','price']});
    assert.deepEqual(Object.keys(comOrigem.results[0]),['id','origin','data']);
    assert.equal(typeof comOrigem.results[0].origin,'string');
    assert.equal(comOrigem.unknownFields,undefined,'origin é campo da linha, não desconhecido');
    assert.deepEqual(Object.keys(full.results[0]),['id','origin','data'],'sem --fields a linha é a de sempre');
    // caminho com ponto e índice de lista
    assert.deepEqual(queryProject(loaded,'map',undefined,{},1,{fields:['width','tiles.0']}).results[0].data,{width:16,'tiles.0':'ts-base-0'});
    // campo que não existe em nenhuma linha volta nomeado
    const unknown=queryProject(loaded,'item','tenda',{},30,{fields:['price','naoExiste']});
    assert.deepEqual(unknown.unknownFields,['naoExiste']);
    assert.deepEqual(unknown.results[0].data,{price:10});
    // id errado sugere o id certo; id certo filtrado para fora não sugere
    const near=queryProject(loaded,'item','tend');
    assert.deepEqual(near.results,[]);assert.deepEqual(near.suggestions,['tenda']);
    // o nome também guia a sugestão e a resposta traz o id dele (mirti acha Mirtilo, id berry)
    assert.deepEqual(queryProject(loaded,'item','mirti').suggestions,['berry']);
    const filtered=queryProject(loaded,'item','tenda',{category:'seed'});
    assert.deepEqual(filtered.results,[]);assert.equal(filtered.suggestions,undefined);
    // --limit honesto: 150 linhas mostram 150 (o teto escondido de 100 saiu)
    const cut=queryProject(loaded,'item',undefined,{},150);
    assert.equal(cut.results.length,150);
    assert.deepEqual(cut._cut,{shown:150,total:152,truncated:true});
    // teto e formato de --fields recusam nomeando, sem corte silencioso
    assert.equal(parseQueryFields('__proto__').ok,false);
    assert.equal(parseQueryFields('profile..traits').ok,false);
    assert.equal(parseQueryFields(Array.from({length:21},(_,i)=>`campo${i}`).join(',')).ok,false);
    assert.deepEqual(parseQueryFields('price, price'),{ok:true,value:['price']});
    // CLI: --fields chega ao resultado, palavra sobrando e campo proibido são erro de uso
    const cli=await run(['query','item','tenda','--project',file,'--fields','price','--json']);
    assert.equal(cli.exit,0);
    assert.deepEqual((JSON.parse(cli.text) as {results:{data:Record<string,unknown>}[]}).results[0].data,{price:10});
    assert.equal((await run(['query','item','tenda','sobra','--project',file,'--json'])).exit,EXIT.USAGE);
    assert.equal((await run(['query','item','--fields','__proto__','--project',file,'--json'])).exit,EXIT.USAGE);
  }finally{rmSync(root,{recursive:true,force:true});}
});
test('CLI expõe context/code/query/edit/test/benchmark no help',async()=>{
  const help=await run(['--help','--json']);const data=help.data as {phases:{ready:string[];done:number[];optional:number[];now?:number}};
  for(const cmd of ['context','code','query','edit','test','benchmark'])assert.ok(data.phases.ready.includes(cmd),cmd);
  assert.deepEqual(data.phases.done,[0,1,2,3,4,5,6,7,8,9,10,12],'ajuda não diz mais fase 5: 0-10 e 12 feitas');
  assert.deepEqual(data.phases.optional,[11]);assert.equal(data.phases.now,undefined);
  const helpText=(await run(['--help'])).text;
  assert.match(helpText,/benchmark \[--project <arquivo>\] \[--repeat N\] \[--out <pasta\|arquivo\.json>\]/);
  assert.match(helpText,/TypeScript, permissão de gravar, sessões/,'doctor da ajuda lista o que o doctor confere');
});
test('edit batch: dry-run não grava, inválida não grava nenhuma, apply grava todas e um undo restaura tudo',()=>{
  const root=mkdtempSync(join(tmpdir(),'freedom-batch-'));
  const file=join(root,'demo.freedom.json');
  const demo=JSON.parse(readFileSync(new URL('../examples/demo/demo.freedom.json',import.meta.url),'utf8'));
  demo.project.economy={currencies:[{id:'moeda',name:'Moeda',icon:'m',initial:0}],
    items:[{id:'tenda',name:'Tenda',icon:'t',price:10,category:'other'},{id:'corda',name:'Corda',icon:'c',price:5,category:'other'}],
    inventory:{slots:9,start:{}},warehouse:{slots:9,start:{}}};
  writeFileSync(file,JSON.stringify(demo));
  const read=()=>JSON.parse(readFileSync(file,'utf8'));
  try{
    const ops=parseBatchOps([{kind:'item',id:'tenda',set:{price:700}},{collection:'item',id:'corda',set:['price=50']},{kind:'map',id:'main',set:{tileSize:48}}]);
    const dry=editBatch(file,ops);
    assert.equal(dry.dryRun,true);assert.equal(dry.operations.length,3);
    assert.equal(dry.operations[0].changes[0].before,10);assert.equal(dry.operations[0].changes[0].after,700);
    assert.equal(read().project.economy.items[0].price,10,'dry-run do lote não grava');
    assert.throws(()=>editBatch(file,parseBatchOps([{kind:'item',id:'tenda',set:{price:1}},{kind:'item',id:'fantasma',set:{price:2}}]),{apply:true}),
      /operação 2 do lote.*não encontrado: fantasma/);
    assert.equal(read().project.economy.items[0].price,10,'lote com uma inválida não grava nenhuma');
    assert.throws(()=>editBatch(file,parseBatchOps([{kind:'item',id:'tenda',set:{price:1}},{kind:'item',id:'tenda',set:{price:2}}])),/repete o campo price/);
    assert.throws(()=>editBatch(file,ops,{apply:true,expectHash:'velho'}),/mudou/);
    assert.throws(()=>parseBatchOps([{kind:'item',id:'tenda',set:{}}]),/nenhum campo/);
    assert.throws(()=>editBatch(file,Array.from({length:101},(_,i)=>({kind:'item',id:'tenda',assignments:[['campo'+i,1]] as [string,unknown][]}))),/teto de 100/);
    const applied=editBatch(file,ops,{apply:true});
    assert.equal(applied.dryRun,false);
    assert.equal(read().project.economy.items[0].price,700);
    assert.equal(read().project.economy.items[1].price,50);
    assert.equal(read().project.scene.tileSize,48);
    undoEdit(file);
    assert.equal(read().project.economy.items[0].price,10,'um undo restaura o lote inteiro');
    assert.equal(read().project.economy.items[1].price,5);
    assert.equal(read().project.scene.tileSize,32);
    assert.throws(()=>editProject(file,'skill','pesca',[['maxLevel',7]]),/coleção desconhecida: skill/,
      'skill não é dado de projeto (catálogo em código): recusa nomeando as coleções, não "não encontrado"');
  }finally{rmSync(root,{recursive:true,force:true});}
});
test('cache do projeto validado não serve conteúdo velho, project inspect projeta campos e as referências da edição vêm resumidas',async()=>{
  const root=mkdtempSync(join(tmpdir(),'freedom-cache-'));
  const cacheDir=join(root,'cache'),file=join(root,'demo.freedom.json'),profile=join(root,'media','progression.json');
  mkdirSync(join(root,'media'),{recursive:true});
  const demoBase=()=>JSON.parse(readFileSync(new URL('../examples/demo/demo.freedom.json',import.meta.url),'utf8'));
  const demo=demoBase();
  demo.project.economy={currencies:[{id:'moeda',name:'Moeda',icon:'m',initial:0}],
    items:[{id:'tenda',name:'Tenda',icon:'t',price:10,category:'other'}],
    inventory:{slots:9,start:{}},warehouse:{slots:9,start:{}}};
  // um morador que gosta de 'tenda' 12 vezes: a edição da tenda passa de 10 referências
  demo.project.characters=[{id:'ana',name:'Ana',speed:5,scale:1,
    profile:{about:'Gosta de tenda.',traits:['Calma'],favorite:'tenda',
      liked:Array.from({length:12},()=>'tenda'),disliked:'tenda'}}];
  writeFileSync(file,JSON.stringify(demo));
  writeFileSync(profile,JSON.stringify({version:1,milestones:{list:[{name:'Começo'}]}}) ,'utf8');
  try{
    // 1) cache: primeira leitura valida e grava; a segunda devolve o mesmo projeto
    const a=loadProject(file,undefined,{cache:true,cacheDir});
    assert.equal(readdirSync(cacheDir).filter(f=>f.endsWith('.bin')).length,1,'o cache grava um arquivo por projeto');
    const b=loadProject(file,undefined,{cache:true,cacheDir});
    assert.equal(b.hash,a.hash);
    assert.equal((b.project.economy!.items[0] as {price:number}).price,10);
    // 2) só o carimbo mudou (mesmo conteúdo): continua valendo o que está guardado
    const carimbo=new Date(Date.now()+5000);
    utimesSync(file,carimbo,carimbo);
    assert.equal(loadProject(file,undefined,{cache:true,cacheDir}).hash,a.hash);
    // 3) conteúdo mudou: o cache não serve, revalida e devolve o valor novo
    demo.project.economy.items[0].price=700;
    writeFileSync(file,JSON.stringify(demo));
    const c=loadProject(file,undefined,{cache:true,cacheDir});
    assert.equal((c.project.economy!.items[0] as {price:number}).price,700,'arquivo mudou: revalida e devolve o valor novo');
    assert.notEqual(c.hash,a.hash);
    // 4) o perfil também invalida o cache (preço efetivo vem dele)
    writeFileSync(profile,JSON.stringify({version:1,milestones:{list:[{name:'Começo'}]},itemPrices:{tenda:55}}),'utf8');
    const d=loadProject(file,undefined,{cache:true,cacheDir});
    assert.equal((d.project.economy!.items[0] as {price:number}).price,55,'perfil mudou: o cache do projeto não tapa o preço efetivo novo');
    // 5) arquivo inválido com cache no disco continua dando erro (o cache não pula validação)
    writeFileSync(file,JSON.stringify({schemaVersion:1,project:{id:'x'}}));
    assert.throws(()=>loadProject(file,undefined,{cache:true,cacheDir}));
    // 6) projeto pequeno sem pedir cache não grava nada (pasta própria, sem perfil ao lado)
    const outraPasta=join(root,'sem-perfil');mkdirSync(outraPasta,{recursive:true});
    const outro=join(outraPasta,'demo.freedom.json');
    writeFileSync(outro,JSON.stringify(demoBase()));
    const antes=readdirSync(cacheDir).length;
    loadProject(outro);
    assert.equal(readdirSync(cacheDir).length,antes,'projeto pequeno não grava cache');
  }finally{rmSync(root,{recursive:true,force:true});}
  // 7) project inspect --fields: só os campos pedidos, caminho com ponto vale, desconhecido nomeado
  const rel=projectFields({id:'p',title:'T',scene:{width:10,height:20},modules:[{id:'phaser'}]},['id','scene.width','naoExiste']);
  assert.deepEqual(rel.value,{id:'p','scene.width':10});
  assert.deepEqual(rel.unknownFields,['naoExiste']);
  // 8) referências da edição: lista comprida vira resumo com tamanho e 3 exemplos; --lists full traz inteira
  const root2=mkdtempSync(join(tmpdir(),'freedom-refs-'));
  const file2=join(root2,'demo.freedom.json');
  const demo2=JSON.parse(readFileSync(new URL('../examples/demo/demo.freedom.json',import.meta.url),'utf8'));
  demo2.project.economy={currencies:[{id:'moeda',name:'Moeda',icon:'m',initial:0}],
    items:[{id:'tenda',name:'Tenda',icon:'t',price:10,category:'other'}],
    inventory:{slots:9,start:{}},warehouse:{slots:9,start:{}}};
  demo2.project.characters=[{id:'ana',name:'Ana',speed:5,scale:1,
    profile:{about:'Gosta de tenda.',traits:['Calma'],favorite:'tenda',
      liked:Array.from({length:12},()=>'tenda'),disliked:'tenda'}}];
  writeFileSync(file2,JSON.stringify(demo2));
  try{
    const curto=editProject(file2,'item','tenda',[['price',700]]);
    const refs=curto.references as {_summary:string;length:number;sample:string[]};
    assert.ok(!Array.isArray(curto.references),'lista comprida vem resumida, não inteira');
    assert.match(refs._summary,/referências/);assert.ok(refs.length>10);assert.equal(refs.sample.length,3);
    const inteiro=editProject(file2,'item','tenda',[['price',700]],{lists:'full'});
    assert.ok(Array.isArray(inteiro.references),'--lists full traz a lista inteira');
    assert.equal((inteiro.references as string[]).length,refs.length);
    assert.ok(JSON.stringify(curto).length<JSON.stringify(inteiro).length,'o resumo ocupa menos que a lista inteira');
  }finally{rmSync(root2,{recursive:true,force:true});}
});
test('benchmark mede as tarefas de referência em dry-run, pula sem dado com motivo e não grava nada',async()=>{
  const root=mkdtempSync(join(tmpdir(),'freedom-benchmark-'));
  mkdirSync(join(root,'media'),{recursive:true});
  const file=join(root,'demo.freedom.json'),profile=join(root,'media','progression.json');
  const demo=JSON.parse(readFileSync(new URL('../examples/demo/demo.freedom.json',import.meta.url),'utf8'));
  demo.project.economy={currencies:[{id:'moeda',name:'Moeda',icon:'m',initial:0}],
    items:[{id:'tenda',name:'Tenda',icon:'t',price:10,category:'other'},{id:'corda',name:'Corda',icon:'c',price:5,category:'other'}],
    inventory:{slots:9,start:{}},warehouse:{slots:9,start:{}}};
  // um morador com sprite de 24 quadros: a consulta de moradores mede o resumo das listas.
  demo.project.characters=[{id:'ana',name:'Ana',speed:5,scale:1,
    sprite:{image:'data:image/png;base64,AAAA',width:48,height:128,anchor:{x:0.5,y:1},
      frames:Array.from({length:24},(_,i)=>({x:(i%4)*12,y:Math.floor(i/4)*16,w:12,h:16})),animations:[]}}];

  writeFileSync(file,JSON.stringify(demo));
  writeFileSync(profile,JSON.stringify({version:1,milestones:{list:[{name:'Começo'}]},itemPrices:{tenda:10}})+'\n');
  const baseBefore=readFileSync(file,'utf8'),profileBefore=readFileSync(profile,'utf8');
  try{
    const bench=await run(['benchmark','--project',file,'--repeat','2','--json']);
    assert.equal(bench.exit,0);
    const data=bench.data as {repeat:number;tasks:Record<string,{ms?:number;outputBytes?:number;printedBytes?:number;estimatedTokens?:number;printedEstimatedTokens?:number;skipped?:boolean;reason?:string}>;
      totals:{measuredTasks:number;skippedTasks:number;outputBytes:number;printedBytes:number;referenceDumpBytes:number}};
    assert.equal(data.repeat,2);
    // tenda tem override do perfil: a edição da base mede na corda, a do perfil na tenda.
    for(const name of ['context','codeFind','codeRead','codeReadSlice','codeOutlineFields','codeOutlineParts','validateProject','queryMap','queryItem','queryFields','queryResidents','editDryRun','editBatchDryRun','editProgressionDryRun','promptToPrototype','promptToPrototypeEn']){
      assert.equal(typeof data.tasks[name].ms,'number',name);
      assert.ok((data.tasks[name].outputBytes??0)>0,name);
      assert.ok((data.tasks[name].estimatedTokens??0)>0,name);
      assert.ok((data.tasks[name].printedBytes??0)>=(data.tasks[name].outputBytes??0),`${name}: o impresso nunca é menor que o compacto`);
    }
    assert.equal(data.totals.measuredTasks,16);assert.equal(data.totals.skippedTasks,0);
    assert.ok(data.totals.outputBytes>0&&data.totals.referenceDumpBytes>0);
    // Medição honesta: a resposta que a CLI escreve com --json recuado é maior que o JSON
    // compacto, e é o tamanho que uma IA lê de verdade quando não pede --compact.
    const ctx=data.tasks.context;
    assert.ok((ctx.printedBytes??0)>(ctx.outputBytes??0),'o recuo aparece no tamanho impresso');
    assert.equal(ctx.printedEstimatedTokens,Math.ceil((ctx.printedBytes??0)/4),'tokens impressos são caracteres/4, como os outros');
    assert.ok(data.totals.printedBytes>data.totals.outputBytes,'os totais também mostram os dois tamanhos');
    // A consulta enxuta por campos mede a lista de 200 itens só com preço e categoria.
    assert.ok((data.tasks.queryFields.outputBytes??0)>0);
    assert.equal(readFileSync(file,'utf8'),baseBefore,'benchmark não grava na base');
    assert.equal(readFileSync(profile,'utf8'),profileBefore,'benchmark não grava no perfil');
    // Sem perfil e sem itens (demo pura): tarefa pulada nomeia o motivo, não finge número.
    const bare=await run(['benchmark','--repeat','1','--json']);
    const bareData=bare.data as typeof data;
    assert.equal(bareData.tasks.editProgressionDryRun.skipped,true);
    assert.match(bareData.tasks.editProgressionDryRun.reason??'',/sem perfil/);
    assert.equal(bareData.tasks.editDryRun.skipped,true);
    assert.ok(bareData.totals.skippedTasks>=3);
    // Repetição fora da faixa declarada é erro de uso, não grampeada.
    assert.equal((await run(['benchmark','--repeat','0','--json'])).exit,2);
    assert.equal((await run(['benchmark','--repeat','21','--json'])).exit,2);
    // --out <pasta>: arquivo com data-hora no nome, conteúdo igual à resposta,
    // segunda medição na mesma pasta não sobrescreve a primeira.
    const outDir=join(root,'medicoes');
    const saved=await run(['benchmark','--project',file,'--repeat','1','--out',outDir,'--json']);
    assert.equal(saved.exit,0);
    const savedData=saved.data as {savedTo:string;measuredAt:string};
    assert.match(savedData.savedTo,/benchmark-\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-\d{3}Z\.json$/);
    assert.deepEqual(JSON.parse(readFileSync(savedData.savedTo,'utf8')),savedData,'arquivo salvo é a medição devolvida');
    const saved2=await run(['benchmark','--project',file,'--repeat','1','--out',outDir,'--json']);
    assert.equal(saved2.exit,0);
    assert.notEqual((saved2.data as {savedTo:string}).savedTo,savedData.savedTo);
    assert.equal(readdirSync(outDir).filter(f=>f.startsWith('benchmark-')).length,2,'nenhuma medição sobrescrita');
    assert.equal(readFileSync(file,'utf8'),baseBefore,'--out não grava no projeto');
    assert.equal(readFileSync(profile,'utf8'),profileBefore,'--out não grava no perfil');
    // --out <arquivo.json> ocupado: recusa nomeada antes de medir, conteúdo intacto.
    const exact=join(root,'medicao.json');writeFileSync(exact,'anterior\n');
    const refused=await run(['benchmark','--project',file,'--out',exact,'--json']);
    assert.equal(refused.exit,2);assert.match(JSON.stringify(refused.data),/não será sobrescrito/);
    assert.equal(readFileSync(exact,'utf8'),'anterior\n');
    // Doctor usa o mesmo --out (par da medição no PC): pasta datada e exato novo.
    const doc=await run(['doctor','--no-browser','--out',outDir,'--json']);
    const docData=doc.data as {action:string;savedTo:string;measuredAt:string};
    assert.equal(docData.action,'doctor');assert.ok(docData.measuredAt);
    assert.match(docData.savedTo,/doctor-\d{4}-.*\.json$/);
    assert.deepEqual(JSON.parse(readFileSync(docData.savedTo,'utf8')),docData);
    const docExact=join(root,'doctor.json');
    assert.ok((await run(['doctor','--no-browser','--out',docExact,'--json'])).data);
    const docRefused=await run(['doctor','--no-browser','--out',docExact,'--json']);
    assert.equal(docRefused.exit,2,'doctor também não sobrescreve medição anterior');
  }finally{rmSync(root,{recursive:true,force:true});}
});
test('benchmark compare: delta por tarefa e totais, regressão destacada, pulada/só de um lado sem delta inventado',async()=>{
  const root=mkdtempSync(join(tmpdir(),'freedom-benchmark-compare-'));
  const bench=(measuredAt:string,platform:string,tasks:unknown,totals:unknown)=>
    ({ok:true,action:'benchmark',measuredAt,platform,node:'v24.0.0',repeat:5,
      project:{file:'/jogo/demo.freedom.json'},tasks,totals});
  const before=join(root,'antes.json'),after=join(root,'depois.json');
  writeFileSync(before,JSON.stringify(bench('2027-01-01T10:00:00.000Z','linux-x64',{
    context:{ms:100,outputBytes:1000,estimatedTokens:250,printedBytes:1500,printedEstimatedTokens:375},
    queryMap:{ms:10,outputBytes:0,estimatedTokens:0,printedBytes:0,printedEstimatedTokens:0},
    editDryRun:{skipped:true,reason:'projeto sem item com preço editável na base'},
    soAntes:{ms:5,outputBytes:50,estimatedTokens:13}},
    {measuredTasks:3,skippedTasks:1,outputBytes:1050,estimatedTokens:263,referenceDumpBytes:9000})));
  writeFileSync(after,JSON.stringify(bench('2027-01-02T10:00:00.000Z','win32-x64',{
    context:{ms:80,outputBytes:1200,estimatedTokens:300,printedBytes:1800,printedEstimatedTokens:450},
    queryMap:{ms:10,outputBytes:40,estimatedTokens:10,printedBytes:60,printedEstimatedTokens:15},
    editDryRun:{ms:7,outputBytes:200,estimatedTokens:50},
    soDepois:{ms:3,outputBytes:30,estimatedTokens:8}},
    {measuredTasks:4,skippedTasks:0,outputBytes:1470,estimatedTokens:368,referenceDumpBytes:9000})));
  const beforeText=readFileSync(before,'utf8'),afterText=readFileSync(after,'utf8');
  try{
    const cmp=await run(['benchmark','compare',before,after,'--json']);
    assert.equal(cmp.exit,0);
    const data=cmp.data as {action:string;tasks:Record<string,{status:string;regression?:boolean;skippedIn?:string;reason?:string;
      ms?:{before:number;after:number;delta:number;deltaPct:number|null;regression:boolean};
      outputBytes?:{delta:number;deltaPct:number|null};printedBytes?:{delta:number;deltaPct:number|null}}>;
      totals:{outputBytes:{delta:number;deltaPct:number};referenceDumpBytes:{delta:number};printedBytes?:{delta:number}};
      summary:{compared:number;regressions:string[];totalsRegression:boolean};warnings:string[]};
    assert.equal(data.action,'benchmark.compare');
    assert.equal(data.tasks.context.ms?.delta,-20);assert.equal(data.tasks.context.ms?.deltaPct,-20);
    assert.equal(data.tasks.context.outputBytes?.delta,200,'bytes piorou mesmo com ms melhor');
    assert.equal(data.tasks.context.regression,true,'regressão destacada por tarefa');
    assert.equal(data.tasks.queryMap.outputBytes?.deltaPct,null,'base zero: percentual null, não infinito');
    assert.equal(data.tasks.editDryRun.status,'skipped');assert.equal(data.tasks.editDryRun.skippedIn,'before');
    assert.match(data.tasks.editDryRun.reason??'',/sem item/);
    assert.equal(data.tasks.soAntes.status,'onlyBefore');assert.equal(data.tasks.soDepois.status,'onlyAfter');
    assert.equal(data.totals.outputBytes.delta,420);assert.equal(data.totals.referenceDumpBytes.delta,0);
    assert.equal(data.summary.compared,2);assert.deepEqual(data.summary.regressions,['context','queryMap']);
    assert.equal(data.summary.totalsRegression,true);
    assert.ok(data.warnings.some(w=>/Plataformas diferentes/.test(w)),'avisa máquina diferente');
    // O tamanho impresso (com recuo) entra quando os dois lados o têm; total que falta
    // em uma das medições não vira número inventado.
    assert.equal(data.tasks.context.printedBytes?.delta,300,'impresso também é comparado');
    assert.equal(data.tasks.queryMap.printedBytes?.deltaPct,null,'base zero no impresso também é null');
    assert.equal(data.totals.printedBytes,undefined,'totais sem o campo no arquivo não inventam delta');
    // Lista de tarefas diferente: o total soma coisas diferentes e o aviso diz isso.
    assert.ok(data.warnings.some(w=>/Lista de tarefas diferente/.test(w)&&/soAntes/.test(w)&&/soDepois/.test(w)),
      'avisa quando uma tarefa só existe de um lado');
    const human=await run(['benchmark','compare',before,after]);
    assert.match(human.text,/REGRESSÃO context/);assert.match(human.text,/editDryRun: pulada em antes/);
    assert.equal(readFileSync(before,'utf8'),beforeText,'compare não grava nos arquivos comparados');
    assert.equal(readFileSync(after,'utf8'),afterText);
    // Recusas nomeadas, sem fingir número.
    const doctor=join(root,'doctor.json');writeFileSync(doctor,JSON.stringify({action:'doctor',measuredAt:'2027-01-01T10:00:00.000Z'}));
    const wrong=await run(['benchmark','compare',doctor,after,'--json']);
    assert.equal(wrong.exit,2);assert.match(JSON.stringify(wrong.data),/não é medição de benchmark.*doctor/);
    const broken=join(root,'quebrado.json');writeFileSync(broken,'{não é json');
    assert.equal((await run(['benchmark','compare',broken,after,'--json'])).exit,2);
    assert.match(JSON.stringify((await run(['benchmark','compare',broken,after,'--json'])).data),/JSON inválido/);
    const missing=await run(['benchmark','compare',join(root,'nada.json'),after,'--json']);
    assert.equal(missing.exit,11);assert.match(JSON.stringify(missing.data),/não encontrada/);
    const noTotals=join(root,'sem-totais.json');
    writeFileSync(noTotals,JSON.stringify({action:'benchmark',measuredAt:'2027-01-01T10:00:00.000Z',tasks:{}}));
    assert.match(JSON.stringify((await run(['benchmark','compare',noTotals,after,'--json'])).data),/sem o campo totals/);
    assert.equal((await run(['benchmark','compare',before,'--json'])).exit,2,'falta um arquivo');
    assert.equal((await run(['benchmark','compare',before,after,'--out',root,'--json'])).exit,2,'--out não vale no compare');
    assert.equal((await run(['benchmark','compare',before,after,'--repeat','5','--json'])).exit,2);
    const unknown=await run(['benchmark','comparar',before,after,'--json']);
    assert.equal(unknown.exit,2);assert.match(JSON.stringify(unknown.data),/Palavra desconhecida no benchmark/);
  }finally{rmSync(root,{recursive:true,force:true});}
});
test('edit progression: preço/custo/marco granulares, dry-run padrão, só o perfil grava, undo e recusas',async()=>{
  const root=mkdtempSync(join(tmpdir(),'freedom-progression-'));
  mkdirSync(join(root,'media'),{recursive:true});
  const file=join(root,'demo.freedom.json'),profile=join(root,'media','progression.json');
  const demo=JSON.parse(readFileSync(new URL('../examples/demo/demo.freedom.json',import.meta.url),'utf8'));
  demo.project.economy={currencies:[{id:'moeda',name:'Moeda',icon:'m',initial:0}],
    items:[{id:'tenda',name:'Tenda',icon:'t',price:10,category:'other'},{id:'corda',name:'Corda',icon:'c',price:5,category:'other'}],
    buildings:[{id:'casa',name:'Casa',icon:'h',category:'casas',w:2,h:2,cost:[{item:'corda',count:1}],hours:2,builders:1,pack:'ilha',prop:'casa'}],
    inventory:{slots:9,start:{}},warehouse:{slots:9,start:{}},
    shop:{title:'Loja',currency:'moeda',offers:[{item:'tenda',name:'Tenda',price:10,count:1}]}};
  writeFileSync(file,JSON.stringify(demo));
  const authored={version:1,
    milestones:{list:[{name:'Começo'},{name:'Segundo',day:5}],buildings:{casa:2},
      origins:{'building:casa':{source:'milestone',milestone:2}}},
    itemPrices:{tenda:10},offers:{tenda:{price:10,count:1}},
    buildings:{casa:{hours:4,cost:[{item:'corda',count:2}]}},inventory:{corda:1}};
  writeFileSync(profile,JSON.stringify(authored,null,2)+'\n');
  const readProfile=()=>JSON.parse(readFileSync(profile,'utf8'));
  const baseBefore=readFileSync(file,'utf8');
  try{
    const loaded=loadProject(file);
    assert.equal(loaded.progressionFile,profile);
    assert.ok(loaded.progressionHash,'hash do perfil exposto para concorrência');
    // Dry-run: diff compacto, nada grava.
    const dry=editProgression(file,'itemPrices',[['tenda',12]]);
    assert.equal(dry.dryRun,true);assert.equal(dry.changes[0].path,'itemPrices.tenda');
    assert.equal(dry.changes[0].before,10);assert.equal(dry.changes[0].after,12);
    assert.equal(readProfile().itemPrices.tenda,10,'dry-run do perfil não grava');
    // Apply: grava só o perfil; base intacta; query mostra valor efetivo e origem.
    const applied=editProgression(file,'offers.tenda',[['price',15]],{apply:true});
    assert.equal(applied.dryRun,false);assert.equal(readProfile().offers.tenda.price,15);
    assert.equal(readFileSync(file,'utf8'),baseBefore,'apply do perfil não toca a base');
    assert.equal((queryProject(loadProject(file),'offer','tenda').results[0].data as {price:number}).price,15);
    assert.match(String(queryProject(loadProject(file),'offer','tenda').results[0].origin),/progression\.json#offers\.tenda/);
    // Undo acha o perfil (edição mais recente) e restaura o texto original.
    undoLastEdit(file);assert.equal(readProfile().offers.tenda.price,10);
    // Custo/horas da construção e dia do marco, sem abrir o JSON inteiro.
    editProgression(file,'buildings.casa',[['hours',6],['cost',[{item:'corda',count:3}]]],{apply:true});
    assert.equal(readProfile().buildings.casa.hours,6);assert.equal(readProfile().buildings.casa.cost[0].count,3);
    undoEdit(profile);
    const marco=editProgression(file,'milestones.list.1',[['day',7]],{apply:true});
    assert.equal(marco.changes[0].before,5);assert.equal(readProfile().milestones.list[1].day,7);
    assert.deepEqual(readProfile().milestones.origins,authored.milestones.origins,'origem explícita de desbloqueio preservada');
    undoEdit(profile);assert.equal(readProfile().milestones.list[1].day,5);
    // Recusas nomeadas, sem gravar: hash, schema, id desconhecido, caminho proibido, null.
    assert.throws(()=>editProgression(file,'itemPrices',[['tenda',1]],{apply:true,expectHash:'velho'}),/Perfil de progressão mudou/);
    assert.throws(()=>editProgression(file,'itemPrices',[['tenda',-1]],{apply:true}),/inválido, nada gravado/);
    assert.throws(()=>editProgression(file,'itemPrices',[['fantasma',1]],{apply:true}),/item desconhecido na base: fantasma/);
    assert.throws(()=>editProgression(file,'buildings.fantasma',[['hours',1]],{apply:true}),/construção desconhecida na base: fantasma/);
    assert.throws(()=>editProgression(file,'milestones',[['__proto__.x',1]]),/segmento proibido/);
    assert.throws(()=>editProgression(file,'version',[['x',2]]),/segmento proibido|seção de progressão desconhecida/);
    assert.throws(()=>editProgression(file,'offers.tenda',[['price',null]]),/null não apaga/);
    assert.throws(()=>editProgression(file,'milestones.list.9',[['day',1]]),/índice fora da lista/);
    // Armadilha de dado nasce recusada na validação do perfil (auditProgression
    // ligada em applyProgression): origem para conquista inexistente, recompensa
    // duplicada e future available sem sistema real, sem gravar nada.
    assert.throws(()=>editProgression(file,'milestones.origins',
      [['building:casa',{source:'achievement',ref:'missing'}]],{apply:true}),
      /armadilha de dado.*building:casa.*inexistente: missing/);
    assert.throws(()=>editProgression(file,'milestones',[['achievements',[
      {id:'a',name:'A',condition:{all:[{kind:'tally',of:'harvest',label:'X',count:1}]},rewards:{house:['shared']}},
      {id:'b',name:'B',condition:{all:[{kind:'tally',of:'sales',label:'Y',count:1}]},rewards:{house:['shared']}}]]],
      {apply:true}),/armadilha de dado.*house:shared.*concedida por/);
    assert.throws(()=>editProgression(file,'milestones',[['future',[
      {id:'porto',name:'Porto',milestone:5,kind:'place',state:'available'}]]],{apply:true}),
      /armadilha de dado.*future porto.*sem ref/);
    assert.deepEqual(readProfile().milestones.origins,authored.milestones.origins,
      'edição com armadilha não grava: origem autoral intacta');
    assert.equal(readProfile().milestones.achievements,undefined,'recompensa duplicada não gravou');
    assert.equal(readProfile().itemPrices.tenda,10,'recusa não grava nada');
    // Lote só de progressão: uma inválida não grava nenhuma; válido grava e um undo restaura.
    const ops=parseProgressionBatchOps([{path:'itemPrices',set:{tenda:20}},{path:'buildings.casa',set:['hours=8']}]);
    assert.throws(()=>editProgressionBatch(file,parseProgressionBatchOps([{path:'itemPrices',set:{tenda:20}},{path:'offers.fantasma',set:{price:1}}]),{apply:true}),
      /operação 2 do lote de progressão.*oferta desconhecido na base: fantasma/);
    assert.equal(readProfile().itemPrices.tenda,10,'lote de progressão com inválida não grava nenhuma');
    assert.throws(()=>parseProgressionBatchOps([{kind:'item',id:'tenda',set:{price:1}}]),/lote misto/);
    editProgressionBatch(file,ops,{apply:true});
    assert.equal(readProfile().itemPrices.tenda,20);assert.equal(readProfile().buildings.casa.hours,8);
    undoLastEdit(file);
    assert.equal(readProfile().itemPrices.tenda,10,'um undo restaura o lote de progressão inteiro');
    assert.equal(readProfile().buildings.casa.hours,4);
    // CLI: mesmo caminho, dry-run padrão.
    const cli=await run(['edit','progression','itemPrices','--project',file,'--set','tenda=33','--json']);
    assert.equal(cli.exit,0);assert.equal((cli.data as {dryRun:boolean}).dryRun,true);
    assert.equal(readProfile().itemPrices.tenda,10,'CLI dry-run não grava');
  }finally{rmSync(root,{recursive:true,force:true});}
});
