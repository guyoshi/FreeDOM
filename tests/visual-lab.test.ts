import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validateRecipe} from '../packages/core/events.ts';
import {daylight} from '../packages/core/lighting.ts';
import {projectSettings} from '../packages/core/model.ts';
import {VISUAL_DEFAULTS,activeVisual,visualAmbient,visualExportJson,visualImport,visualLook,visualPreviewSteps,visualProfileOf,visualSettingsOf,visualShadow,visualWarnings,visualWet,visualWetFloor,visualWindAt,visualWindVectors} from '../packages/core/visual-lab.ts';

test('o perfil visual é opt-in e o padrão não muda o jogo',()=>{
  assert.deepEqual(visualSettingsOf({}),{});
  assert.equal(activeVisual({}),undefined);
  const p=visualProfileOf(undefined);
  assert.deepEqual(p,VISUAL_DEFAULTS);
  const look={bloom:.4,grade:'dusk' as const,gradeAmount:.5,shimmer:0,rim:{side:1,strength:.3}};
  assert.deepEqual(visualLook(look,p),look,'com o padrão o brilho e o brilho de borda ficam iguais');
  const sun={dx:1,length:2,alpha:.5};
  assert.deepEqual(visualShadow(sun,p),sun,'com o padrão a sombra do sol fica igual');
  assert.equal(visualWet(.2,p),.2,'com o padrão a umidade do chão fica como a da chuva');
  assert.equal(visualWet(.2,undefined),.2);
  assert.equal(visualLook(look,undefined),look);
  assert.equal(visualShadow(undefined,p),undefined);
});

test('os números do perfil são validados e limitados, e o schema do projeto aceita o bloco',()=>{
  assert.throws(()=>visualProfileOf({ambient:999} as never));
  assert.throws(()=>visualProfileOf({weather:'nevoa'} as never));
  assert.throws(()=>visualProfileOf({wind:{direction:400}} as never));
  const ok=projectSettings({settings:{visual:{presets:{entardecer:{hour:18,weather:'clear',bloom:80,rim:150}},active:'entardecer'}}} as never);
  assert.equal(ok.visual?.active,'entardecer');
  assert.throws(()=>projectSettings({settings:{visual:{presets:{'Nome Ruim':{hour:9}}}}} as never));
});

test('o perfil ativo do projeto é lido com o nome e os padrões preenchidos',()=>{
  const project={settings:{visual:{presets:{noite:{hour:22,bloom:40,shadows:30},dia:{}},active:'noite'}}};
  const active=activeVisual(project);
  assert.ok(active);assert.equal(active.name,'noite');
  assert.equal(active.profile.hour,22);assert.equal(active.profile.bloom,40);
  assert.equal(active.profile.rim,VISUAL_DEFAULTS.rim);
  assert.equal(active.profile.wind.direction,90);
  assert.equal(activeVisual({settings:{visual:{presets:{noite:{}},active:'sumiu'}}}),undefined);
  assert.equal(activeVisual({settings:{visual:{presets:{noite:{}}}}}),undefined);
});

test('o jogo aplica o perfil ativo: brilho, brilho de borda, sombra do sol e umidade',()=>{
  const look={bloom:.4,grade:'dusk' as const,gradeAmount:.5,shimmer:0,rim:{side:1,strength:.3}};
  const l=visualLook(look,{bloom:50,rim:200});
  assert.equal(l.bloom,.2);assert.equal(l.rim.strength,.6);assert.equal(l.rim.side,1);
  assert.equal(visualLook(look,{bloom:100}).bloom,.4,'bloom 100% deixa o brilho do horário como está');
  const sun={dx:1,length:2,alpha:.5};
  const s0=visualShadow(sun,{shadows:0})!;
  assert.equal(s0.alpha,0);assert.ok(s0.length<sun.length);
  assert.deepEqual(visualShadow(sun,{shadows:100}),sun);
  assert.equal(visualWet(.1,{wet:60}),.6);
  assert.equal(visualWet(.8,{wet:60}),.8,'a chuva mais forte continua mandando');
  assert.equal(visualWetFloor(undefined),0);
});

