---
name: explain
description: Explain the architecture, structure, or logic of a project, package, module, file, class, or function with a diagram and short notes. Use when the user wants a mental model of how code fits together or behaves, not a review or an exhaustive walkthrough.
disable-model-invocation: true
---

# Explain

Use this skill as a companion to `deep-dive` and `why` to find the answer to the user's query and use the result to provide the information as follows.
Choose one relationship the reader needs to understand: who owns what, how data changes, how a rule makes a decision, or how events affect state over time.
Show feedback, queues, delays, and external dependencies only when they explain something at this scope. 
Pin the trigger and outcome before drawing. Trace back from the requested result as well as forward from the trigger.
This can reveal a second route or a consumer that gets its data elsewhere. For a structural question, check what still works without an optional component; do not invent a runtime order.
For a logic question, trace one concrete input and one relevant contrast. Follow the actual conditions and updates to see if the result is reachable, not just named in code.
If another route bypasses the key rule, distinguish the two paths.

For a flow, trace what crosses each boundary, what gets stored, and when the user sees the result. Follow asynchronous work to completion or mark where the evidence ends.
Check rejection, failure, retry, and recovery paths. Show only those that change the answer. Distinguish a scheduled retry from a completed state change.
If one operation can succeed while the next fails, show the partial result.

## Answer diagram-first

1. Start with one sentence that names the target and gives the mental model. Prefer a concrete relationship to an analogy or a name for an architecture pattern.
2. Give one fenced Mermaid diagram. Use `flowchart TD` by default for a narrow screen, or `sequenceDiagram` when timing matters. Aim for no more than eight nodes or four participants. Use plain-language names and short arrow labels that say what moves or what happens. Put the key distinction in the diagram itself: for example, copy versus update, inside versus after a transaction, or queued versus complete. Mark a boundary with a label or group only where it separates responsibilities or states. Do not box the entire diagram. Keep one main column with short branches, and move less important detail into notes. Number phases only when order matters. Use a second diagram only if it answers a distinct part of the question. When two diagrams share phases, use the same phase numbers in both and cite the evidence once per phase. If the reader needs plain text, use a small text diagram instead.
3. Under the diagram, give two or three notes of one or two short sentences each. Explain what changes, what determines the result, or where to start reading. Do not repeat the arrows. Cite a few verified `path:line` pointers; put long paths on a compact source line rather than in the middle of prose. State a meaningful gap in one line. Stop when the reader can use the model.

Read the diagram on its own. Can the reader see the main answer without using the notes to correct an arrow? Check both sides of the key handoff: who triggers it, who acts next, and what crosses the boundary. Do not confuse a notification with completion, a library with a separate process, or send order with arrival order.

For each key rule or handoff, cite the lines that implement or enforce it, not just a nearby caller. Open the cited lines once more to verify them. Identify behavior owned by a framework or external service; if you cannot verify that behavior, label the assumption or stop at the boundary. If a local Mermaid renderer is available, check the layout at chat width. Otherwise use a local parser or inspect the syntax. Do not claim validation you did not run.
