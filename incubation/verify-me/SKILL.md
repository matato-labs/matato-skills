---
name: verify-me
description: Use $verify-me every time you need to test a feature or change.
disable-model-invocation: true
---

# Verify me

Your task is to perform QA for the change the user is providing to you. You need to do a formal verification of the change by trying to test the happy path and provide evidence of no regression.

Different applications have different testing strategies. Some can run locally and have a UI and an API. Others have only a UI or only an API. Some are CLIs or asynchronous services. Regardless of the system, find a way to test it that makes sense for its setup.

Sometimes you don't need to test a change but a real system running in an environment. You will need to use the tools or skills the user asks you to use to generate synthetic data to test the real system.

Only test what is required to prove the feature or change works. Anything outside of that is not expected.

Run the testing via sub-agents to save context. All the sub-agents must return to you what they found.

## Fixing the findings

Once the verification is done and all sub-agents have given you the findings, it's your turn to fix them. Launch other sub-agents to address every issue found.

## Output

Once everything is done, provide all evidence to the user.
