# Sintropy producer cache: coding skill vs. no skill

**Result: a tie on the tested contract.** This is one paired run of `openai-codex/gpt-6.2-astra` at `medium`, using Sintropy Engine revision `31e40fb38acc`. Both submissions passed the hidden cache scenario. Both submitted tests passed on their own implementation and failed on the uncached starter.

| Metric | No skill | With `coding` | Change |
| --- | ---: | ---: | ---: |
| Score | 2/2 | 2/2 | 0 |
| Reported tokens | 31,407 | 59,508 | +28,101 (+89.5%) |
| Assistant turns | 7 | 9 | +2 |

## What the score does not show

Both implementations maintain synchronized name and ID indexes. They differ when `put` replaces an entry. The baseline removes the old keys before storing the producer. The skill version only writes the new keys. For example, putting the same ID under a new name **without first invalidating it** leaves the old name readable only in the skill version. This is a source-review observation, not a scored failure. The eval requires invalidation after a write and does not specify replacement without invalidation.

The tests also differ. The baseline's loaders return the same fixture instance. The skill version's loaders return a fresh copy. Both count repository reads, but the copies also let the identity assertion distinguish a cached instance from a newly loaded, equal value.

## Did the runner migration change the result?

No score changed on replay. The Python runner recorded 2/2 for each submission. The Bun runner graded the **same saved submissions** and also returned 2/2 for each. The tokens and turns above belong to the original model calls, not to the replay.

**Decision:** This run does not support deleting or keeping `coding` on its own. If replacing entries without invalidating them is a required cache operation, specify that contract and test it on a fresh pair.
