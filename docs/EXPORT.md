# Exportar jogo independente (Lote F, item F1)

Um comando monta uma pasta que abre o jogo no navegador **sem o Studio, sem conta e sem chave de IA**:

```
npm run build                                        # uma vez, para o motor e o renderizador
npm run export -- --project Projects/island-demo/island-demo.freedom.json
npm run export -- --project <jogo>.freedom.json --out C:\jogos\ilha --json
npm run export -- --project <jogo>.freedom.json --build   # roda o build antes
```

A pasta sai em `jogo-exportado/<id do jogo>/` (fora do Git) e tem:

| arquivo | o que é |
|---|---|
| `index.html` | a página do jogador (`play.html` construída, com o **título do jogo**) |
| `assets/` | só os pedaços que o jogador baixa: `play`, `sim-view` (+ CSS), `renderizador`, `zod` e as fontes |
| `media/<id>/` | a mídia **deste** jogo (imagens, tilesets, sons) |
| `audio/`, `art/`, `brand/` | sons, arte e marca do motor (o que todo jogo usa) |
| `jogo.freedom.json` | o jogo inteiro (projeto, regras, receitas, módulos) |
| `servir.mjs` | servidor local em Node, sem dependência nenhuma |
| `Jogar.bat` / `jogar.sh` | atalho para abrir |
| `COMO-JOGAR.txt` | como abrir e o que tem na pasta |

## Como o pacote fica enxuto (e o que ainda não é)

- **Sem Studio**: a conta começa pela página e segue os `import` de cada pedaço; o
  `main-*.js` (a tela de edição) não entra. Se algum dia entrar, o comando **avisa**.
- **Só a mídia deste jogo**: o build do motor copia `Projects/*/media` de todos os projetos; a
  exportação leva só `Projects/<id>/media`.
- **O que ainda não é cortado**: o `audio/`, `art/` e `brand/` do motor vão inteiros, e o
  `jogo.freedom.json` vai com tudo o que o projeto tem. O corte por projeto (build por jogo, núcleo
  separado) é **decisão adiada do criador** (01/01/2027, linha B2 do roadmap) e não foi feito aqui.
- Medido no jogo da ilha (01/01/2027): motor 6,9 MB, mídia do jogo 37,0 MB, jogo 19,6 MB.

## Por que precisa de um servidorzinho

A página construída pede `/assets/...` pela raiz (é o que o Vite gera) e o jogo é buscado por
`fetch` (`jogo.freedom.json`), o que não funciona abrindo o arquivo direto (`file://`). Daí o
`servir.mjs`: 60 linhas de Node, sem dependência, que serve a própria pasta e **recusa sair dela**
(`403`). O `Jogar.bat` só chama `node servir.mjs`.

## Limites ditos

- O pacote **pede Node instalado** na máquina de quem joga (só para servir os arquivos). Um pacote
  sem Node (por exemplo com um servidor embutido) é passo de desktop, que vem depois do web
  (decisão do criador: web primeiro, desktop depois).
- A página carrega a fonte do Google Fonts; sem internet ela cai na fonte do sistema.
- **Desktop (Steam etc.) não é este item**: o F1 é o web. O desktop vem depois, validado.

| Arquivo | O que é |
|---|---|
| `packages/core/export-game.ts` | peças puras: ler a página, fechar a conta dos pedaços, gerar `servir.mjs`, atalhos e leia-me |
| `tools/export.ts` | o comando (`npm run export`) |
| `tests/export-game.test.ts` | os testes do gate do F1 (inclusive servindo a pasta de verdade) |
