# Marca oficial do FreeDOM

Decisão do criador em 27/12/2026: o logo oficial é o **monograma FD** —
a haste e a barra central formam o **F**, o arco forma o **D**, e a borda
direita se dissolve em pixels com uma estrela, representando liberdade
criativa saindo da grade. Não redesenhar por tela nem criar variantes locais;
todas as superfícies usam os arquivos abaixo.

## Arquivos (fonte única em `public/brand/`)

| Uso | Arquivo |
|---|---|
| Símbolo isolado (transparente) | `public/brand/freedom-mark.svg` / `.png` |
| Logo horizontal, fundo escuro | `public/brand/freedom-logo-dark.svg` / `.png` |
| Logo horizontal, fundo claro | `public/brand/freedom-logo-light.svg` / `.png` |
| Abertura/carregamento animado | `public/brand/freedom-logo-animated.svg` |
| Favicon | `public/favicon.svg` (+ `favicon-32.png` de reserva) |
| Ícone de app/tela inicial | `public/apple-touch-icon.png`, `public/freedom-icon-512.png` |

## Abertura e carregamento

Todas as entradas HTML (`index`, `studio`, `game`, `sprites`, `projects`,
`effects`) incluem o mesmo overlay `#freedom-boot`, o CSS compartilhado
`packages/brand/brand.css` e o módulo compartilhado
`packages/brand/boot.ts`. A animação (traço do monograma, pixels, estrela e
nome subindo) vive dentro do SVG animado; a barra de carregamento vive no
CSS. O overlay sai após o `load` da janela, com tempo mínimo para a animação
ser vista, e tem fallback em CSS para nunca travar a tela. Respeita
`prefers-reduced-motion`.

## Cores

- Fundo oficial escuro: `#100d24`
- Gradiente: índigo `#4338ca` → violeta `#7c3aed` → rosa `#db2777` → coral `#ff7a59`
- Estrela: `#ffc94d`
- Texto sobre fundo escuro: `#f7f3ff`; sobre fundo claro: `#17142b`

Nome sempre **FreeDOM** (Free + DOM em maiúsculas). Tipografia do nome:
Fredoka/Nunito quando disponíveis, com fallback de sistema nos SVG.
