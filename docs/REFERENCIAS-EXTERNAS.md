# Referências técnicas externas — FreeDOM

Pesquisa inicial de 01/01/2027 por Iris/ChatGPT a pedido de Gui. Complementa o índice oficial do Phaser, não o substitui. **70 repositórios**, incluindo os 14 jogos citados na pesquisa do criador. Cada entrada em [external-reference-catalog.json](external-reference-catalog.json) tem domínio, termos de busca, tipo de uso, link primário, README/documento conferido e identificador do blob quando disponível, licença consultada ou incerteza explícita, e estado de autorização. A consulta é offline, sem baixar/executar projetos.

## Uso diário pela IA
1. Descobrir capacidade interna com `npm run capabilities -- find <intenção>` e `npm run freedom -- context <domínio> --json`.
2. Consultar API e skills da versão instalada, exemplos/tutoriais com `npm run phaser:references -- <termos> --offline`. A coleção oficial já tem milhares de exemplos: não duplicar.
3. Consultar catálogo externo quando houver lacuna, comparação de técnica ou pedido de investigação.

```bash
npm run phaser:references -- --external "geração procedural"
npm run phaser:references -- --external automacao
npm run phaser:references -- --external "janela" --limit 5
npm run phaser:references -- --external "animação" --offset 5 --limit 5
npm run phaser:references -- --external --all
```

Por padrão devolve até 12 entradas compactas com total/paginação; aceita acentos, espaços, hífens, múltiplos termos (AND). O JSON fonte é revisável por agentes sem rede; a busca não importa dependências, não roda exemplos, não acessa assets. `--refresh` continua sendo exclusivo do índice oficial; atualizar fontes externas por revisão curada. Se não houver resultado, usar sinônimo PT/EN, abrir seção relevante ou adicionar referência verificada. Nenhum resultado é autorização automática.

## Domínios
- **Phaser e criação por IA** (6): phaserjs/phaser, phaserjs/examples, phaserjs/template-vite-ts, rexrainbow/phaser3-rex-notes, ….
- **Jogos — padrões e algoritmos (não reproduzir jogos/assets)** (14): supertuxkart/stk-code, Anuken/Mindustry, OpenRA/OpenRA, OpenTTD/OpenTTD, ….
- **Mapas, procedural, navegação e física** (13): mapeditor/tiled, deepnight/ldtk, ondras/rot.js, jwagner/simplex-noise.js, ….
- **Arquitetura, estado, diálogos e eventos** (9): NateTheGreatt/bitECS, statelyai/xstate, YarnSpinnerTool/YarnSpinner, y-lohse/inkjs, ….
- **Arte, animação e apresentação** (15): LibreSprite/LibreSprite, Orama-Interactive/Pixelorama, DragonBones/DragonBonesJS, airbnb/lottie-web, ….
- **Multiplayer e colaboração (só quando o jogo pedir)** (3): colyseus/colyseus, socketio/socket.io, yjs/yjs.
- **QA, acessibilidade, orquestração** (6): microsoft/playwright, dubzzz/fast-check, vitest-dev/vitest, dequelabs/axe-core, ….
- **3D — NÃO APROVADO, somente pesquisa futura** (4): mrdoob/three.js, godotengine/godot, isaac-mason/crashcat, satelliteoflove/godot-mcp.

## Guia de aplicação e proteção
- Prioridade: Phaser 4.3 nativo, capacidades FreeDOM, depois bibliotecas opcionais somente mediante necessidade demonstrada e licença/compatibilidade/reuso avaliados. Muitos projetos são C++, Java ou ferramentas GPL, não módulos Phaser. Estudar padrões genéricos, não reproduzir jogo, níveis, personagens, música, textos ou arte de terceiros; criar implementação original. Não incorporar código/assets automaticamente; conferir obrigações e licença por arquivo/dependência. Requer aprovação se ampliar escopo ou custo.
- Readme consultado não é auditoria profunda do código. As licenças de código, arte e dados podem divergir (ex.: OpenRCT2, Endless Sky, Ajian Motion, exemplos Phaser). Onde licença não confirmada, uso restrito a referência até validação. Antes de implementação, verificar versão/commit upstream, arquivos/símbolos relevantes, saúde do projeto, tamanho/segurança e testes; registrar conclusão no documento dono.
- Os exemplos oficiais Phaser têm código MIT e assets que não vêm automaticamente com essa licença. Game Creator usa Phaser 3: referências à arquitetura, QA e eventos devem adaptar API da versão 4 instalada. A fonte [19 prompts de Honey](https://github.com/azakhary/honey-greenhouse/blob/main/docs/README.md) é estudo do processo, não autorização para recriar seu jogo.
- Ajian Motion 6.5 [README](https://github.com/Ajian-Motion/ajian-motion) e [NOTICE](https://github.com/Ajian-Motion/ajian-motion/blob/main/NOTICE.md) confirmam catálogo de 200 movimentos e condições separadas de personagem; aproveitar somente materiais autorizados.
- Referências 3D são pesquisa não aprovada. [World3D](https://phaser.io/oss/docs/phaser/concepts/gameobjects/world3d) já faz parte do Phaser 4.3, mas não é uma engine 3D completa. Não instalar Three.js, Crashcat ou outro runtime por causa deste catálogo.
- Clay Engine e Phaser AE (concorrentes; não são dependências): [Clay Engine](https://clayengine.com), [Phaser AE e Phaser 4](https://phaser.io/news/2026/07/no-you-didn-t-miss-a-3d-update); estudo de UX/autoria/QA sem copiar interface proprietária. [World3D lançado em dezembro](https://www.phaser.io/news/2026/12/phaser-v4-3-0-arrakis-released) é informação mais recente que a comparação de julho.
- [NixieFX](https://nixiefx.com) é referência de fluxo de efeitos no guia Honey, não adotar runtime externo sem confirmar documentação/licença; preferir efeitos Phaser existentes.

## Manutenção
Adicionar entradas com fontes verificadas (README/docs + licença ou ausência declarada), termos em português/inglês, uso proposto, versão/commit após estudo profundo, indicação de prioridade e status. Catálogo não é coleção de downloads. Registrar nova referência no mesmo JSON e não criar índice concorrente. Gate de busca: testes de paginação, acentos, termos inexistentes, duplicação, URI, estados de autorização e modo offline. Ver [missão AI-first](PROMPT_AI_FIRST_PRODUCAO.md).
