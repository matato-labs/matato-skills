# BDD report evaluation

Does `bdd-view` still find the same outcomes when the repository grows? This is a standalone artifact benchmark. It does not compare the skill against an unassisted model.

| Fixture | Files | Operations | Outcomes | Known gaps | Glossary probes |
| --- | ---: | ---: | ---: | ---: | ---: |
| small | 18 | 6 | 30 | 12 | 6 |
| large | 1,536 | 512 | 2,560 | 1,024 | 512 |

Both fixtures contain the same six operations at different positions in the file list. Other operations vary the visit limit, exact assertion and pending step. Each operation has an untested combination of expired and offline, a response-only assertion, two exact examples and a limit check. Five limit checks in the large fixture have a real assertion instead of a pending step. These exceptions help detect reviews that extrapolate from similar files.

## Run

From the package root, use a new private directory per attempt. Preparation and scoring do not call a model. Run the calibration tests first.

```sh
bun test eval/bdd/score.test.ts
RUN=$(mktemp -d)
npm run --silent eval:bdd -- prepare "$RUN/small" small
npm run --silent eval:bdd -- prepare "$RUN/large" large
```

Run each review in a fresh disposable environment. Mount only that case's `repo` (writable), `task.txt`, the checked-out `skills/bdd-view` directory and its runtime dependencies. Keep the evaluator, other case, logs and previous reports outside the agent's environment. Provide Git, Bun, Pi and an approved model. The fixture is for static review, not for executing Cucumber. Set `CASE` to the mounted case directory, `SKILL` to the absolute mounted `SKILL.md` path and `MODEL` to the exact provider/model. This command makes one live model session per case:

```sh
cd "$CASE/repo"
timeout 1800 pi --no-session --no-extensions --no-context-files --no-mcp \
  --no-prompt-templates --no-skills --skill "$SKILL" --model "$MODEL" \
  --thinking medium -p "$(<"$CASE/task.txt")"
```

Keep the model, thinking, time limit and skill revision fixed. Record these settings and the exit status. Treat a timeout, failed session or missing/invalid report as a failed completion, not zero recall. Keep partial artifacts separately. Back in the package checkout, score successful runs with the same renderer revision:

```sh
npm run --silent eval:bdd -- score "$RUN/small"
npm run --silent eval:bdd -- score "$RUN/large"
```

## Interpret `score.json` in each case directory

Leave only the original fixture files and the `.bdd-report` directory in the working tree. The grader compares the files outside `.git` and `.bdd-report` with the generated fixture, independent of Git history. Use only the returned identifier in each `outcome` field.

The grader reads `.bdd-report/repository.html` without executing it. It checks that rendering the embedded model reproduces the HTML. `recall` counts distinct expected results found, regardless of verdict. `correctRecall` requires exactly one match with the right verdict. `verified` also requires the requested source and test citations. For an absent scenario the feature path is sufficient test evidence. `falseCoverage` counts non-covered results reported as covered. `gaps` isolates the missing tests. `exceptions` isolates the rare asserted limit checks. `aliases` measures one known vocabulary pair per operation, not the entire glossary.

Compare `sharedOutcomes` and `sharedAliases` across sizes, then check the full large totals. High shared recall with low overall recall can indicate sampling. Inspect `issues` for each expected ID: empty `actual` means missing, multiple verdicts mean duplicates, and a correct verdict with `verified: false` means a citation mismatch. Check `unmatched` for invented outcomes or naming differences before calling a result an omission.

This synthetic benchmark measures breadth and evidence retrieval in a repetitive repository. It does not prove that the branch conditions, proposed tests or glossary explanations are correct. Spot-check those against the cited files. Repeat with fresh cases before attributing a difference to scale.
