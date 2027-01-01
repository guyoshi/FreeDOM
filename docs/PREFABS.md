# Prefabs — uma definição, várias peças (v0.9)

Um **prefab** é uma definição escrita uma vez, com **variantes** nomeadas e **ajustes por peça**.
Serve para móvel, prop, objeto, personagem ou item: em vez de repetir o mesmo bloco de dados para
cada cadeira, escreve-se `cadeira` e diz-se "esta é de palha, aquela tem conforto 9".

A fonte é `packages/core/prefabs.ts` (Zod, sem fs e sem DOM) e a CLI é `tools/prefabs.ts`.

## Como se escreve

```json
{
  "schemaVersion": 1,
  "prefabs": [
    {
      "id": "cadeira", "title": "Cadeira", "kind": "furniture",
      "base": { "name": "Cadeira", "w": 1, "h": 1, "comfort": 2, "solid": true },
      "variants": [
        { "id": "palha", "title": "Cadeira de palha", "overrides": { "comfort": 3 } },
        { "id": "tronco", "title": "Banco de tronco", "overrides": { "comfort": 1, "solid": false } }
      ]
    }
  ]
}
```

A ordem de montagem é sempre a mesma, e o que vem depois ganha:

**base → variante → ajuste individual.**

```ts
resolvePrefab(cadeira)                          // { comfort: 2, solid: true }
resolvePrefab(cadeira, 'palha')                 // { comfort: 3, solid: true }
resolvePrefab(cadeira, 'palha', { comfort: 9 }) // { comfort: 9, solid: true }
```

## O que a API oferece

| Função | O que faz |
|---|---|
| `resolvePrefab(prefab, variante?, ajuste?, valide?)` | Junta tudo e devolve `{definition, applied}`. `valide` é um schema dono (prop, móvel…) que confere o resultado |
| `withOverride(prefab, ajuste)` | Uma peça especial sem criar outro prefab; não mexe no original |
| `prefabVariants(prefab)` | Lista as variantes (a `base` primeiro) |
| `findPrefab(library, id)` / `prefabsOfKind(library, kind)` | Achar por id ou por tipo |
| `prefabProblems(library)` | Id repetido, variante repetida, **ajuste apontando campo que a base não tem** |

O prefab **não substitui** o schema dono: ele só junta dados. Quem diz se um móvel é válido continua
sendo o schema do módulo (móvel, prop, personagem, item) — passe-o em `valide`.

## CLI

| Comando | O que responde |
|---|---|
| `node tools/prefabs.ts <biblioteca.json> list` | Todos os prefabs, com tipo, variantes e problemas |
| `node tools/prefabs.ts <biblioteca.json> show <id>` | O prefab inteiro e suas variantes |
| `node tools/prefabs.ts <biblioteca.json> resolve <id> [--variant v] [--set campo=valor]` | A definição final em JSON |
| `node tools/prefabs.ts <biblioteca.json> kind <tipo>` | Só os de um tipo |

Saída: `0` achou, `2` uso errado, `3` não existe. Exemplo de trabalho:
`examples/demo/prefabs.json`.

## Limites (declarados)

- Prefab é **merge de dados**: não cria comportamento novo, não valida tipos por si, não soma listas
  (o que vem depois substitui o campo inteiro).
- Ainda não há tela no Studio para prefab: por ora é dado + CLI, como as demais ferramentas de
  autoria antes da interface.
- O ajuste individual não é salvo dentro do prefab: `withOverride` devolve outra definição; quem
  guarda a peça é o projeto.
