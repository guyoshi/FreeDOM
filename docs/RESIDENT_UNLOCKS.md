# Moradores que podem chegar (desbloqueio configurável)

Decidido em 28/12/2026. FUTURO: nada disto está implementado.

## Regra da engine

Existe um cadastro de **"moradores que podem chegar"** no **Elenco** (a biblioteca de personagens reutilizável entre mapas e jogos). Cada morador cadastrado tem uma **condição de desbloqueio configurável**, definida nos dados do projeto — nunca no código do núcleo.

Condições previstas (combináveis):

- **Casa vazia pronta** — existe construção habitável sem morador;
- **Item guardado** — quantidade mínima de um item (ex.: comida) no armazenamento;
- **Dia X** — a partir de certo dia do jogo;
- **Missão feita** — evento/missão concluída.

Quando a condição é cumprida, o morador fica disponível para chegar; como ele chega (barco, estrada, portal) e se o jogador pode recusar são configuração do jogo, não da engine.

## Exemplo: jogo da ilha

O jogo da ilha usa **casa vazia pronta + comida guardada**: cumprido isso, no dia seguinte chega um visitante de barco na praia e o jogador escolhe convidar para ficar ou mandar embora. Detalhe em `Projects/island-demo/docs/CASAS.md`.

Outro jogo usa outra condição (só dia X, só missão, etc.) sem tocar no núcleo.

## Fronteira

**Nada de regra da ilha no núcleo.** A engine conhece condições genéricas e o cadastro no Elenco; quais condições valem, quais moradores existem e como chegam é dado de cada jogo.
