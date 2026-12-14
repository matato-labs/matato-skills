# Troubleshoot Matato Skills

## Pi cannot find a skill or command

Restart Pi or run `/reload`. Check the [manifest](../package.json) and the [active skill files](../skills/). Use the frontmatter name, not necessarily the folder name. For example, enter `/skill:quality-checks-validation` for `quality-check-validation`. If a skill does not start automatically, check `disable-model-invocation`.

Older inventories mention `/remote` and skills now under [incubation](../incubation/). This revision ships only the [subagent extension](../extensions/). Reloading cannot add missing code.

## A subagent starts but does not answer

Confirm that Pi has an active model and working provider access. Start delegation in the parent session, not a child. In chat, a launch acknowledgement is expected. Keep the session open and send a follow-up after the results arrive. See [result delivery](subagents.md) before retrying.

## The browser check fails

Check `command -v bun`, `command -v playwright-cli`, and `test -x /usr/bin/brave`. Report missing tools instead of changing the user's installation. If the application does not start within 60 seconds, inspect `app.log` and verify the host and port. If an assertion times out after 10 seconds, check the latest visible snapshot. Use a unique accessible label. See [browser evidence](helpers.md).

## Search fails or returns old results

Check that `BRAVE_API_TOKEN` is present without printing it. The API has no fallback. For stale snippets, wait five minutes or fetch the source URL directly. The [search instructions](../skills/web-search/SKILL.md) describe cache storage and limits.

## An evaluation cannot read a revision

Compare `npm run --silent eval -- list` with the repository names and commits under `EVAL_PROJECTS`. A shallow clone can lack the required commit. Obtain the pinned revision before you retry. Do not substitute the current branch. If you only need an existing report, [regenerate it from saved scores](evaluation.md).
