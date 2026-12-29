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
