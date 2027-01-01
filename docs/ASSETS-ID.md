# Identidade visual e checagem de assets (C4)

Duas ferramentas pequenas, uma para cada metade do item:

1. **Manifesto de identidade visual** — um JSON curto que diz **o que o jogo deve parecer** (estilo,
   tamanho da peça, paleta, ícones). O projeto declara em `settings.identity`; se não declarar, o
   manifesto é **derivado** dos dados do projeto (o que ele já é).
2. **Checagem de assets** — um relatório que acusa **imagem duplicada**, **imagem ou peça sem uso** e
   **referência quebrada**.

```bash
npm run assets -- identity  <projeto.freedom.json> [--json]   # o manifesto (declarado ou derivado)
npm run assets -- audit     <projeto.freedom.json> [--json]   # duplicado / sem uso / quebrado
npm run assets -- catalogue <projeto.freedom.json> [--json]   # o que cada pacote guarda
```

Códigos de saída: `0` feito, `1` o `audit` achou referência quebrada, `2` uso errado, `3` arquivo
inválido. O `audit` aceita o workspace inteiro (`.freedom.json` com `project`, `recipes`, ...) ou só
o projeto.

## O manifesto

```json
{
  "schemaVersion": 1,
  "name": "Ilha das Conchas",
  "style": "pixel",
  "tileSize": 32,
  "palette": [
    {"name": "mar", "color": "#2f7fb8"},
    {"name": "areia", "color": "#e8d9a8"},
    {"name": "terra", "color": "#8a6a3f"}
  ],
  "icons": "emoji",
  "notes": "Pixel art de 32 px; ícones emoji; mar e areia mandam nas cores."
}
```

Fica em `project.settings.identity` (campo opcional; projeto que não tem continua válido e ganha o
manifesto derivado).

| Campo | O que diz | Padrão derivado |
|---|---|---|
| `style` | `pixel` (arte em blocos) ou `smooth` (arte suave) | `pixel`, ou `smooth` se `pixelArt: false` |
| `tileSize` | tamanho da peça quadrada do mapa, em pixels | `scene.tileSize` |
| `palette` | cores que o jogo usa de propósito, com um papel cada (`#rrggbb`) | — |
| `icons` | `emoji` (padrão do motor), `kit` (kit do motor) ou `sprites` (arte própria) | `emoji` |
| `name` / `notes` | nome da identidade e uma nota curta | nome = título do projeto |

**Conferência (`identityProblems`):** só aponta onde o projeto **sai do próprio manifesto** — exemplo:
o manifesto diz `style: "pixel"` e o projeto está com `pixelArt: false`, ou o `tileSize` do manifesto
não é o da cena. Não julga gosto e não valida paleta contra a arte.

## O que o `audit` acusa

Entra na conta: imagens, peças e materiais dos **pacotes de tileset** (`packs`), itens e moedas com
imagem (`economy`) e o que os **mapas** usam (peças postas em `packProps`, materiais pintados em
`materials`/`overlays`).

| Seção | Quando acusa |
|---|---|
| `broken` (referência quebrada) | peça ou material falando de imagem que não existe no pacote; mapa pondo peça de pacote que não existe ou peça que não existe; material pintado no mapa que não existe no pacote |
| `duplicates` | duas imagens do mesmo pacote (ou de pacotes diferentes) com o **mesmo conteúdo**; itens com a mesma imagem; duas peças com o mesmo recorte da mesma imagem |
| `unused` | imagem sem peça nem material que a use; peça que não está posta em mapa nenhum **e** não é citada em receita, ajuste, economia, personagem ou HUD |

O `ok` do relatório é `true` quando **não há referência quebrada**; duplicado e sem uso são avisos.

### Limites (declarados)

- Arte que só nasce por regra do motor (maré, noite, ninho, gota, visita) não tem como ser vista
  daqui: por isso a peça sem lugar diz "se só nasce por regra do motor, ignore".
- O `audit` lê o **projeto** (dados). Arquivo de imagem em disco (um logo em `logo/…`) não é
  conferido aqui.
- Não há tela no Studio nesta versão: o manifesto se edita pelo JSON (ou `freedom edit`) e a CLI
  confere.

## Medido numa partida de verdade (01/01/2027)

No projeto da ilha (19,5 MB, 28 pacotes): 270 imagens, 495 peças, 12 materiais, 618 itens, 3 mapas;
**0 referências quebradas**, **27 imagens duplicadas** e **272 sem uso** (1 imagem + 271 peças fora
dos mapas, já descontadas as 129 que aparecem em receitas/ajustes). Tempo: ~40 ms sem a varredura de
menções e ~1,5 s com ela (o texto de receitas/ajustes/economia do jogo inteiro é grande).

Provas: `tests/assets.test.ts`.
