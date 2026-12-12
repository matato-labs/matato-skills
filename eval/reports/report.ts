import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, dirname, resolve, basename } from "node:path";
import { reviewSummary, reviewDetail } from "./testReview.ts";
import { qualityCases, type qualityGrade } from "../quality.ts";
import type { assess } from "../hard/workspace.ts";
import { style } from "./style.ts";
import type { grade } from "../grading.ts";
import type { Skill, Usage } from "../types.ts";
import { codingSection, esc, arms, readChanges } from "./codeComparison.ts";

type Score = ReturnType<typeof grade | typeof assess | typeof qualityGrade> & {
  usage: Usage;
  invalidEdits?: Array<string>;
};
type Pair = { baseline: Score; skill: Score };
type Manifest = {
  startedAt?: string;
  protocol: string;
  versions: Record<string, string>;
  skillSha256: string;
  timeout: number;
  skill: Skill;
  model: string;
  thinking: string;
  projects: Record<string, string>;
};
const number = new Intl.NumberFormat("en-US");
const signed = (n: number) => `${n > 0 ? "+" : ""}${number.format(n)}`;

function checkResults(score: Score): Map<string, string> {
  const checks = new Map<string, string>();
  const status = (pass: boolean) => (pass ? "Pass" : "Fail");
  const d = score.details;
  if ("checks" in d) {
    for (const [name, value] of Object.entries(d.checks))
      checks.set(name, status(value));
    checks.set("Submitted scenario passes (required)", status(d.fixed.pass));
  } else if ("contract" in d) {
    checks.set("Hidden contract", status(d.contract.pass));
    checks.set("Submitted tests pass on fix", status(d.submittedTest.pass));
    checks.set(
      "Submitted tests reject starter",
      status(
        !d.submittedTestBeforeFix.pass &&
          d.submittedTestBeforeFix.stage === "run",
      ),
    );
  } else if ("decisions" in d) {
    d.decisions.forEach((v, i) =>
      checks.set(`Proposal ${i + 1}: decision and owner`, status(v)),
    );
  } else {
    checks.set("Tests pass on reference", status(d.correctImplementation.pass));
    if ("alternative" in d)
      checks.set("Accepts valid variation", status(d.alternative.pass));
    d.mutants.forEach((trial, i) =>
      checks.set(
        "labels" in d ? "Detect: " + d.labels[i] : `Mutant ${i + 1} detected`,
        status(
          d.correctImplementation.pass && !trial.pass && trial.stage === "run",
        ),
      ),
    );
  }
  return checks;
}

