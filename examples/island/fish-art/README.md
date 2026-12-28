# Peixes da ilha — sprites individuais

Seis peixes originais em PNG RGBA transparente, recortados de uma folha gerada para a ilha. Cada arquivo tem 48×32 px de canvas, alinhado ao centro, com proporção natural e escala visual coerente. A fonte original ficou preservada no material de geração. `manifest.json` identifica a espécie, o arquivo e o ID estável do item. `packages/core/fish-sprite.ts` contém as mesmas imagens em data URL para exportações portáveis do jogo; `tests/fish-art.test.ts` verifica sua equivalência arquivo a arquivo.

| Arquivo | Espécie | ID |
|---|---|---|
| `sardinha.png` | Sardinha | `peixe` (mantido para a pesca atual; `fish` é o nome legado) |
| `pargo.png` | Pargo | `pargo` |
| `carpa.png` | Carpa | `carpa` |
| `truta-arco-iris.png` | Truta-arco-íris | `truta-arco-iris` |
| `atum-rabilho.png` | Atum-rabilho | `atum-rabilho` |
| `peixe-palhaco.png` | Peixe-palhaço | `peixe-palhaco` |

A pescaria existente usa agora a sardinha em PNG no lugar do SVG provisório. Não mudamos a chance, o tempo, a espécie capturada (ID `peixe`) ou os recursos dos saves. As outras cinco espécies estão prontas para cadastrar e usar futuramente em pescarias, cozinha, loja e coleção; ainda não estão configuradas como capturas aleatórias.

Para cadastrar os seis itens no projeto autoral, faça Pull, feche o Studio, execute `configurar-peixes.bat`, selecione o `.freedom.json` do projeto e confirme. O instalador preserva estoque, preços, regras e IDs, cria backup e copia os PNGs individuais para `assets/peixes/` dentro do projeto (sem sobrescrever arte diferente). Se os IDs `fish` e `peixe` coexistirem, ambos usam a mesma sardinha, sem converter ou apagar referências antigas. O jogo já usa o PNG na animação e como fallback no HUD após atualizar o motor, sem exigir instalação para substituir a arte provisória.
