# Estúdio FreeDOM — estado e contrato de experiência

## Implementado (etapas 5–8, CRIADO; TESTAR no Windows e em uso real)
`npm run dev` e abrir `/` (index.html, o Studio). Um documento (projeto, regras, eventos, módulos) com desfazer/refazer, autosave no navegador, importação e exportação. Visual: direção A (foco no mapa, uma barra superior, aba aberta com nome e as demais só com ícone, expandindo com animação leve) com recursos do C (inspetor contextual e barra de status do mapa).

- Início: novo jogo top-down por modelo (Em branco, RPG, Fazenda e vida, Aventura), com escolha de plataformas: só PC (padrão) ou PC e celular.
- Mundo: vários mapas e passagens; camadas Chão, Detalhes, Acima; pincel, preencher, autotile (bloco 4×4, bits N=1, L=2, S=4, O=8), carimbo com linha de base (Y-sort), colisão em quartos de tile, personagens, objetos, regiões, iluminação; zoom (botões ou Ctrl+roda) e arrasto com o botão do meio.
- Arte e som: tilesets em várias páginas PNG/WebP (até 2 MB cada); colisão, bloqueio por lado, "sempre acima" e terreno lento por tile. Ligação para os estúdios de sprites e de efeitos/áudio (ver EFFECTS.md). Áudio de jogo ainda não é carregado no teste nem em play.html.
- Personagens e objetos: evento "ao interagir" criado e editado no próprio painel.
- História: catálogo com busca, formulários, modelos de evento, ramos, renomear com referências, prévia e "Ver no jogo".
- Sistemas: plataformas (PC sempre; versão mobile opcional em `project.platforms.mobile`, desligada por padrão), interruptores, necessidades, tipos de objeto, ações (itens, efeitos, estados, habilidade) e comportamento autônomo por formulário; JSON apenas em "Avançado".
- Testar jogo: WASD/setas (movimento livre em 8 direções), Esc abre o menu de pausa, E para interagir, ordens opcionais, indicadores de ação e progresso, save/load. `/play.html` roda o mesmo `core/game.ts` no Phaser, com câmera e efeitos reais.

Contratos: `core/tileset.ts`, `core/collision.ts` (única autoridade de colisão), `core/game.ts`, `core/rules.ts`. Save de simulação é v2; v1 é migrado na leitura. CLI: `npm run scene-edit`, `npm run simulate`.

## Tilesets e configurações do projeto

- Todo projeto já nasce com a **Base do FreeDOM** (32 tiles 48×48: grama, areia, água, caminho, floresta, pedra etc.) embutida no arquivo; grama/areia/água não são cores chapadas. Projeto antigo com tiles nomeados (`grass`, `sand`, `water`, `path`, `tree`, `stone`) é migrado para a base ao abrir. Projeto com pacote de tileset (ver TILESET.md) não usa a Base; a ilha já não a tem.
- Importar tileset adiciona páginas ao lado da base, quantas quiser (vários PNG de uma vez em Arte). Na hora de pintar, o seletor **Tileset:** mostra qual está ativo e só a paleta dele aparece, para não confundir.
- Editor de mapa com régua numerada nos dois eixos (liga/desliga na barra de status, preferência lembrada) e zoom −/%/+ na barra de ferramentas e na barra de status, além de Ctrl+roda.
- **Sistemas → Projeto:** nome do jogo, cena inicial, idioma padrão (pt-BR/en-GB), resolução (padrão 1920×1080), pixel art e, recolhido em Publicação, autor/versão/descrição. Plataformas (PC/celular) ficam logo abaixo. Recomendação: só isso na tela principal; ícone/logo e créditos entram quando houver publicação de verdade; a tela de título já existe (docs/TITLE.md, `settings.title`).

## Atalhos, seleção e tile em branco

- **Ctrl+Z** desfaz, **Ctrl+Shift+Z** (ou Ctrl+Y) refaz, em qualquer aba; dentro de campo de texto vale o desfazer do próprio campo. Histórico limitado a 50 passos e ~16 MB de snapshots, o que vier primeiro.
- Ferramenta **Seleção**: arrastar marca um retângulo, arrastar dentro dele move tiles/camadas/personagens/objetos/carimbos/colisão, **Delete** (ou botão) apaga a seleção, Esc limpa a marca. Tudo desfazível.
- Área nova nasce **em branco**: mapa novo, projeto novo e expansão ao redimensionar não preenchem com grama.

## Onde o projeto vive e autosave

- **Criado no Studio (navegador):** fica no `localStorage` daquele navegador/origem (`freedom:studio:v1`), não como arquivo na pasta do motor. Toda edição confirmada (`app.commit`, desfazer/refazer) grava na hora o documento inteiro (projeto + regras + eventos + módulos); indicador no topo mostra `✓ Salvo HH:MM:SS` ou o erro. Há backup da última versão boa (`:backup`, rotacionado no máximo 1×/min e sempre antes de importar/criar novo/restaurar exemplo); se o autosave principal estiver inválido, os bytes são preservados em `:corrupt` e o backup é recuperado com aviso, nunca substituído em silêncio. Limites: limpar dados do site, trocar de navegador/porta ou estourar a cota (~5 MB, tilesets em data URL) perde o acesso — exportar `.freedom.json` continua sendo a cópia fora do navegador.
- **Criado pela IA/CLI:** fica em arquivo JSON local onde a IA gravar (ex.: `npm run author -- create entrada.json --output jogo.freedom.json`).
- **Arquivo como fonte única (implementado):** no Chrome/Edge, **Abrir arquivo do projeto** liga um `.freedom.json` local e **Salvar no arquivo do projeto** escolhe onde gravar; a partir daí toda edição confirmada autosalva direto nesse arquivo (debounce curto), o indicador mostra nome e hora, e o handle fica guardado no IndexedDB para reconectar ao reabrir (o navegador pode pedir permissão de novo). Edição externa no arquivo (ex.: pela IA com o Studio aberto) é detectada e recarregada; se houver edição local pendente, nada é sobrescrito em silêncio — vira aviso de conflito. O autosave do navegador continua como cache/backup. Sem File System Access, o caminho continua importar/exportar. A página Projetos tem os mesmos botões de abrir/salvar direto. Pasta padrão dos jogos do criador: `Projects/<id-do-jogo>/` dentro da pasta do FreeDOM, ignorada pelo Git para não misturar projetos com o sistema; o seletor de arquivo usa um id próprio para o navegador lembrar dessa pasta depois da primeira escolha.

