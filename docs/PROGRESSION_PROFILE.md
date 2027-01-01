# Authored progression profile

Optional `Projects/<id>/media/progression.json` (version 1) is loaded once before Play and TESTAR. It declares the complete milestone configuration, selective building and item/offer patches, initial inventory, authored starter scenery and discovery lines. Unknown item/building/prop identifiers fail validation, and no game names or IDs are embedded in the engine. `applyProgression` also runs `auditProgression` over the milestones, so authored-data traps the schema cannot see — an origin pointing at a missing achievement/discovery, a reward granted twice or aimed at a parked (`available:false`) unlock, an impossible condition, a gate beyond the last milestone with no origin to open it (gate 99 with an origin is the authored parking pattern), dead data the measure silently ignores (a `placed` goal with no `items`, `items`/`of` on a kind that never reads them, `stock` with both `items` and `of`, an empty sale window, an origin/reward key with no `kind:` namespace, a zero-quantity grant or item reward, an origin `ref` on a source that never reads it, an empty `when` window), a milestone list that cannot be walked as written (a `soon` milestone before the end blocking every later one, a minimum day earlier than a previous milestone's, `choose:0` killing the `optional` list), a `future` entry marked `available` without the real system's `ref` — refuse at profile validation (load, `edit progression` dry-run/apply without writing, and play), naming the offending key. `applyProgression` also checks cross-references into the project: a gate, origin, reward, milestone grant or goal naming a building, offer, house piece (catalogue item or `wall:`/`floor:` paint) or item that does not exist, a `stock` goal counting a category/collection group no item carries, an `animals` goal counting a species the project's farm species do not declare, or a sale window naming a season the project calendar never declares (unless `rain` keeps the rain shortcut), refuses as a dead reference instead of silently never opening, delivering or counting; a parked origin (`available:false`) may still point at a target that does not exist yet. `applyProgression` produces the project in memory, does not overwrite author files or save data. Time gates are evaluated by day, half-open hour range (supports overnight), season and rain. Purchase validation uses the same predicate as the shop list. Existing saves preserve stock/learned progress; the new default testing switch does not overwrite explicit save preferences. The catalogue CLI reads the profile guide lines and the same slots the adapter uses. The user's motion preference and discovery-hint switch suppress animation and hints.

## Visibility contract

The optional discovery HUD does not depend on a speech balloon lasting long enough or on the simulation ticking. A single compact, non-modal line follows the actual current step and material count; the relevant existing control is clearly outlined even with reduced motion. Gathering suggestions prefer nearby loose resources and mark matching order choices; the same guide opens the construction menu on its suggested building and highlights the plan. A placed, unassigned first worksite remains discoverable. The guide also works with authored first-step data when no external guide dialogue is installed. Disabling discovery hints hides all of these affordances. Do not treat successful pure presentation tests as a visual playthrough.

Guide lines now also accept `area` (the hint after the first gather telling how to mark an area). The optional `settings.tasks` block configures task-queue spaces (base, finished building, milestone) and when continuous gathering opens; without it a project keeps the full queue from the start.

## Editing without opening the whole JSON

Use the surgical CLI instead of rewriting the profile by hand:
`node tools/freedom.ts edit progression itemPrices --project <file> --set maca=12 --dry-run --json`,
then `--apply`. Paths address one section (`milestones`, `inventory`, `buildings`, `offers`,
`itemPrices`, `starterProps`, `guide`), e.g. `offers.maca --set price=12`,
`buildings.casa --set hours=6`, `milestones.list.0 --set day=3`. Dry-run is the default and
returns a compact before/after diff; `--expect-hash` guards the profile file hash; the resulting
profile must pass the profile schema and `applyProgression` over the base project before anything
is written, and only the profile file is written, atomically, with one undo
(`edit undo --project <file>`, or `--progression <file>` to force the profile).
`edit progression batch --ops <file>` applies several profile operations all-or-nothing;
mixing base and profile operations in one batch is refused. `version` is not editable, `null`
does not delete a key, and an override for an id that does not exist in the base is refused.
Editing the profile never rewrites save data or unlock origins.
