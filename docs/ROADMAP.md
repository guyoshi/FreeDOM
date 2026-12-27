# Roadmap e critérios de aceitação
27/12/2026 — Fundação v0.3: Phaser 4.3, Skills oficiais, launcher com porta automática e política de atualização.

| Marco | Estado | Gate |
|---|---|---|
| 1. Auditoria inicial Tinkos | realizada, seletiva | ampliar paridade ao acessar versão local; nenhum original alterado |
| 2. Arquitetura e formatos | v0.1 definida | validar alterações com testes; AGENTS.md obrigatório |
| 3. Core universal | fatia inicial | mapa, estado, entidades, comando, eventos, RNG, save; falta scheduler de simulação, componentes avançados, módulos, migrações |
| 4. Adaptador Phaser | fatia inicial | build OK; smoke visual pendente (ver VALIDATION.md); câmera completa, áudio/animação/física/controles em desenvolvimento futuro |
| 5. Ferramentas AI-first | próximo | API de comandos central + inspeção/diff/undo, catálogo completo |
| 6. Estúdio de sprites | pipeline CLI inicial; editor futuro | folha original → transparência/recorte → manifesto/preview → assets |
| 7. Estúdio de cenários | futuro | criar mapa com camadas e colisão, validar e testar |
| 8. Entidades e comportamentos | futuro | componentes reutilizáveis; tarefa e navegação |
| 9. Eventos, diálogos e câmera | fatia transversal ampliada com schemas e FX; prioridade alta | gatilhos, ramos/condições, receitas, sequência, lock, camera follow/fade/zoom e diálogo reutilizáveis |
| 10. UI/áudio | futuro | primitives, foco, localização e cue |
| 11. Dois jogos de prova | futuro | ilha e microcenário Tinkos usando mesmos módulos |
| 12. Prova Unity | futuro | importar mapa, entidade, animação, diálogo, evento e ação; mesmos resultados testados |
| 13. Desempenho | leases iniciais testados; profiling/culling futuros | benchmark reproduzível |
| 14. Simulador comercial | futuro | protótipo divertido de dar ordens, progressão de habitantes e autonomia; ampliar somente após playtest |

Prioridade seguinte: fechar fundação, expandir catálogo/event engine/câmera e CLI, depois edição visual usando o mesmo catálogo. Não criar editor complexo antes de validar o fluxo por IA.

Escopo adicional aprovado: visual effects, iluminação dinâmica, partículas, transições e gerenciamento de memória. Estado por ferramenta em docs/LIBRARIES.md.
