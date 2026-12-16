# Paired skill evals

For the separate `bdd-view` report completeness benchmark, see [BDD report evaluation](bdd/protocol.md). It compares repository sizes, not skill activation.

Question: on this model and task, does explicitly invoking one skill improve the result over no skill? The unit is a pair, not an individual answer. A full suite has 24 pairs (48 Pi invocations). The `architecture`, `coding`, and `testing-quality` skills live in `incubation/`. Pi does not auto-discover them. The runner can still invoke them explicitly for comparisons.

| Skill | Projects | Observable result |
| --- | --- | --- |
| `coding` | Quick Note (TypeScript), Matis (Rust), Docker TUI (Python), Sintropy Engine (Kotlin), Mini Broker and Exchange Broker (Go) | Repair a seeded regression or implement a feature slice. One point if the fix passes the hidden public-API scenario and its submitted tests. One more if the submitted tests fail before the fix and pass after it. |
| `testing-quality` | Same six projects | Extend a passing test entry point. The tests must pass on the reference implementation. Each independently broken implementation they reject earns one point. The focused quality suite has 32 defects across six cases; three other cases have two each. A compile error does not kill a mutant. |
| `architecture` | Same six, plus Beer Game (Elixir) | Review two proposed changes per project: one fits the existing design and one crosses an ownership boundary. Each correct decision **and** owning file earns one point. Inspect the saved rationale separately; prose quality is not auto-scored. |

## Testing quality

Run `/skill:eval testing-quality quality` or use the following commands in the isolated environment described below. The focused suite uses Quick Note, Matis and Sintropy Engine. It calls the model 12 times. Use the same model, tool versions and timeout on every repetition.

```sh
npm run eval -- check testing-quality --case quality
npm run eval -- run testing-quality --case quality --model "$MODEL" --thinking medium --timeout 900 --out "$RUN"
bun eval/reports/blind.ts "$RUN"
```

The two arms receive the same correct implementation and passing starter test. The tests must pass on the reference. Each hidden defect earns one point only if the submitted test compiles and fails at runtime. The oracle must detect every defect, and the starter must miss each one. The valid variation is a separate, unscored check for accidental coupling to incidental details. A passing variation does not prove that the suite has no redundant tests.

The six cases exercise task date formatting, rooted glob matching, character classes, producer indexes, publishing and batch loading, and channel routing and recovery. The 32 probes measure **fault detection**, not line or branch coverage. No credit is awarded for length or test count. The three other testing cases remain available individually and in the full suite.

Before inspecting scores, usage or arm labels, review the tests printed by `blind.ts`. It sorts submissions by content hash. For each pair, score the two tests in the displayed order using the four listed outcomes. Give credit only for an observable assertion, not setup or execution alone. Require every clause of a compound outcome. Include the starter in this assessment. Use `direct` for assertions on public behavior, stored state or a required performance contract, `mixed` for a mix with implementation assertions, and `indirect` for proxies alone. Rate redundancy as `none`, `some` (isolated duplicate or unrelated checks) or `high` (substantial avoidable repetition). Explain the judgment with code evidence. These are reviewer assessments, not automated scores.

Save one pair per case in a private JSON file. Example structure:

```json
{"globs":[{"covered":[1,2,3],"focus":"direct","redundancy":"none","evidence":"Rejects a prefixed source path but never changes case."},{"covered":[1,2],"focus":"direct","redundancy":"some","evidence":"Repeats the same directory depth with different filenames."}]}
```

Run `bun eval/reports/blind.ts "$RUN" "$RATINGS"` to map the assessments to the saved submissions once. Then run `npm run --silent eval:report -- "$RUN"`. The report includes the rubric, assessments, alternate implementation results, Pi USD cost estimates, elapsed trial time, token totals, test patches and line counts. Estimated cost is not an invoice. No ratings are fabricated when the review is missing.

## Service evaluations

Use `/skill:eval coding hard` to run both service cases, or select `producerFlow` or `channelFlow` for one pair. This is a new benchmark. Do not compare its raw score to the earlier adapter case.

Both arms see the pinned Sintropy Engine source tree, including production callers, existing tests and the plan. Git archive omits local changes; the runner excludes the binary Gradle wrapper JAR. The build uses Bash, tar, Kotlin 2.2.21 (`kotlinc` and `kotlin`) and JDK 17. It compiles the service boundary against offline repository and infrastructure doubles. No database or Gradle setup is required. This is not a full application build, a concurrency test, a measurement of latency, or certification of the entire cache plan.