test('a receita da prévia usa só passos que o Estúdio de efeitos já valida',()=>{
  const ok=(profile:Parameters<typeof visualPreviewSteps>[0])=>{
    const {steps}=visualPreviewSteps(profile);
    assert.doesNotThrow(()=>validateRecipe({id:'laboratorio-visual',steps},[],[]),'passos inválidos para '+JSON.stringify(profile));
    return steps;
  };
  const day=ok(undefined),acts=day.map(s=>s.action);
  assert.deepEqual(acts.slice(0,2),['daynight.set','lighting.ambient']);
  assert.ok(acts.includes('lighting.shadows'));
  assert.ok(acts.includes('filter.set'),'o brilho padrão vira filtro de bloom');
  assert.equal(day.find(s=>s.action==='filter.set')!.filter,'bloom');
  const rain=ok({hour:14,weather:'rain',particles:40}).map(s=>s.action);
  assert.ok(rain.includes('weather.set'));assert.ok(!rain.includes('weather.lightning'));
  const storm=ok({weather:'storm'}).map(s=>s.action);
  assert.ok(storm.includes('weather.set')&&storm.includes('weather.lightning'));
  const waterOnly=ok({bloom:0,water:70}).filter(s=>s.action==='filter.set');
  assert.equal(waterOnly.length,1);assert.equal(waterOnly[0]!.filter,'water');
  const both=ok({bloom:40,water:70}).filter(s=>s.action==='filter.set');
  assert.equal(both.length,1);assert.equal(both[0]!.filter,'bloom','um filtro por vez: fica o brilho');
  const light=ok({quality:'leve',bloom:80,shadows:80,water:50}).map(s=>s.action);
  assert.ok(!light.includes('filter.set')&&!light.includes('lighting.shadows'),'qualidade leve desliga brilho e sombras');
  assert.equal(visualPreviewSteps({wet:55}).wet,.55);
  assert.equal(visualPreviewSteps(undefined).wet,0);
});

test('a luz ambiente segue o horário e o tanto do perfil',()=>{
  assert.equal(visualAmbient(12,100),daylight(12));
  const dim=visualAmbient(12,50),full=visualAmbient(12,100);
  for(const i of [1,3,5])assert.ok(parseInt(dim.slice(i,i+2),16)<=parseInt(full.slice(i,i+2),16)+1);
  assert.equal(visualAmbient(22,150).length,7);
});

test('os avisos dizem o que a prévia não mostra ou precisa',()=>{
  const codes=(profile:Parameters<typeof visualWarnings>[0],caps={webgl:true,ground:true})=>visualWarnings(profile,caps).map(n=>n.code);
  assert.deepEqual(codes({hour:9,bloom:0}),[],'sem brilho e sem sombra não há aviso');
  assert.ok(codes({bloom:50},{webgl:false,ground:true}).includes('webgl'));
  assert.ok(codes({bloom:40,water:50}).includes('one-filter'));
  assert.ok(codes({bloom:40,quality:'leve'}).includes('leve'));
  assert.ok(codes({rim:150}).includes('rim'));
  assert.ok(codes({wind:{strength:50}}).includes('wind'));
  assert.ok(codes({wet:40},{webgl:true,ground:false}).includes('no-ground'));
  assert.ok(!codes({wet:40},{webgl:true,ground:true}).includes('no-ground'));
  assert.ok(codes({moon:'full'}).includes('moon'));
  assert.ok(codes({normals:true}).includes('normals'));
  assert.ok(codes({weather:'cloudy'}).includes('cloudy'));
  assert.ok(codes({particles:20}).includes('particles'));
  assert.ok(!codes({particles:20,weather:'rain'}).includes('particles'));
  for(const n of visualWarnings({bloom:50,rim:150,wind:{strength:50}},{webgl:false,ground:false}))assert.match(n.text,/\S/,'todo aviso tem texto');
});

