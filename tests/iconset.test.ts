import test from 'node:test';
import assert from 'node:assert/strict';
import {IconResolver,isSafeArtPath,isSafeDataImage,normalizeIconToken,parseIconCatalog,skyIconState,SKY_ICON_STATES} from '../packages/core/iconset.ts';
import {projectSettingsSchema} from '../packages/core/model.ts';

const svg=(body:string)=>'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg">${body}</svg>`);
const catalog=parseIconCatalog({version:1,weather:{rain:'chuva',clearDay:'sol'},entries:{
  sol:{label:'Sol',path:'icons/sol.svg',aliases:['☀️']},
  chuva:{label:'Chuva',path:'icons/chuva.png',aliases:['🌧️']},
  coracao:{label:'Coração',path:'icons/coracao.svg',aliases:['❤️']},
  emblema:{label:'Emblema',path:'icons/emblema.webp',aliases:[]},
  duplicado:{label:'Duplicado',path:'icons/dup.svg',aliases:['☀']}}});
const kitFor=(token:string,id?:string)=>id==='coracao'?'heart':({'☀':'sun','❤':'heart','🌧':'rain','lock':'lock','weather:storm':'bolt','weather:mist':'mist'} as Record<string,string>)[normalizeIconToken(token)];
const make=(emotes:Record<string,string>={})=>new IconResolver({catalog,emotes,mediaUrl:p=>'/media/jogo/'+p,kitFor});

test('schema do catálogo: válido, estrito e clima apontando para entrada real',()=>{
  assert.equal(catalog.entries.sol.aliases[0],'☀️');
  assert.throws(()=>parseIconCatalog({version:2,entries:{}}));
  assert.throws(()=>parseIconCatalog({version:1,extra:1,entries:{}}));
  assert.throws(()=>parseIconCatalog({version:1,entries:{Sol:{label:'x',path:'a.svg'}}}));
  assert.throws(()=>parseIconCatalog({version:1,entries:{a:{label:'x',path:'a.svg',extra:1}}}));
  assert.throws(()=>parseIconCatalog({version:1,weather:{rain:'nao-existe'},entries:{a:{label:'x',path:'a.svg'}}}));
  assert.throws(()=>parseIconCatalog({version:1,weather:{neve:'a'},entries:{a:{label:'x',path:'a.svg'}}}));
  assert.throws(()=>parseIconCatalog({version:1,entries:Object.fromEntries(Array.from({length:513},(_,i)=>['i'+i,{label:'x',path:'a.svg'}]))}));
  // aliases têm default; state é nota de autoria tolerada
  assert.deepEqual(parseIconCatalog({version:1,entries:{a:{label:'x',path:'a.svg',state:'art-only'}}}).entries.a.aliases,[]);
});

test('schema do projeto: settings.icons.catalog só caminho de mídia seguro',()=>{
  assert.equal(projectSettingsSchema.parse({icons:{catalog:'icons/catalogo.json'}}).icons?.catalog,'icons/catalogo.json');
  assert.equal(projectSettingsSchema.parse({}).icons,undefined);
  for(const bad of ['../catalogo.json','/catalogo.json','https://x/catalogo.json','icons\\catalogo.json','icons/catalogo.json?v=1','icons/catalogo.txt','icons//catalogo.json','.oculto/catalogo.json'])
    assert.throws(()=>projectSettingsSchema.parse({icons:{catalog:bad}}),bad);
  assert.throws(()=>projectSettingsSchema.parse({icons:{catalog:'a.json',extra:1}}));
});

test('caminhos de arte: só imagem relativa dentro da mídia',()=>{
  for(const ok of ['a.svg','icons/sol-1_final.PNG','a/b/c.webp','foto.jpeg','foto.jpg','anim.gif'])assert.equal(isSafeArtPath(ok),true,ok);
  for(const bad of ['../a.svg','a/../b.svg','/a.svg','https://x/a.svg','data:image/svg+xml,x','a\\b.svg','a.svg?x=1','a.svg#x','a//b.svg','.a.svg','a/.b.svg','a/b.','a.exe','a.svg.exe','', 'a b.svg','%2e%2e/a.svg','a'.repeat(201)+'.svg',null,42])
    assert.equal(isSafeArtPath(bad),false,String(bad));
});