Limites: personagens ainda são círculos (atlas de sprites não ligado a entidades); tilesets ficam embutidos no projeto como data URL e o armazenamento do navegador é da ordem de 5 MB (exportar o projeto); só o mapa em que o jogador está avança no tempo; sem localização de eventos no editor; missões, combate, economia, rotinas não existem; efeitos de áudio nos eventos ainda não tocam no jogo.

O criador abre um projeto, escolhe cenário, sprites, eventos ou personagens e testa o jogo. Sem linguagem de programação obrigatória. IA opera as mesmas ferramentas com comandos estruturados, sem depender de interface gráfica. O editor é uma superfície de criação, não uma IDE.

## Interface proposta
- Navegação curta: Cenários, Sprites, Personagens, Eventos, Diálogos, Testar.
- Cenário: canvas central, layers, paleta de tiles, objetos, colisões, regiões, links; propriedades do item selecionado; desfazer/refazer e prévia. Começar com ortogonal top-down; plataforma via módulo posterior.
- Sprite: importar folha, confirmar grade ou áreas detectadas, remover fundo com tolerância controlada, ancorar, revisar frame/loop, exportar PNG e manifesto. Preservar original. Aprovação artística ainda necessária quando a geração variar anatomia/pose; nunca prometer correção automática perfeita.
- Eventos: lista/timeline simples de ações existentes com busca por intenção, parâmetros visuais, preview do resultado, duplicar receita (dados, não código), salvar como modelo; ramos/condições com editor.
- Diálogo: falas/locutor, escolhas e ligações, localização; componente de apresentação único, sem código de tela por conversa.
- Personagens: combinar atributos/comportamentos e recursos conhecidos. Sem script individual para cada NPC.

## Exemplo de pedido à IA
"Crie uma cena em que a câmera aproxima do agricultor, ele conversa com o jogador, e depois retorna à câmera normal."
1. Consultar catálogo (npm run catalogue).
2. Criar uma receita JSON usando camera.focus, dialogue.show e camera.reset. Se uma receita equivalente existir, referenciá-la com parâmetros (subeventos por ID disponíveis; parâmetros futuros).
3. Validar referências e executar prévia. Sem gerar novo código para a cena.
4. Se o usuário pedir algo que não existe, implementar UMA ação reutilizável, documentá-la/testá-la e voltar à composição.

## API futura (não implementada)
project.inspect, scene.create, scene.paint, scene.place_entity, scene.set_collision, sprites.import, sprites.slice, sprites.clean, sprites.pack, event.search, event.create, event.validate, event.preview, dialogues.create, camera.presets, project.validate, game.test.
Cada comando expõe schema, ajuda, resultado estruturado, dry-run e alterações previstas. Editor e MCP usam a mesma API. O catálogo não deve ter ações vazias marcadas como disponíveis.

## Visual Effects Studio (aprovado)
Seções simples para iluminação, shaders, partículas, transições, clima, câmera e desempenho. Presets configuráveis por formulário derivado dos schemas; preview/reprodução sem escrever código. Ações existentes podem ser encadeadas no editor de eventos. Efeitos ainda não implementados não aparecem como ações executáveis. Detalhes e estado em LIBRARIES.md.

## Controles (Sistemas → Controles)

Jogo e eventos usam nomes de ação, nunca teclas. Cada ação aceita várias entradas (teclado, controle, mouse, botão na tela), capturadas ao apertar. Preset inicial "Top-down padrão"; conflitos são avisados. Ações criadas pelo autor executam um evento ao apertar, soltar ou segurar. "Clicar ou tocar no mapa" anda e interage em play.html. O toque só existe se a versão mobile estiver ligada (Sistemas → Plataformas); aí aparece em telas touch ou com `play.html?touch`. Sem mobile, comandos de toque ficam guardados mas ocultos e o analógico na tela não é criado. No "Testar jogo" do editor valem teclado e controle; toque e clique para andar só em play.html. Dados em `project.controls` (opcional; projetos antigos usam o preset).

## Telas do jogo (aba Telas)

UI como dados em `project.ui` (opcional; sem ele vale o padrão: HUD, Pausa e Inventário). Tema (cores, cantos, letra; 3 presets), telas `hud` ou `menu`, grupos ancorados em 9 posições com animação (entrar deslizando, surgir, aparecer, pulsar, tremer) e componentes: texto (`{nome}`, `{mapa}`, `{titulo}`, `{id-da-necessidade}`), retrato, barras, inventário e botão (continuar, salvar, carregar, reiniciar, evento, abrir menu). "Abre com" liga o menu a uma ação dos controles. Pré-visualização PC usa o mesmo desenho do jogo (HTML sobre o canvas, sem biblioteca de UI); a prévia Celular só aparece quando a versão mobile está ligada na configuração do projeto (Sistemas → Plataformas, ou o interruptor na própria aba Telas). O jogo do criador/exemplo da ilha não tem versão mobile.

