---
name: architecture
description: Use this skill to analyse the architecture of a codebase for a review, proposal, or implementation.
---

# Architecture fit

Given a change in the local repository, a PR, or just an idea, this skill is a playbook for aligning everything with the project's architecture. But sometimes that's not clear or the architecture is driven by an opinionated framework.

## Architecture finding

**Straightforward architecture**: Some projects will have a clear architecture, be it layered architecture, onion architecture, clean architecture, or hexagonal architecture. Identify the one the project follows.

**Opinionated framework**: Frameworks like Phoenix, Django, and Ruby on Rails are opinionated about how things are supposed to be architected. In such cases, where the underlying technology dictates the architecture, follow the standards you find in the code or know to apply to the running version.

**Unclear architecture**: There will be cases where the architecture is not clear. In these cases, default to a layered architecture oriented by features and following the classic `entry-point->Service->Repository` pattern.

## No-gos

Independently of the architecture, there are things that are not acceptable:

* Direct data access from entry points.
* Unclear ownership.
* Bidirectional calls.

## Analysis

With the architecture you found, do a deep analysis of the code or proposal under analysis and rate how well it fits in the current architecture. Extract all places where it diverges from the common patterns in the project and list them. Give all findings in the answer.
