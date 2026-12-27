---
name: freedom-sprites
description: Process user-approved spritesheets locally; detect suspicious repeated walk frames and generate review previews without consuming image-generation credits.
---
Read docs/LIBRARIES.md. Preserve original artwork. Run tools/sprites/pipeline.py with explicit grid when known, then tools/sprites/walk_review.py on the manifest for each animation direction using ordered sourceIndex values. Inspect review.json and walk.gif. Low lower-body change or exact duplicates are flags, not proof of wrong feet. Do not mirror indiscriminately (facing, asymmetric clothes, light and handedness may change). Request or use approved distinct poses if needed; never fabricate missing frames by claiming the analysis has repaired anatomy. Reorder existing confirmed poses only after review. Promote output only after approval.