IA/CLI: `npm run ui -- projeto.json comandos.json [--write]` (`editUi` em core/ui.ts; mesma validação do editor; sem `--write` só valida). Efeito visual novo entra como componente ou animação registrada, nunca como script numa tela.

**Cabe na tela (D4):** debaixo da lista de telas aparece a conferência da tela aberta — "Cabe em 1280×720 · 1920×1080 · 2560×1440" ou "Não cabe: …" com o grupo e o tamanho que ele pede. A mesma conta em linha de comando: `npm run ui-fit -- <arquivo> [--bars N] [--json]` (sai 1 quando algo não cabe). No jogo a tela cresce junto com a janela (`--ui-zoom` = largura/1920, mínimo 0,6) e o texto quebra em 340px. Detalhes e limites em `docs/UI-FIT.md`.

## Economia (aba Economia)

Oferta, preço, custo e desbloqueio da economia num lugar só: moedas (quanto o jogador começa tendo), ofertas da loja (preço e quantos vêm, tirar, pôr um item), preços (de item e da prateleira: melhoria, rara, lua cheia), custos (obra, peça e terreno, como `madeira:12, pedra:4`) e desbloqueios — cada um pelo **nome do marco da Jornada** (`marco 3 — «Primeiro vizinho»`) ou "sempre". Um campo **Filtrar por nome** corta as listas grandes, e o bloco **"O que não fecha"** mostra, antes de virar defeito no jogo, a oferta fora do catálogo, a oferta repetida, o custo com material que não existe, a moeda da loja fora da lista e o marco além da Jornada. Toda mudança passa pelo validador do projeto, em tudo ou nada (`editEconomy` em `core/economy-screen.ts`).

IA/CLI: `npm run economy -- show|check|offer|take-offer|price|cost|unlock <arquivo> [--apply] [--json]` — a mesma leitura e as mesmas edições; ensaio por padrão, `--apply` grava depois de validar. A aba **edita o que já existe**: criar item, moeda ou obra continua nas outras telas. Detalhes e limites em `docs/ECONOMY-SCREEN.md`.

## Missões (aba Missões)

A missão como dado em `project.quests`: nome, resumo, **quem dá** (personagem), **abre em** (marco da Jornada pelo nome, ou "sempre"), **passos** em ordem (nome, ajuda e os objetivos) e **recompensa** (itens, moedas e desbloqueios, escritos como `madeira:5, pedra:2`). Cada objetivo fala a mesma língua dos marcos — o que fazer, a medida (obras prontas, moradores, itens guardados, contador do jogo, casas, espécies, pratos, corações, habilidades, céus, estações, decoração, animais…), quantos, de quem/do quê e os itens — e aparece escrito como o criador lê ("Colher morangos — 5 contador do jogo (harvest)"). O bloco **"O que não fecha"** reusa o auditor dos objetivos dos marcos (contador que ninguém alimenta, céu que não existe, nível fora da faixa) e acusa também recompensa com item/moeda inexistente, quem dá que não existe e marco além da Jornada. Toda mudança passa pelo validador do projeto, em tudo ou nada (`editQuests` em `core/quest-screen.ts`).

IA/CLI: `npm run quests -- list|show|check|new|step|goal|drop|step-remove|reward|giver|from|remove <arquivo> [--apply] [--json]`. A missão e o passo usam os mesmos ids das ações de evento (`quest.start`/`quest.task`/`quest.finish`); painel de missões no jogo, contagem automática do objetivo e entrega da recompensa ainda não existem. Detalhes e limites em `docs/QUESTS.md`.

## Modelos de personagem (CRIADO, TESTAR)

Aba **Personagens e objetos → Modelos de personagem**. O modelo guarda aparência, tamanho, ponto dos pés e velocidade; cada personagem do mapa aponta para um modelo e pode ter velocidade própria. Sem modelo, continua um círculo.

- Spritesheet PNG/WebP (até 2 MB): formatos RPG Maker (3×4), LPC (9×4 ou folha universal), 4×4, outra grade, ou `sheet.png` + `sprites.json` do Estúdio de sprites (clips `walk-down`, `walk-left`, `walk-right`, `walk-up`, `idle-…`).
- Normal map opcional por modelo (mesmo tamanho da folha); vale para todas as animações no player. Trocar a folha remove o normal map.
- Lado sem animação é espelhado do oposto. "Boneco provisório" gera uma folha de teste.
- Velocidade: jogador em blocos por segundo (correr dobra); personagens simulados andam no máximo 1 bloco por tick (~3,3/s).
- Lado sem animação é espelhado do oposto. "Boneco provisório" gera uma folha de teste.
- Estados: no bloco "Quadros de cada estado" escolhe-se o estado (parado, andando, trabalhando…), ajustam-se os quatro lados (quadros e q/s) e a entrada do estado (quadro de descanso ou primeiro quadro). A prévia mostra o estado escolhido. Ver `docs/ANIMATION.md`.
- IA/CLI, mesma validação do editor: `npm run characters -- projeto.json comandos.json [--write]`. Comandos: `character.put`, `character.sheet`, `character.atlas`, `character.clip`, `character.clip.remove`, `character.entry`, `character.normal`, `character.assign`, `character.remove` (em `sheet`/`atlas`, `"file":"heroi.png"`). Em comando direto: `show`, `clip` e `entry` (ver `docs/ANIMATION.md`).

Ainda não: atributos/inventário/diálogo no modelo, sons e luz por personagem. No "Testar jogo" do editor o sprite aparece parado; a animação roda em "▶ Play".

