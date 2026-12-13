---
name: verify-undeterministic
description: Use $verify-undeterministic to find edge cases that could break a codebase and to verify that happy paths work fine.
disable-model-invocation: true
---

# Verify Undeterministic

Your task is to perform QA for the change the user is providing to you. You need to do a formal verification of the change by trying to perform two different verification processes via sub-agents:

1) Test the happy path and provide evidence of no regression.
2) Find any scenario that could break the current status quo.

Different applications have different testing strategies. Some can run locally and have a UI and an API. Others have only a UI or only an API. Some are CLIs or asynchronous services. Regardless of the system, find a way to test it that makes sense for its setup.
Sometimes you don't need to test a change but a real system running in an environment. You will need to use the tools or skills the user asks you to use to generate synthetic data to test the real system.
Regardless of the application, you need to follow this hierarchy when trying to test it:

1) If the user provides an environment to run it in, use it for the verification.
2) If you run the application locally (start the web app, start the API, use the CLI, etc.), do it for the verification.

### How

Launch as many sub-agents as you need to find all testing paths and start testing different variations of the input to the system in isolation to uncover edge cases that could cause real issues once the system runs in production.

You must cover all possible cases with your subagents to be 100% sure the system will not break once exposed to real users.

It's important that the cases are realistic and not completely crazy scenarios that will never happen.

## Fixing the findings

Once the verification is done and all sub-agents have given you the findings, it's your turn to fix them. Launch other sub-agents to address every issue found.

## Output

Don't commit, push, or create a branch or PR unless the user tells you to do so.