test('imagem embutida: SVG com script, handler ou referência externa é recusado',()=>{
  assert.equal(isSafeDataImage(svg('<circle cx="5" cy="5" r="4"/>')),true);
  assert.equal(isSafeDataImage(svg('<defs><path id="p" d="M0 0h4"/></defs><use href="#p"/>')),true);
  assert.equal(isSafeDataImage('data:image/png;base64,iVBORw0KGgo='),true);
  const b64=(s:string)=>'data:image/svg+xml;base64,'+Buffer.from(s).toString('base64');
  for(const bad of [
    svg('<script>alert(1)</script>'),svg('<circle onclick="alert(1)"/>'),
    svg('<foreignObject><div>x</div></foreignObject>'),
    svg('<a href="https://exemplo.invalid">x</a>'),
    svg('<a href=https://exemplo.invalid>x</a>'),
    svg("<image href='foto.png'/>"),
    svg('<use href="outro.svg#p"/>'),
    svg('<style>@import "https://exemplo.invalid/x.css";</style>'),
    svg('<rect fill="url(https://exemplo.invalid/x)"/>'),
    svg('<a href="javascript:alert(1)">x</a>'),
    b64('<svg onload="alert(1)"/>'),
    'data:text/html,<script>alert(1)</script>','https://exemplo.invalid/a.svg',
    'data:image/svg+xml;base64,%%%','data:image/png,'+'x'.repeat(200001)])
    assert.equal(isSafeDataImage(bad),false,bad.slice(0,80));
});

test('prioridade arte: catálogo, embutida, kit, emoji; controle inverte kit e arte',()=>{
  const emote=svg('<circle r="4"/>');
  const r=make({'❤':emote});
  const art=r.resolve('❤️');
  assert.equal(art.kind,'art');assert.equal(art.src,'/media/jogo/icons/coracao.svg');
  assert.equal(art.id,'coracao');assert.equal(art.label,'Coração');assert.equal(art.token,'❤️');
  assert.deepEqual(art.fallbacks.map(f=>f.kind),['emote','kit','emoji']);
  assert.equal(art.fallbacks[2].text,'❤️');
  const control=r.resolve('❤️',{variant:'control'});
  assert.equal(control.kind,'kit');assert.equal(control.kit,'heart');
  assert.deepEqual(control.fallbacks.map(f=>f.kind),['art','emote','emoji']);
  // sem catálogo nem embutida, o kit responde; sem kit, o próprio emoji
  const bare=new IconResolver({mediaUrl:p=>p,kitFor});
  assert.equal(bare.resolve('☀️').kit,'sun');
  const unknown=bare.resolve('🦄');
  assert.equal(unknown.kind,'emoji');assert.equal(unknown.text,'🦄');
  // id semântico nunca vira texto na tela
  assert.equal(r.resolve('emblema').fallbacks.at(-1)?.text,'❓');
  assert.equal(bare.resolve('id-desconhecido').text,'❓');
  assert.equal(r.resolve('sol').fallbacks.at(-1)?.text,'☀️');
});

test('token icon:<kit> é controle por construção e desconhecido cai no ?',()=>{
  const r=make();
  assert.deepEqual([r.resolve('icon:lock').kind,r.resolve('icon:lock').kit],['kit','lock']);
  assert.equal(r.resolve('icon:nao-existe').text,'❓');
  assert.equal(r.knows('icon:lock'),true);assert.equal(r.knows('icon:nao-existe'),false);
  assert.equal(r.knows('sol'),true);assert.equal(r.knows('☀'),true);assert.equal(r.knows('🦄'),false);
});

