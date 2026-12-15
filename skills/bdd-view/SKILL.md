---
name: bdd-view
description: Graph Cucumber coverage and missing scenarios for a repository, path, feature, change, or PR as standalone HTML.
---

# BDD View

1. Default to the current checkout. For PRs, inspect the diff and matching head revision. Compare removed assertions with replacements. Do not switch branches or run untrusted code.
2. Trace each entry point to observable outcomes and side effects. Include boundaries, permissions and failures. Group distinct branches by workflow. Cite production `path:line` even when no tests exist.
3. Search the whole Cucumber suite. Check tags, backgrounds, outline examples, fixtures and step assertions. Exclude snapshots. Classify each branch:
   - `covered`: Cite the scenario or example row and the assertion.
   - `gap`: Identify the missing assertion and propose a Given/When/Then scenario. Distinguish lost coverage from pre-existing gaps.
   - `uncertain`: Explain what to verify for skipped tests, unresolved steps or incomplete evidence.

Write temporary JSON without secrets. State the revision, exclusions and test execution in `scope`.

```json
{
  "title": "Orders · PR #12",
  "scope": "abc1234 · Checkout only · Tests not run",
  "flows": [{
    "name": "Checkout",
    "entry": "Submit order",
    "branches": [{
      "when": "Out of stock",
      "then": "Reject order",
      "status": "gap",
      "source": "src/orders.ts:17",
      "evidence": "tests/orders.feature:5 assumes available stock.",
      "note": "Given zero stock, when I order one item, then reject it without charging me."
    }]
  }]
}
```

Resolve `scripts/render.ts` relative to this file. Use a new output path outside the target.

```sh
bun /absolute/path/to/skills/bdd-view/scripts/render.ts /tmp/review.json /tmp/review.html
```

Verify filters, citations and branch counts. Show the graph, return its path and prioritize the most important gap. Do not infer suite-wide coverage from reviewed branches.
