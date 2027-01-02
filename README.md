<p align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="public/brand/freedom-logo-dark.svg"><img src="public/brand/freedom-logo-light.svg" alt="FreeDOM" width="520"></picture></p>

# FreeDOM — motor 2D AI-first

**Fundação v0.8.0 · Phaser 4.3.0 · 27/12/2026**

FreeDOM é uma base modular para criar jogos 2D sem que o autor precise escrever código. O criador dirige cenários, sprites, personagens, diálogos e eventos; a IA usa ferramentas e dados estruturados. A lógica reutilizável pertence ao motor, não às cenas. O primeiro jogo de prova é um simulador de habitantes numa ilha.

## Começar no Windows

1. Instale [Node.js 24 LTS](https://nodejs.org/).
2. No GitHub Desktop, clone [guyoshi/FreeDOM](https://github.com/guyoshi/FreeDOM) para `C:\sites\FreeDOM` (use uma pasta vazia; preserve a versão antiga e seus arquivos autorais).
3. Abra `start.bat`. Ele instala as dependências quando necessário, inicia o servidor local na porta 5180 e abre o navegador em http://localhost:5180. A porta 5173 fica livre para o Lexorune.
4. Selecione um habitante, mova com as setas/WASD e teste os botões de evento, escolhas e efeitos. Salvar/carregar usa armazenamento local do navegador; portas distintas têm saves distintos.

Alternativa: na pasta do projeto, `npm ci` e `npm run dev`. Para não abrir o navegador automaticamente: `npm run dev -- --no-open`.

O protótipo usa arte geométrica provisória. Veja [motor de eventos](docs/EVENTS.md) e [roteiro completo](docs/ROADMAP.md). Ainda não é o editor visual completo.

## Atualizar

- No GitHub Desktop, use **Fetch origin → Pull origin**; feche o servidor antigo e abra `start.bat`.
- `npm run check:phaser` compara a versão fixada com a última estável no npm.
- Dependabot verifica atualizações npm semanalmente e propõe PRs. Não há atualização automática do runtime durante a abertura do editor nem merge automático.
- A IA consulta release notes, valida compatibilidade, testa e só então aprova a atualização. As skills oficiais sincronizam no npm ci (Codex e Claude); o monitor semanal gera índice e issue de novidades. O lockfile garante versões reproduzíveis. Ver [política e skills](docs/PHASER.md).

## Ferramentas locais de sprites

Abra `tools/bat/setup-sprites.bat` para instalar Pillow e OpenCV em ambiente Python 3.12 isolado. O pipeline local está em `tools/sprites/pipeline.py`; a IA opera a ferramenta seguindo [bibliotecas](docs/LIBRARIES.md), sem créditos de geração para recorte, transparência e organização.

## Módulos e bibliotecas

Abra **Bibliotecas e módulos** no protótipo para consultar as descrições e o estado real. A IA usa `npm run modules`; o perfil 2D recomenda recursos nativos, dependências externas entram apenas quando necessárias. Leia [política de módulos](docs/MODULES.md). O perfil 3D fica reservado para etapa futura.

## Para a IA

Leia [AGENTS.md](AGENTS.md), [arquitetura](docs/ARCHITECTURE.md) e as skills em `.agents/skills/`. O Phaser inclui skills oficiais na própria dependência. Use `npm run catalogue` antes de criar eventos, componha ações existentes em JSON, e só amplie uma capacidade central se necessário.

```sh
npm run catalogue
npm run modules
npm run validate
npm run validate-event -- examples/demo/visual-event.json
npm test
npm run build
npm audit
```

Para abrir e inspecionar um jogo de verdade pela linha de comando (FreeDOM Agent, fase 1):
`npm run freedom -- doctor --json`, depois `npm run freedom -- agent start --project
examples/demo/demo.freedom.json`. Comandos, garantias de isolamento e códigos de erro em
[docs/AGENT.md](docs/AGENT.md).

## Organização

- `packages/core/`: simulação, dados, validação, RNG e catálogo de ações.
- `packages/runtime-phaser/`: adaptador de renderização e apresentação.
- `examples/demo/`: a demo do motor (projeto pequeno e eventos) em JSON.
- `tools/`: ferramentas de linha de comando.
- `tests/`: testes sem Phaser.
- `docs/`: arquitetura, requisitos, validação e roteiro.

## Plataformas

Phaser 4 oferece 2D e 3D leve via World3D. FreeDOM continua 2D por padrão; 3D é opcional e não foi integrado ao adaptador. Para Steam será preciso criar e testar distribuição desktop (por exemplo Electron), saves, controles, builds e publicação pelo Steamworks. Não há exportador Steam nesta versão. Unity exigirá adaptador C# e testes de equivalência; não é uma conversão automática. Switch exige avaliação própria de plataforma.

O Tinkos é referência funcional; seu código e assets privados não integram este repositório.

Referências Phaser: `npm run phaser:references -- camera` pesquisa o índice; `npm run phaser:references -- --refresh` atualiza pela internet. Consulte docs/PHASER.md. A demo permite cancelar eventos, testar interação por gatilho, seguir Tavares e restaurar a câmera.

## Ferramentas de autoria v0.6

- [Studio](index.html), a página do editor: mundo, personagens, eventos, cinema, sistemas, economia, telas, arte e efeitos, com simulação e importação/exportação de projeto. Hoje só existem duas páginas: `index.html` (Studio) e `play.html` (jogo).
- [Jogo](play.html): o que o jogador abre.
- Projetos e módulos: o projeto é criado e inspecionado no Studio; `npm run modules -- <projeto.freedom.json>` diz o que o jogo liga de verdade, o que fica fora e por quê.
- Sprites e animações: no Studio, Personagens → Imagem e quadros (avançado) → **Ferramenta completa de recorte**, com processamento local (tools/bat/setup-sprites.bat), animações, QA e exportação/reabertura.
- API: npm run author -- catalogue; templates: npm run compile:events -- examples/demo/event-package.json. Leia docs/AUTHORING.md, docs/EVENTS.md, docs/SPRITE_STUDIO.md.

## Estúdio de efeitos v0.7

Abra a aba **Efeitos** do Studio para testar presets, clima, iluminação dinâmica, filtros de shader e áudio local, editar sequências e exportar receitas. Consulte [EFFECTS.md](docs/EFFECTS.md). Sem novas dependências.

## Efeitos avançados v0.8

No Studio, abra **Efeitos no cenário** para pré-visualizar o mapa atual, editar a receita e opcionalmente vinculá-la como efeitos iniciais. Estúdio de sprites gera normal maps offline. Novo relógio de apresentação, luzes seguindo entidades, oclusores, shaders GLSL, transições e mixer global. Veja [EFFECTS.md](docs/EFFECTS.md) e [PERFORMANCE.md](docs/PERFORMANCE.md). Execute tools/bat/benchmark.bat no Windows para relatório local.

