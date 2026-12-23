---
name: simplify
description: Simplify a patch, branch, commit, or pull request.
disable-model-invocation: true
---

# Simplify

Review the complete work. Depending on the user's input, it can consist of staged or unstaged changes, commits, or PRs.

1) Identify the change target, find missed opportunities for simplification, and apply them.
2) Review code that it makes sense to share.
3) Remove dead code, identify shortcuts in the change, and implement them properly.
4) Remove leftovers from previous versions.
5) Remove unnecessary intermediate variables, transformations,
   wrappers and abstractions. Prefer existing language primitives
   and direct expressions when they remain readable.

6) Review your own simplifications. Remove any complexity you
   introduced and repeat until no further meaningful
   simplifications remain.
