# Clima e estações

O céu de cada trecho do dia é sorteado em `packages/core/weather.ts`, a partir de
`settings.sky.weather` do projeto: `periodHours` (chuva/tempestade duram no mínimo meio dia),
`from` (primeiro dia em que pode chover) e as chances em porcentagem de `day`/`night`
(`rain`, `storm`, `cloudy`; o que sobra é céu limpo). O sorteio é puro e repetível:
mesmo projeto, dia e hora dão sempre o mesmo céu.

## Gancho de estação (preparado, desligado)

`settings.sky.weather.seasons` aceita, por id de estação do calendário
(`settings.calendar.seasons`), chances parciais que sobrescrevem `day`/`night`
enquanto aquela estação dura:

```json
"weather": {
  "periodHours": 3,
  "day":   { "rain": 20, "storm": 5 },
  "night": { "rain": 20, "storm": 5 },
  "seasons": {
    "inverno": { "day": { "rain": 45 } },
    "verao":   { "day": { "rain": 5, "storm": 0 } }
  }
}
```

- Ausente ou vazio (`{}`), que é o padrão: o clima ignora a estação e o sorteio é
  exatamente o de antes, dia a dia. Nada muda num jogo que não configurar.
- Sobrescrita é parcial: campo omitido mantém a chance base, e `day` sem `night`
  não mexe na noite.
- Estação sem entrada, ou jogo sem calendário/estações, usa as chances base.
- O jogo passa a estação do dia sorteado (inclusive na previsão de tempestade
  chegando, que já olha o dia seguinte).

## O que ainda não existe

Nenhuma estação tem clima próprio: não há onda de calor, frio, neve nem efeito
novo ligado à estação. O gancho só muda **com que frequência** o céu que já existe
(limpo, nublado, chuva, tempestade) acontece em cada estação. Programar um clima
de estação de verdade é trabalho futuro, a pedido do criador.
