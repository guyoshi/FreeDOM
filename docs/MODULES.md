# Bibliotecas e módulos — política de perfis

A lista de módulos é a fonte de verdade em `packages/core/modules.ts` (schema Zod). Consulte `npm run modules` ou **Bibliotecas e módulos** na demo. O catálogo apresenta descrição em linguagem simples, perfil recomendado, tipo, dependências e o estado real da integração. Não confundir biblioteca instalada com capacidade do FreeDOM já implementada.

## Decisão

- **Nativo do Phaser**: já faz parte da dependência; não instalar pacotes de iluminação, áudio, shaders ou física redundantes. Usar quando necessário e manter sistemas inativos se o projeto não os usar.
- **2D**: perfil padrão em desenvolvimento; recomenda núcleo, Zod, Phaser, sprites, mapas, câmera, efeitos, iluminação, partículas, áudio e ferramentas locais de sprites. Ainda há módulos planejados ou parciais. O catálogo é uma recomendação de perfil, não um gerenciador de ativação.
- **3D**: perfil reservado, não selecionável até a etapa própria. World3D nativo já está no Phaser; futuro perfil inclui câmera, luzes, objetos 3D, animação, entrada e áudio. Não acrescentar Three.js nesta fase.
- **Ferramentas de autoria**: Pillow/OpenCV em Python isolado, Spector.js em dev. Não embarcar no jogo final.
- **Externos opcionais**: Rex, Howler, GSAP, visibilidade e outras extensões ficam não instalados até uma necessidade real. Evitar duplicidade, tamanho do build, licenças problemáticas, vulnerabilidades, manutenção e incompatibilidades. Espaço em disco não é o único custo.

## Fluxo para IA

1. Consultar `npm run modules` e `npm run catalogue` antes de criar código ou adicionar dependência.
2. Se a capacidade nativa resolve, usar o adaptador/sistema existente ou desenvolver uma capacidade compartilhada.
3. Se a capacidade realmente exige uma dependência opcional, a IA está autorizada pelo autor a instalá-la no projeto sem pedir confirmação para cada pacote. Usar fonte confiável e versão compatível fixada, verificar licença, changelog, vulnerabilidades e dependências transitivas; atualizar lockfile e manifesto. Não instalar globalmente, alterar SO, executar instaladores externos ou fazer mudanças destrutivas sem autorização própria.
4. Informar ao autor o que foi instalado, por que, alterações de licença/impacto e testes. Nunca marcar módulo disponível só por instalar o pacote. Se houver custos, credenciais, termos especiais ou riscos relevantes, informar antes.
5. O editor e a IA usarão a mesma API e registros. Futuramente: gerenciador de módulos com ativação por projeto, dependências, prévia, undo, desinstalação segura, status real, perfis, busca e exportação mínima. Não instalar tudo por padrão nem depender de cliques para a IA.

## Estado em v0.4.0

Catálogo tipado, CLI JSON e lista consultável no protótipo. Instalação opcional pela IA via fluxo acima; ainda não há sistema de ativação/instalação/desinstalação pelo editor, template 3D, tree-shaking por perfil ou manager completo. Phaser fica instalado para todos os projetos; Python só se configurado.

## v0.6
O Studio (`index.html`) e a API authoring.ts gerenciam a seleção por workspace. Módulos obrigatórios não podem ser desativados; opcionais/planejados se tornam solicitações para a IA avaliar/instalar, não recursos ativos automaticamente. Export/import workspace preserva as escolhas. Veja docs/AUTHORING.md. A ativação efetiva runtime e redução automática do build continuam futuros.

## v0.7
Áudio passa a parcial integrado por cues/mix/loops, por padrão recomendado no perfil 2D. Filtros, luzes, clima e presets têm estúdio visual e adaptador; não houve dependência nova. Ativação seletiva do bundle permanece futura. Ver EFFECTS.md.

## v0.8
O catálogo descreve os módulos de áudio, iluminação e filtros avançados. Playwright é ferramenta dev Python isolada de benchmark; nenhuma dependência nova de runtime.

## v0.9 — ativação real (01/01/2027)

Até aqui a seleção de módulos era só anotação do projeto: o jogo ligava tudo do mesmo jeito. Agora
ela vira **decisão de execução**, em três peças pequenas e testadas:

1. **Regra** — `packages/core/module-gate.ts` (`moduleGate`, `moduleOn`): puro, sem fs e sem DOM.
   Módulo obrigatório (`phaser`, `zod`, `core`) liga sempre; **ferramenta de autoria** (Pillow, OpenCV,
   Spector) nunca embarca no jogo; módulo fora de `enabled` fica desligado; `requested` continua
   pedido; id desconhecido ou repetido é recusado.
2. **Fiação** — `packages/runtime-phaser/module-wiring.ts` (`runtimeWiring`): traduz a regra em cinco
   liga/desliga do runtime. Tudo ligado é o padrão de quem não mexe em módulos.
3. **Runtime** — `packages/runtime-phaser/game.ts` lê a fiação do projeto e a entrega ao `Effects`;
   `visuals.ts` e `effects.ts` não criam nem alimentam o que está desligado.

| Módulo desligado | O que o jogo deixa de fazer |
|---|---|
| `audio` | Não baixa os sons do projeto, não toca cue, não faz mixagem nem trovão |
| `lighting` | Sem luz ambiente, luzes, sombras e ciclo dia/noite (a cena fica plana e clara) |
| `particles` | Sem explosão de partículas e sem clima (chuva, neve, poeira, trovoada) |
| `filters` | Sem filtro de câmera e sem material por objeto |
| `camera` | Sem tremor, flash e zoom de câmera disparados por evento; **seguir o jogador continua** |

Consultar o que um projeto liga de verdade: `node tools/modules.ts <projeto.freedom.json>` — devolve
`runtime.on`, `runtime.off` (com o motivo de cada um) e `runtime.requested`.

**Limites (declarados):** vale para o runtime de jogo (`play.html` e TESTAR). A prévia de efeitos do
Studio (`effects-view.ts`) segue ligando tudo, porque é laboratório de autoria. A **redução do
tamanho do pacote por projeto** (entry separado / chunk condicional) ainda não existe: os ganhos de
hoje são o subsistema que não é criado e, com áudio desligado, os arquivos de som que não são
baixados. Provas: `tests/module-gate.test.ts` (8 testes) e `npm run build` verde.
