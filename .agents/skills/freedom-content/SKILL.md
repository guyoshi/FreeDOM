---
name: freedom-content
description: Create maps, events, NPCs, dialogue and assets for FreeDOM from author requests without duplicating engine code.
---
# FreeDOM content
Read AGENTS.md, consult docs/STUDIO.md and run npm run catalogue. Compose existing event actions in JSON; never generate scene-specific scripts for existing behavior. Validate with npm run validate-event -- event.json project.json. Read docs/EVENTS.md for reference recipes and choices. For sprite operations use freedom-sprites skill and tools/sprites/pipeline.py; preserve source and inspect output. For libraries read freedom-modules skill and run npm run modules. If an action is genuinely absent, use freedom-phaser skill to add one shared, tested, typed capability before returning to authoring.
