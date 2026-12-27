# Phaser — referência e política de atualização

Versão fixada e estável verificada em 27/12/2026: Phaser 4.3.0 (Arrakis). O FreeDOM trabalha em 2D; World3D é reservado para etapa própria, sem Three.js.

## Skills oficiais — instalação automática

As 33 skills oficiais acompanham o pacote npm e têm metadados de versão. `npm ci` executa postinstall (`tools/sync-phaser-skills.mjs`) que valida a versão e copia documentação oficial para `.agents/skills/` (Codex) e `.claude/skills/` (Claude Code). Cópias geradas e cache ficam fora do Git. Preserva skills autorais e recusa conflito com instalação manual sem marcador. `npm run phaser:skills` sincroniza manualmente; se scripts npm estiverem desativados, execute esse comando. Os nomes de skills próprias devem começar por freedom-. A versão instalada, não o repositório upstream em main, é autoridade de API. Ler phaser4-core + skills específicas; evitar versões misturadas. Reiniciar/reabrir sessão de agente se necessário para detectar novas skills.

## Biblioteca de referências

- [Portal Phaser 4](https://phaser.io/phaser4), [documentação e API](https://phaser.io/oss/docs/phaser), [tutoriais](https://phaser.io/tutorials), [exemplos](https://phaser.io/oss/examples).
- [Skills oficiais](https://github.com/phaserjs/skills), [código do framework](https://github.com/phaserjs/phaser), [changelog](https://phaser.io/download/release/v4.3.0/changelog), [releases](https://github.com/phaserjs/phaser/releases).
- [Repositório de exemplos](https://github.com/phaserjs/examples): o código é MIT; os assets NÃO são licenciados em conjunto. Não baixar/copiar assets, música, jogos ou níveis protegidos. Usar código como referência para módulos originais, verificando licença e versão.
- O [skill específico do repositório de exemplos](https://github.com/phaserjs/examples/tree/master/.agents/skills/phaser-examples) orienta contribuições naquele repositório; a skill FreeDOM freedom-phaser-references adapta a pesquisa e o playtest sem importar regras ou assets inadequados. Sandbox, livro Interphase reescrito para v4.3 e guias de renderização/loader/scenes são boas fontes de estudo. Não instalar editor proprietário nem jogo de exemplo como dependência do FreeDOM.

Portal lista 317 tutoriais e 2.762 exemplos em 27/12/2026. A coleta local percorreu as três áreas (Game Mechanics, Guides, World3D), obtendo 325 URLs (inclui categorias) e 3.372 caminhos JS no índice upstream (inclui testes/exemplos não necessariamente apresentados no portal).

`npm run phaser:references -- camera` busca no índice local ou no snapshot inicial, e tenta atualizá-lo se tiver mais de sete dias. `npm run phaser:references -- --refresh` força atualização; `--offline` evita conexão. O índice contém caminhos e URLs, não código executado nem assets. Quando for necessário, abrir exemplo/tutoriais específicos (botão For your agent) e consultar os tipos e skills locais. A lista curada está em docs/phaser-reference-topics.json.

## Referências prioritárias por etapa

| Área | Referência oficial | Uso no FreeDOM |
|---|---|---|
| Eventos | [Branching Dialogue](https://phaser.io/tutorials/game-mechanics/branching-dialogue), [Persistent Consequences](https://phaser.io/tutorials/game-mechanics/persistent-consequences), [Quest Log](https://phaser.io/tutorials/game-mechanics/quest-log-journal) | grafos de diálogo, flags, log de eventos |
| Editor de cenários | [Level Editor](https://phaser.io/tutorials/game-mechanics/level-editor), [Isometric View](https://phaser.io/tutorials/game-mechanics/isometric-view), [Fog of War](https://phaser.io/tutorials/game-mechanics/fog-of-war) | edição/teste não destrutivos, seleção, oclusão |
| Entidades | [Grid Movement](https://phaser.io/tutorials/game-mechanics/grid-tile-movement), [Needs and Moods](https://phaser.io/tutorials/game-mechanics/needs-and-moods), [Use-Based Growth](https://phaser.io/tutorials/game-mechanics/use-based-growth) | movimento, necessidades, habilidades por prática |
| Ordens | [Indirect Control](https://phaser.io/tutorials/game-mechanics/indirect-control), [Unit Production](https://phaser.io/tutorials/game-mechanics/unit-production), [Logistics](https://phaser.io/tutorials/game-mechanics/logistics-and-routes) | filas, papéis, reservas e transporte |
| Simulador | [Farming](https://phaser.io/tutorials/game-mechanics/farming-and-growing), [Production Chains](https://phaser.io/tutorials/game-mechanics/production-chains) | cultivo, estágios, sazonalidade, produção |
| Gráficos | [Shader Guide](https://phaser.io/tutorials/guides/shader-guide), [Filters](https://www.phaser.io/oss/examples/v4.3.0/filters) | filtros, luz, sombras, transições, efeitos, qualidade |
| Input/UI | catálogo de exemplos (Camera, Input, Scale Manager, Scenes, Animation) | foco, controle, escala, atalhos, HUD, minimapa |
| Desempenho | catálogo Pools/Renderer/Tilemaps/Textures, skills custom-rendering e groups-and-containers | pooling, GPU layers, atlas, culling, render textures, medição |
| 3D futuro | [World3D](https://phaser.io/tutorials/world3d) | primitivas, OBJ, hierarquia, materiais, billboards, luz/sombras, controles |

## Novidades 4.3 que merecem avaliação (não são módulos implementados)

Follow de câmera independente da taxa de frames (já adotado com lerp e bounds); timelines aguardam tweens finitos; Graphics/Shapes com SDF no WebGL (melhor geometria); Sprite GPU Layer/Tilemap GPU Layer para benchmarking de grande volume; mudança dos limiares/centro de inércia Matter (evitar assumir compatibilidade física). Filtros seletivos, máscaras, gradient map, displacement, glow, shadows e normal tools são candidatos ao estúdio de efeitos. API e regras precisam ser verificadas contra a versão instalada; para 3D aguardar roadmap.

## Ciclo automático de atualização

1. Dependabot abre PRs npm semanalmente; `npm run check:phaser` verifica dist-tag estável.
2. Workflow `Phaser upstream references` semanal (segunda-feira) e manual: consulta npm, commits de skills e exemplos, URLs dos tutoriais e índice público de exemplos. Salva artifact pesquisável e cria/atualiza uma issue de novidades somente se a impressão digital mudar. Falhas preservam cache local e aparecem no Actions. Para receber avisos, acompanhar a issue/repo. Nenhuma autoexecução de código externo ou auto-merge.
3. Ler changelog/skills da versão alvo e revisar impacto. Atualizar em branch, testar tipos, core, schemas, build, instalação limpa e auditoria; smoke em navegador e Windows se launcher mudar.
4. Aprovar PR de runtime; `npm ci` sincroniza exatamente as skills daquela versão. Registrar versão em VALIDATION.md. Não instalar toda novidade como módulo só porque existe.
5. O snapshot no Git serve de fallback offline; o cache local e o artifact semanal mostram as referências atuais. A IA consulta sempre o índice atualizado antes de desenvolver capacidades incomuns, com busca e filtro de versão.

Steam exige distribuição desktop separada; não incluir servidor dev. Unity continua prova de portabilidade, Switch exige estudo específico.

A lista curada nunca restringe o universo de busca. A partir da v0.6, a busca normaliza espaços/hífens/acentos, retorna totais, paginação (--offset/--limit), --all e URL-base do commit oficial dos exemplos, de modo que qualquer gênero ou mecânica possa ser consultada. A IA deve pesquisar o índice completo antes de uma nova capacidade, não só a lista de prioridades.
