# Benchmark FreeDOM 2D
Não confundir execução em software com FPS em GPU de jogador. Os números são amostras locais, não metas garantidas. O teste visual usa geometria provisória e uma entidade, não uma simulação de milhares de moradores.

## Reproduzir
- `npm run benchmark:core`: mapas sintéticos determinísticos 256², 512², 1000²; validação + grid e DDA de 8 luzes × 192 raios.
- No Windows execute `tools/bat/benchmark.bat`. Instala Playwright/Chromium numa venv separada, compila, roda smoke e benchmark e guarda freedom-benchmark.json. Não altera configurações do sistema.
- Linux/macOS: npm ci; npm run build; python -m pip install -r requirements-benchmark.txt -r requirements-sprites.txt; python -m playwright install chromium; python tools/benchmark-browser.py --out freedom-benchmark.json. Linux CI instala dependências de Chromium com --with-deps.
- Workflow benchmark.yml roda matrix Ubuntu/Windows e guarda artifact por SO. Execução no PC do autor requer rodar o batch; não simular resultado Windows com Linux.
- Script inclui smoke de ciclo, follow, oclusão, normal maps, shaders, áudio, transição e Studio; mede tempo real entre frames enquanto faz pan automático na grade 512×512 (262.144 tiles) com efeitos, reporta pool, média e p95. Parâmetros --size, --seconds, --port, --executable. O renderizador é fixado em software para reprodutibilidade do CI; perfil de GPU real ainda deve ser medido.

## Resultado de núcleo local, Linux / Node 24.24
| Mapa | Tiles | Preparação (ms) | Sombra 8 luzes média (ms) | p95 (ms) |
|---|---:|---:|---:|---:|
| 256² | 65.536 | 46,5 | 0,81 | 3,17 |
| 512² | 262.144 | 62,2 | 0,65 | 1,35 |
| 1000² | 1.000.000 | 189,8 | 0,52 | 0,70 |

Números de uma execução, sujeitos a JIT/cache e máquina. Não representam frame completo ou carga de IA/simulação. Não comparar tamanhos como se fossem testes isolados: o raio local é fixo, a preparação cresce com mapa. 

## Resultado visual local inicial — Linux, Chromium 158, WebGL em software
Smoke visual: ciclo, luz seguindo entidade, sombras, normal maps, nove filtros avançados, áudio, transição real e edição integrada. 512² (262.144 tiles), pool de 4.897 imagens, 7.332 oclusores, uma luz, relógio e fog, 131 amostras: média 45,91 ms (~21,8 FPS), p95 84,5 ms; zero erros JS/GLSL. Resultado anterior à fusão com o novo player; não é teste da GPU real nem garantia de 60 FPS. O player ainda materializa o mapa inteiro e precisa adotar o mesmo culling/pool de produção, com camadas e props.

Repetição após integrar o Studio multi-mapas: 130 amostras, média 46,64 ms (~21,4 FPS), p95 67,70 ms, mesmo pool de 4.897 e 7.332 oclusores, zero erros JS/GLSL; smoke Studio integrado passou.

## Sombras suaves — 27/12/2026
Mesma máquina Linux, software, `benchmark-browser.py`: antes média 61,2 ms / p95 78,1 ms; depois média 57,5 ms / p95 63,6 ms. Uma execução cada; a diferença está dentro do ruído provável e não indica regressão. Várias luzes (custo cresce com área × luzes × 5 amostras) e GPU real ainda sem medição.

## Jogo real no player — OT-00 (31/12/2026)

`tools/play-bench.py` mede um jogo de verdade em `play.html` (o mesmo `sim-view` do TESTAR):
é o braço "jogo real" da mesma família de `benchmark-core.ts` e `benchmark-browser.py`, não um
benchmark paralelo. Usa a mesma `.venv-benchmark` (Playwright + Chromium).

```
.venv-benchmark\Scripts\python.exe tools\play-bench.py --project Projects/<jogo>/<jogo>.freedom.json --gpu
```