test('imagem do chamador sempre vence e não fica no cache do token',()=>{
  const r=make();
  const a=r.resolve('sol',{image:'/media/jogo/item-real.png',label:'Item'});
  assert.equal(a.kind,'art');assert.equal(a.src,'/media/jogo/item-real.png');
  assert.equal(a.fallbacks[0].src,'/media/jogo/icons/sol.svg');
  const b=r.resolve('sol',{image:'/media/jogo/outro.png'});
  assert.equal(b.src,'/media/jogo/outro.png');
  assert.equal(r.cached,0);
});

test('aliases: seletor de apresentação não muda a figura e o primeiro vence',()=>{
  const r=make();
  assert.equal(normalizeIconToken('❤️'),normalizeIconToken('❤︎'));
  assert.equal(r.resolve('☀').id,'sol'); // duplicado também declara ☀, mas sol veio primeiro
  assert.equal(r.resolve('☀️').id,'sol');
  // id semântico acha a embutida pelo alias
  const emote=svg('<rect width="4" height="4"/>');
  const only=new IconResolver({catalog,emotes:{'🌧':emote},mediaUrl:p=>'/m/'+p});
  assert.equal(only.resolve('chuva').fallbacks[0].kind,'emote');
});

test('cache: mesma resolução, variante separada, label não vaza, set/clear derrubam',()=>{
  const r=make();
  const a=r.resolve('sol'),b=r.resolve('sol');
  assert.equal(a,b);assert.equal(r.stats.asked,2);assert.equal(r.stats.cacheHits,1);assert.equal(r.stats.art,1);
  r.resolve('sol',{variant:'control'});
  assert.equal(r.cached,2);
  const labelled=r.resolve('chuva',{label:'Chuva forte'});
  assert.equal(labelled.label,'Chuva forte');
  assert.equal(r.resolve('chuva').label,'Chuva');
  const plainFirst=r.resolve('coracao');
  assert.equal(plainFirst.label,'Coração');
  assert.equal(r.resolve('coracao',{label:'Vida'}).label,'Vida');
  assert.equal(r.resolve('coracao').label,'Coração');
  r.set({emotes:{}});
  assert.equal(r.size,0);assert.equal(r.cached,0);assert.equal(r.resolve('sol').kind,'emoji');
  r.set({catalog});
  assert.equal(r.resolve('sol').kind,'art');
  r.clear();
  assert.equal(r.size,0);assert.equal(r.has('sol'),false);
});

test('defesa em profundidade: entrada insegura fora do schema não entra no resolver',()=>{
  const raw={version:1,weather:{rain:'mau'},entries:{
    mau:{label:'Mau',path:'../fora.svg',aliases:['🌧']},
    bom:{label:'Bom',path:'icons/bom.svg',aliases:[]}}} as never;
  const r=new IconResolver({catalog:raw,emotes:{'🦄':svg('<script>x</script>')},mediaUrl:p=>'/m/'+p,kitFor});
  assert.equal(r.has('mau'),false);assert.equal(r.has('bom'),true);
  assert.equal(r.resolve('🦄').kind,'emoji');
  const semKit=r.resolveWeather('rain');assert.equal(semKit.kind,'emoji');assert.equal(semKit.text,'❓'); // token interno nunca vaza para a tela
});

test('clima: mapa do catálogo vence, sem ele o kit responde, rótulo sempre do estado',()=>{
  const r=make();
  const rain=r.resolveWeather('rain');
  assert.equal(rain.kind,'art');assert.equal(rain.id,'chuva');assert.equal(rain.label,'Chuva');
  const storm=r.resolveWeather('storm');
  assert.equal(storm.kind,'kit');assert.equal(storm.kit,'bolt');assert.equal(storm.label,'Tempestade');
  assert.equal(SKY_ICON_STATES.length,13);
});

