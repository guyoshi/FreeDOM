import test from 'node:test';
import assert from 'node:assert/strict';
import {projectSettings} from '../packages/core/model.ts';
import {flattenNormal,reliefNotes,reliefOf,reliefPlan} from '../packages/core/relief.ts';
import {VISUAL_DEFAULTS,visualProfileOf,visualRelief,visualWarnings} from '../packages/core/visual-lab.ts';

const config={
  enabled:true,intensity:1,categories:{pedra:.5,vegetal:1.5},lights:{radius:1,max:48},
  materials:[
    {id:'rocha',normal:'normal/rocha-normal.png',category:'pedra',intensity:2,arts:['rocha-cinza','rocha-bege']},
    {id:'carvalho',normal:'normal/carvalho-normal.png',category:'vegetal',intensity:1,arts:['props#0,0,2,3']},
  ]};

test('o relevo é opt-in e o projeto sem ele fica exatamente como estava',()=>{
  assert.equal(reliefOf({}),undefined);
  assert.equal(reliefPlan(undefined),undefined);
  assert.equal(reliefPlan({...config,enabled:false}),undefined,'desligado não acende nada');
  assert.equal(reliefPlan(config,0),undefined,'força zero acha tudo');
  assert.deepEqual(reliefNotes(undefined),[]);
});

test('o schema aceita só caminho do próprio jogo e arte com nome válido',()=>{
  const ok=projectSettings({settings:{relief:config}} as never);
  assert.equal(ok.relief?.materials.length,2);
  assert.equal(ok.relief?.lights.radius,1);
  assert.throws(()=>projectSettings({settings:{relief:{...config,materials:[{...config.materials[0],normal:'https://exemplo.com/mapa.png'}]}}} as never));
  assert.throws(()=>projectSettings({settings:{relief:{...config,materials:[{...config.materials[0],normal:'../fora.png'}]}}} as never));
  assert.throws(()=>projectSettings({settings:{relief:{...config,materials:[{...config.materials[0],arts:[]}]}}} as never));
  assert.throws(()=>projectSettings({settings:{relief:{...config,enabled:'sim'}}} as never));
  assert.throws(()=>projectSettings({settings:{relief:{...config,intensity:5}}} as never));
});

test('a força de um material é a dele vezes a família vezes o geral vezes a escala do laboratório',()=>{
  const plan=reliefPlan(config)!;
  assert.equal(plan.entries.get('rocha-cinza')!.intensity,1,'2 do material vezes 0,5 da pedra');
  assert.equal(plan.entries.get('props#0,0,2,3')!.intensity,1.5,'1 do material vezes 1,5 do vegetal');
  assert.equal(reliefPlan(config,.5)!.entries.get('rocha-cinza')!.intensity,.5,'metade no laboratório');
  assert.equal(reliefPlan({...config,intensity:.5})!.entries.get('rocha-cinza')!.intensity,.5);
  assert.ok(reliefPlan(config,3)!.entries.get('rocha-cinza')!.intensity<=2,'nunca passa do teto');
  assert.equal(plan.radius,1);assert.equal(plan.max,48);
});

test('variantes de cor com a mesma geometria dividem um mapa: uma arte a mais, nenhum arquivo a mais',()=>{
  const plan=reliefPlan(config)!;
  const cinza=plan.entries.get('rocha-cinza')!,bege=plan.entries.get('rocha-bege')!;
  assert.equal(cinza.normal,bege.normal,'cinza e bege usam o mesmo mapa normal');
  assert.equal(cinza.intensity,bege.intensity);
  const mapas=new Set([...plan.entries.values()].map(e=>e.normal));
  assert.equal(mapas.size,2,'dois materiais, dois arquivos — não quatro');
});

test('achatar o relevo: 0 é o plano puro, 1 devolve a inclinação e o dobro deixa mais inclinado',()=>{
  assert.deepEqual(flattenNormal(128,128,255,0),[128,128,255]);
  const [r,g]=flattenNormal(200,128,164,1);
  assert.ok(r>128&&g===128,'a inclinação para a direita continua para a direita');
  const [r2]=flattenNormal(200,128,164,2);
  assert.ok(r2>r,'mais força, mais inclinação');
  const [r0]=flattenNormal(200,128,164,0);
  assert.equal(r0,128);
});

test('o relatório avisa arte em dois materiais, material sem arte e família sem força própria',()=>{
  const notes=reliefNotes({...config,categories:{pedra:.5},materials:[
    {...config.materials[0],arts:['rocha-cinza','compartilhada']},
    {...config.materials[1],arts:['compartilhada'],category:'vegetal'},
    {...config.materials[1],id:'vazio',arts:['vazio-art']},
  ]});
  const codes=notes.map(n=>n.code);
  assert.ok(codes.includes('twice'));
  assert.ok(codes.includes('no-category'));
  assert.ok(notes.some(n=>n.text.includes('compartilhada')&&n.text.includes('vale carvalho')));
});

test('o laboratório visual tem a força do relevo: 100 é o normal, 0 achata, e o aviso explica',()=>{
  assert.equal(VISUAL_DEFAULTS.relief,100);
  assert.equal(visualProfileOf(undefined).relief,100);
  assert.equal(visualRelief(undefined),1);
  assert.equal(visualRelief({relief:0}),0);
  assert.equal(visualRelief({relief:200}),2);
  assert.throws(()=>visualProfileOf({relief:250} as never));
  const notes=visualWarnings({relief:50},{webgl:true,ground:true});
  assert.ok(notes.some(n=>n.code==='relief'));
  assert.ok(!visualWarnings({},{webgl:true,ground:true}).some(n=>n.code==='relief'),'no padrão não avisa nada');
});
