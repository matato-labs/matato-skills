# Understand skill evaluation

Give fresh author agents the skill and the learner questions. Ask them to answer each question separately from pinned local source and save the exact answer. Give separate reviewers the questions, answers, and revisions, but not the skill. Review the essential diagram arrows and citations against source. Use existing Mermaid tooling to parse and render the diagrams. These are usability trials, not application tests.

## Rubric

Score each dimension from 0 to 2: 0 means missing or wrong, 1 means useful with a specific shortfall, and 2 means it meets the criterion. A material misrepresentation of how the code works blocks a perfect score.

| Dimension | Full credit |
| --- | --- |
| Readiness | Answers the question at the requested level without a follow-up. |
| Explanation | Gives a model that lets the reader predict an outcome or locate the responsible part. |
| Readability | Uses short, scannable notes in the reader's terms. |
| Diagram | Has clear direction, steps, and boundaries where they matter. Fits the question and renders. |
| Grounding | Source locations support the claims. The answer does not guess about unverified behavior. |

## Coverage

The workspace has 20 distinct source repositories. `gh-proxy` is an alias for `matato-proxy`; `data` contains session data, not a source project. Trials use local source only. They do not start services or change project checkouts. Separate author and reviewer agents used `openai-codex/gpt-6.2-sol` with `xhigh` reasoning.

## Pilot

| Project | Revision | Score | Deduction |
| --- | --- | ---: | --- |
| Agent Habitat | `4237e48` | 8 | Startup trigger was implicit. The idle-state citation pointed to the wrong check. |
| Beer Game | `5d173fa` | 9 | The sequence implied that two players see updates in a guaranteed order. |
| Exchange Broker | `09f8cc6` | 9 | Long inline source paths hid the main point. |
| Quick Note | `9ff0b88` | 9 | The answer did not say that the destination lists saved promotions with its own query. |

All four pilot diagrams rendered with Mermaid 11.16.0 in Chromium. Two rendered more than 1,700 pixels wide at their native size. The next revision favors top-down diagrams and shorter labels, moves long citations out of prose, and checks both sides of each main handoff and the exact lines cited.

## Workspace sweep

The second revision was tried once in each repository, including the four pilot cases. All 20 diagrams rendered. The mean score was 8.4/10. Two cases received 10/10; six had a material gap in the reader's model.

| Project | Revision | Learner question or focus | Sweep / 10 | Retest / 10 |
| --- | --- | --- | ---: | ---: |
| agent-habitat | `4237e48` | Project architecture and where to start reading | 9 | 9 |
| beer-game-elixir | `5d173fa` | Order delay, supplier, and inventory transfer | 9 | 8 (blocker) |
| doc-gen | `6384f7c` | How the Python project and dashboard fit together | 9 (blocker) | 10 |
| dotfiles | `e47a2e5` | What chezmoi owns and how setup works | 8 | 10 |
| exchange-broker | `09f8cc6` | What `InstrumentHandler` owns and delegates | 10 | — |
| gender-reveal | `cfa896c` | How two families keep separate game progress | 9 | 10 |
| local-telemetry | `69d1400` | Where traces and metrics go and what reads them | 9 | 9 |
| matato | `4f2b75f` | UI, API, and agent execution | 8 | 10 |
| matato-pi | `59fa07b` | What `src/domain/automations` owns; save to schedule | 6 (blocker) | 9 |
| matato-pi-mobile | `99f0497` | How `App.tsx` chooses the screen at launch and connect | 10 | — |
| matato-proxy | `42e16f3` | Convex and Rust worker responsibilities for forwarding | 9 | 8 |
| matato-sdlc | `9d7ddce` | UI, server, Convex, and background work | 8 (blocker) | 8 (blocker) |
| matato-skills | `14fc75a` | What Pi loads versus what runs on demand | 9 | 9 |
| matato-testing | `9b639aa` | How the Rust crate turns a suite into saved results | 8 (blocker) | 8 |
| matis | `5d06239` | What `graph-visibility.ts` hides and what stays unchanged | 9 | 10 |
| mini-broker | `4b1e143` | Order placement and brokerage-to-exchange handoff | 6 (blocker) | 9 |
| personal-blog | `f59e354` | Markdown post to route and layout | 9 | 8 (blocker) |
| quick-note | `9ff0b88` | Select a note and save a separate promotion | 8 | 9 |
| sintropy-engine | `5ca5c51` | `CircuitBreakerService` and what gates delivery | 6 (blocker) | 6 (blocker) |
| VU | `2a1a7c9` | `scripts/import-dataset.ts` and repeated imports | 9 | 9 |