test('as setas do vento mostram direção, força e rajadas do perfil (Fase Final)',()=>{
  const def=visualWindAt(undefined,.3,.4);
  assert.ok(def.y>.99&&Math.abs(def.x)<.01,'90° aponta para o sul (baixo na tela)');
  const east=visualWindAt({wind:{direction:0}},.3,.4);
  assert.ok(east.x>.99&&Math.abs(east.y)<.01,'0° aponta para o leste (direita)');
  const west=visualWindAt({wind:{direction:180}},.3,.4);
  assert.ok(west.x<-.99&&Math.abs(west.y)<.01,'180° aponta para o oeste (esquerda)');
  const north=visualWindAt({wind:{direction:270}},.3,.4);
  assert.ok(north.y<-.99,'270° aponta para o norte (cima)');
  assert.equal(visualWindAt({wind:{strength:0}},.3,.4).speed,0,'calmaria total não desenha seta');
  const strong=visualWindAt({wind:{strength:200}},.3,.4).speed,base=visualWindAt({wind:{strength:100}},.3,.4).speed;
  assert.ok(strong>base,'força 200% dá seta maior');
  const flat=visualWindVectors({wind:{gusts:0}},9,6).map(a=>a.speed),gusty=visualWindVectors({wind:{gusts:200}},9,6).map(a=>a.speed);
  assert.ok(Math.max(...flat)-Math.min(...flat)>.05,'o mapa tem manchas de vento mais forte e mais calmo');
  assert.ok(Math.max(...gusty)>Math.max(...flat),'rajada 200% aumenta o vento nas manchas');
  const grid=visualWindVectors(undefined,9,6);
  assert.equal(grid.length,54);
  for(const a of grid)assert.ok(a.x>0&&a.x<1&&a.y>0&&a.y<1,'seta dentro do mapa');
  assert.deepEqual(grid,visualWindVectors(undefined,9,6),'o mesmo perfil dá sempre as mesmas setas');
  assert.equal(visualWindVectors(undefined,1,1).length,1);
  assert.equal(visualWindVectors(undefined,0,0).length,1,'grade mínima é 1×1');
});

test('exportar e importar um perfil guarda nome e ajustes validados',()=>{
  const out=visualExportJson('entardecer',{hour:18,weather:'storm',bloom:60,water:40});
  assert.equal(out.schemaVersion,1);assert.equal(out.name,'entardecer');
  assert.equal(out.profile.hour,18);assert.equal(out.profile.weather,'storm');
  const back=visualImport(JSON.parse(JSON.stringify(out)));
  assert.deepEqual(back,{name:'entardecer',profile:{hour:18,weather:'storm',bloom:60,water:40}});
  assert.equal(visualImport({hour:7}).name,'importado');
  assert.equal(visualImport({visual:{name:'noite',profile:{hour:22}}}).name,'noite');
  assert.throws(()=>visualImport({hour:999}));
  assert.throws(()=>visualImport('nada'));
  assert.throws(()=>visualExportJson('Nome Ruim',{}));
});

test('o Studio e o jogo estão ligados ao laboratório visual',()=>{
  const read=(path:string)=>readFileSync(new URL(path,import.meta.url),'utf8');
  const embed=read('../packages/studio/effects-embed.ts');
  assert.match(embed,/tab\('visual','Visual'\)/);
  assert.match(embed,/visualPreviewSteps\(visualDraft/);
  assert.match(embed,/Salvar como perfil do projeto/);
  assert.match(embed,/Usar no jogo/);
  assert.match(embed,/visualWarnings\(visualDraft/);
  assert.match(embed,/visualWindVectors\(visualDraft/);
  assert.match(embed,/Setas do vento na prévia/);
  const view=read('../packages/studio/effects-view.ts');
  assert.match(view,/setWet\(wet:number\)/);
  assert.match(view,/setWind:\(arrows/);
  const sim=read('../packages/studio/sim-view.ts');
  assert.match(sim,/visualWet\(wetGroundLevel/);
  assert.match(sim,/visualShadow\(playerPrefs\(\)\.shadows/);
  assert.match(sim,/visualLook\(prefs\.quality/);
});
