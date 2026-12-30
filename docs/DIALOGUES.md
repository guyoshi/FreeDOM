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
