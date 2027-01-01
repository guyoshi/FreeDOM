# Roadmap do FreeDOM — sequência de desenvolvimento

Atualização 27/12/2026, v0.8.0 (pré-alpha de fundação). Este documento e VALIDATION.md são a orientação para qualquer IA que continue o projeto. Não pular etapas por pressa de lançar. A versão do motor não mede a quantidade de features completas.

## Estado atual

- v0.1: base portátil, projeto, mapa, movimento, estado, RNG.
- v0.2: Pillow/OpenCV, Zod, catálogo, câmera/FX iniciais, leases.
- v0.3: Phaser 4.3, skills oficiais, inicializador de porta automática, GitHub/Dependabot.
- v0.4: escolhas/estado/condições/subeventos, validação do grafo, diálogo compartilhado, diagnóstico de sprites de caminhada, catálogo de bibliotecas/CLI e lista consultável. Nada disso implica editor completo.

- v0.5: skills oficiais sincronizadas, índice Phaser e monitor semanal; gatilhos por dados, cancelamento cooperativo e câmera follow/bounds.

- v0.6: condições compostas, templates, chaves por instância, localização de receitas e presets; API de workspace e módulo; estúdio visual de sprites; busca integral das referências. Integração das etapas 5–8 da outra IA preservada.

- v0.7: estúdio de efeitos e áudio, oito ações no catálogo, presets e limpeza de recursos, sem dependências novas.

- v0.8: ciclo temporal, luz seguindo entidade, oclusores e sombras de grade, normal maps locais, 14 filtros, transição real, mixer persistente/crossfade, preview de mapa e vínculo de receita inicial, ferramentas de benchmark.

- v0.9 (em andamento, 01/01/2027): auditoria e roadmap AI-First em [ROADMAP-AI-FIRST.md](ROADMAP-AI-FIRST.md); motor otimizado para IA — contexto, código, query, edit, testes e inspeção cirúrgicos na CLI `freedom`, com índice incremental ([AI_WORKFLOW.md](AI_WORKFLOW.md)); catálogo de capacidades consultável por intenção ([CAPABILITIES.md](CAPABILITIES.md)).

## Ordem e critérios de aceitação

| Ordem | Etapa | Status / gate para concluir |
|---|---|---|
| 1 | Fundação, arquitetura e referência Tinkos | Parcial: core portátil, AGENTS, testes; ampliar auditoria privada quando disponível, sem alterar/publicar Tinkos |
| 2 | Eventos, diálogos e câmera universais | Base funcional: condições compostas, templates/escopos por instância, locale/fallback de receitas, presets, gatilhos, cancelamento e follow. Pendências avançadas: binding dinâmico, localização de UI, logs e paridade Tinkos. |
| 3 | API de autoria e gerenciamento de módulos | Base funcional: criar/inspecionar/importar/exportar workspace, seleção e solicitação de módulos, dry-run, comandos atômicos, UI e CLI; falta ativação real por runtime/bundle, diffs granulares e MCP opcional. |
| 4 | Estúdio de sprites e animações 2D | Base funcional: importação, grade/regiões, transparência, sequência, FPS/loop/pivô, QA, atlas/JSON e reabertura; vínculo com entidades CRIADO; faltam correção de poses assistida e refinamento de casos complexos. |
| 5 | Estúdio de cenários | CRIADO, TESTAR: camadas, tilesets/autotiles, carimbos, colisões 4×4, links, regiões, iluminação, zoom/arrasto, paleta, undo, import/export, prévia. |
| 6 | Entidades/componentes e simulação | CRIADO, TESTAR: scheduler, atributos, estados, inventário, movimento, pathfinding, interações, save com migração v1→v2, testes. Tempo corre só no mapa atual. |
| 7 | Motor de ordens/tarefas | CRIADO, TESTAR: fila, prioridades, reservas, cancelar/replanejar, habilidade, progresso, indicadores, autonomia, testes. |
| 8 | Editor de eventos e diálogo | CRIADO, TESTAR: busca, condições, parâmetros, modelos, referências, edição in situ, prévia no jogo. Falta localização no editor. |
| 9 | Interface de jogo, input e acessibilidade | Base criada: UI/input e player multi-mapas; validar no hardware e completar acessibilidade/localização, configurações e integração do mixer. |
| 10 | Áudio e estúdio de efeitos | Base avançada v0.8: 29 ações totais, dia/noite, follow, sombra de grade, normal maps, 14 filtros, transição Phaser, mixer/crossfade, preview do cenário e vínculo inicial. CRIADO, TESTAR: sombras suaves com várias luzes, materiais por objeto e máscaras, crossfade entre mapas, biblioteca local de áudio/material, relógio no save, volumes persistentes. Gate restante: instrumentação, hardware Windows real e revisão visual pelo criador. |
| 11 | Provas de reutilização | Simulador de ilha e microcenário narrativo autoral inspirado nas necessidades Tinkos; ambos usam as mesmas ferramentas e módulos, sem código duplicado |
| 12 | Desempenho, robustez e distribuição 2D | Culling, chunks, atlas, memória, LOD, benchmarks, saves/versionamento, recuperação, testes Windows, desktop/Steam, export web, documentação de uso |
| 13 | Prova de portabilidade Unity | Adaptador equivalente C#, importar mapa/entidades/animações/eventos/saves; comparar fixtures e métricas; não prometer port automático |
| 14 | Pré-alpha/alpha do jogo de ilha | Validar diversão das ordens, moradores, progressão, economia, plantio, coleta e convivência; iterar por playtest |
| 15 | Perfil 3D experimental (não aprovado; hipótese após consolidar 2D e haver jogo concreto) | Apenas pesquisa: World3D (já disponível em Phaser 4.3, sem física nativa/loader/animação esquelética), Three.js + física externa ou Godot. Não iniciar protótipo, instalar dependências, migrar Tidepaws ou ampliar runtime antes de nova aprovação. 3D não é requisito da versão 1.0 2D. |
| 16 | Beta e candidata a lançamento 1.0 do motor | Estabilidade, documentação, cobertura e fluxo no-code comprovado, dois jogos de prova, distribuição testada, matriz de compatibilidade e migração de dados |

