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
- **O que ainda não é cortado**: o `audio/`, `art/` e `brand/` do motor vão inteiros (o `art/` saiu
  vazio no jogo da ilha, mas a regra é copiar o que existir), e o `jogo.freedom.json` vai com tudo o
  que o projeto tem. Isso é o **corte fino por jogo**, explicado na seção seguinte; é **decisão
  adiada do criador** (01/01/2027, linha B2 do roadmap) e não foi feito aqui.
- Medido no jogo da ilha (01/01/2027): motor 6,9 MB, mídia do jogo 37,0 MB, jogo 19,6 MB.

## O "corte fino por jogo": o que é (decisão adiada do criador, 01/01/2027)

A pasta exportada sai **completa e jogável**: não falta nada para jogar. "Corte fino por jogo" é a
melhoria seguinte — **enxugar a pasta levando só o que aquele jogo usa**, em vez de tudo o que o motor
oferece. A expressão aparece em vários pontos do roadmap (B2, a linha do F1 e o diário do F1) e quer
dizer sempre isto:

| O que a pasta leva hoje | O que o corte fino faria |
|---|---|
| `audio/` do motor inteiro — **3,7 MB**, 34 arquivos (todos os sons que o motor oferece) | só os sons que este jogo toca |
| `brand/` do motor — **0,2 MB**, 7 arquivos (marca e ícones) | só o que este jogo mostra (hoje é pouco) |
| `art/` — **vazio** hoje (0 arquivo no jogo da ilha) | nada a cortar por enquanto |
| `jogo.freedom.json` inteiro — **19,6 MB** (dentro dele: personagens 9,7 MB, packs 5,4 MB, economia 2,6 MB) | só a parte que este jogo lê para rodar |
| `media/<id>/` — **37,0 MB** | já é só a deste jogo (feito no F1) |
| `assets/` do jogador — **3,0 MB** | já é só o necessário (a conta segue os `import` da página) |
| `main-*.js` do Studio | já não entra (feito no F1) |

**O que muda para quem joga:** a pasta fica menor e mais rápida de copiar e de abrir. Nada muda
dentro do jogo — é o mesmo jogo com menos peso sobrando.

**O que o corte NÃO é:** não é tirar o Studio (já feito), não é tirar a mídia dos outros jogos (já
feito) e não é o pacote de desktop/Steam (item separado, depois do web).

**O que ele exige (medido antes de prometer, 01/01/2027):** das 212 fontes do pacote, as opcionais
pesam pouco — pesca inteira 13,5 KB de fonte, áudio inteiro 25,5 KB. O peso grande é `core/game.ts`
(341 KB) e o renderizador (1 527 KB), e o jogo do criador é um só arquivo de regras. Por isso o corte
só rende de verdade depois de **build por jogo** e do **núcleo separado por responsabilidade** (B4,
item 2 de `docs/PERFORMANCE.md`).

**Por que ficou para depois:** cortar é decidir o que **não** vai — o risco é deixar de fora um som que
uma cena ainda chama ou um pedaço do projeto que o jogo consulta no meio da partida. Vale fazer com
calma, quando o ganho for grande (depois do núcleo separado), e não às pressas com o jogo já
funcionando. O F1 entregou o pacote inteiro e verdadeiro; o corte é o passo seguinte, não uma falha
dele.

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