The blockers concerned wrong or incomplete predictions: a shared database does not guarantee that Doc Gen updates the exact record the dashboard reads; a saved disabled automation is not scheduled; SDLC can fetch from GitHub without the Convex relay; failed replay can leave cleanup with no target; Mini Broker's normal match arithmetic does not reach the pictured fill; and Sintropy's linked messages can bypass a publish check. Later revisions check a concrete contrast, verify that the result is reachable, and make the owning boundary visible in the diagram.

Fresh agents repeated the 18 cases that did not score 10. The retest column combines two closely related skill drafts: the first emphasized visible boundaries; the second strengthened the path and evidence checks. All 18 diagrams rendered. The same 18 cases scored 159/180 on the retests, up from 148/180 in the sweep. Five scored 10. Four had blockers; new mistakes appeared in some explanations. These are paired diagnostics, not a holdout or a guarantee.

## New questions

These questions reuse two repositories, but neither repeats the question scored in the sweep.

| Project | Question | Score / 10 |
| --- | --- | ---: |
| matato-pi-mobile | What does `serverUrl.ts` accept, and what URL does it return for a link to a page? | 9 |
| exchange-broker | How does `QuoteRepository` decide which instruments are active when the latest row is `DELETED`? | 10 |

Both diagrams rendered. The mobile explanation got the helper's return value right, but its final arrow did not say that the WebView opens only if the save succeeds.

## Targeted follow-ups

Late trials focused on diagrams that were wide or missed a boundary or path. The layout adjustment forbids a box around the whole diagram and favors one vertical column. A render probe on the same blog diagram reduced its native width from 1,919 to 507 pixels by removing that box. The two fresh layout answers rendered at 486 pixels (blog) and 684 pixels (dotfiles). Width is a layout signal, not a correctness score.

| Project | Score / 10 | Finding |
| --- | ---: | --- |
| beer-game-elixir | 8 (blocker) | The diagram implied that stock cannot change while this order waits, but other deliveries can change it. |
| dotfiles | 8 | The diagram blurred mise's role in launching chezmoi and in installing tools after apply. |
| personal-blog | 9 | The prose assigned inputs correctly, but the Markdown body and layout should flow from the post, not the URL. |
| matato-sdlc | 6 (blocker) | The direct GitHub read was present, but the model omitted how UI settings control the scheduler and webhook jobs. |
| sintropy-engine | 6 (blocker) | The publish lookup caveat was present, but the model omitted the separate stream delivery path. |
| VU | 8 | Repeat import was correct. The checksum edge and per-record insert order were imprecise. |

## Result

Across 50 scored answers and 20 repositories, eight answers earned 10/10. All 50 Mermaid diagrams parsed and rendered. The skill did not earn a consistent 10/10: it sometimes missed a rule or alternate route in wide questions. Full credit on one prompt does not establish full credit on the project or on the next run.

Pi 1.7.0 discovered the skill and expanded `/skill:understand` in an isolated CLI invocation. `npm run check`, `npm run lint`, and all 63 existing tests passed. No application behavior changed, and no new application tests were needed. The local answer and review artifacts are in `/tmp/matatoUnderstand.DQqbhG/` while that directory remains available.
