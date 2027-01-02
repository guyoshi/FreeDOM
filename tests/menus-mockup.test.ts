import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {newGame} from './fixtures/island-game.ts';
import {Game} from '../packages/core/game.ts';
import {buildingSchema} from '../packages/core/construction.ts';

const read=(path:string)=>readFileSync(new URL('../'+path,import.meta.url),'utf8');

test('mockup: perfil, relacionamentos, mapa e construir usam os blocos do mockup',()=>{
  const hud=read('packages/runtime-phaser/game-hud.ts'),css=read('packages/runtime-phaser/game-hud.css');
  // D7: os rótulos moram no catálogo do motor (core/strings.ts); o módulo pede por chave.
  const strings=read('packages/core/strings.ts');
  for(const text of ['gh-profile','gh-relation','gh-resident','gh-rel-hero','Ver no mapa','Presentear','Personalidade','Gostos','Habilidades','Sobre '])
    assert.ok((hud+strings).includes(text)||css.includes(text),text);
  assert.match(css,/\.gh-window\.gh-sheet\{width:1020px;height:640px/);
  assert.match(css,/\.gh-profile-layout\{grid-template-columns:1\.1fr 1fr/);
  assert.match(css,/\.gh-rel-layout\{display:grid;grid-template-columns:1fr 1\.15fr/);
  const map=read('packages/runtime-phaser/map-window.ts');
  for(const text of ['gh-map-filters','Novo alfinete','Nome do local','Salvar alfinete','Ir até lá','Editar','Remover','Recursos','Visitantes'])
    assert.ok((map+strings).includes(text),text);
  assert.match(css,/\.gh-pin-list\{max-height:220px/,'pin list scrolls on its own (final mockup)');
  assert.match(css,/border-radius:50% 50% 50% 9px/,'teardrop markers');
  assert.doesNotMatch(map,/não explorada/,'no unexplored-area label');
  const build=read('packages/runtime-phaser/build-hud.ts'),buildCss=read('packages/runtime-phaser/build-hud.css');
  for(const text of ['Materiais','Materiais disponíveis','Faltam materiais','Construído','Espaço','Moradores necessários','Sobre o projeto'])
    assert.ok((build+strings).includes(text),text);
  assert.match(buildCss,/\.bh-build\{width:1020px;height:640px/);
  assert.match(buildCss,/\.bh-cards\{grid-template-columns:repeat\(3/);
  const sim=read('packages/studio/sim-view.ts');
  assert.match(sim,/kind:'resource'/,'map finds items: resource markers');
  assert.match(sim,/category==='material'/,'tree gives wood, stone gives stone');
  assert.match(sim,/image:item\.image/,'resource marker carries the item photo');
  assert.match(sim,/kind:'visitor'/,'visitor on the map');
});

test('alfinete nomeado mora no save e save antigo sem nome continua válido',()=>{
  const w=newGame('blank','Mapa',16,10);
  const g=new Game(w.project,w.rules);
  const id=g.pin({x:3,y:4},'  Bosque das frutas  ');
  assert.ok(id);
  assert.equal(g.pins()[0].name,'Bosque das frutas');
  const saved=JSON.parse(JSON.stringify(g.save()));
  assert.equal(saved.pins[0].name,'Bosque das frutas');
  const g2=new Game(w.project,w.rules,saved);
  assert.equal(g2.pins()[0].name,'Bosque das frutas');
  assert.equal(g2.renamePin(id,'Praia do barco'),true);
  assert.equal(g2.pins()[0].name,'Praia do barco');
  assert.equal(g2.renamePin(id,'   '),true);
  assert.equal('name' in g2.pins()[0],false,'empty name clears back to the default label');
  assert.equal(g2.renamePin('nada','x'),false);
  // Old save: marks without a name load as before.
  const old=JSON.parse(JSON.stringify(g.save()));
  old.pins=[{id:'alfinete-1',mapId:g.mapId,x:1,y:2}];
  const g3=new Game(w.project,w.rules,old);
  assert.deepEqual(g3.pins(),[{id:'alfinete-1',mapId:g3.mapId,x:1,y:2}]);
});

test('descrição da construção é autorável e opcional',()=>{
  const base={id:'bancada',name:'Bancada',icon:'🔨',w:2,h:1,category:'fabricacao',cost:[],hours:1,builders:1,pack:'ilha',prop:'bancada'};
  assert.equal(buildingSchema.parse({...base,description:'Monte ferramentas aqui.'}).description,'Monte ferramentas aqui.');
  assert.equal(buildingSchema.parse(base).description,undefined);
});
