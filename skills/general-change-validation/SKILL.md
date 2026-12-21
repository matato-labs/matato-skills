---
name: general-change-validation
description: Perform an independent change review as an explicit specialist used by $change-gate.
disable-model-invocation: true
---

# General Change Validation

Review the code for the following categories. You MUST change the code for any category that doesn't pass the check. This means fixing tests, fixing linting errors, refactoring, adding missing tests, adding logging, etc. Do not stop until all categories are in a good state.

## Strong types

Review the use of strong types. Try to avoid weak types like `unknown`, `any`, or similar types in the programming language the code is in.

## Safeguards

Always prefer safeguards at the start of a function that discard the edge cases and return early instead of using complex if-else statements or nested logic.

## Logging and monitoring

Analyse whether the code logs at the right levels depending on the situation. If the project supports monitoring via metrics, traces, or any other tool, make sure the code follows the standards in the repository.
