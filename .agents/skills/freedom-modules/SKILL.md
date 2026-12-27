---
name: freedom-modules
description: Find, select and safely integrate engine libraries and modules for a FreeDOM project, avoiding redundant dependencies.
---
Read AGENTS.md and docs/MODULES.md. Run npm run modules and npm run catalogue. Prefer native Phaser and existing adapters. Optional dependency installation is authorized when necessary; verify compatible version, license and audit, pin and update lockfile. Tooling must not bloat runtime. Update module manifest and tests and report the change. Do not mark planned implementation as available. 3D is reserved until the roadmap reaches it.

Use npm run author -- catalogue, inspect, apply for project-specific choices; docs/AUTHORING.md. Requests for planned/optional modules are not actual integrations; follow the install/review workflow, not blindly npm install.