Mede: carregamento até o jogo na tela, tempo do arquivo do jogo (leitura e decodificação),
tempos de quadro (média, mediana, p95, p99, pior), pilha JS, terreno guardado e seu pico,
megapixels de canvas, o que a tela Phaser guarda (texturas, objetos, folhas) e a contagem de
trabalho por segundo. `--gpu` usa a placa de verdade numa janela; sem ele, desenho em software
(repetível, não fala de GPU). `--dpr 2` simula tela a 200%; `--hold ArrowRight` mede andando;
`--seconds N`, `--port`, `--keep-title`, `--executable`, `--out`.

A contagem de trabalho vem de `packages/core/perf.ts`: o motor soma números num objeto simples
(uma soma por acontecimento) e a página publica em `window.freedomPerf()`. Nada no jogo lê
esses números. Contadores: `draws`, `repaints`, `signatureChars`, `charactersListed`,
`worldListings`, `worldItems`, `marksListed`, `groundPainted`, `groundKept`, `groundBytes`,
`groundPeakBytes`, `simCopies`, `treesScanned`, `fruitSlots`, `pathCalls`, `pathCells`.

### Ilha — OT-00, antes das otimizações (PC do autor)

Windows 11, AMD Radeon (TM) Graphics, ANGLE/Direct3D 11, Chromium 151, janela 1920×1080, jogo
novo com título e abertura pulados, 10 s de amostra. Uma execução por cenário; não é média de
três.

| Cenário | FPS | Quadro | p95 | Pior | Pilha JS | Terreno | Pico | Canvas | Boot |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Parado, 100% | 21,0 | 47,7 ms | 149,8 ms | 283 ms | 291 MB | 87,8 MB | 1.089 MB | 10,2 MP | 19,9 s |
| Andando, 100% | 43,2 | 23,1 ms | 50,1 ms | 117 ms | 285 MB | 60,8 MB | 1.424 MB | 10,2 MP | 18,3 s |
| Parado, 200% (`--dpr 2`) | 17,6 | 56,9 ms | 133,3 ms | 183 ms | 336 MB | 90,0 MB | 1.442 MB | 28,1 MP | 16,8 s |

Arquivo do jogo: 19,3 MB, leitura 279 ms, decodificação 23 ms. Trabalho por segundo (parado,
100%): 25,1 quadros pedidos à tela e 28,5 repinturas completas; 6.140 caracteres de assinatura
por quadro; 25,1 listas de mundo com 8.996 itens; 11,7 pedaços de terreno pintados; 722 cópias
completas do estado da simulação; 17.697 árvores verificadas e 70.789 posições de fruta.

Estes são os números de partida (OT-00). Cada etapa seguinte registra aqui o antes e o depois,
com a mesma janela, placa e cenário. O plano e as etapas estão em
`Projects/island-demo/docs/OTIMIZACAO.md` (repositório do jogo).

### OT-01 / OT-02 · pomar — depois (31/12/2026)

`Game.fruits()` deixa de pedir o pomar duas vezes por quadro (a segunda era para as trilhas de
formiga, que agora recebem a lista pronta: `antTrails(map, visual)` com os mesmos padrões de
antes), e `Orchard.entries` guarda as árvores com fruta por lista de objetos do mapa
(`WeakMap`), refazendo só quando a lista muda. Medido no mesmo cenário (parado, 1080p, 10 s,
placa real), três execuções: árvores verificadas por quadro 705 → 335/334/332; posições de
fruta 2.820 → 1.340/1.338/1.329; cópias da simulação 28,8 → 25,2/25,2/25,3; assinatura 6.140 →
5.810 caracteres por quadro; quadros por segundo 21,0 → 39,5/41,0/44,8 e mediana 33,3 → 16,7 ms
nas três. A subida de FPS não é só desta mudança (entraram commits de outro trabalho entre as
duas medições e a de partida foi uma execução só); o que se atribui a esta etapa é o trabalho
por quadro, que caiu pela metade. Testes: `npm test` 422/422 e os testes da ilha de pomar,
suprimento, trilhas e caminhada passando.
