# Dialogues

Resident conversations are game data; the engine only decides which one is
offered and records that it happened. No resident text lives in the engine.

## Arrival greeting

`settings.start.greeting` maps a resident model id to an event id. While that
resident has never been talked to, `Game.talkTo` offers the greeting event
instead of the authored page event, marked `important`, so the talk button
lights up. Talking marks it seen in the resident state (`g_seen`); it never
repeats, including after a save/load. A resident already talked to in an older
save is not greeted late.

The greeting is one authored line or scene (for example a `dialogue.show`
recipe). It does not consume the day's conversation: the first conversation
below can follow in the same sitting.

## Daily conversations

`daily.talks` trees have `id`, `kind`, optional `who` (resident model),
`ask`, and `answers`. An answer has text, an enumerated effect and a reply;
`none` changes nothing beyond the conversation history. A tree with no
answers is a loose line, shown on its own.

Selection (`pickTalk` in `packages/core/dialogues.ts`), one conversation with
choices per resident per day:

1. `stage: "first"` — the first confirmed conversation, once, before
   everything else. Answering it records `c_met`. An old save that clearly
   already talked (`k_talks` above 1, or a seen tree) counts as met, so the
   introduction is not replayed late.
2. Trouble and needs: `fight`, `request`, `teach`.
3. `stage: "early"` — one alternative early conversation, once, after the
   first; no order beyond that is required.
4. `errand`, `praise`, `opinion`, `day` in turns, each only with its real
   condition (a friend, a known resident, a mood reason after 17h).
5. `loose` lines and neutral questions as the fallback.

A told tree returns after 14 days, except `teach` and staged trees, which
never repeat. History is per resident in the save (`c_seen`, `c_day`), never
the localized text.

## Text and localization

Texts are authored in the project's base language. `{eu}`, `{outro}`,
`{item}`, `{n}` and `{motivo}` are filled at display time, so a renamed
resident is named correctly and no line names a resident who is not there
(`opinion`/`praise`/`errand`/`fight` only open about a real other resident).
Choice effects are enumerated data, never parsed from text. Separating texts
into per-language files keyed by stable ids is a future migration; until it
exists, ids stay stable and effects stay language-independent.

## Mood lines

`daily.routines[who].mood.says` holds one short line per feeling. Most fire
from the mood step when their cause starts or ends (rain, heat, overwork,
bed, talent, fire, content, upset) and show as their emoji. `cold` is the
exception: when a resident first lies down or waits out the night away from
roof and fire, the whole line shows once that night in the standard white
balloon with dark letters, over the snowflake, and the flake returns when it
ends. Asleep outside it is a mumble that never wakes them. It never
interrupts a talk, an order or another balloon (it waits for a quiet moment
of the same night), and the night it was said survives saving, so a reload
never repeats it. A game whose catalogue lists `mood.cold` marks it
`inGame: true`, `state: implemented` once every applicable resident has the
line.

`moon` works the same way for the full moon: on a night the game marks as full
moon (`fullMoon(day)` — or the dev override — and already dark), whoever is awake and
at ease says the whole line once that night, then goes on with the routine (the
phrase finishes even while walking to bed). Whoever sleeps through it keeps the
line for the next full moon; the night it was said survives saving. A game whose
catalogue lists `mood.moon` marks it `inGame: true`, `state: implemented` once
every applicable resident has the line.

## Situation catalogue (the single source)

`packages/core/dialogue-catalog.ts` and `npm run dialogues` keep the list of
everything that makes a resident speak — one place to see the trigger, the
conditions, the minimum, who owes it, the faces, the repeat rule, the allowed
variables and the real state of each situation.

- **The catalogue is game data**, a JSON beside the project
  (`docs/dialogos/catalogo.json` in island-demo). It holds no text: each
  situation says, in `source`, where its lines live (a `daily.talks` kind or
  stage, a routine slot, the present, the heart gift, the arrival greeting,
  the new-house recipe, a scene).
- **Coverage is measured, not written.** Lines are counted in the project for
  every resident, so the matrix is the truth of today.
- **`inGame`** says whether the game already fires that trigger. Lines that
  exist without a trigger, and triggers with no lines, are named as problems.
- **A common line is a fallback, never coverage.** A `talk` tree with no `who`
  keeps the island from going silent, and still leaves a hole in the report
  for whoever has no line of their own.
- **`state` is declared and checked**: `implemented`, `partial` or `planned`.
  When the texts disagree with the declaration, the report says so, so nobody
  marks a resident as finished while a mandatory situation is empty.
- **The other way round too**: a conversation tree, a routine slot, a present
  or a recipe with lines that no situation claims is reported as an orphan;
  a recipe nobody opens is reported as lines without a trigger.
- **The same sentence in two mouths** is reported: only what the resident
  himself says counts (a tree's question and its replies), never the player's
  answers, which are the same for everybody.

Commands:

```
npm run dialogues -- check <project.json> [catalogo.json] [--write report.md] [--strict]
npm run dialogues -- keys  <project.json> <base.json>    # every text by a stable key
npm run dialogues -- diff  <base.json> <outro.json>      # another language against the base
```

`renderDialogueReport` turns the coverage into a Markdown page: the situations,
the matrix resident × situation, the open gaps and the problems by kind. The
validator never invents behaviour: it only reads what the project already has.

### Keys for other languages

`dialogueKeys` gives every text a stable key derived from its id, never from its
position in a translated file: `talk.<id>.ask`, `talk.<id>.answer.<n>.text`,
`talk.<id>.answer.<n>.reply.<m>`, `routine.<who>.<slot>.<n>`,
`routine.<who>.mood.<key>`, `present.<who>.<n>`, `heart.<who>`,
`greeting.<who>.<n>`, `house.<who>.<n>`. `compareTexts` checks a translation
against the base: same keys, same placeholders. The texts stay where they are
until a language is really approved; the keys only make that migration
mechanical instead of a rewrite.
