# Matato Skills

A [Pi](https://github.com/earendil-works/pi) package for coding, code review, testing, and code investigation. The package includes 18 skills and one extension. It does not include a standalone worker or the Matato web server.

## Install

With Pi installed:

```bash
pi install git:github.com/matato-labs/matato-skills
```

For local development, install Node.js, npm, Bun, and Pi, then run:

```bash
git clone https://github.com/matato-labs/matato-skills.git
cd matato-skills
npm ci
pi install "$PWD"
```

Restart Pi or run `/reload` after installation. Configure Pi provider credentials and select a working model before using subagents.

## Skills

Use `/skill:<name>` to invoke a skill. Skills marked **Explicit** have `disable-model-invocation: true` and require explicit invocation. Read each linked skill for its full requirements and workflow.

| Skill | Invocation | What it does |
| --- | --- | --- |
| [acceptance-criteria-validation](skills/acceptance-criteria-validation/SKILL.md) | Explicit | Checks a change against acceptance criteria and fixes unmet requirements. |
| [bdd-view](skills/bdd-view/SKILL.md) | Automatic or explicit | Compares Cucumber scenarios with production code. Uses Bun to render an offline HTML report with interactive state trees, coverage gaps, and a glossary of domain terms. |
| [browser-testing](skills/browser-testing/SKILL.md) | Automatic or explicit | Runs a focused smoke test in Brave and collects screenshots, snapshots, console errors, and network evidence. |
| [change-validation](skills/change-validation/SKILL.md) | Explicit | Coordinates acceptance checks, independent review, and manual mutation testing in a worktree. Combines the specialists’ findings into one report. |
| [deep-dive](skills/deep-dive/SKILL.md) | Explicit | Uses subagents to answer a specific question about code behavior or test coverage with evidence. |
| [eval](skills/eval/SKILL.md) | Explicit | Compares baseline and skill submissions in a paired evaluation, or generates an HTML report from a saved run. |
| [explain](skills/explain/SKILL.md) | Explicit | Explains how code fits together with a diagram, short notes, and source references. |
| [explain-extensive](skills/explain-extensive/SKILL.md) | Explicit | Explains a PR, change, or existing code in detail, including domain behavior, components, and workflows. |
| [gathering](skills/gathering/SKILL.md) | Explicit | Clarifies a feature idea one question at a time and saves the implementation plan in `docs/adrs`. |
| [general-change-review](skills/general-change-validation/SKILL.md) | Explicit | Reviews and fixes issues in a change, including weak types, missing tests, and lint failures. |
| [interactive-pr-comment-resolver](skills/interactive-pr-comment-resolver/SKILL.md) | Explicit | Discusses PR comments one at a time and waits for approval before applying feedback. |
| [mutation-testing-validation](skills/mutation-testing-validation/SKILL.md) | Explicit | Introduces temporary defects one at a time, checks whether tests catch them, and strengthens weak tests. |
| [quality-checks-validation](skills/quality-check-validation/SKILL.md) | Explicit | Checks for circular dependencies, complexity, and concentrated responsibilities. Fixes findings. |
| [review](skills/review/SKILL.md) | Explicit | Reviews a patch, branch, commit, or PR for defects, regressions, missing tests, and unnecessary complexity without editing files. |
| [simplify](skills/simplify/SKILL.md) | Explicit | Simplifies a change, removes dead code, and replaces shortcuts with complete implementations. |
| [verify-undeterministic](skills/verify-undeterministic/SKILL.md) | Explicit | Uses subagents to test happy paths and realistic edge cases, then assigns fixes for the issues found. |
| [web-search](skills/web-search/SKILL.md) | Automatic or explicit | Searches the Brave Search API and fetches page content with Bun. Search requires `BRAVE_API_TOKEN`. |
| [why](skills/why/SKILL.md) | Explicit | Investigates why code behaves as it does using implementation evidence and repository history. |

Use the declared skill name, not the directory name. Two names differ: `/skill:general-change-review` and `/skill:quality-checks-validation`. Some validation instructions refer to `change-gate`, which is not bundled.

Browser testing requires Bun, global `playwright-cli`, and `/usr/bin/brave`. The package does not install these tools. The `web-search` skill can recommend `deep-research`, which is not bundled.

## Subagents

The [subagents extension](extensions/subagents/index.ts) registers the `subagent` tool. It runs one fresh-context Pi task or a batch of up to 16 concurrent tasks.

Use `prompt` for one task or `tasks` for a concurrent batch. Each task accepts an optional `cwd`; relative paths resolve from the caller's directory. Start a prompt with `/skill:<name>` to delegate to a skill.

```json
{
  "tasks": [
    { "prompt": "Inspect the API tests. Do not edit files." },
    { "prompt": "Inspect the database tests. Do not edit files." }
  ]
}
```

Subagents do not receive the parent conversation, save Pi sessions, or create worktrees. They share the caller's checkout unless given another directory. Isolate concurrent editing tasks yourself. Nested subagents are disabled through `PI_SUBAGENT_DEPTH`; skills that need their own subagents cannot use this tool for nested delegation.

## Development

Install Git, Node.js, npm, Bun, and Pi. The [CI workflow](.github/workflows/ci.yml) uses Node.js 22. Read the [agent guide](AGENTS.md) before editing.

### Set up a local copy

```sh
git clone https://github.com/matato-labs/matato-skills.git
cd matato-skills
npm ci
pi install "$PWD"
```

Restart Pi or run `/reload`. Keep this checkout available while Pi uses it. Test the changed skill in a disposable target repository.

### Find the implementation

The [package manifest](package.json) defines discovery roots and scripts. Put active instructions in `skills/<name>/SKILL.md`. Set `name` and `description` in frontmatter. Set `disable-model-invocation: true` for explicit use only. Check callers when a name changes. Keep experimental skills in [incubation](incubation/) until ready for discovery.

For executable changes, start with the [BDD renderer](skills/bdd-view/scripts/), [browser scripts](skills/browser-testing/scripts/), [search scripts](skills/web-search/scripts/), or [subagent extension](extensions/subagents/). Add adjacent `*.test.ts` cases. Mock command runners and external services. Do not use personal credentials or live repositories in tests.

### Verify the change

```sh
bun test extensions/subagents/index.test.ts
npm test
npm run lint
npm run check
```

The first command targets the extension. Substitute the affected test file for other changes. The remaining commands run the full Bun suite, ESLint, and TypeScript without emitting files. Expect zero exit codes. CI also runs Matis and requires no findings. Report any skipped or failed checks.

Use [paired evaluation](docs/evaluation.md) only for an approved comparison. It is not part of the unit test command.

| Path | Purpose |
| --- | --- |
| `skills/<name>/SKILL.md` | Skill frontmatter and workflow instructions. |
| `skills/bdd-view/scripts/` | Offline state tree and glossary renderer, HTML template, and tests. |
| `skills/browser-testing/scripts/` | Browser runner, scenario handling, CLI parsing, and tests. |
| `skills/web-search/scripts/` | Brave search, page fetching, CLI parsing, and tests. |
| `extensions/subagents/` | Fresh-context Pi task tool and tests. |

Follow [AGENTS.md](AGENTS.md). Add tests for behavior changes, and keep the skill and extension inventory current.
