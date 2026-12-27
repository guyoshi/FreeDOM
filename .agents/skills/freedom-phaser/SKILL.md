---
name: freedom-phaser
description: Implement or update FreeDOM's Phaser runtime, visual systems, input and rendering using the exact installed Phaser 4 API and upstream agent skills.
---
# FreeDOM Phaser runtime
1. Read AGENTS.md and docs/ARCHITECTURE.md. Run npm ci if dependencies are not installed.
2. Read node_modules/phaser/skills/phaser4-core/SKILL.md; list node_modules/phaser/skills and read only relevant skills (e.g. sprites, tilemaps, physics, filters, audio, particles, tweens, cameras or World3D). Use the actual installed names. Do not mix v3 and v4.
3. Check npm run catalogue and existing runtime adapters. Implement a missing capability once in a reusable module, with schema, test, documentation and an example. Keep Phaser imports outside core.
4. For a Phaser version change, read upstream release notes and migration guide, update on an isolated branch, re-run tests, audit and browser smoke. Do not silently upgrade major versions or enable 3D by default.
5. Use npm run phaser:references -- term to search the current official metadata; see docs/PHASER.md. Tutorials at https://phaser.io/tutorials are references for mechanics, not permission to copy another game's assets or duplicate existing systems. Use concepts to create original, portable modules, and review licensing for any code actually imported.
