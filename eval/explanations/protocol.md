# Code explanation comparison

Run `bun eval/explanations/report.ts "$RUN"` from the package root to regenerate `report.html` and `summary.html` offline. Keep the private run directory, including the nine JSON records, reviews, verdict and optional diagram previews. The report embeds the original answers. Do not publish it without reviewing the content.

For a new sample, use `bun eval/explanations/capture.ts "$RUN"` with a new directory under an existing private parent. This makes nine billable Pi calls. Use Pi 1.10.0 and the model pinned in `capture.ts`. The Git revision pins both source and skills. Change that pin deliberately to test later versions. The runner supplies line-numbered source and direct reference skills. It disables tools and does not run generated code. It does not measure source discovery, delegation or history lookup. New responses are not deterministic.

Review each answer against the pinned source. Create `reviews.json` keyed by the full SHA-256 of each original file (`sha256sum "$RUN"/*.*.json`). Each value has this format:

```json
{"facts":4,"language":3,"reading":4,"note":"Identifies the failure path but assumes the reader knows SCP."}
```

Award one point per correct outcome in `score.ts` for that case. For language, count direct verbs, familiar wording, consistent terms and concise sentences. For reading, count an early answer, distinct groups, no redundant walkthrough and diagrams readable at roughly 800 px without zoom. Record a concrete reason for deductions. Check diagrams in a trusted local renderer. Optional PNG previews use the answer file name followed by `.0.png`, `.1.png`, etc., in Mermaid block order. The initial run used Mermaid 11.12.2 in Chromium. Do not execute model output as HTML or scripts.

Write a short interpretation in `verdict.txt`. Run the report command. Scores weight coverage 40%, language 20%, reading 20%, total tokens 10% and estimated cost 10%. The last two use the minimum divided by each skill's total. The report binds ratings to saved responses, not skill names. The same saved inputs reproduce the same results. Report ties as ties.
