---
name: bdd-view
description: Review Cucumber state coverage and ubiquitous language across production code and BDD scenarios. Render an offline HTML tree and glossary for a repository, path, change or PR.
---

# BDD View

1. Pin the checkout or PR head. Inspect source, schema, constraints and fixtures without switching branches or executing target code. For a change, compare old and new states and assertions.
2. Identify state owners, initial and terminal values, persisted flags, dependencies and invariants. Partition unbounded values at behavior boundaries. Include stale, partial and failed states.
3. Build one tree per operation or invariant. Follow decisions in execution order. Branch again wherever state, input, timing or dependency behavior changes the outcome. Include rejection, partial success, cancellation and recovery. Stop at observable outcomes. Bound loops and retries explicitly. Record assumptions, limits and omitted states in `scope`.
4. For each path, check reachability and the expected post-state, including unchanged data and forbidden side effects. Search the entire Cucumber suite, including backgrounds, tags, examples, fixtures and step code. Separate scenarios for each dimension do not prove their combination.

- `covered`: Cite a scenario or example and assertion proving the combined state and outcome.
- `gap`: Cite the closest test or search scope. Propose a Given/When/Then test in `note`.
- `uncertain`: Identify missing evidence, skipped steps or unresolved reachability.
- `unreachable`: Cite the enforcing constraint. A rejected request is reachable if it can be submitted.

## Ubiquitous language

For each model, extract domain entities, events, states, actions and business rules independently from production code and Gherkin. Include vocabulary from both sides. Preserve original terms. Merge repeated uses within the same context. Ignore implementation details and incidental wording.

Trace terms through step definitions, fixtures and assertions. Compare meaning, units and boundaries, not just spelling. A step binding alone does not put a term in the scenario. Classify each pair:

- `aligned`: Same term and meaning, allowing case and inflection.
- `alias`: Different words, equivalent meaning. Not a gap.
- `ambiguous` or `conflict`: Wording hides a distinction or contradicts behavior.
- `codeOnly` or `bddOnly`: No counterpart. Set the absent side to `null`.
- `uncertain`: Insufficient evidence to compare.

Explain the shared meaning or propose precise wording in `note`. Cite both sides or the unsuccessful search in `source` and `evidence`. Keep terminology gaps separate from missing assertions.

## Render

Write temporary JSON without secrets. Each scenario needs a unique `path` of short labels, from the first decision to the final condition. Reuse identical prefixes to share branches. Never end a path at an internal node. Give each leaf an `outcome` and a verdict. The renderer computes parent coverage from leaves and excludes unreachable outcomes from the denominator. Keep production `path:line` in `source` and test citations in `evidence`. Keep `note` free of file references.

```json
{
  "title": "Orders",
  "scope": "abc1234 · Paid orders only · Tests not run",
  "models": [{
    "name": "Cancel order",
    "scenarios": [{
      "path": ["Not shipped", "Refund service down", "Retry succeeds"],
      "outcome": "Refund settled once",
      "status": "covered",
      "source": "src/cancel.ts:35",
      "evidence": "tests/orders.feature:12 · tests/orders.steps.ts:41",
      "note": "Checks one refund after recovery."
    }, {
      "path": ["Not shipped", "Refund service down", "Retry fails"],
      "outcome": "Refund pending",
      "status": "gap",
      "source": "src/cancel.ts:30",
      "evidence": "tests/orders.feature:12 only retries successfully.",
      "note": "Given a pending refund, when the retry fails, then retain one pending refund."
    }],
    "terms": [{
      "production": "refundPending",
      "bdd": "awaiting refund",
      "status": "alias",
      "source": "src/cancel.ts:30",
      "evidence": "tests/orders.feature:12 · tests/orders.steps.ts:41",
      "note": "The order is cancelled but the refund has not settled."
    }]
  }]
}
```

Run `bun /absolute/path/to/skills/bdd-view/scripts/render.ts /tmp/states.json /tmp/states.html` with fresh paths. Verify both views and citations. Show the HTML, share its path and summarize the highest-risk state and language gaps.
