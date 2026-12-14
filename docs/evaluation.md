# Compare a skill with a baseline

Use [eval](../skills/eval/SKILL.md) to compare the same task with and without a skill. Start with the catalog from the package root. This command does not call a model:

```sh
npm run --silent eval -- list
```

Each row identifies a case, repository, pinned commit, and eligible skills. The runner can evaluate `coding`, `testing-quality`, and `architecture` from [incubation](../incubation/). They are not part of normal skill discovery.

## Run one pair

Read the [paired evaluation protocol](../eval/protocol.md) first. Use a disposable environment without personal credentials or unrelated source. A temporary output directory does not isolate code execution. Prepare the required toolchain and pinned checkout under `EVAL_PROJECTS`. Confirm the provider may receive the source.

Set `MODEL` to the approved `provider/model` and `RUN` to a new absolute directory path in private storage. Run the check first. Stop if it fails.

```sh
npm run eval -- check testing-quality --case miniFill
npm run eval -- run testing-quality --case miniFill --model "$MODEL" --out "$RUN"
```

One pair uses two model invocations. Do not omit `--case` unless the user approves the full suite. Compare the paired scores in `scores.json` and check the settings in `manifest.json`. A positive delta favors the skill on that case, not necessarily on other tasks.

## Read a saved result

```sh
npm run --silent eval:report -- "$RUN"
```

This rebuilds `report.html` without calling Pi or executing submissions. Keep it private because it contains source. In contrast, `npm run eval -- replay "$RUN"` regrades submissions. Use the matching runner and isolated environment for replay.

See the [scored example](../eval/reports/producerCache.md) for interpretation. Use the separate [explanation protocol](../eval/explanations/protocol.md) for explanation comparisons.