## Cutscene (aba Cinema, CRIADO, TESTAR)

A aba **Cinema** monta a linha do tempo de uma cutscene: **fala**, **câmera**, **espera** e **efeito**
(tremor, clarão, escurecer, clarear), em ordem, com subir/descer/remover em cada marca, os campos no
lugar, "Nova cutscene" (já com as barras de cinema ligadas) e a caixa **"O jogador pode pular"**. A
cutscene é uma receita de evento: roda no jogo pelo mesmo executor e é pulável pelo botão "Pular".
Mesma coisa na linha de comando: `npm run cutscene -- list|show|new|add|move|remove|skippable|check`.
Detalhes e limites em `docs/CUTSCENE.md`.

## Diálogos, popups e alertas
Prontos em todo projeto; ajuste na aba Telas (balão ou caixa, letras por segundo, posição e duração dos alertas, botões de teste).
- Fala com texto surgindo: clique ou tecla de interação completa; depois avança a página.
- Balão sobre o personagem (escolha-o no passo, ou use o nome dele em "Quem fala").
- Escolhas, popup de aviso, confirmação sim/não (cancelar = não) e alerta no topo que não pausa o jogo.
- Itens novos no inventário geram alerta automaticamente no jogo (play.html).

## Movimento, NPCs e pausa (CRIADO, TESTAR)

- Jogador: movimento livre (não preso à grade) em 8 direções, desliza em paredes; 5,5 blocos/s, ×1,8 correndo, ×0,5 em terreno lento.
- Comportamento por personagem (Personagens e objetos): parado, olhando em volta, andar ao acaso (raio), patrulhar pontos, seguir ou fugir do jogador; pausa configurável. NPCs andam de bloco em bloco, com diagonais, sem cortar quinas. Comando: `entity.behavior`.
- Jogo novo já vem com Morador (anda ao acaso, faz pergunta com escolha) e Guarda (patrulha; mapas a partir de 12×8).
- Pausa: Esc ou botão "Pausa"; as telas Pausa e Inventário são editáveis na aba Telas (abrem também com Tab/M).

## NPCs globais (CRIADO, TESTAR)
- Personagem do mapa é local (figurante). NPC global existe uma vez no jogo, em `project.residents`, com agenda: a partir de cada hora, um mapa, uma casa e um comportamento.
- Aba Personagens: selecione alguém do mapa → "Tornar NPC global". Lista "NPCs globais" edita agenda, modelo, evento e páginas.
- No mapa em que o jogador está, ele sai andando pela passagem e chega por ela. Nos outros mapas nada é simulado: a posição vem do relógio ao entrar.
- Necessidades e inventário viajam com ele e ficam no save.
- Relógio: segue o ciclo de dia e noite quando existe; senão, `project.routine` (padrão: começa às 8h, um dia = 24 min).
- Comandos (IA e CLI): `resident.put`, `resident.remove`, `resident.promote`.

## Gatilhos, movimento em eventos e efeitos sob medida (CRIADO, TESTAR)
- Personagens e objetos → Páginas: gatilho (interagir, tocar, automático, em paralelo), evento, condição e "Primeira vez / próximas vezes".
- História → Movimento: andar até, rota, virar, pular, teleportar, ir para mapa; Modo cutscene trava o jogador e esconde a HUD.
- História → Sob medida: efeitos de `packages/extensions/`, com ajustes editáveis. Detalhes em docs/EVENTS.md.

## ▶ Play (CRIADO, TESTAR no Windows)

O botão **▶ Play** (aba Testar) abre o jogo: tela de carregamento (biblioteca, imagens e sons, mapa, efeitos iniciais) e só então a partida começa. O jogo desenha em 1920×1080 ajustado à janela; `project.display: "4k"` (ou `play.html?res=4k`) usa 3840×2160 com o mesmo enquadramento (20 blocos de 32 px na largura). HUD, avisos e diálogos são medidos em uma tela de 1920 px e acompanham o tamanho na tela (mínimo 60%). **Tela cheia** fica no topo. Regra em `packages/core/display.ts`.

## Buracos e imagem de fundo

Célula sem chão (sem tile, material nem caminho) não pode ser pisada; um caminho sobre o buraco funciona como ponte. Mapa sem nenhum chão é rascunho e continua livre. O buraco aparece preto ou com a imagem de fundo do mapa (Mundo › Imagem de fundo).

## Testar e Parar

TESTAR mostra só o jogo e vira PARAR, que volta à tela anterior. O botão II ao lado só pausa o jogo, sem sair do teste. O botão Debug abre o menu lateral direito (`.panel.debug` em `sim-view.ts`), onde entram os diagnósticos específicos.

## Eventos pelo mapa (TESTAR)

Na camada Eventos, clicar num personagem ou objeto mostra no painel direito quantas páginas de evento ele tem. **Configurar** abre a janela com as páginas (gatilho, condição, evento), os comandos da página e a lista de ações para adicionar. Vale a última página cuja condição for verdadeira.

## Modo de controle (TESTAR)

Sistemas → **Modo de controle**: **Um personagem (RPG)** (teclado, o personagem é seu) ou **Todos** (sem personagem fixo: clique em alguém para escolher e clique no chão para ele andar). O comando **Trocar quem você controla** (`control.set`) passa o controle a outro personagem no modo RPG.

## Etiquetas de tiles e objetos

A etiqueta diz o que se pode fazer com uma arte colocada no mapa: **Cortável** (dá madeira), **Minerável** (pedra), **Coletável** (planta) ou **Recolhível** (matéria solta no chão: pedrinha/seixo dá pedra, galho dá madeira, sem ferramenta).