test('skyIconState: principal por prioridade e extras só reais, no máximo dois',()=>{
  assert.deepEqual(skyIconState({weather:'storm',cloudy:true,night:true,fullMoon:true,heat:true,windStrong:true}),{main:'storm',extras:[]});
  assert.deepEqual(skyIconState({weather:'rain',night:true,rainbow:true,windStrong:true}),{main:'rain',extras:['wind']});
  assert.equal(skyIconState({weather:'clear',cloudy:true,night:true,fullMoon:true}).main,'cloudyNight');
  assert.equal(skyIconState({weather:'clear',cloudy:true}).main,'cloudy');
  assert.equal(skyIconState({weather:'clear',mist:true,partlyCloudy:true}).main,'mist');
  assert.equal(skyIconState({weather:'clear',partlyCloudy:true}).main,'partlyCloudy');
  assert.equal(skyIconState({weather:'clear',partlyCloudy:true,night:true}).main,'clearNight');
  assert.equal(skyIconState({weather:'clear',night:true,fullMoon:true}).main,'fullMoon');
  assert.equal(skyIconState({weather:'clear',night:true}).main,'clearNight');
  assert.equal(skyIconState({weather:'clear'}).main,'clearDay');
  assert.deepEqual(skyIconState({weather:'clear',heat:true,rainbow:true,windStrong:true}).extras,['heat','rainbow']);
  assert.deepEqual(skyIconState({weather:'clear',night:true,meteors:true,heat:true,rainbow:true}).extras,['meteors']);
  assert.deepEqual(skyIconState({weather:'clear',cloudy:true,night:true,meteors:true}).extras,[]);
});

test('resíduo Unicode: todo pictograma do código tem kit ou classificação explícita',async()=>{
  const {readFileSync,readdirSync}=await import('node:fs');
  const resolver=readFileSync(new URL('../packages/runtime-phaser/icon-resolver.ts',import.meta.url),'utf8');
  const kit=new Set([...resolver.split('KIT_BY_WEATHER')[0].matchAll(/'([^']+)':'[a-z-]+'/g)].map(m=>normalizeIconToken(m[1])));
  // Símbolos tipográficos do editor preservados (☆ ✎) e natureza sem arte
  // ainda (🌸 flor, 🍄 cogumelo: falta arte no catálogo do jogo, não desenho
  // genérico inventado). ✓ ✕ ➜ ★ ♥ têm desenho no kit e são desenhados por
  // ele na superfície do jogador (varredura abaixo). A tela de eventos do
  // editor desenha pelo mesmo resolvedor/kit (rótulos de opção e placeholder,
  // que não aceitam nó, vão só com a palavra). Qualquer pictograma novo fora
  // daqui precisa de kit/catálogo ou entrar nesta lista com motivo.
  const classified=new Set(['☆','✎','🌸','🍄']);
  // ⏸ ▶ ↻ are not pictographs, but they are controls the kit already draws
  // (pause/play/sync): raw in a badge or button they were the same residue.
  const pictograph=/[\u{1F000}-\u{1FAFF}\u2600-\u27BF\u2B00-\u2BFF\u23F8\u25B6\u21BB]/u;
  const found=new Map<string,string[]>();
  // Recursive, and CSS/HTML too: a pictogram in a stylesheet or a subfolder
  // is still on the player's screen (the shop mark escaped a narrower scan).
  const walk=(dir:string):string[]=>readdirSync(new URL('../'+dir,import.meta.url),{withFileTypes:true})
    .flatMap(e=>e.isDirectory()?walk(dir+'/'+e.name):[dir+'/'+e.name]);
  for(const file of [...walk('packages'),'play.html'])
    if(/\.(ts|css|html)$/.test(file)&&!file.endsWith('icon-resolver.ts')){
      const lines=readFileSync(new URL('../'+file,import.meta.url),'utf8').split('\n');
      lines.forEach((line,i)=>{for(const ch of line)
        if(pictograph.test(ch)&&!kit.has(normalizeIconToken(ch))&&!classified.has(ch))
          found.set(ch,[...(found.get(ch)??[]),`${file}:${i+1}`]);});
    }
  assert.deepEqual([...found.entries()].map(([ch,at])=>ch+' '+at.join(',')),[]);
  // Having a kit drawing is not enough: the warning sign also has to be
  // drawn by it. Raw in a text string (Studio save status, effect notes,
  // sprite warnings) bypassed the resolver while passing the scan above,
  // so every occurrence outside the resolver must sit in an iconNode call,
  // and the recovered-backup arrow stays the Studio restart icon.
  const raw:string[]=[];
  for(const file of walk('packages'))
    if(file.endsWith('.ts')&&!file.endsWith('icon-resolver.ts'))
      readFileSync(new URL('../'+file,import.meta.url),'utf8').split('\n')
        .forEach((line,i)=>{if((line.includes('⚠')&&!line.includes("iconNode('⚠'"))||line.includes('↩'))raw.push(`${file}:${i+1}`);});
  assert.deepEqual(raw,[]);
  // Same rule on the player surface: check/star/heart/close/arrow marks the
  // kit already draws (training points and talent, map save/go, build status
  // and team check, gathering yes/no, bag/warehouse marks, taste marks,
  // skill star, points badge) must go through iconNode/icon, never raw text
  // or CSS content. Tokens in core/studio and the head-bubble badge type
  // stay internal/typographic on purpose, so this sweep is runtime-phaser.
  // Fifth sweep: the dialogue continue mark (down/right/dot/star/heart from
  // the project look), the map compass and every player +/- stepper are the
  // same residue; the kit gained minus/down/up/dot drawings and the tokens
  // resolve to them. A +/- as a button's whole label is raw again; the
  // signed delta number and DEV chips stay typographic/internal.
  const rawPlayer:string[]=[];
  for(const file of walk('packages/runtime-phaser'))
    if(/\.(ts|css)$/.test(file)&&!file.endsWith('icon-resolver.ts')&&!file.endsWith('head-layer.ts'))
      readFileSync(new URL('../'+file,import.meta.url),'utf8').split('\n')
        .forEach((line,i)=>{for(const ch of '★✓➜♥✕▼▲●')
          if(line.includes(ch)&&!(line.includes('iconNode(')&&line.includes(`'${ch}'`)))rawPlayer.push(`${file}:${i+1} ${ch}`);});
  assert.deepEqual(rawPlayer,[]);
  const rawStepper:string[]=[];
  for(const file of walk('packages/runtime-phaser'))
    if(file.endsWith('.ts')&&!file.endsWith('dev-panel.ts'))
      readFileSync(new URL('../'+file,import.meta.url),'utf8').split('\n')
        .forEach((line,i)=>{if(/,'[+\u2212]'\)/.test(line))rawStepper.push(`${file}:${i+1}`);});
  assert.deepEqual(rawStepper,[]);
});

