# Phaser — referência e política de atualização

Versão fixada: Phaser 4.3.0 (27/12/2026). O FreeDOM trabalha em 2D; o World3D é um Game Object para conteúdo 3D leve dentro do sistema de cenas. Avaliar usos localizados como objetos, fundos, efeitos ou minijogos apenas mediante necessidade. Não adotar Three.js nem substituir a lógica portátil por APIs 3D.

## Skills oficiais

Phaser 4.3 distribui 33 skills junto ao pacote npm. Após npm ci, a IA lê `node_modules/phaser/skills/phaser4-core/SKILL.md` e as skills pertinentes à tarefa. Listar o diretório para verificar nomes exatos. O FreeDOM disponibiliza dois guias em `.agents/skills/`, que orientam o uso do catálogo, a validação e o acesso às referências oficiais. Não copiar as 33 skills para o Git: o lockfile fixa a versão que as acompanha.

| Área | Aplicação ao FreeDOM |
|---|---|
| Sprites e animação | atlas, frames, pivôs e animação compartilhada |
| Tilemaps, physics | camadas, colisão, navegação e interação sem acoplar simulação à física |
| Câmeras | foco de eventos, zoom, limites, follow e transições |
| Filters, lighting, particles, tweens | presets de FX, luz, clima, animação e câmera |
| Audio e grupos | mixagem, organização e ciclo de vida de objetos |
| World3D | opcional, estudar quando houver caso de uso concreto |
| Migração e novidades | compatibilidade, mudanças de API, desempenho e novos recursos |

## Fontes oficiais

- [Phaser 4](https://phaser.io/phaser4) — capacidades e onboarding de agentes.
- [Learn](https://phaser.io/learn) — tutoriais; consultar por mecânica e usar o material para orientar capacidades reutilizáveis, sem copiar jogos ou assets.
- [Examples](https://phaser.io/examples) — exemplos menores para validar APIs.
- [Docs](https://docs.phaser.io/) — conferir versão e API, junto dos tipos instalados.
- [Releases](https://github.com/phaserjs/phaser/releases) — mudanças e migrações.

## Ciclo de atualização

1. Dependabot abre PRs semanalmente e npm run check:phaser consulta a dist-tag latest.
2. Ler changelog, guia de migração e skills da versão alvo; evitar misturar exemplos v3/v4. Atualizar em branch.
3. Revisar impacto em filtros, iluminação, câmera, input, WebGL, assets e APIs de adaptadores; testar tipos, core, schemas, build, instalação limpa e auditoria.
4. Fazer smoke em navegador e revisar a demonstração gráfica e os eventos antes do merge; registrar incompatibilidades. Testar Windows para mudanças de launcher.
5. Atualizar lockfile, registrar versão e changes em VALIDATION.md; publicar após aprovação. Novidades opcionais viram capacidade central apenas se ajudarem um jogo concreto.

Steam: empacotamento desktop separado, sem carregar o servidor de desenvolvimento na distribuição. Planejar Steamworks/SteamPipe, integração de achievements/cloud se desejada e testes por plataforma. Não confundir suporte do Phaser no navegador com build nativo para console.