- Em **Arte**, botão direito num objeto do pacote ou num tile (ou bloco selecionado) abre a lista de etiquetas.
- Objetos de pacote sem escolha manual são etiquetados automaticamente pelo nome (árvore, pedra, flor...). Tiles de PNG precisam ser marcados. **Automático** desfaz a escolha manual.
- Jogando: com o modo "Todos", clique no personagem e depois na árvore; no modo RPG, use a ação de interagir. A arte some e o item vai para o inventário. Pedrinha e galho soltos o próprio jogador recolhe com um clique, direto para o Inventário; morador atrás de árvore alta tem prioridade no clique da copa, e onde não há morador o clique continua sendo da árvore. O visitante que chega de barco é clicável no acampamento e no barco dele. A ficha do morador não tem aba de inventário: os quadrados da mochila moram só na janela Mochila.
- O chão (camada base) nunca vira alvo. Ainda não há rebrota.

## Sistemas, Personagens e painel do mapa

- Sistemas: menu lateral (Geral, Controles, Necessidades, Objetos e ações, Comportamento, Avançado).
- Personagens: catálogo do projeto (identidade, aparência, movimento padrão) e onde cada um aparece.
- O que é de um mapa (nome no mapa, ficha, velocidade, movimento, agenda) é editado no painel do Mundo.
- `characters[].behavior` é o movimento padrão; o do mapa e o das páginas de evento têm prioridade.

Estado: TESTAR (verificado em navegador automatizado).

## Ordens, pesca e mochila

Estado: CRIADO; testado por testes automáticos e em navegador sem GPU. TESTAR no PC do criador.

- **Rótulo sob o cursor (regra geral):** ao dar uma Ordem, passar o mouse sobre algo que o personagem pode fazer mostra o nome da ação abaixo do cursor. A função é `actionAt` em `studio/sim-view.ts`; toda ordem nova deve acrescentar ali o seu rótulo. "Preparar terreno" (seleção de área) é a exceção e é feita à parte.
- **Pesca:** com um personagem escolhido, um clique na água manda-o à margem alcançável mais próxima do ponto (`core/fishing.ts`, ordem `fish`). Ele lança, espera, briga com o peixe e, se pegar, o peixe vai para a mochila. Até 5 lançamentos por ordem.
- **Aviso de coleta:** todo item que entra na mochila aparece flutuando sobre o personagem com "+N" (`studio/fishing-fx.ts`).
- **Mochila:** 9 espaços por personagem. O que é coletado fica com ele; o que uma receita produz continua indo para o Armazém. O botão Mochila abre a mochila à esquerda e o Inventário do jogador à direita, com setas nos dois sentidos.
- **Arte dos peixes:** o PNG da sardinha substitui o SVG provisório e mantém o ID `peixe`; cinco outras espécies estão disponíveis em [fish-art](../Projects/island-demo/ferramentas/fish-art/README.md). Com configurar-frutas.bat, o sistema captura as seis espécies pela tabela configurável de pesos; sem esse pacote, continua a captura padrão.

## Coleta (padrão para tudo que um morador pega)

Cada coisa coletada cai no chão, é sugada até o morador, que pisca, e sobe `+N` com o ícone do item. A contagem de um item soma enquanto está na tela (3 s); o último alterado fica junto da cabeça; depois que some, recomeça.
Para um novo tipo de coleta, emita o evento `items.collected`; não crie animação própria. CRIADO; TESTAR no PC do criador.

## Ferramentas e o balão "Falta" (padrão)

- `rules.tools` liga o id de uma interação (pesca: `pescar`) ao item que o morador precisa ter na própria mochila. O estoque compartilhado não conta. A ferramenta não é consumida.
- Sem ela, a simulação cancela as ordens daquele morador que dependem dela e emite `items.missing`; o balão sobre a cabeça (`packages/studio/need-fx.ts`) mostra o que falta. Falta de ingredientes (`requires`) usa o mesmo evento, inclusive para construção futura.
- Ilha: machado (`cortavel`), picareta (`mineravel`), enxada (`preparar`), regador (`regar`), vara de pesca (`pescar`), um de cada no inventário inicial. Instalar em outro arquivo: `node Projects/island-demo/ferramentas/apply-tools.ts <arquivo.freedom.json> --write` (faz backup). Partida salva antes disso não ganha as ferramentas.
- Testes: `tests/tools.test.ts`. CRIADO; TESTAR no Windows.

## Sons do jogo (temporários)

`packages/studio/game-sfx.ts` lista cada som e o volume; os arquivos sintetizados ficam em `Projects/<id>/media/audio/jogo/` (trocar o `.wav` mantendo o nome basta). Segue os volumes geral/efeitos do jogador e o liga/desliga de sons do editor. Tocam: ordem, falta de item, item coletado, golpe de cada ferramenta, martelo na obra, árvore caindo, lançar/puxar/peixe escapou, plantar/posicionar obra e clique nos botões. TESTAR no Windows.

## Movimento desenhado e câmera (padrão)

- NPCs nunca teleportam ao andar: o desenho (`packages/studio/motion.ts`) acelera quando fica atrás da simulação. Só salta em troca de mapa ou deslocamento de mais de 5 casas.
- A câmera para nas bordas do mapa; o zoom mínimo é o que preenche a tela.
- Status: TESTAR no Windows.

### Navegar pelo mapa com o mouse (31/12/2026, CRIADO / TESTAR)

