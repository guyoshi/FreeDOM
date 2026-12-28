<p align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="public/brand/freedom-logo-dark.svg"><img src="public/brand/freedom-logo-light.svg" alt="FreeDOM" width="520"></picture></p>

# FreeDOM — motor 2D AI-first

**Fundação v0.8.0 · Phaser 4.3.0 · 27/12/2026**

FreeDOM é uma base modular para criar jogos 2D sem que o autor precise escrever código. O criador dirige cenários, sprites, personagens, diálogos e eventos; a IA usa ferramentas e dados estruturados. A lógica reutilizável pertence ao motor, não às cenas. O primeiro jogo de prova é um simulador de habitantes numa ilha.

## Começar no Windows

1. Instale [Node.js 24 LTS](https://nodejs.org/).
2. No GitHub Desktop, clone [guyoshi/FreeDOM](https://github.com/guyoshi/FreeDOM) para `C:\sites\FreeDOM` (use uma pasta vazia; preserve a versão antiga e seus arquivos autorais).
3. Abra `start.bat`. Ele instala as dependências quando necessário, inicia o servidor local e abre o navegador na porta disponível. Se 5173 estiver ocupada, usa a próxima livre sem encerrar outros projetos.
4. Selecione um habitante, mova com as setas/WASD e teste os botões de evento, escolhas e efeitos. Salvar/carregar usa armazenamento local do navegador; portas distintas têm saves distintos.

Alternativa: na pasta do projeto, `npm ci` e `npm run dev`. Para não abrir o navegador automaticamente: `npm run dev -- --no-open`.

O protótipo usa arte geométrica provisória. Veja [motor de eventos](docs/EVENTS.md) e [roteiro completo](docs/ROADMAP.md). Ainda não é o editor visual completo.

## Atualizar

- No GitHub Desktop, use **Fetch origin → Pull origin**; feche o servidor antigo e abra `start.bat`.
- `npm run check:phaser` compara a versão fixada com a última estável no npm.
- Dependabot verifica atualizações npm semanalmente e propõe PRs. Não há atualização automática do runtime durante a abertura do editor nem merge automático.
- A IA consulta release notes, valida compatibilidade, testa e só então aprova a atualização. As skills oficiais sincronizam no npm ci (Codex e Claude); o monitor semanal gera índice e issue de novidades. O lockfile garante versões reproduzíveis. Ver [política e skills](docs/PHASER.md).

## Ferramentas locais de sprites

Abra `setup-sprites.bat` para instalar Pillow e OpenCV em ambiente Python 3.12 isolado. O pipeline local está em `tools/sprites/pipeline.py`; a IA opera a ferramenta seguindo [bibliotecas](docs/LIBRARIES.md), sem créditos de geração para recorte, transparência e organização.

## Módulos e bibliotecas

Abra **Bibliotecas e módulos** no protótipo para consultar as descrições e o estado real. A IA usa `npm run modules`; o perfil 2D recomenda recursos nativos, dependências externas entram apenas quando necessárias. Leia [política de módulos](docs/MODULES.md). O perfil 3D fica reservado para etapa futura.

## Para a IA

Leia [AGENTS.md](AGENTS.md), [arquitetura](docs/ARCHITECTURE.md) e as skills em `.agents/skills/`. O Phaser inclui skills oficiais na própria dependência. Use `npm run catalogue` antes de criar eventos, componha ações existentes em JSON, e só amplie uma capacidade central se necessário.

```sh
npm run catalogue
npm run modules
npm run validate
npm run validate-event -- examples/island/visual-event.json
npm test
npm run build
npm audit
```

## Organização

- `packages/core/`: simulação, dados, validação, RNG e catálogo de ações.
- `packages/runtime-phaser/`: adaptador de renderização e apresentação.
- `examples/island/`: projeto e eventos de teste em JSON.
- `tools/`: ferramentas de linha de comando.
- `tests/`: testes sem Phaser.
- `docs/`: arquitetura, requisitos, validação e roteiro.

## Plataformas

Phaser 4 oferece 2D e 3D leve via World3D. FreeDOM continua 2D por padrão; 3D é opcional e não foi integrado ao adaptador. Para Steam será preciso criar e testar distribuição desktop (por exemplo Electron), saves, controles, builds e publicação pelo Steamworks. Não há exportador Steam nesta versão. Unity exigirá adaptador C# e testes de equivalência; não é uma conversão automática. Switch exige avaliação própria de plataforma.

O Tinkos é referência funcional; seu código e assets privados não integram este repositório.

Referências Phaser: `npm run phaser:references -- camera` pesquisa o índice; `npm run phaser:references -- --refresh` atualiza pela internet. Consulte docs/PHASER.md. A demo permite cancelar eventos, testar interação por gatilho, seguir Lina e restaurar a câmera.

## Ferramentas de autoria v0.6

- [Studio](studio.html): cenários, eventos, simulação e importação/exportação de workspace.
- [Projetos e módulos](projects.html): criação, inspeção, seleção de módulos por projeto.
- [Sprites e animações](sprites.html): processamento local (setup-sprites.bat), animações, QA e exportação/reabertura.
- API: npm run author -- catalogue; templates: npm run compile:events -- examples/island/event-package.json. Leia docs/AUTHORING.md, docs/EVENTS.md, docs/SPRITE_STUDIO.md.

## Estúdio de efeitos v0.7

Abra **Efeitos e áudio** para testar presets, clima, iluminação dinâmica, filtros de shader e áudio local, editar sequências e exportar receitas. Consulte [EFFECTS.md](docs/EFFECTS.md). Sem novas dependências.

## Efeitos avançados v0.8

No Studio, abra **Efeitos no cenário** para pré-visualizar o mapa atual, editar a receita e opcionalmente vinculá-la como efeitos iniciais. Estúdio de sprites gera normal maps offline. Novo relógio de apresentação, luzes seguindo entidades, oclusores, shaders GLSL, transições e mixer global. Veja [EFFECTS.md](docs/EFFECTS.md) e [PERFORMANCE.md](docs/PERFORMANCE.md). Execute benchmark.bat no Windows para relatório local.

## Primeiro teste de cultivo na ilha

Depois de atualizar, abra `configurar-cultivo.bat` para configurar seu jogo de ilha existente com três sementes, ordens de rega e duas etapas de crescimento. Feche o Studio antes; o script valida, confirma e salva um backup. Reinicie a partida para receber os itens iniciais. Ver [CULTIVATION.md](docs/CULTIVATION.md).

## Mineração e horta da ilha

Execute `configurar-trabalho-ilha.bat` depois de atualizar (Studio fechado) para adicionar ao seu projeto existente mineração, horta de morangos, preparo por seleção de área, rega em lote e mochila individual dos habitantes. O instalador valida e cria backup; reinicie a partida para receber as sementes. Consulte [Mineração e horta](docs/ISLAND_WORK.md) para controles, arte e configuração reutilizável.

## Corte de árvores

Execute `configurar-corte-arvores.bat` (Studio fechado) para habilitar corte com machado, queda, toco e segunda ordem automática; os dois rendimentos vão para o inventário do NPC. Consulte [Corte de árvores](docs/WOODCUTTING.md).

## Sprites de peixes

Seis espécies disponíveis em [fish-art](examples/island/fish-art/README.md). O peixe padrão passou a usar PNG; `configurar-peixes.bat` cadastra as espécies no projeto autoral com backup.

## Horta: seis novos cultivos

`configurar-horta.bat` configura trigo, cenoura, batata, tomate, alface e milho com arte individual de semente, broto, planta madura e colheita, além de foice para trigo. Veja [horta da ilha](examples/island/crop-art/README.md).

## Pomar, pesca variada e alimentação autônoma

Execute `configurar-frutas.bat` com o Studio fechado e selecione o projeto existente. A prévia valida antes de gravar, a confirmação cria backup em `backups/`. Seis frutas com PNGs independentes, árvores sem frutas embutidas, colheita renovável e seis peixes com chances distintas. Peixes crus, trigo cru, sementes e batata crua não são alimentos. Veja [Pomar da ilha](examples/island/fruit-art/README.md).

## Atualização de construção e pratos de peixe

Abra seu projeto no Studio, em Sistemas → Geral → Atualizar conteúdo da ilha. A prévia valida os dados e pede confirmação; o Studio preserva o mapa e permite desfazer. O armazém padrão recebe a nova arte, o canteiro usa um PNG de chão e cada peixe cru só vira alimento quando preparado na fogueira. Consulte examples/island/construction-art/README.md e examples/island/cooked-fish-art/README.md. Para automação, examples/island/apply-content-update.ts aceita o caminho do projeto e --write (cria backup).