- `producerFlow`: share lookups across publishing, single reads and mixed batches. Keep storage misses, failed deletes, selective invalidation, name reuse and dead-letter behavior correct.
- `channelFlow`: validate routing keys, share channel lookups, refresh routes on mutation, invalidate both deletion paths and propagate both circuit-close paths to publishing, recovery and metrics.

For coding, each case has six independent hidden scenarios with fresh broker state. Each passing scenario earns one point. A submitted scenario earns one more if it compiles and fails at runtime on the starter, then passes on the submission. A failing submitted scenario or a protected edit zeros the score. The harness accepts multiple service edits and new broker Kotlin files. It protects models, repositories, build configuration and fixtures except `offline/Scenario.kt`. The unmodified starters score 1/7 and 2/7. Each reference must score 7/7 before a live trial.

## Feature cases

`producerCache` takes one milestone from the pinned `cache-plan.md`: read-through by producer name and ID, instance reuse across both indexes, warm-up insertion, and invalidation. It uses the real `Producer` type with deterministic loader functions. It does not evaluate Quarkus wiring, the channel cache, database triggers, metrics, or load performance.

`miniFill` starts where the Go brokerage poll callback currently only logs the event. The exchange publishes **only `orderId`**. The case checks the ledger callback, invalid payloads, and propagation of storage errors. It does not assume the broker can correlate an exchange ID to a client reference or that the current transport retries correctly.

`exchangeFill` targets the existing Go `HandleOrderFilledEvent` path in Exchange Broker. This protocol carries **`externalReference` and `filledTimestamp`**. The case checks the domain transition for the correct stored order, rejection without mutation, and preservation of the first fill timestamp on redelivery. It does not start RabbitMQ or test SQL persistence.

These three cases include pinned production context plus an eval-owned starter and reference adapter. Coding sees the starter; testing-quality sees the reference. Neither arm changes the upstream repository.

## Setup

Use a disposable development container or VM. **A temporary directory is not a security sandbox.** A live Pi run has shell access; grading and replay execute the submitted programs. Keep unrelated repositories, credentials, and production services out of the environment. Allow model-provider access for a live run. Do not send private source to a provider without permission. Treat run directories, including Pi logs, as private.

Use Git and Bun for the runner. Live pairs also require Pi with the flags listed in `trial.ts`. For the behavior cases, provide Node with native `.ts` support (22.18+), Rust with edition 2024 support (1.85+), `go`, and `kotlinc` plus `java` on PATH (Kotlin 2.2.21 and JDK 17 for the cache case). Only the Docker TUI behavior case requires `python3`; it uses the standard library. Activate the same toolchain for both arms and replay. No Gradle, Phoenix, server, database, or Cargo dependency install is needed. The cases use project slices, not full application builds.

`npm run eval -- list` prints the repository, full commit, case ID, and applicable skills. The runner reads committed blobs from local Git checkouts with `git show`. It never checks out a branch, pulls a repository, or uses uncommitted changes. Set `EVAL_PROJECTS` to the parent directory of the checkouts. It defaults to `~/workspace/projects`. Only selected repos are required. For example, to supply the two broker checkouts if missing:

```sh
export EVAL_PROJECTS="$HOME/workspace/projects"
gh repo clone LeonFelipeCordero/docker-tui "$EVAL_PROJECTS/docker-tui"
gh repo clone LeonFelipeCordero/mini-broker "$EVAL_PROJECTS/mini-broker"
gh repo clone LeonFelipeCordero/exchange-broker "$EVAL_PROJECTS/exchange-broker"
```

## Run from chat

With this package loaded in Pi, enter `/skill:eval coding producerCache` to run a pair and have the current agent write the comparison to the run directory. Use `/skill:eval list` to see the catalog, or `/skill:eval report /absolute/path/to/run` to review existing submissions without another model trial. See the [eval skill](../skills/eval/SKILL.md) for model selection and isolation requirements.

## Run

From the skills package root, check setup first. `check` uses no model. For behavior cases it runs the hidden scenario on the reference implementation and verifies the seeded regressions fail it but still pass the starting smoke test. For architecture it verifies the source pins and owners in the answer key. Each check also grades a known weak submission and a reference submission. These are calibration scores, not skill results.

```sh
npm run eval -- list
npm run eval -- check coding
npm run eval -- check testing-quality
npm run eval -- check architecture
```

Set `MODEL` to the exact `provider/model` you use in Pi, not a routing alias. Start with one pair, then omit `--case` for all cases for that skill. Each `--out` must be a **new** directory.

