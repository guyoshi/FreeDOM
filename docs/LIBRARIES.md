# Bibliotecas e recursos aprovados — FreeDOM v0.4

Decisão 27/12/2026: Phaser é o único runtime previsto nesta fase. Three.js não integra o escopo. Preferir o recurso nativo e adicionar dependência por necessidade demonstrada. Nenhum jogo deve usar APIs gráficas diretamente em suas receitas: catálogo único e adaptador compartilhado.

| Ferramenta | Uso | Estado real |
|---|---|---|
| Phaser 4.3 Lighting | normal maps, ponto de luz, ambiente | luz ambiente/pontual testada na prévia; normal maps e oclusão pendentes |
| Phaser 4 Filters | glow e futuros shaders próprios, bloom, blur, displacement | filtros nativos de cor, blur, pixelate e vinheta testados; GLSL autoral futuro |
| Phaser Particles | pooling de partículas, presets, chuva/fumaça/fogo | burst com pool fixo e clima chuva/neve/poeira |
| Phaser Tweens/camera | pan, zoom, fade, flash e shake | ações no catálogo e adaptador; teste gráfico pendente |
| Phaser Texture Manager | compartilhamento e descarte seguro de texturas | textura de partícula compartilhada; controle de leases genérico testado, integração global futura |
| Rex Plugins para Phaser 4 (opcional) | transições complexas e módulos seletivos | plugin v3 removido por incompatibilidade e vulnerabilidades transitivas; versão v4 somente se houver necessidade |
| Spector.js | inspeção WebGL, draw calls, texturas | dependência de desenvolvimento 0.9.33 instalada; inspeção via extensão ou integração de debug futura, não distribuir no runtime |
| Visibility Polygon | oclusão por obstáculos e visibilidade | aprovado para avaliação e integração após contrato de obstáculos |
| Laigter | gerar normal maps offline | ferramenta externa opcional; não embutir seu código GPL sem avaliar licença; spritesheet requer revisão |
| Pillow | RGB/RGBA, recorte, composição, PNG, packing | CLI implementada e testada |
| OpenCV headless | máscara de fundo, componentes conectados | CLI implementada e testada |
| Zod | esquema de projetos/ações e export de JSON Schema | integrado e testado |
| Howler.js / GSAP | áudio / animação complexa | dependências condicionais, não instalar até lacuna concreta no Phaser |

## Regras dos módulos visuais
- Lighting: ambiente, luz pontual, limites, normal maps, dia/noite, lanterna, flicker, relâmpago, oclusão. Sombras reais são um subsistema próprio; luz de Phaser não equivale a sombras por obstáculos.
- Shaders: catálogo por identidade, parâmetros tipados, compatibilidade WebGL, limite de passes; presets de água, glow/bloom, vento, névoa, dissolução, deslocamento/ondas, contorno, cor, calor, dano, subaquático. Sem código por sprite.
- Partículas: emitter compartilhado, limites, presets de clima, impacto, coleta, fumaça, folhas, faíscas.
- Transições: fade, circular, cortina, dissolve, cross-fade, troca de cena, restore e cancelamento. Rex opcional e apenas nos casos necessários.
- Desempenho: pool, gerenciamento de recursos e contagem de referências, descarte de scene, atlas, culling, chunks, simulation LOD, perfis de qualidade, métricas FPS/memória aproximada. Não prometer medir VRAM precisa via JS. Separar renderização de simulação para moradores fora da câmera.
- Estúdio Visual Effects: catálogo de presets editável e prévia; CLI/MCP usam os mesmos parâmetros. Interface na aba Efeitos do Studio (v0.7), ver EFFECTS.md.
- Ações implementadas ficam visíveis por npm run catalogue, com JSON Schema gerado diretamente do Zod; nunca listar ações planejadas como executáveis.
- O adaptador retorna erro se uma capacidade não estiver disponível e o runner checa os métodos antes de iniciar uma sequência. Para validar uma receita e os IDs referenciados, usar npm run validate-event -- caminho.json caminho-do-projeto.json.

## Pipeline local
Execute tools/bat/setup-sprites.bat no Windows (Python 3.12). A ferramenta aceita uma imagem RGB/RGBA e diretório novo:
```
.venv/Scripts/python.exe tools/sprites/pipeline.py entrada.png saida --cols 4 --rows 4 --background "#ff00ff"
```
Sem cols/rows, detecta componentes conexos de pixels visíveis. Transparência real existente é preservada. Fundo de cor plana opcional removido por conectividade a bordas com tolerância. Faz recorte, normalização de célula, alinhamento inferior, sheet PNG e manifesto. Não sobrescreve fonte nem pasta de saída. A ordem automática não é inferência artística: partes desconectadas, sprites tocando, sombras e fundos complexos podem exigir grid/correção manual. O alinhamento é por bounding box, não reconhecimento anatômico dos pés. Nenhuma geração de arte ou chamada de IA; Python é só tooling de produção, não componente do jogo.
A IA deve escolher grid quando possível, ler a saída JSON, revisar visualmente e só promover assets aprovados. Prévia animada, normal maps e export de atlas Phaser com metadados específicos são etapas futuras.

## Diagnóstico de caminhada
Depois do pipeline, use o manifesto e selecione os sourceIndex da mesma direção em ordem temporal:

```sh
.venv/Scripts/python.exe tools/sprites/walk_review.py saida/manifest.json revisao --frames 0,1,2,3
```

Gera walk.gif e review.json em nova pasta. Compara pixels visíveis e região inferior entre quadros consecutivos, inclusive o fechamento do loop. Pode sinalizar quadros repetidos ou membros inferiores quase imóveis. Não identifica qual pé está à frente nem corrige anatomia. Revisar visualmente todas as direções e pedir poses distintas se faltarem. Ver docs/MODULES.md para instalação de módulos.

Áudio Phaser: cues, loops, grupos de volume e prévia local, sem Howler. Veja docs/EFFECTS.md.

## v0.8
Pillow/OpenCV geram normal maps offline; Phaser nativo aplica texturas difusa/normal, luzes vinculadas e filtros; seis shaders GLSL de câmera originais complementam os nativos. Oclusão em grade usa DDA puro (sem dependência externa); camada sombreada aproximada. Mixer global e crossfade nativos. Playwright somente tooling de benchmark isolado, não runtime. Ver EFFECTS.md e PERFORMANCE.md.

## Pesquisa externa (01/01/2027)
O catálogo [REFERENCIAS-EXTERNAS.md](REFERENCIAS-EXTERNAS.md) é uma biblioteca de conhecimento, não uma extensão da lista de dependências aprovadas. Consultar por intenção com `npm run phaser:references -- --external <termos>`. Priorizar API nativa e core; verificar versão/licença, custo de build, segurança e teste antes de propor adoção. 3D reservado a nova aprovação.