## Política de versões

- Permanecer em 0.x enquanto houver contratos sujeitos a mudança. Cada release incremental pode avançar minor (0.5, 0.6, ... 0.10, 0.11) e patches para correções; **0.9 não obriga 1.0**.
- Não declarar editor concluído por protótipo, nem substituir critérios por checklist superficial.
- Alpha/beta/RC somente com critérios documentados. 1.0 exige revisão explícita com o criador após consolidação do fluxo no-code 2D, estabilidade de formatos, qualidade, testes e reuso real. Perfil 3D não precisa ser obrigatório para 1.0 2D, mas não será anunciado como disponível antes de implementado.
- Manter VALIDATION.md atualizado por release e registrar regressões/limites. Antes de passar de etapa, verificar o gate atual e explicar o que permanece pendente.

## Próxima ação concreta

Etapas 2–4 têm uma primeira entrega funcional testável, com contratos documentados; a outra IA pode continuar usando essas bases. Não chamar de editor completo ou engine 1.0. Próximo foco: validar com o criador o fluxo sprite → entidade → player; depois etapa 9 (input/UI/acessibilidade). A etapa 10 foi antecipada e ampliada a v0.8; consultar gates restantes em EFFECTS.md e PERFORMANCE.md. Etapas 5–8 aguardam validação do criador (ver STUDIO.md); coordenar por branches e preservar módulos alheios. Não iniciar 3D.

## Proposta de extensão — logística e intenção de tarefas (30/12/2026)

Solicitada para avaliação pelo criador, sem autorização de implementação nesta etapa. O depósito autônomo é uma direção aprovada para Ilha; transportador especializado, baús de coleta, carrinho e extensão geral dos balões de intenção aguardam definição e decisão.

- Evoluir o motor existente de ordens e inventários com uma capacidade reutilizável de logística: origem/destino, transferência física, capacidade, reservas, prioridade, pathfinding, cancelamento e retomada; múltiplos pontos de coleta e armazéns alcançáveis, sem duplicar inventário nem teletransportar itens.
- A configuração de profissão, baús de coleta e eventual carrinho pertence ao jogo da Ilha. Ver [ROTINAS](https://github.com/guyoshi/ilha-jogo/blob/main/docs/ROTINAS.md), [HUD](https://github.com/guyoshi/ilha-jogo/blob/main/docs/HUD.md) e planejamento.
- Reutilizar o sistema vigente de balões de personagem para indicar intenção de deslocamento (ex.: destino Armazém, pesca, ferramenta); arbitragem de prioridades sobre o mesmo balão, com alertas e conversas acima da intenção. Não implementar renderer paralelo nem sobrepor avisos.
- Antes de programar, revisar módulos existentes, definir contratos, testes de capacidade/reservas/save e validar visualmente em partida com vários moradores. Não considerar esta proposta como etapa concluída ou autorização para expandir escopo.

## Complemento de planejamento aprovado em 01/01/2027
Consultar [ROADMAP-AI-FIRST.md](ROADMAP-AI-FIRST.md) e a [missão de autoria, efeitos, testes e produção por IA](PROMPT_AI_FIRST_PRODUCAO.md) para a sequência atualizada e os critérios de UI, editores por eventos, QA, vento, simulação, pipeline de produção e benchmark. [WIND.md](WIND.md) registra evolução aprovada do vento com arte existente; [referências externas](REFERENCIAS-EXTERNAS.md) são pesquisa consultável. **World3D / Three.js / Godot: ainda não aprovado**; nenhuma alteração de renderizador autorizada. World3D foi anunciado em dezembro de 2026: https://www.phaser.io/news/2026/12/phaser-v4-3-0-arrakis-released.
