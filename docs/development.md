# Develop and test a change

Install Git, Node.js, npm, Bun, and Pi. The [CI workflow](../.github/workflows/ci.yml) uses Node.js 22. Read the [agent guide](../AGENTS.md) before editing.

## Set up a local copy

```sh
git clone https://github.com/matato-labs/matato-skills.git
cd matato-skills
npm ci
pi install "$PWD"
```

Restart Pi or run `/reload`. Keep this checkout available while Pi uses it. Test the changed skill in a disposable target repository.

## Find the implementation

The [package manifest](../package.json) defines discovery roots and scripts. Put active instructions in `skills/<name>/SKILL.md`. Set `name` and `description` in frontmatter. Set `disable-model-invocation: true` for explicit use only. Check callers when a name changes. Keep experimental skills in [incubation](../incubation/) until ready for discovery.

For executable changes, start with the [browser scripts](../skills/browser-testing/scripts/), [search scripts](../skills/web-search/scripts/), or [subagent extension](../extensions/subagents/). Add adjacent `*.test.ts` cases. Mock command runners and external services. Do not use personal credentials or live repositories in tests.

## Verify the change

```sh
bun test extensions/subagents/index.test.ts
npm test
npm run lint
npm run check
```

The first command targets the extension. Substitute the affected test file for other changes. The remaining commands run the full Bun suite, ESLint, and TypeScript without emitting files. Expect zero exit codes. CI also runs Matis and requires no findings. Report any skipped or failed checks.

Use [paired evaluation](evaluation.md) only for an approved comparison. It is not part of the unit test command.
