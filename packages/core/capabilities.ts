/** Catálogo de capacidades do FreeDOM: o que o motor já sabe fazer, por domínio e por intenção.
 *  É a resposta curta para "isso já existe? está pela metade? falta?" — a IA consulta antes de
 *  programar e o Studio, a CLI e um MCP futuro usam a mesma lista.
 *
 *  O estado é o real do código: `integrated` só com arquivo e teste que existem (o teste
 *  tests/capabilities.test.ts confere arquivo, teste, documento, ação e módulo citados).
 *  Capacidade de frente da outra sessão (marcos) fica marcada e é consumida, nunca recriada. */
import * as z from 'zod';

export const capabilityDomains = ['fundacao','gameplay','mundo','apresentacao'] as const;
export const capabilityStates = ['integrated','partial','planned'] as const;

export const capabilitySchema = z.strictObject({
  id: z.string().regex(/^[a-z][a-z0-9-]*$/),
  title: z.string(),
  domain: z.enum(capabilityDomains),
  summary: z.string(),
  state: z.enum(capabilityStates),
  /** Palavras que levam à capacidade na consulta por intenção (sem acento, minúsculas). */
  intents: z.array(z.string()),
  files: z.array(z.string()),
  tests: z.array(z.string()),
  actions: z.array(z.string()).optional(),
  modules: z.array(z.string()).optional(),
  dependsOn: z.array(z.string()).optional(),
  doc: z.string().optional(),
  example: z.string().optional(),
  note: z.string().optional(),
});
export type Capability = z.infer<typeof capabilitySchema>;
export type CapabilityDomain = typeof capabilityDomains[number];
export type CapabilityState = typeof capabilityStates[number];

