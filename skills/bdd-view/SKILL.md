---
name: bdd-view
description: Review Cucumber coverage of system states, state combinations and transitions for a repository, path, change or PR. Render an offline HTML matrix.
---

# BDD View

1. Pin the checkout or PR head. Inspect source, schema, constraints and fixtures without switching branches or executing target code. For a change, compare old and new states and assertions.
2. Identify state owners, initial and terminal values, persisted flags, dependencies and invariants. Partition unbounded values at behavior boundaries. Include stale, partial and failed states.
3. Build a matrix per operation or invariant. Cross two dimensions or use current state × event. Fix other dimensions explicitly. Model higher-order interactions with additional slices. List omissions in `scope`. Never claim exhaustive system coverage from pairwise checks.
4. For every cell, trace reachability and the expected post-state, including unchanged data and forbidden side effects. Search the entire Cucumber suite, including backgrounds, tags, examples, fixtures and step code. Separate scenarios for each dimension do not prove their combination.

- `covered`: Cite a scenario or example and assertion proving the combined state and outcome.
- `gap`: Cite the closest test or search scope. Propose a Given/When/Then test in `note`.
- `uncertain`: Identify missing evidence, skipped steps or unresolved reachability.
- `unreachable`: Cite the enforcing constraint. A rejected request is reachable if it can be submitted.

Write temporary JSON without secrets. Each row needs one cell per column, in order. Keep production `path:line` in `source` and test citations in `evidence`. Keep `note` free of file references.

```json
{
  "title": "Orders",
  "scope": "abc1234 · Paid orders only · Tests not run",
  "models": [{
    "name": "Cancel order",
    "axis": "Shipment",
    "columns": ["Refund service down"],
    "rows": [{"state": "Not shipped", "cells": [{
      "status": "gap",
      "outcome": "Refund pending",
      "source": "src/cancel.ts:30",
      "evidence": "tests/orders.feature:8 assumes successful refunds.",
      "note": "Given a paid, unshipped order and a refund outage, when cancelled, then retain one pending refund."
    }]}]
  }]
}
```

Run `bun /absolute/path/to/skills/bdd-view/scripts/render.ts /tmp/states.json /tmp/states.html` with fresh paths. Check the matrix and citations. Show the HTML, share its path and prioritize the highest-risk gap.