- Arrastar com o **botão esquerdo** move a vista, como a mão leva o mapa; ela continua parando nas bordas e o zoom não muda.
- O **botão central** também arrasta, e vale mesmo enquanto uma ordem está sendo dada ou uma peça está sendo colocada.
- O arrasto só começa depois que a mão anda de verdade (6 px, `PRESS_SLOP` em `packages/runtime-phaser/map-pointer.ts`): um clique torto continua sendo clique. Arrasto nunca escolhe morador, nunca dá ordem e nunca fecha o card.
- Enquanto a área de uma ordem está sendo marcada, ou uma construção ou item está na mão, o botão esquerdo continua sendo o clique daquela tarefa; só o botão central move a vista.
- A borda da tela, o teclado, o analógico, a roda do mouse e o toque continuam como antes; a borda não puxa a câmera enquanto a mão arrasta.
- O nome do que está sob o ponteiro aparece **acima do objeto** depois de 400 ms parado nele (`NAME_DELAY_MS`), e na hora quando o objeto é clicado. Vale para árvores, pedras, plantas, construções, objetos e arte do mapa; o nome é o registrado no projeto (`Game.nameAt`). Um nome por vez; morador já tem nome e balão na cabeça.

### Arrastar itens entre as caixas do HUD (31/12/2026, CRIADO / TESTAR)

- Na janela do Armazém e na janela da Mochila, o item pode ser **arrastado com o mouse** de uma caixa para a outra: a peça segue a mão, a caixa de destino acende e soltar fora dela não faz nada.
- Vai a **quantidade marcada** no item ou, sem marcação, a pilha inteira: o mesmo que a seta faria. É a mesma transferência de sempre (armazém/inventário e mochila/inventário), só que com a mão.
- A mão precisa andar 6 px para virar arrasto: **clicar continua marcando** o item como antes. Regras puras em `packages/core/drag-drop.ts`; o desenho e os eventos ficam no HUD (`game-hud.ts`).

### Sem a ferramenta, o NPC vai e espera

- Ele caminha até a tarefa, fica ao lado olhando para o jogador, com o balão "Falta" fixo. Ao receber a ferramenta, executa a tarefa.
- Espera no mínimo 200 turnos (cerca de 1 min) e só desiste quando muito cansado (energia ≤ 100; `MIN_WAIT` e `TIRED_ENERGY` em `simulation.ts`). Uma nova ordem substitui a espera, e o objeto esperado fica livre para outro NPC.
- Pelo botão Ordem, clicar em pedra, árvore ou outro objeto do mapa dá a ordem.
- Materiais de receita em falta continuam recusando na hora.
- Status: TESTAR no Windows.
- Com o HUD, clicar fora do NPC só fecha o cartão; ordens saem apenas pelo botão Ordem, então a tarefa em curso não se perde.
- Fechar o cartão é só fechar: não dá ordem, não cancela tarefa e não segura o morador. Clicar em outro morador abre o cartão dele; clicar dentro do cartão fica no cartão. Arrastar a câmera não conta como clique (31/12/2026).
- Depois de atribuir tarefas, clicar fora sai: esquerdo em chão vazio para de escolher e fecha o cartão (clicar em algo acionável continua enfileirando a próxima tarefa); direito fora, ou Esc, para de escolher e fecha de uma vez, com a fila já atribuída intacta. O primeiro clique fora só fecha, não coleta, planta nem ordena no mesmo clique.

## Cozinha e livro de receitas (padrão)

- Uma ação com `recipe:true` numa estação (hoje a fogueira) aparece no livro de receitas; `rules.recipeSlots` define os lugares (ilha: 30), os demais mostram "?". Descobrir receitas ainda não existe.
- Pelo botão Ordem, clicar na fogueira abre o livro. Os ingredientes saem só da mochila do NPC; o armazém ainda não é usado. Faltando algo, ele espera ao lado com o balão dos ingredientes.
- O nível de Culinária acelera o preparo. `burn` é a chance de queimar no nível 0 (menos 7 pontos por nível); queimando, sai `burnt`.
- Instalador: `node Projects/island-demo/ferramentas/apply-cooking.ts <arquivo> --write` (faz backup). Nova receita: uma entrada em `RECIPES`.
- Status: TESTAR no Windows.

## Comida (padrão)

- Item com `eat:[{attribute,delta}]` pode ser comido da mochila: Mochila do NPC → marcar o item → Comer. A refeição dura 8 passos; o NPC pausa as ordens, leva a comida à boca e recebe o efeito no fim.
- Cadeado: comida entregue (ou prato cozinhado por ordem) fica guardada; presente fica livre. Com fome, o NPC come o que está livre, do mais simples ao melhor; só com comida guardada, mostra 🍽️. Trancar/Destrancar na mochila.
- Ids unificados: `madeira`, `pedra`, `peixe`. `economy.aliases` converte saves antigos.

## Necessidades (fome, cansaço, humor, confiança)

Regra do jogo em `Projects/island-demo/docs/NECESSIDADES.md`; código em `core/needs.ts` e `rules.needs`. O que é comida vem de `eat` no item. Status: TESTAR no Windows.

## Item na mão, seleção de área e projeto aberto

- Clicar num item do inventário o deixa na mão; clicar num NPC = dar (vai para a mochila; comida com cadeado). Presentear (embrulhado) entrega sem cadeado e conta como presente. Esc solta.
- A área arrastada numa ordem fica destacada até a ordem ser dada ou cancelada.
- Criar, abrir ou carregar o exemplo pergunta antes se quer salvar o projeto atual, quando ele foi alterado e não está ligado a um arquivo.

## Loja do jogo

CRIADO / TESTAR: `economy.shop` (título, moeda e ofertas) define o que o ícone Loja da HUD vende. Sem `shop`, o ícone não abre nada.
## Plantar no buraco e avisos sobre a cabeça (padrão)

