---
name: break-me
description: Use $break-me every time you need to test a code base extensively for cases that are not covered.
disable-model-invocation: true
---

# Break me

Your task is to perform QA for the change the user is providing to you. You need to do a formal verification of the change by trying to find any scenario that could break the current status quo of the system with regard to the new change.

Different applications have different testing strategies. Some can run locally and have a UI and an API. Others have only a UI or only an API. Some are CLIs or asynchronous services. Regardless of the system, find a way to test it that makes sense for its setup.

Sometimes you don't need to test a change but a real system running in an environment. You will need to use the tools or skills the user asks you to use to generate synthetic data to test the real system.

### How

Launch as many sub-agents as you need to find all testing paths and start testing different variations of the input to the system in isolation to uncover edge cases that could cause real issues once the system runs in production.

You must cover all possible cases with your subagents to be 100% sure the system will not break once exposed to real users.

It's important that the cases are realistic and not completely crazy scenarios that will never happen.

## Fixing the findings

Once the verification is done and all sub-agents have given you the findings, it's your turn to fix them. Launch other sub-agents to address every issue found.

## Output

Don't commit, push, or create a branch or PR unless the user tells you to do so.
