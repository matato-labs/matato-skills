# Choose a skill

Enter `/skill:<name>` followed by the target, expected outcome, and limits. Use the `name` in the linked frontmatter. Only [browser-testing](../skills/browser-testing/SKILL.md) and [web-search](../skills/web-search/SKILL.md) allow automatic invocation in this package. The other skills set `disable-model-invocation: true`.

## Investigate a change

| Task | Skill |
| --- | --- |
| Trace a precise question through the code | [deep-dive](../skills/deep-dive/SKILL.md) |
| Investigate the reason for a decision | [why](../skills/why/SKILL.md) |
| Explain a topic with evidence | [explain](../skills/explain/SKILL.md) |
| Walk through a PR or implementation in detail | [explain-extensive](../skills/explain-extensive/SKILL.md) |
| Report defects in a patch without editing it | [review](../skills/review/SKILL.md) |

```text
/skill:deep-dive How does the browser runner handle a missing target? Cite files and tests.
```

Run skills that delegate from the parent session. See [subagent limits](subagents.md).

## Authorize changes separately

[Gathering](../skills/gathering/SKILL.md) asks one question at a time and calls for a plan in `/docs/adrs`. Confirm the destination before writing. [Simplify](../skills/simplify/SKILL.md) applies edits to the selected patch. The [interactive PR comment resolver](../skills/interactive-pr-comment-resolver/SKILL.md) asks for approval before applying feedback. Provide the PR and confirm repository access first.

[verify-undeterministic](../skills/verify-undeterministic/SKILL.md) tests normal and edge cases, then delegates fixes. Supply an approved test environment and synthetic data. Report which paths ran. Do not treat the results as proof that all inputs work.

## Validate a change

Get approval for edits before you start. Each specialist must fix all findings.

Give [change-validation](../skills/change-validation/SKILL.md) the repository or PR, base revision, and acceptance criteria. Set `WORKSPACE` to the directory containing the checkout. Use an isolated worktree. The controller coordinates these specialists in order and reports their evidence without editing the code itself:

1. [acceptance-criteria-validation](../skills/acceptance-criteria-validation/SKILL.md) checks the stated requirements.
2. [general-change-review](../skills/general-change-validation/SKILL.md) checks the change independently. The controller refers to the directory `general-change-validation`. Use the declared name for explicit invocation.
3. [mutation-testing-validation](../skills/mutation-testing-validation/SKILL.md) changes one behavior at a time to see whether tests detect it. Verify that each temporary edit is gone before continuing.

Inspect the specialists' final diff. Run [quality-checks-validation](../skills/quality-check-validation/SKILL.md) separately for dependency and complexity checks. It is not in the controller's ordered list.

For focused browser and search tasks, see [helpers](helpers.md). For paired comparisons, see [eval](evaluation.md).