test('loja: marca de momento (noite/chuva) viaja como token+palavra, nome sem emoji colado',async()=>{
  const {Game}=await import('../packages/core/game.ts');
  const shop:{title:string;currency:string;offers:import('../packages/core/storage.ts').ShopOffer[]}={title:'Loja',currency:'coins',offers:[{item:'pedra',name:'Pedra',price:5,count:1}]};
  const rules={schemaVersion:1 as const,attributes:[],autonomy:[],objectTypes:[]};
  const project={schemaVersion:1,id:'p',title:'P',
    settings:{language:'pt-BR',resolution:{width:1280,height:720},pixelArt:true,control:'none',
      sky:{dayNight:true,weather:{periodHours:12,day:{rain:100,storm:0},night:{rain:100,storm:0}}},
      milestones:{list:[{name:'Começo'}],when:{pedra:{rain:true}}}},
    economy:{currencies:[{id:'coins',name:'Moedas',icon:'🪙',initial:0}],
      items:[{id:'pedra',name:'Pedra',icon:'🪨',category:'material'}],
      inventory:{slots:10,start:{}},warehouse:{slots:10},
      shop},
    scene:{id:'a',width:8,height:5,tileSize:32,tiles:Array(40).fill('grass'),blocked:[],entities:[{id:'ana',name:'Ana',x:1,y:1}]}};
  const offer=new Game(project as never,rules).shopNow(project.economy.shop).offers[0];
  assert.equal(offer.name,'Pedra');
  assert.equal(offer.mark,'🌧️');
  assert.equal(offer.markText,'na chuva');
});
