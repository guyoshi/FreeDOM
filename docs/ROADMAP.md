# Roadmap do FreeDOM — sequência de desenvolvimento

Atualização 27/12/2026, v0.7.0 (pré-alpha de fundação). Este documento e VALIDATION.md são a orientação para qualquer IA que continue o projeto. Não pular etapas por pressa de lançar. A versão do motor não mede a quantidade de features completas.

## Estado atual

- v0.1: base portátil, projeto, mapa, movimento, estado, RNG.
- v0.2: Pillow/OpenCV, Zod, catálogo, câmera/FX iniciais, leases.
- v0.3: Phaser 4.3, skills oficiais, inicializador de porta automática, GitHub/Dependabot.
- v0.4: escolhas/estado/condições/subeventos, validação do grafo, diálogo compartilhado, diagnóstico de sprites de caminhada, catálogo de bibliotecas/CLI e lista consultável. Nada disso implica editor completo.

- v0.5: skills oficiais sincronizadas, índice Phaser e monitor semanal; gatilhos por dados, cancelamento cooperativo e câmera follow/bounds.

- v0.6: condições compostas, templates, chaves por instância, localização de receitas e presets; API de workspace e módulo; estúdio visual de sprites; busca integral das referências. Integração das etapas 5–8 da outra IA preservada.

- v0.7: estúdio de efeitos e áudio, oito ações no catálogo, presets e limpeza de recursos, sem dependências novas.

## Ordem e critérios de aceitação

| Ordem | Etapa | Status / gate para concluir |
|---|---|---|
| 1 | Fundação, arquitetura e referência Tinkos | Parcial: core portátil, AGENTS, testes; ampliar auditoria privada quando disponível, sem alterar/publicar Tinkos |
| 2 | Eventos, diálogos e câmera universais | Base funcional: condições compostas, templates/escopos por instância, locale/fallback de receitas, presets, gatilhos, cancelamento e follow. Pendências avançadas: binding dinâmico, localização de UI, logs, troca de cena e paridade Tinkos. |
| 3 | API de autoria e gerenciamento de módulos | Base funcional: criar/inspecionar/importar/exportar workspace, seleção e solicitação de módulos, dry-run, comandos atômicos, UI e CLI; falta ativação real por runtime/bundle, diffs granulares e MCP opcional. |
| 4 | Estúdio de sprites e animações 2D | Base funcional: importação, grade/regiões, transparência, sequência, FPS/loop/pivô, QA, atlas/JSON e reabertura; falta vínculo visual com entidades, correção de poses assistida e refinamento de casos complexos. |
| 5 | Estúdio de cenários | Primeira fatia (ver STUDIO.md): pintura, colisões, objetos, regiões, undo, import/export; faltam autotiles, links, iluminação, câmera de edição. Gate: Camadas, tiles/autotiles, objetos, colisões, links, regiões/gatilhos, iluminação, câmera de edição, paleta, undo, importação/exportação, prévia |
| 6 | Entidades/componentes e simulação | Primeira fatia: scheduler determinístico, atributos, inventário, pathfinding, interações, save/load, testes; falta migração de saves e estados genéricos. Gate: Scheduler determinístico, atributos, estados, inventário, movimento, pathfinding, interações, persistência/migração e testes |
| 7 | Motor de ordens/tarefas | Primeira fatia: fila, prioridades, reservas, cancelar/replanejar, habilidade, progresso, autonomia, testes; faltam indicadores no runtime. Gate: Fila, prioridades, reservas, cancelar/replanejar, habilidade e progresso, indicadores, comportamento autônomo, testes de concorrência |
| 8 | Editor de eventos e diálogo | Primeira fatia: busca, formulários, ramos, referências, prévia; faltam modelos, localização, edição in situ, prévia gráfica. Gate: Busca no catálogo, ramos/condições, parâmetros, modelos, referências, edição in situ, prévia; sem scripts por cena |
| 9 | Interface de jogo, input e acessibilidade | UI reutilizável, seleção, mouse/teclado/controle, escala, menus, idioma e configuração |
| 10 | Áudio e estúdio de efeitos | Base funcional v0.7: cues/mix, luzes pontuais, shaders nativos, clima, transições iniciais, presets, preview, export e limites. Gate restante: oclusão, ciclo dia/noite, GLSL/material por objeto, transições entre cenas, mixer persistente/crossfade, integração ao workspace e profiling em hardware. |
| 11 | Provas de reutilização | Simulador de ilha e microcenário narrativo autoral inspirado nas necessidades Tinkos; ambos usam as mesmas ferramentas e módulos, sem código duplicado |
| 12 | Desempenho, robustez e distribuição 2D | Culling, chunks, atlas, memória, LOD, benchmarks, saves/versionamento, recuperação, testes Windows, desktop/Steam, export web, documentação de uso |
| 13 | Prova de portabilidade Unity | Adaptador equivalente C#, importar mapa/entidades/animações/eventos/saves; comparar fixtures e métricas; não prometer port automático |
| 14 | Pré-alpha/alpha do jogo de ilha | Validar diversão das ordens, moradores, progressão, economia, plantio, coleta e convivência; iterar por playtest |
| 15 | Perfil 3D experimental (depois de consolidar 2D) | Avaliar World3D, módulos de materiais, câmera, iluminação, assets 3D, animação/colisões, editor e importação; separar contratos e ativação. Sem Three.js nesta fase |
| 16 | Beta e candidata a lançamento 1.0 do motor | Estabilidade, documentação, cobertura e fluxo no-code comprovado, dois jogos de prova, distribuição testada, matriz de compatibilidade e migração de dados |

## Política de versões

- Permanecer em 0.x enquanto houver contratos sujeitos a mudança. Cada release incremental pode avançar minor (0.5, 0.6, ... 0.10, 0.11) e patches para correções; **0.9 não obriga 1.0**.
- Não declarar editor concluído por protótipo, nem substituir critérios por checklist superficial.
- Alpha/beta/RC somente com critérios documentados. 1.0 exige revisão explícita com o criador após consolidação do fluxo no-code 2D, estabilidade de formatos, qualidade, testes e reuso real. Perfil 3D não precisa ser obrigatório para 1.0 2D, mas não será anunciado como disponível antes de implementado.
- Manter VALIDATION.md atualizado por release e registrar regressões/limites. Antes de passar de etapa, verificar o gate atual e explicar o que permanece pendente.

## Próxima ação concreta

Etapas 2–4 têm uma primeira entrega funcional testável, com contratos documentados; a outra IA pode continuar usando essas bases. Não chamar de editor completo ou engine 1.0. Próximo foco: vincular atlas/animação a entidades no Studio/runtime e validar o fluxo completo de criação; depois etapa 9 (input/UI/acessibilidade). A etapa 10 foi antecipada por pedido do autor; consultar gates restantes em EFFECTS.md. Etapas 5–8 têm primeira fatia da outra IA; coordenar por branches e preservar seus módulos. Não iniciar 3D.