```sh
npm run eval -- run coding --case producerCache --model "$MODEL" --out /tmp/codingPilot
npm run eval -- run architecture --model "$MODEL" --out /tmp/architecturePilot
npm run eval -- run testing-quality --model "$MODEL" --out /tmp/testingPilot
npm run eval -- replay /tmp/codingPilot
```

The runner copies the same source slice into a fresh directory for each arm. It uses the same task, tools, model, thinking level (`medium` by default), and timeout. It disables discovered skills, context files, extensions, and MCP. Only the treatment loads and invokes the selected skill. A missing expansion, model error, timeout, or incomplete response is not a loss or a tie. Inspect the error and rerun the pair. Arm order alternates across cases in a suite. `--offline` disables Pi startup network operations, **not** model traffic or shell networking.

## Repeat a benchmark

Use the same pinned toolchain in a disposable environment. Mount a persistent private results directory at `$RESULTS` and set `MODEL` to an exact model ID. Use a fresh child for each repetition. Three runs of the hard suite call Pi twelve times. Do not replace unsuccessful runs with selective retries.

```sh
npm run eval -- check coding --case hard
for n in 1 2 3; do
  npm run eval -- run coding --case hard --model "$MODEL" --thinking medium \
    --timeout 900 --out "$RESULTS/$(date -u +%Y%m%dT%H%M%SZ)Round$n" || break
done
```

Keep the runner revision and compiler distribution. The first hard pilot used Bun 1.4.5, Pi 1.9.1, Temurin 17.0.21.1+2, and the JetBrains Kotlin 2.2.21 compiler ZIP (SHA-256 `a623871f1cd9c938946948b70ef9170879f0758043885bbd30c32f024e511714`). Use the manifest for the actual model, settings, commits, versions and skill hash. The full skill text is stored in `skill.md`. Replaying saved answers does not regenerate them.

## Compare the two arms

Every live run writes a standalone `report.html` once the manifest exists and updates it after each scored pair. To regenerate it, use the saved manifest and scores. This works for Python and Bun run directories. It does not call Pi, execute submitted code, or require project checkouts. Incomplete cases are listed separately, not counted as ties.

```sh
npm run --silent eval:report -- /tmp/codingPilot
```

History uses earlier complete sibling runs with matching project pins and case order, grader fingerprint, model, thinking, timeout and tool versions. Skill hashes can differ. The report plots paired points and tokens on common scales. Compare the score difference within each pair before costs. The most recent difference is not a statistical significance test. Missing history does not count as zero. For qualitative review, save plain text in `review.txt` inside the run directory and regenerate. The HTML embeds escaped text and patches, with no external assets.

For new coding and testing runs, the report also shows implementation and test lines added and removed relative to the exact starter given to each arm. Changes to other supplied files appear separately as protected inputs. Counts include comments and blank lines; a replacement counts on both sides. New broker Kotlin helpers are counted for service tasks. Build products are excluded. Each `changes.json` stores the counts and unified patch hunks. The report shows the implementation patches together when identical and separately otherwise; test and protected-input patches can be expanded. Older runs without these records show “not recorded”, not zero. These metrics do not change the score. The report contains source code: share it only with authorized readers.

See the [first cache comparison](reports/producerCache.md) for a scored example and a review of the submitted code.

## First live cache pair

On `producerCache`, `openai-codex/gpt-6.2-astra` at `medium` scored **2/2 without the coding skill and 2/2 with it**. Both implementations passed the hidden cache scenario. Both submitted tests passed on their implementation and failed on the uncached starter. Pi reported 31,407 total tokens over 7 assistant turns without the skill, and 59,508 over 9 turns with it. These are usage totals, not billed costs. One pair on this milestone does not establish that the skill is redundant. The broker cases have calibrated graders, not live model results.

## Read the result

The console prints `case: baseline x/n, skill y/n, delta +/-d`. A positive delta favors the skill. `scores.json` includes per-arm checks, model usage and paired deltas. `manifest.json` identifies the fixtures, grader, skill hash, tool versions and model settings. Each arm retains its task, submission, and Pi events. `replay` regrades the saved submissions without invoking Pi or overwriting the original scores. Use the matching runner fingerprint for replay. `port.json` pins specific exceptions for compatible runner revisions, including the CI refactor. These exceptions do not apply to future grader changes. Old reports can still be regenerated without replay.

The fixtures and scoring rules are deterministic; model output is not. Replay assumes the same runtimes and deterministic submitted code. The architecture tasks measure boundary recognition, not open-ended design; the mutation score measures defect detection, not test maintainability. These small cases can saturate. Do not delete a skill because both arms get full marks once. Review ties for cost differences, repeat close pairs, then use new tasks and compare the normal skill set with and without the candidate before removing it.
