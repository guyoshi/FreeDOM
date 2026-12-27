# Áudio, iluminação, shaders e efeitos — FreeDOM v0.7

## Fluxo para o criador
Abra FreeDOM com start.bat ou npm run dev; clique em **Estúdio de efeitos** ou acesse /effects.html. Escolha um preset, carregue e execute. Teste ações individuais antes de adicionar à sequência. Edite parâmetros, reordene, remova e exporte o JSON. A importação no Studio aceita a biblioteca de uma receita (array); ela substitui a biblioteca editável, portanto exporte a anterior e peça à IA para mesclar por ID sem duplicar. Para partículas em entidade, troque o alvo de teste `preview` pelo ID real antes de usar no projeto. A prévia usa geometria original de teste e um alvo fixo, não a cena corrente do Studio.

## CLI para as IAs

- npm run effects -- catalogue: schemas, limites e presets.
- npm run effects -- preset fx-night: biblioteca JSON pronta para importar.
- npm run effects -- manifest caminho.json: valida o manifesto de áudio.

## Contrato único
`packages/core/effects.ts` contém schemas, limites, presets, mixer e manifesto de cues. `events.ts` registra cada ação, expõe JSON Schema em npm run catalogue, valida e delega para EventPort.applyEffect. O adaptador `packages/runtime-phaser/effects.ts` usa o próprio `Visuals` para ações antigas. O Studio narrativo tem formulários para ações novas e prévia de log; o estúdio de efeitos usa a execução gráfica real. Presets são receitas comuns que podem ser referenciadas por event.call ou parametrizadas por templates.

| Ação | Uso |
|---|---|
| audio.play | cueId pre-carregado, soundId identifica instância/slot, bus music/ambience/sfx/voice, volume 0–1, loop |
| audio.stop | parar/destruir slot por soundId |
| audio.mix | volume master ou categoria; volume final = master × categoria × volume do slot |
| lighting.ambient | cor ambiente RGB em objetos ilumináveis |
| lighting.point | criar/atualizar mesma luz por lightId, x/y em pixels, raio, cor, intensidade |
| lighting.remove | remover luz por ID |
| weather.set | none, rain, snow, dust; intensidade 0–1 |
| filter.set | none, vignette, grayscale, sepia, pixelate, blur; força 0–1 |
| camera.shake / camera.flash / transition.fade | transições e impacto existentes |
| particles.burst | explosão de partículas no alvo, pool compartilhado |
| fx.clear | remover recursos gerenciados, restaurar ambiente branco, mix inicial e transientes |

Todos os campos são dados; não há eval ou script por cena. O Phaser usa shaders nativos WebGL para filtros e iluminação; Canvas suporta as demais ações e sinaliza quando WebGL é obrigatório. A intensidade de filtros não representa unidades físicas; use a prévia. A iluminação é opcional por objeto (Effects.lightable registra, ativação só ao usar luz; ou setLighting), não aplicada automaticamente a toda cena futura. Modificar uma luz existente não cria outra. Uma cena independente instanciará Effects uma vez, não uma vez por receita.

## Áudio
Use assets próprios/autorizados. Nenhuma música ou efeito sonoro é fornecido por esta release. Para experimentar, escolha um arquivo local e ID na interface e use audio.play com esse cueId. A importação decodifica em memória (Web Audio); limite de 12 arquivos, 12 MiB por arquivo, duração por arquivo de 3 minutos e 18 milhões de amostras decodificadas no total. O JSON exportado não contém áudio nem caminhos ao disco. Para jogo real, manifeste os arquivos em seu projeto:

```json
{"schemaVersion":1,"cues":[{"id":"rain","sources":["assets/audio/rain.ogg","assets/audio/rain.mp3"]}]}
```

O exemplo é ilustrativo, não há arquivos embutidos. Coloque os arquivos correspondentes em assets/ e chame preloadCues(scene, manifest) no preload da cena. O schema rejeita URLs externas, extensão não suportada, traversal e IDs duplicados. O runtime verifica a cache antes de tocar; o navegador pode exigir interação. A IA deve configurar o preload uma vez e reutilizar IDs nas receitas. Os sons são gerenciados por cena; volumes iniciais master=1, music/ambience=.7, sfx/voice=1. Sons não loop são liberados ao completar; slot repetido substitui o anterior. Para música entre cenas, crossfade e áudio espacial, ampliar este módulo em vez de copiar código.

## Recursos e limites
8 luzes gerenciadas (limite real do renderer pode ser menor), 24 slots simultâneos, 180 partículas de clima, 150 partículas de burst, 1 filtro de câmera gerenciado. Contadores/FPS na prévia, não medição precisa de VRAM ou benchmark de jogo. Cada nova configuração de clima remove o emissor anterior; filtro substitui o anterior; a cena libera seus recursos ao encerrar. As texturas procedurais pequenas têm chaves estáveis. Não remover filtros/som de outros sistemas. Os estados persistentes de apresentação não são revertidos no cancelamento; ações de limpeza explícitas e transientes canceláveis. Não armazenar objetos Phaser no save.

## Próximos gates
- Integrar manifest de áudio e presets ao workspace e à prévia da cena real, catálogo navegável de assets e armazenamento no projeto.
- Mixer persistente entre cenas, crossfade, automação/fades por grupo, espacialização, preloading/streaming e testes dispositivos/mute/acessibilidade.
- Luz seguindo entidade, ciclo dia/noite, flicker, normal maps e oclusão geométrica por obstáculos (não confundir com iluminação nativa).
- Shaders de água, vento, fog, dissolve, glow/bloom, distorção e material por sprite; biblioteca GLSL curada com parâmetros e limites, não código arbitrário em eventos.
- Transições entre cenas, mais presets de clima, profiling com Spector e mapas reais, qualidade adaptativa.
- Testar Windows, WebGL/Canvas e hardware real; compatibilidade futura Unity pelo mesmo contrato de dados.
