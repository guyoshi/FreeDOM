---
name: freedom-effects
description: Create and reuse FreeDOM audio cues, lighting, shader filters, weather, transitions and FX sequences through typed event recipes. Use when a game requests audio or visual effects.
---
# Efeitos e áudio FreeDOM
1. Ler AGENTS.md, docs/EFFECTS.md e docs/LIBRARIES.md. Consultar npm run effects -- catalogue e npm run catalogue e npm run phaser:references -- termo; ler as skills oficiais adequadas de Phaser 4 (audio-and-sound, lighting, filters-and-postfx, particles, cameras).
2. Reutilizar receitas e presets existentes (effectPresets em packages/core/effects.ts). Personalizar parâmetros ou event.call/templates. Não criar código de clima, iluminação ou mix por cena. O catálogo e os schemas são a autoridade.
3. Para sons, criar manifest de cues com ID estável e fontes locais autorizadas, carregar via preloadCues e usar audio.play, audio.mix, audio.stop. Nunca incluir áudio sem origem/licença. A prévia de arquivos locais não salva assets no projeto.
4. Para shaders, escolher filtro nativo existente. Não copiar GLSL de exemplos sem verificar autorização/licença; novas capacidades precisam de registro, limites, validação, teste e fallback explícito.
5. Prever limpeza (fx.clear), custo por câmera, limites de luzes/partículas/sons, e testar no navegador; cancelamento não é rollback de efeitos persistentes. Não confundir luz nativa com sombra de obstáculos.
6. Editor /effects.html exporta biblioteca JSON para Studio; importar e validar com IDs reais de entidades. Não exigir código da pessoa.
