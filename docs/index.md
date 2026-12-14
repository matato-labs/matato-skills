# Matato Skills documentation

Matato Skills gives Pi reusable instructions and a subagent tool for investigating, reviewing, and testing software.

## Choose a task

- [Install the package and try a read-only review](getting-started.md)
- [Choose a skill and check what it can change](skills.md)
- [Delegate independent tasks and collect results](subagents.md)
- [Run a browser check or search the web](helpers.md)
- [Compare a skill with a baseline or regenerate a report](evaluation.md)
- [Develop and test a change](development.md)
- [Diagnose missing skills, failed commands, or missing results](troubleshooting.md)

## Key terms

A **skill** is a `SKILL.md` file with instructions for Pi. Its **frontmatter** is the opening block that sets its name and invocation rules. An **extension** adds executable behavior to Pi. A **subagent** is a child Pi process with a fresh conversation, not a separate checkout.

The **package checkout** holds these instructions and tools. The **target repository** is the project you ask Pi to inspect or change. Keep their paths distinct.