const catalog: Capability[] = [
  // ── Fundação ───────────────────────────────────────────────────────────
  {id:'movement',title:'Movimento e caminho',domain:'fundacao',state:'integrated',
    summary:'Andar de uma célula a outra, seguir rota, empurrar e pular.',
    intents:['andar','caminhar','movimento','movement','walk','pathfinding','rota','caminho'],
    files:['packages/core/movement.ts','packages/core/pathfinding.ts'],
    tests:['tests/movement.test.ts','tests/walking.test.ts'],
    actions:['move.to','move.route','move.face','move.jump','move.teleport','move.push']},
  {id:'collision',title:'Colisão',domain:'fundacao',state:'integrated',
    summary:'Impedir passagem por parede e obstáculo, por lado e por quarto de tile.',
    intents:['colisao','colidir','parede','obstaculo','collision','bloqueio'],
    files:['packages/core/collision.ts'],
    tests:['tests/movement.test.ts','tests/holes.test.ts','tests/tide-passage.test.ts']},
  {id:'camera',title:'Câmera',domain:'fundacao',state:'integrated',
    summary:'Foco, seguir entidade, zoom, limites, tremor e flash.',
    intents:['camera','zoom','enquadrar','seguir','foco','tremer','tela'],
    files:['packages/runtime-phaser/camera.ts','packages/runtime-phaser/map-camera.ts'],
    tests:['tests/map-camera.test.ts'],
    actions:['camera.focus','camera.follow','camera.stop-follow','camera.reset','camera.shake','camera.flash'],
    dependsOn:['movement']},
  {id:'input',title:'Entrada (teclado, controle, toque)',domain:'fundacao',state:'integrated',
    summary:'Ler teclas, controle e toque por nome de ação, com vínculos configuráveis.',
    intents:['teclado','controle','gamepad','toque','input','tecla','botao','comando'],
    files:['packages/core/input.ts','packages/core/key-bindings.ts','packages/runtime-phaser/input.ts'],
    tests:['tests/input.test.ts','tests/key-bindings.test.ts']},
  {id:'entities',title:'Entidades e mundo',domain:'fundacao',state:'integrated',
    summary:'Modelo de cena, entidades, objetos e o estado do mundo.',
    intents:['entidade','personagem','objeto','entity','modelo','npc','mundo'],
    files:['packages/core/model.ts','packages/core/world.ts'],
    tests:['tests/core.test.ts','tests/game.test.ts']},
  {id:'save',title:'Salvar e carregar',domain:'fundacao',state:'integrated',
    summary:'Save versionado, slots, autosave e continuação da partida.',
    intents:['salvar','save','carregar','slot','autosave','continuar','partida'],
    files:['packages/core/storage.ts','packages/core/world.ts','packages/studio/save-store.ts','packages/studio/save-slots.ts'],
    tests:['tests/storage.test.ts','tests/save-store.test.ts','tests/save-slots.test.ts','tests/autosave.test.ts'],
    actions:['game.save'],doc:'docs/SAVE.md'},
  {id:'events',title:'Eventos e condições',domain:'fundacao',state:'integrated',
    summary:'Receitas de ação em JSON, condições, ramos, subeventos e estado.',
    intents:['evento','logica','receita','condicao','ramo','branch','gatilho'],
    files:['packages/core/events.ts','packages/core/conditions.ts','packages/core/event-templates.ts'],
    tests:['tests/events.test.ts','tests/events-flow.test.ts'],
    actions:['event.if','event.branch','event.call','state.set'],doc:'docs/EVENTS.md'},
  {id:'dialogue',title:'Diálogo e escolhas',domain:'fundacao',state:'integrated',
    summary:'Fala de personagem, escolhas, catálogo de situações e cobertura por morador.',
    intents:['dialogo','fala','conversa','balao','historia','escolha'],
    files:['packages/core/dialogues.ts','packages/core/dialogue-catalog.ts'],
    tests:['tests/dialogues.test.ts','tests/dialogue-catalog.test.ts'],
    actions:['dialogue.show','dialogue.choose'],doc:'docs/DIALOGUES.md',dependsOn:['events']},
  {id:'validation',title:'Validação de projeto e dados',domain:'fundacao',state:'integrated',
    summary:'Schemas Zod como autoridade, CLI de validação e mensagens de erro.',
    intents:['validar','schema','zod','erro','invalido','conferir'],
    files:['packages/core/model.ts','tools/validate.ts'],
    tests:['tests/core.test.ts','tests/freedom-cli.test.ts'],doc:'docs/VALIDATION.md'},

  // ── Gameplay ───────────────────────────────────────────────────────────
  {id:'inventory',title:'Inventário',domain:'gameplay',state:'integrated',
    summary:'Itens do jogador e do mundo: dar, tirar, guardar e arrastar entre caixas.',
    intents:['inventario','item','mochila','bolsa','guardar','pegar'],
    files:['packages/core/storage.ts','packages/core/pockets.ts','packages/core/drag-drop.ts'],
    tests:['tests/storage.test.ts','tests/pockets.test.ts','tests/drag-drop.test.ts'],
    actions:['item.give','item.take'],dependsOn:['entities']},
  {id:'needs',title:'Necessidades e humor',domain:'gameplay',state:'integrated',
    summary:'Fome, sono, energia e humor que sobem e descem ao longo do dia.',
    intents:['fome','sono','energia','necessidade','cansaco','humor','bem estar'],
    files:['packages/core/needs.ts'],tests:['tests/needs.test.ts']},
  {id:'routines',title:'Rotinas, ordens e tarefas',domain:'gameplay',state:'integrated',
    summary:'Fila de ordens, prioridades, reservas e o que cada pessoa faz no dia.',
    intents:['rotina','ordem','tarefa','trabalho','morador','dia a dia'],
    files:['packages/core/daily.ts','packages/core/duties.ts','packages/core/tasks.ts'],
    tests:['tests/daily.test.ts','tests/duties.test.ts','tests/task-slots.test.ts'],
    doc:'docs/DAILY_ROUTINES.md',dependsOn:['movement','needs']},
  {id:'economy',title:'Economia e mercado',domain:'gameplay',state:'integrated',
    summary:'Preço do dia, estoque, compra e venda e caixa da comunidade.',
    intents:['moeda','preco','mercado','loja','dinheiro','economia','vender','comprar'],
    files:['packages/core/market.ts'],tests:['tests/market.test.ts'],doc:'docs/MARKET.md'},
  {id:'crafting',title:'Fabricação e receitas',domain:'gameplay',state:'integrated',
    summary:'Receitas por ingrediente, panela livre e receita que termina e repete.',
    intents:['receita','fabricar','cozinhar','craft','panela','fogueira'],
    files:['packages/core/pot.ts','packages/core/storage.ts'],
    tests:['tests/pot.test.ts','tests/skippable-recipe.test.ts'],doc:'docs/FABRICATION.md'},
  {id:'farming',title:'Plantio e crescimento',domain:'gameplay',state:'partial',
    summary:'Colocar semente e checar estágio por regra do projeto (o conteúdo de lavoura é do jogo).',
    intents:['plantar','colher','agricultura','fazenda','solo','semente','crescer'],
    files:['packages/core/placements.ts','packages/core/renewal.ts'],
    tests:['tests/growth.test.ts','tests/soils.test.ts'],
    note:'A base de colocação e estágios é do motor; o conteúdo de lavoura é de cada jogo.'},
  {id:'construction',title:'Construção e colocação',domain:'gameplay',state:'integrated',
    summary:'Obra, colocação de móvel por interação e limites por tipo.',
    intents:['construir','obra','construcao','casa','colocar','movel'],
    files:['packages/core/construction.ts','packages/core/placements.ts'],
    tests:['tests/construction-art.test.ts','tests/growth.test.ts'],
    doc:'docs/CONSTRUCTION-VISUAL.md',dependsOn:['entities','collision']},
  {id:'abilities',title:'Habilidades e desbloqueios',domain:'gameplay',state:'integrated',
    summary:'Habilidades permanentes por nível e o que cada uma libera.',
    intents:['habilidade','poder','nivel','desbloquear','abilities'],
    files:['packages/core/abilities.ts'],tests:['tests/abilities.test.ts'],doc:'docs/ABILITIES.md'},
  {id:'collection',title:'Coleção (livro de descobertas)',domain:'gameplay',state:'integrated',
    summary:'Registro do que o jogador colecionou, montado dos próprios dados do projeto.',
    intents:['colecao','livro','descoberta','catalogo'],
    files:['packages/core/collection.ts'],tests:['tests/collection.test.ts'],doc:'docs/COLLECTION.md'},
  {id:'progression',title:'Marcos, jornada e primeiros passos',domain:'gameplay',state:'partial',
    summary:'Marcos da jornada, primeiros passos orgânicos e o que cada marco libera.',
    intents:['marco','progressao','desbloqueio','conquista','missao','jornada'],
    files:['packages/core/milestones.ts','packages/core/first-steps.ts'],
    tests:['tests/progression-unlocks.test.ts','tests/first-steps.test.ts','tests/jornada.test.ts'],
    doc:'docs/JORNADA.md',
    note:'Frente da sessão Oráculo (origem explícita de desbloqueio, conquistas, descobertas). Consumir daqui; não criar segundo sistema.'},

  // ── Mundo ──────────────────────────────────────────────────────────────
  {id:'weather',title:'Clima, estações e calendário',domain:'mundo',state:'integrated',
    summary:'Chuva, trovoada, estação do ano, calendário e efeito no jogo.',
    intents:['chuva','tempo','clima','estacao','weather','trovoada','calendario'],
    files:['packages/core/weather.ts','packages/core/calendar.ts'],
    tests:['tests/weather.test.ts','tests/calendar.test.ts'],
    actions:['weather.set','weather.lightning'],doc:'docs/WEATHER.md'},
  {id:'lighting',title:'Iluminação e dia/noite',domain:'mundo',state:'integrated',
    summary:'Luz ambiente, ciclo dia/noite, luz que segue entidade e sombra por grade.',
    intents:['luz','noite','dia','sombra','iluminar','lanterna'],
    files:['packages/core/lighting.ts','packages/runtime-phaser/day-clock.ts'],
    tests:['tests/lighting.test.ts'],
    actions:['lighting.ambient','daynight.set','lighting.follow','lighting.shadows','lighting.point','lighting.remove'],
    doc:'docs/EFFECTS.md',dependsOn:['weather']},
  {id:'maps',title:'Mapas, tilesets e cenário',domain:'mundo',state:'integrated',
    summary:'Cenas, camadas, tileset, autotile, colisão por tile e paleta do cenário.',
    intents:['mapa','tileset','cenario','terreno','pincel','autotile','camada'],
    files:['packages/core/tileset.ts','packages/core/base-tileset.ts','packages/core/scene-editor.ts'],
    tests:['tests/tileset-pack.test.ts','tests/base-tileset.test.ts','tests/layers.test.ts'],
    doc:'docs/TILESET.md',dependsOn:['collision']},

  // ── Apresentação ───────────────────────────────────────────────────────
  {id:'audio',title:'Áudio: som, música e mixagem',domain:'apresentacao',state:'integrated',
    summary:'Cues, laços, mixer por cena, crossfade e volume do jogador.',
    intents:['som','musica','audio','volume','efeito sonoro','trilha'],
    files:['packages/core/effects.ts','packages/core/audio-library.ts','packages/core/audio-prefs.ts','packages/runtime-phaser/audio-mixer.ts'],
    tests:['tests/effects.test.ts','tests/game-music.test.ts','tests/soundscape.test.ts'],
    actions:['audio.play','audio.stop','audio.mix','audio.crossfade'],doc:'docs/EFFECTS.md'},
  {id:'notifications',title:'Avisos, toasts e popups',domain:'apresentacao',state:'integrated',
    summary:'Aviso no topo, descoberta, popup de confirmação e toast.',
    intents:['aviso','notificacao','toast','alerta','popup','mensagem'],
    files:['packages/core/notifications.ts','packages/runtime-phaser/notifications.ts'],
    tests:['tests/notifications.test.ts'],
    actions:['toast.show','notify.top','notify.discovery','popup.show','popup.confirm'],
    doc:'docs/NOTIFICATIONS.md',dependsOn:['events']},
  {id:'particles',title:'Partículas e efeitos de cena',domain:'apresentacao',state:'partial',
    summary:'Explosão de partículas com orçamento, filtros e transição de cena.',
    intents:['particula','faisca','poeira','borrifo','particles','efeito'],
    files:['packages/core/particle-budget.ts','packages/runtime-phaser/stage-fx.ts'],
    tests:['tests/particle-budget.test.ts'],
    actions:['particles.burst','filter.set','scene.transition'],doc:'docs/EFFECTS.md'},

  // ── Ainda não existe (declarado para não prometer) ─────────────────────
  {id:'combat',title:'Combate, vida e dano',domain:'gameplay',state:'planned',
    summary:'Luta corpo a corpo ou à distância, vida, dano e morte.',
    intents:['combate','luta','dano','vida','hp','inimigo','batalha'],
    files:[],tests:[],
    note:'Não existe módulo de combate nem de vida/dano. Hoje há atributos por evento (attribute.change/attribute.set) e comportamento de NPC; combate é capacitação futura.'},
  {id:'projectiles',title:'Projéteis',domain:'gameplay',state:'planned',
    summary:'Tiro, flecha ou bola que voa, colide e acerta.',
    intents:['projetil','tiro','flecha','bala','atirar','shoot'],
    files:[],tests:[],
    note:'Não existe sistema de projéteis. Há move.jump e particles.burst; projétil é capacitação futura.'},
];

/** Lista validada pelo schema (cópia, para ninguém alterar a fonte por engano). */
export function capabilityCatalogue(): Capability[] {
  return structuredClone(z.array(capabilitySchema).parse(catalog));
}

/** Normaliza para comparar intenção: sem acento, minúsculas, espaços simples. */
export function plainIntent(text: string): string {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ').trim();
}

/** Capacidades que respondem a uma intenção em linguagem natural ("pescar", "câmera", "salvar"). */
export function findCapabilities(query: string, all: Capability[] = capabilityCatalogue()): Capability[] {
  const terms = plainIntent(query).split(' ').filter(Boolean);
  if (!terms.length) return all;
  const rank: Record<CapabilityState, number> = {integrated:0, partial:1, planned:2};
  return all
    .filter(c=>terms.every(t=>plainIntent([c.id,c.title,c.summary,...c.intents].join(' ')).includes(t)))
    .sort((a,b)=>rank[a.state]-rank[b.state]||a.id.localeCompare(b.id));
}

/** Capacidades de um domínio, na ordem do catálogo. */
export function capabilitiesOfDomain(domain: CapabilityDomain, all: Capability[] = capabilityCatalogue()): Capability[] {
  return all.filter(c=>c.domain===domain);
}


