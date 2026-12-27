# Roadmap do FreeDOM — sequência de desenvolvimento

Atualização 27/12/2026, v0.5.0 (pré-alpha de fundação). Este documento e VALIDATION.md são a orientação para qualquer IA que continue o projeto. Não pular etapas por pressa de lançar. A versão do motor não mede a quantidade de features completas.

## Estado atual

- v0.1: base portátil, projeto, mapa, movimento, estado, RNG.
- v0.2: Pillow/OpenCV, Zod, catálogo, câmera/FX iniciais, leases.
- v0.3: Phaser 4.3, skills oficiais, inicializador de porta automática, GitHub/Dependabot.
- v0.4: escolhas/estado/condições/subeventos, validação do grafo, diálogo compartilhado, diagnóstico de sprites de caminhada, catálogo de bibliotecas/CLI e lista consultável. Nada disso implica editor completo.

- v0.5: skills oficiais sincronizadas, índice Phaser e monitor semanal; gatilhos por dados, cancelamento cooperativo e câmera follow/bounds.

## Ordem e critérios de aceitação

| Ordem | Etapa | Status / gate para concluir |
|---|---|---|
| 1 | Fundação, arquitetura e referência Tinkos | Parcial: core portátil, AGENTS, testes; ampliar auditoria privada quando disponível, sem alterar/publicar Tinkos |
| 2 | Eventos, diálogos e câmera universais | EM CURSO: condições, escolhas, gatilhos básicos, cancelamento, lock até limpeza e follow/limites iniciais; falta parâmetros/escopos, presets, localização, logs, integração com sinais de todos os sistemas e paridade |
| 3 | API de autoria e gerenciamento de módulos | Catálogo/CLI inicial; projeto/criação/inspeção, schemas, dry-run, diff, undo, versões, transações, perfis 2D, dependências e manager, instalação segura pela IA; MCP opcional compartilhado |
| 4 | Estúdio de sprites e animações 2D | Pipeline/diagnóstico inicial; importador, grid/recorte visual, limpeza, pivôs, animação por direção, atlas, preview, revisão quadro a quadro, QA e edição assistida; correção de poses com referência aprovada |
| 5 | Estúdio de cenários | Primeira fatia (ver STUDIO.md): pintura, colisões, objetos, regiões, undo, import/export; faltam autotiles, links, iluminação, câmera de edição. Gate: Camadas, tiles/autotiles, objetos, colisões, links, regiões/gatilhos, iluminação, câmera de edição, paleta, undo, importação/exportação, prévia |
| 6 | Entidades/componentes e simulação | Primeira fatia: scheduler determinístico, atributos, inventário, pathfinding, interações, save/load, testes; falta migração de saves e estados genéricos. Gate: Scheduler determinístico, atributos, estados, inventário, movimento, pathfinding, interações, persistência/migração e testes |
| 7 | Motor de ordens/tarefas | Primeira fatia: fila, prioridades, reservas, cancelar/replanejar, habilidade, progresso, autonomia, testes; faltam indicadores no runtime. Gate: Fila, prioridades, reservas, cancelar/replanejar, habilidade e progresso, indicadores, comportamento autônomo, testes de concorrência |
| 8 | Editor de eventos e diálogo | Primeira fatia: busca, formulários, ramos, referências, prévia; faltam modelos, localização, edição in situ, prévia gráfica. Gate: Busca no catálogo, ramos/condições, parâmetros, modelos, referências, edição in situ, prévia; sem scripts por cena |
| 9 | Interface de jogo, input e acessibilidade | UI reutilizável, seleção, mouse/teclado/controle, escala, menus, idioma e configuração |
| 10 | Áudio e estúdio de efeitos | Mixagem/cues, partículas/clima, iluminação/oclusão, transições, shaders e presets; profiling, limites de recursos |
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

Terminar etapa 2: parâmetros/escopos de receitas, condições compostas, câmera presets e teste de integração de sinais. Gatilhos básicos, cancelamento e follow já existem; ver docs/EVENTS.md. Usar docs/EVENTS.md e AGENTS.md. Em seguida API de autoria e manager de módulos. Não começar implementação 3D ainda. Etapas 5–8 foram reservadas pelo criador para outra IA; coordenar por branches e contratos, sem reescrever arquivos alheios.
