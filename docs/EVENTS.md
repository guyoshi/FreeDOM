# Motor de eventos e diálogos — v0.4

A fonte única das 13 ações disponíveis é packages/core/events.ts; npm run catalogue exporta descrição e JSON Schema gerado por Zod. Receitas são JSON, nunca scripts por cena. Consulte primeiro o catálogo.

## Composição

- dialogue.show: mostra fala e aguarda confirmação.
- dialogue.choose: mostra 2–12 opções com IDs estáveis e armazena o ID escolhido em storeAs.
- state.set: variável escalar (boolean/string/number) em chave estável.
- event.if: compara uma chave com equals por igualdade estrita, chama then ou else por ID; chave ausente dá falso.
- event.call: chama receita reutilizável por ID.
- camera/transition/lighting/particles/wait: consultar catálogo.

A biblioteca é uma lista JSON de receitas. O runner recebe raiz e biblioteca. IDs únicos, referências existentes, entidades válidas, nenhuma recursão, máximo 32 níveis e 10.000 passos de expansão conservadora. Pré-valida todos os ramos, mesmo os não escolhidos, e as capacidades de runtime alcançáveis antes de efeitos. Variáveis são compartilhadas por um runner, alterações são confirmadas apenas ao sucesso da sequência. A apresentação (câmera, som, partículas) não é revertida automaticamente em falha. Não salvar durante eventos. Novo save da demo contém world + events; antigo save de mundo continua legível; reset reinicia os dois.

Exemplo funcional: examples/island/choice-event.json + examples/island/event-library.json. Use:

```sh
npm run validate-event -- examples/island/choice-event.json examples/island/project.json examples/island/event-library.json
```

O componente reutilizável DialogueView apresenta falas e escolhas para a demo; o runtime não cria HTML por conversa. ESC fecha falas comuns; escolhas exigem seleção. O core não importa DOM/Phaser.

## Próximos incrementos

Gatilhos (interação, região, tempo, mudança de estado), parâmetros de receitas e variáveis com escopos e defaults, operadores lógicos e comparações, condições compostas, cancelamento e limpeza de apresentação/input/câmera, concorrência limitada, localização, tipos de apresentação de fala, log e replay, migração de versões, editor e prévia. Cada nova capacidade deve usar o catálogo único. Não criar interpretador de código arbitrário.