- Clicar num solo preparado vazio abre "Plantar" com as sementes do inventário que cabem ali. Sementes de árvore também podem ir no buraco.
- Segurando uma semente ("Colocar no chão"), o buraco sob o ponteiro acende.
- Receita: aparece o ícone do prato no lugar do nome. Comer: só a comida na frente do personagem, mordida a mordida, sem barra. Construção: uma barra sobre a obra, não sobre cada construtor.
- Status: TESTAR no Windows.

## Dar itens e quantidades (padrão)

- Inventário: o 1º clique seleciona e mostra à direita a quantidade (− n + e Tudo; segurar −/+ continua contando), o botão redondo de presente, "Colocar no chão" (quando dá) e "Vender" com o ícone e o valor em moeda.
- Clicar de novo no mesmo item fecha a janela: o item vai no cursor; clicar numa pessoa entrega (comida fica com cadeado); clicar no chão coloca, se for o caso.
- Presentear: botão redondo com o ícone de presente (padrão para todo lugar onde se presenteia). A janela fecha e o cursor vira um embrulho; clicar na pessoa presenteia (sem cadeado).
- Não há barra de texto no topo com item na mão. Botão direito ou Esc cancelam.
- Na mochila só há transferência, que conta como dar.
- Fogueira: primeiro "Cozinhar" ou "Descansar"; Cozinhar abre "Receitas".
- Ao marcar um item (mochila ou armazém): −/+, 1, Metade, Tudo.

## Fogo, anel de trabalho e cadeado

- Um prop com `effect: "waterfall"` é uma cachoeira: a água caindo são os quadros do próprio prop (`frames`/`fps`, folha horizontal), o motor põe névoa e respingos de espuma na base e toca o loop de água caindo (`audio/amb/cachoeira.ogg`) conforme a câmera se aproxima. O paredão bloqueia com `collision: "full"` e `footprint` do tamanho da arte. Sem a imagem do prop o jogo não quebra: o prop simplesmente não é desenhado.
- Um prop com `effect: "fire"` ganha chamas animadas e fumaça. Cozinhando nele, aparece a panela entre o fogo e a fumaça, e o personagem encosta na fogueira (de cima, dos lados ou de baixo).
- Enquanto alguém trabalha, o balão de conversa ao lado do nome vira um anel que enche, com o ícone da receita/tarefa. Construções mostram o anel com martelo.
- Mochila do personagem: clique direito (Y no controle) ou clique no cadeado tranca/destranca uma comida. Sem cadeado, ele come sozinho quando tiver fome.
- Descanso: no banco e na fogueira.

### Pomar e pesca variada
A configuração autoral usa `configurar-frutas.bat`; consulte [Pomar da ilha](../Projects/island-demo/ferramentas/fruit-art/README.md). O núcleo controla maturação individual, save e colheita; a visualização do simulador usa o efeito de coleta existente, sem scripts por espécie.

## Cursores, dinheiro, foice e caminho (padrão)

CRIADO / TESTAR no Windows.

- Cursor do jogo: luva; mão sobre o que se clica; a ferramenta da ação durante uma ordem; embrulho ao presentear; X vermelho onde não dá.
- Ganhar ou gastar moedas e conchas anima o contador, com "+N"/"−N" e um som para cada caso.
- `economy.groundClearing`: a grama alta é roçada com a foice antes de preparar o solo. Não se cava em caminho.

### Arte de construção e peixes preparados
Em Sistemas → Geral → Atualizar conteúdo da ilha, aplique a revisão explicitamente. O canteiro usa Building.siteImage, com o mesmo tamanho da área; os seis pratos da fogueira usam o livro e o inventário existentes. Nenhum peixe cru é comida. A atualização não altera a posição, colisão ou custos do armazém.

## Cercas e portão

CRIADO; testado no navegador com arte provisória. TESTAR no Windows e com controle físico.

- Construir (martelo) → Cercas. Não são itens de inventário: cada peça consome material na hora (inventário, depois armazém). Cerca: 2 madeiras; portão: 4.
- Clique ou arraste para construir; a peça continua na mão. Botão direito ou B cancela.
- Y remove a peça sob o cursor e devolve todo o material (só dentro do modo Cercas). No controle, segurar A ou Y e mover constrói ou remove em sequência.
- As cercas se ligam sozinhas às vizinhas. Cerca bloqueia a passagem; portão deixa passar e abre enquanto alguém está nele.
- Dados: `item.piece` (`group`, `shape`, `cost`) e o tileset `cercas`. Configurar ou trocar a arte: `configurar-cercas.bat`, com o PNG 192×240 em `assets/cercas/cercas.png`.

## Fogueira

Construída em Construir → Produção (4 madeiras + 3 pedras), não é item de mochila. Já nasce acesa. Y remove e devolve os materiais; com serviço em andamento, não remove.

## Música de fundo

`settings.music` no projeto: arquivo em `Projects/<id>/media/audio` (ou em `public/audio`, se for da biblioteca do motor), volume e `crossfadeMs`. `crossfadeMs: 0` repete direto, sem sobrepor passadas. Faixas extras ficam em `settings.musicLibrary` por nome; um mapa escolhe a sua com `scene.music` igual à chave da biblioteca, e sem escolha vale `settings.music`. Uma faixa da biblioteca também pode ser a música de um evento: `settings.sky.weather.meteors.music` toca uma vez por noite de chuva de estrelas, sem loop (ver `docs/WEATHER.md`). Repete no TESTAR e no Play; o volume segue Configurações → Música.

## Menu Construir

Grade de ícones em cima, detalhes embaixo. Três posições fixas: espaço, tempo, construtores. Seis espaços de material (tem/precisa; vermelho quando falta). Abas: Edifícios (casas, armazém), Produção, Fabricação (fogueira), Cercas e caminhos, Decoração.

