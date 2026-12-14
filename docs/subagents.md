# Delegate independent tasks

Use the [subagent extension](../extensions/subagents/index.ts) only when T3 Code orchestration is unavailable. Select an active model first. The child uses the parent's provider, model, and thinking level. It does not receive the conversation.

## Supply a complete task

These are `subagent` tool inputs, not shell commands. Include the target, constraints, and expected evidence. Start with `/skill:<name>` to request a skill.

```json
{"prompt":"/skill:review Review the staged patch. Report findings only. Do not edit files."}
```

For independent work, send `tasks` instead of `prompt`. A batch starts 1 to 16 tasks concurrently. For example, from the package root:

```json
{
  "tasks": [
    {"cwd":"skills/browser-testing","prompt":"List supported actions from SKILL.md. Do not edit files."},
    {"cwd":"skills/web-search","prompt":"Identify cache settings from SKILL.md. Do not edit files."}
  ]
}
```

Relative `cwd` paths resolve from the caller's directory. Omitting `cwd` shares that directory. A different subdirectory does not isolate edits. Prepare separate worktrees before concurrent writes. Never put secrets in prompts. The extension disables nested delegation with `PI_SUBAGENT_DEPTH`.

## Collect results

The first response confirms launch, not completion. Continue independent work. Do not poll or relaunch pending tasks. In chat, results enter context without starting a turn. Send a follow-up to request the summary when results arrive. In print and JSON modes, Pi waits for pending jobs before it finishes.

Keep the session open. Shutdown cancels pending work and removes temporary output directories. Save any required evidence in an approved location before exit.