const labels = ["baseline", "skill"] as const;
type Arm = (typeof labels)[number];
function load(dir: string) {
  const manifest = JSON.parse(
    readFileSync(join(dir, "manifest.json"), "utf8"),
  ) as Manifest;
  const path = join(dir, "scores.json");
  const scores: Record<string, Pair> = existsSync(path)
    ? JSON.parse(readFileSync(path, "utf8"))
    : {};
  const keys = Object.keys(manifest.projects);
  const done = keys.filter((k) => Object.hasOwn(scores, k));
  const total = (arm: Arm) =>
    done.reduce(
      (sum, k) => {
        const s = scores[k][arm];
        return {
          points: sum.points + s.score,
          max: sum.max + s.possible,
          tokens: sum.tokens + s.usage.tokens,
          turns: sum.turns + s.usage.turns,
          time: sum.time + (s.usage.elapsedMs ?? 0),
        };
      },
      { points: 0, max: 0, tokens: 0, turns: 0, time: 0 },
    );
  return {
    dir,
    manifest,
    scores,
    keys,
    done,
    baseline: total("baseline"),
    skill: total("skill"),
  };
}
type Run = ReturnType<typeof load>;
function signature(run: Run) {
  const m = run.manifest;
  return JSON.stringify([
    m.protocol,
    m.skill,
    m.model,
    m.thinking,
    m.timeout,
    m.projects,
    m.versions,
    run.done.map((k) => [
      run.scores[k].baseline.usage.provider,
      run.scores[k].baseline.usage.model,
    ]),
  ]);
}
function earlierMatch(path: string, run: Run, startedAt: string) {
  if (!existsSync(join(path, "manifest.json"))) return null;
  try {
    const prev = load(path);
    const previousStart = prev.manifest.startedAt;
    if (!previousStart || previousStart >= startedAt) return null;
    return signature(prev) === signature(run) ? prev : null;
  } catch {
    return null;
  }
}
function history(run: Run) {
  const parent = dirname(run.dir);
  const runs = [run];
  const startedAt = run.manifest.startedAt;
  if (!startedAt || run.done.length !== run.keys.length) return runs;
  for (const entry of readdirSync(parent, { withFileTypes: true })) {
    const path = join(parent, entry.name);
    if (path === run.dir || !entry.isDirectory()) continue;
    const prev = earlierMatch(path, run, startedAt);
    if (prev) runs.push(prev);
  }
  return runs.sort((a, b) =>
    (a.manifest.startedAt ?? "").localeCompare(b.manifest.startedAt ?? ""),
  );
}
function bar(a: number, b: number, max = Math.max(a, b)) {
  return labels
    .map((arm) => {
      const n = arm === "skill" ? b : a;
      return `<div class="bar"><i class="${arm}" style="width:${(100 * n) / (max || 1)}%"></i><b>${number.format(n)}</b></div>`;
    })
    .join("");
}
function evolution(list: Array<Run>) {
  if (list.length < 2) return "";
  const deltas = list.map((r) => r.skill.points - r.baseline.points);
  const scale = Math.max(1, ...deltas.map(Math.abs));
  const points = deltas.map((value, i) => [
    20 + (520 * i) / (list.length - 1),
    70 - (55 * value) / scale,
  ]);
  const dots = points
    .map(
      ([x, y], i) =>
        `<circle cx="${x}" cy="${y}" r="4"><title>Run ${i + 1}: ${signed(deltas[i])} points</title></circle>`,
    )
    .join("");
  return `<figure><figcaption>Score difference · oldest to newest</figcaption><svg viewBox="0 0 640 140" role="img" aria-label="With skill minus no skill: ${deltas.map(signed).join(", ")}"><g stroke="var(--rule)"><path d="M20 15 H540 M20 125 H540"/><path d="M20 70 H540" stroke="currentColor" stroke-dasharray="4 5"/></g><g fill="currentColor" font-size="15"><text x="550" y="20">+${scale}</text><text x="550" y="75">Tie</text><text x="550" y="130">−${scale}</text></g><polyline fill="none" stroke="var(--b)" stroke-width="2.5" points="${points.map((p) => p.join(",")).join(" ")}"/><g fill="var(--b)">${dots}</g></svg></figure>`;
}
function versions(list: Array<Run>) {
  const groups = new Map<string, Array<Run>>();
  for (const run of list) {
    const hash = run.manifest.skillSha256;
    const rows = groups.get(hash) ?? [];
    rows.push(run);
    groups.set(hash, rows);
  }
  if (groups.size < 2) return "";
  const byVersion = [...groups]
    .map(([hash, runs]) => {
      const mean = (values: Array<number>) =>
        values.reduce((n, value) => n + value, 0) / values.length;
      const delta = mean(runs.map((r) => r.skill.points - r.baseline.points));
      const tokens = mean(runs.map((r) => r.skill.tokens - r.baseline.tokens));
      return { hash, delta, tokens, n: runs.length };
    })
    .sort((a, b) => b.delta - a.delta);
  const rows = byVersion
    .map(
      (v) =>
        `<tr><td><code>${esc(v.hash.slice(0, 10))}</code></td><td>${v.n}</td><td>${signed(v.delta)}</td><td>${signed(Math.round(v.tokens))}</td></tr>`,
    )
    .join("");
  return `<h2>Skill revisions</h2><p>Ranked by mean score difference from each run’s baseline. A tie stays a tie regardless of cost. Small samples can vary.</p><table><thead><tr><th>Skill hash</th><th>Runs</th><th>Mean Δ pts</th><th>Mean Δ tokens</th></tr></thead><tbody>${rows}</tbody></table>`;
}
function trend(run: Run) {
  const list = history(run);
  const previous = list.at(-2);
  const delta = run.skill.points - run.baseline.points;
  const change = previous
    ? delta - (previous.skill.points - previous.baseline.points)
    : 0;
  const comparison = previous
    ? `The score difference changed by ${signed(change)} points since the previous run. ${previous.manifest.skillSha256 === run.manifest.skillSha256 ? "The skill text did not change." : "The skill text changed."}`
    : "No earlier matching run. Save the next run beside this one to compare.";
  const tokenMax = Math.max(
    ...list.flatMap((s) => [s.baseline.tokens, s.skill.tokens]),
  );
  const rows = list
    .map(
      (r) =>
        `<tr><td>${esc(r.manifest.startedAt?.slice(0, 16).replace("T", " ") ?? basename(r.dir))}<br><code>${esc(r.manifest.skillSha256?.slice(0, 10) ?? "unrecorded")}</code></td><td>${bar(r.baseline.points, r.skill.points, r.skill.max)}</td><td>${bar(r.baseline.tokens, r.skill.tokens, tokenMax)}</td><td>${signed(r.skill.points - r.baseline.points)}</td></tr>`,
    )
    .join("");
  return `<h2>Run history</h2><p>${comparison}</p>${evolution(list)}<table><thead><tr><th>UTC · skill hash</th><th>Points / ${run.skill.max}</th><th>Tokens</th><th>Δ pts</th></tr></thead><tbody>${rows}</tbody></table>${versions(list)}`;
}
function measureRow(name: string, x: number, y: number) {
  return `<tr><td>${name}</td><td>${number.format(x)}</td><td>${number.format(y)}</td><td>${signed(y - x)}</td></tr>`;
}
function usageRows(run: Run, keys: Array<string>, key?: string) {
  const a = key ? run.scores[key].baseline.usage : null,
    b = key ? run.scores[key].skill.usage : null;
  let rows =
    measureRow(
      "Tokens",
      a?.tokens ?? run.baseline.tokens,
      b?.tokens ?? run.skill.tokens,
    ) +
    measureRow(
      "Turns",
      a?.turns ?? run.baseline.turns,
      b?.turns ?? run.skill.turns,
    );
  const usages = keys.flatMap((k) =>
    labels.map((arm) => run.scores[k][arm].usage),
  );
  if (usages.every((usage) => usage.elapsedMs !== undefined))
    rows += measureRow(
      "Seconds",
      Math.round((a?.elapsedMs ?? run.baseline.time) / 1000),
      Math.round((b?.elapsedMs ?? run.skill.time) / 1000),
    );
  return rows + costRow(run, keys, usages);
}
function costRow(run: Run, keys: Array<string>, usages: Array<Usage>) {
  if (usages.some((usage) => usage.costUsd === undefined)) return "";
  const cost = (arm: Arm) =>
    keys.reduce(
      (total, k) => total + (run.scores[k][arm].usage.costUsd ?? 0),
      0,
    );
  return measureRow("Pi estimate (USD)", cost("baseline"), cost("skill"));
}
const roles = ["implementation", "test", "protected"] as const;
const lineMetrics = ["added", "removed"] as const;
type Edits = NonNullable<ReturnType<typeof readChanges>>;
function lineRows(edits: Edits, skill: Skill, role: (typeof roles)[number]) {
  const count = (arm: Arm, metric: (typeof lineMetrics)[number]) =>
    edits[arm].reduce((n, c) => n + (c.role === role ? c[metric] : 0), 0);
  return lineMetrics
    .map((metric) => {
      const x = count("baseline", metric),
        y = count("skill", metric);
      if (
        role === "test" ||
        x + y ||
        (role === "implementation" && skill === "coding")
      )
        return measureRow(role + " lines " + metric, x, y);
      return "";
    })
    .join("");
}
function editRows(run: Run, keys: Array<string>) {
  const { skill } = run.manifest;
  if (skill === "architecture") return "";
  const pairs = keys.map((k) => readChanges(run.dir, k));
  if (!pairs.every((p) => p !== null)) return "";
  const changes = (arm: Arm) =>
    pairs.flatMap((p) => p[arm]).filter((c) => c.patch);
  const edits = { baseline: changes("baseline"), skill: changes("skill") };
  return (
    measureRow("Files changed", edits.baseline.length, edits.skill.length) +
    roles.map((role) => lineRows(edits, skill, role)).join("")
  );
}
function metrics(run: Run, key?: string) {
  const keys = key ? [key] : run.done;
  const rows = usageRows(run, keys, key) + editRows(run, keys);
  return `<table><thead><tr><th>Measure</th><th>No skill</th><th>With skill</th><th>Δ</th></tr></thead><tbody>${rows}</tbody></table>`;
}
function detail(run: Run, key: string) {
  const p = run.scores[key];
  const after = checkResults(p.skill);
  const cell = (value: string) =>
    `<td class="${value === "Fail" ? "minus" : ""}">${value}</td>`;
  const rows = [...checkResults(p.baseline)]
    .map(
      ([name, value]) =>
        `<tr><td>${esc(name)}</td>${cell(value)}${cell(after.get(name) ?? "—")}</tr>`,
    )
    .join("");
  const invalid = labels
    .map((l) =>
      p[l].invalidEdits?.length
        ? `<p class="minus">${arms[l]} scored zero for protected edits: ${esc(p[l].invalidEdits!.join(", "))}</p>`
        : "",
    )
    .join("");
  const task = join(run.dir, key, "baseline", "task.txt");
  return `<section id="${esc(key)}"><h2>${esc(key)} <small>No skill ${p.baseline.score}/${p.baseline.possible} · With skill ${p.skill.score}/${p.skill.possible}</small></h2><code>${esc(run.manifest.projects[key])}</code>
 ${existsSync(task) ? "<details><summary>Task</summary><p>" + esc(readFileSync(task, "utf8")) + "</p></details>" : ""}
 ${invalid}<table><thead><tr><th>Acceptance check</th><th>No skill</th><th>With skill</th></tr></thead><tbody>${rows}</tbody></table>
 ${run.manifest.skill === "testing-quality" ? reviewDetail(run.dir, key) : ""}${metrics(run, key)}${run.manifest.skill !== "architecture" ? codingSection(readChanges(run.dir, key)) : ""}</section>`;
}
function defectMatrix(run: Run) {
  const dots = (arm: Arm, key: string) => {
    const s = run.scores[key][arm],
      d = s.details;
    if (!("mutants" in d)) return "";
    return d.mutants
      .map((m, i) => {
        const label = "labels" in d ? d.labels[i] : "Defect " + (i + 1);
        const caught =
          !s.invalidEdits?.length &&
          d.correctImplementation.pass &&
          !m.pass &&
          m.stage === "run";
        return `<span title="${esc(label)}" class="${caught ? arm : "miss"}">${caught ? "✓" : "×"}</span>`;
      })
      .join("");
  };
  const rows = run.done
    .map(
      (key) =>
        `<tr><td><a href="#${esc(key)}">${esc(key)}</a></td>${labels.map((a) => `<td><div class="faults" aria-label="${run.scores[key][a].score} of ${run.scores[key][a].possible} detected">${dots(a, key)}</div></td>`).join("")}</tr>`,
    )
    .join("");
  return `<table class="matrix"><thead><tr><th>Case</th><th>No skill</th><th>With skill</th></tr></thead><tbody>${rows}</tbody></table>`;
}
function testQuality(run: Run) {
  const fraction = (n: number, d: number) =>
    `${n}/${d} (${((100 * n) / d).toFixed(1)}%)`;
  const row = (name: string, cell: (arm: Arm) => string) =>
    `<tr><td>${esc(name)}</td><td>${cell("baseline")}</td><td>${cell("skill")}</td></tr>`;
  const all = row("Total detected", (a) => fraction(run[a].points, run[a].max));
  const variants = run.done.filter(
    (k) => "alternative" in run.scores[k].baseline.details,
  );
  const valid = variants.length
    ? row("Valid variations accepted", (a) =>
        fraction(
          variants.filter((k) => {
            const d = run.scores[k][a].details;
            return (
              "alternative" in d &&
              d.alternative.pass &&
              d.correctImplementation.pass
            );
          }).length,
          variants.length,
        ),
      )
    : "";
  return `<h2>Regression coverage</h2><p>Each point represents a seeded defect caught at runtime by tests that pass on the reference. This measures fault detection, not source-line coverage. A valid variation checks for brittle assertions, not all forms of overtesting.</p>${defectMatrix(run)}<p>✓ detected · × missed. Each row follows the defect order in the case details.</p><table><thead><tr><th>Automated checks</th><th>No skill</th><th>With skill</th></tr></thead><tbody>${all}${valid}</tbody></table>${reviewSummary(run.dir, run.done)}`;
}
function lead(a: number, b: number) {
  if (b === a) return "Equal scores";
  return b > a ? "With skill leads" : "No skill leads";
}
function scoreSummary(run: Run) {
  const { baseline: a, skill: b, done, scores } = run;
  const wins = done.filter(
    (k) => scores[k].skill.score > scores[k].baseline.score,
  ).length;
  const losses = done.filter(
    (k) => scores[k].skill.score < scores[k].baseline.score,
  ).length;
  const cost =
    b.tokens === a.tokens
      ? "Token use was equal."
      : `With skill used ${number.format(Math.abs(b.tokens - a.tokens))} ${b.tokens > a.tokens ? "more" : "fewer"} tokens.`;
  return `<p>${done.length} ${done.length === 1 ? "pair" : "pairs"} · With skill: ${wins} won, ${done.length - wins - losses} tied, ${losses} lost. ${cost}</p>`;
}
function overview(run: Run) {
  const { baseline: a, skill: b, done, keys } = run;
  const pending = keys.filter((k) => !done.includes(k));
  const title = pending.length ? "Incomplete run" : lead(a.points, b.points);
  const status = pending.length
    ? `<p>Not scored: ${esc(pending.join(", "))}.</p>`
    : "";
  return `<h1>${title}</h1>
 ${status}
 ${done.length ? completedOverview(run, !pending.length) : ""}`;
}
function completedOverview(run: Run, complete: boolean) {
  const { baseline: a, skill: b } = run;
  const quality = run.manifest.skill === "testing-quality";
  return `${scoreSummary(run)}
 <div class="legend"><span>No skill</span><span>With skill</span></div>
 <div class="grid"><div><h2>${quality ? "Defects detected" : "Points"} / ${b.max}</h2>${bar(a.points, b.points, b.max)}</div><div><h2>Reported tokens</h2>${bar(a.tokens, b.tokens)}</div></div>
 ${quality ? testQuality(run) : ""}${complete ? trend(run) : ""}<h2>Effort and scope</h2>${metrics(run)}<p>Δ = with skill minus no skill. Pi cost uses reported usage pricing, not an invoice. Seconds measure model sessions, not grading. Size and time do not determine the winner.</p>`;
}
function reproduce(run: Run) {
  const m = run.manifest;
  const quote = (s: string) => "'" + s.replaceAll("'", "'\\''") + "'";
  const suite =
    run.keys.join(",") === qualityCases.join(",")
      ? "quality"
      : run.keys.join(",") === "producerFlow,channelFlow"
        ? "hard"
        : run.keys.length === 1
          ? run.keys[0]
          : null;
  const command = [
    "npm run eval -- run",
    quote(m.skill),
    suite ? "--case " + quote(suite) : "",
    "--model",
    quote(m.model),
    "--thinking",
    quote(m.thinking),
    "--timeout",
    String(m.timeout ?? 600),
    '--out "$RESULTS/$(date -u +%Y%m%dT%H%M%SZ)"',
  ]
    .filter(Boolean)
    .join(" ");
  return `<details><summary>Reproduction settings</summary><p>Use the matching runner revision in a disposable environment. Set RESULTS to the parent directory of this run. The command starts fresh model calls. Output can vary.</p><pre>${esc(command)}</pre><p>To rescore the saved answers without new calls, set RUN to this directory.</p><pre>npm run eval -- replay "$RUN"</pre><pre>${esc(JSON.stringify(m, null, 2))}</pre></details>`;
}
export function writeReport(directory: string) {
  const dir = resolve(directory),
    run = load(dir),
    m = run.manifest;
  const review = join(dir, "review.txt");
  const path = join(dir, "report.html");
  const content = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(m.skill)} · Skill comparison</title><style>${style}</style><main><header><strong>${esc(m.skill)} / Paired evaluation</strong><small>${esc(m.model)} · ${esc(m.thinking)}</small></header>
 ${overview(run)}${existsSync(review) ? "<h2>Agent review</h2><p class='review'>" + esc(readFileSync(review, "utf8")) + "</p>" : ""}
 ${run.done.map((k) => detail(run, k)).join("")}
 ${reproduce(run)}</main></html>`;
  writeFileSync(path, content);
  return path;
}
if (import.meta.main) {
  if (process.argv.length !== 3)
    throw new Error("Usage: npm run eval:report -- RUN_DIR");
  console.log(writeReport(process.argv[2]));
}