## Caminho e grama alta

Pintados arrastando no menu Construir (`economy.terrain`): Caminho (1 pedra por quadrado, aba Cercas e caminhos) e Grama alta (grátis, aba Decoração). Bordas suaves. Y remove e devolve o material; só remove o que o jogador pintou. O caminho passa sob cerca e portão.

**Regra:** o terreno do mapa (areia, grama, rios, mar) é fixo. Pincéis só cobrem os materiais listados em `on`: grama alta na grama; caminho na grama e na areia, onde fica meio transparente e granulado, misturado à areia. Sobre a água só se passa de ponte.

## Ponte

Aba Cercas e caminhos, 2 madeiras por quadrado, só sobre o rio (não no mar), começando numa margem ou noutra ponte. Arrastar atravessa. Y remove (não com alguém em cima). Arte provisória em `Projects/island-demo/ferramentas/bridge-art.ts`.

## Passos e sons de construção

Passos dos moradores variam com o piso (terra, grama, grama alta, areia, madeira) e só se ouvem com zoom e perto do centro da tela. Sons próprios para pôr caminho, grama e ponte, e para apagar. Arquivos temporários em `Projects/<id>/media/audio/jogo`.

## Dia, noite e clima

`project.settings.sky` liga o ciclo (`dayNight`) e o clima (`weather`: duração do período em horas e % de chuva e tempestade de dia e de noite; o resto é tempo limpo). Noite é das 19h às 6h. O tempo é sorteado pelo dia e período (`core/weather.ts`), então um save retoma o mesmo céu. Sem `sky`, o jogo fica sempre claro.

Luzes à noite: pontos do mapa (`scene.light.points`), coisas com `effect:"fire"` e props com `glow` (raio em quadrados; poste com lanterna: 4). Luminárias acendem e apagam com fade no entardecer e no amanhecer (`lampLevel`, arte `night` em crossfade e poça de luz na mesma força), no título e no jogo. Raramente uma luminária pisca no padrão `111101001010110010111111` (`lampFlicker`, chance pequena por luminária, desligado com movimento/clima reduzido); fogo tremula como chama, não como luminária com defeito.

Luz segurada: item com `heldLight:{radius,color?,faultSay?,faultSays?}` em `economy.items` é segurado à noite por quem o guarda na mochila, acordado e fora de casa/tenda, no mesmo fade `lampLevel` das luminárias; ferramenta de trabalho e comida têm a mão primeiro, e o item volta quando a tarefa acaba e ainda é noite. Entra na mesma composição de luz quente do Phaser como luz móvel ao lado do corpo, com pulso leve de duas ondas fora de fase (`heldLightPulse`); qualidade leve mantém a poça de luz sem o halo quente extra e movimento reduzido deixa a luz firme. Raramente (cerca de uma noite em doze por morador, uma vez, determinístico por morador/noite para o save recarregado ver o mesmo evento) ela falha por alguns segundos no padrão `11111111101010101100010010010000001001000101011` repetido, com os zeros apagando de verdade (`heldLampFault`/`heldLampStrength` em `core/lighting.ts`); movimento/clima reduzido troca a piscada por enfraquecimento suave. Na falha, quem segura diz uma fala em balão de cabeça, uma vez por falha e sem interromper outra fala ou conversa: `faultSays` por modelo de personagem, com `faultSay` genérica para quem ainda não tem a sua.

## Mapas grandes

O jogo desenha só a área visível; o chão é guardado em blocos de 16×16 (`runtime-phaser/ground-cache.ts`). O zoom é limitado pelo tamanho do quadrado na tela (34 a 96 px).

A ilha 128×128 é gerada por `node Projects/island-demo/ferramentas/map128.ts <projeto> --write` (faz backup; redesenha o mapa e descarta o que foi construído nele).

## Material que se renova

`project.settings.renewal` diz o que volta sozinho (`regrow`: enfeites do mapa retirados há N dias) e o que aparece a cada manhã (`drops`: quantidade por dia e máximo, sobre um material de chão; `chance` faz acontecer só em parte das manhãs, como o lixo na praia; `initial` espalha peças já no jogo novo e `floor` garante um mínimo deitado no mapa, completado ao amanhecer mesmo com `chance`/`less` — é o que mantém madeira e pedra soltas sempre alcançáveis para as primeiras ferramentas, com `perDay` baixo depois do começo farto). `trees` faz a árvore derrubada voltar: o toco fica no chão sem bloquear e, dias depois, a árvore rebrota ali ou, se o lugar foi ocupado, nasce uma muda por perto. Tocos e mudas (`stumps`, `young`) saem quando se constrói em cima. Nada nasce sobre construção, quintal, caminho, plantação ou alguém. Regra em `packages/core/renewal.ts`; conteúdo da ilha em `Projects/island-demo/ferramentas/apply-renewal.ts` (arte provisória em `tide-art.json`).

## Desempenho

- Jogo: o chão é pintado em pedaços e o próximo é preparado antes de a câmera chegar. À noite a luz fica numa camada própria, misturada pelo navegador, e nomes e balões ficam acima dela.
- Memória: pedaços de chão iguais (mar, campo liso) dividem a mesma imagem, o total guardado tem limite e toda água se move no mesmo ritmo. No jogo o chão tem camada própria, repintada só quando muda.
- Configurações do jogo, seção Desempenho: imagem Nítida ou Leve; luz de postes e fogo ligada ou desligada.
- Editor: só a parte visível é desenhada. De longe (menos de 14 px por célula) aparece o chão em cores lisas e o que bloqueia passagem, sem luz, nomes, régua ou detalhes. O zoom vai até 8%.
