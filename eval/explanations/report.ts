import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  checks,
  rank,
  skills,
  type Review,
  type Result,
  type Trial,
} from "./score.ts";
const dir = process.argv[2];
if (!dir) throw new Error("Pass the reviewed results directory");
const read = (file: string) => readFileSync(join(dir, file), "utf8");
const reviews: Record<string, Review> = JSON.parse(read("reviews.json"));
const escape = (s: string) => Bun.escapeHTML(s);
function load(id: string, skill: string): Trial {
  const file = `${id}.${skill}.json`,
    raw = read(file);
  const hash = new Bun.CryptoHasher("sha256").update(raw).digest("hex");
  const review = reviews[hash];
  const result: Result = JSON.parse(raw);
  if (!review || result.id !== id || result.skill !== skill)
    throw new Error(`Missing or mismatched review: ${file} ${hash}`);
  return { ...result, ...review, file };
}
const rows = Object.keys(checks).flatMap((id) =>
  skills.map((skill) => load(id, skill)),
);
const totals = rank(rows);
const leaders = totals.filter((t) => t.score === totals[0].score);
const heading = leaders.length === 1 ? "First choice" : "Tied for first";
const money = (n: number) => `$${n.toFixed(4)}`;
const count = (n: number) => n.toLocaleString("en-US");
const bars = totals
  .map(
    (t) =>
      `<div class="bar${leaders.includes(t) ? " leader" : ""}"><b>${t.skill}</b><div><i style="width:${t.score}%"></i></div><strong>${t.score.toFixed(1)}</strong><span>${count(t.tokens)}</span><span>${money(t.cost)}</span></div>`,
  )
  .join("");
const table = totals
  .map(
    (t) =>
      `<tr><th>${t.skill}</th>${[t.facts, t.language, t.reading, 4 * t.efficiency, 4 * t.price].map((n) => `<td>${n.toFixed(2)}</td>`).join("")}<td>${count(t.input)}</td><td>${count(t.cached)}</td><td>${count(t.output)}</td></tr>`,
  )
  .join("");
const style = `body{max-width:980px;margin:auto;color:var(--foreground,#202d38);font:15px/1.5 var(--font-sans,system-ui);font-variant-numeric:tabular-nums}h2{font-size:20px;letter-spacing:-.4px;margin:20px 0 6px}p{margin:6px 0 12px}.bar{display:grid;grid-template-columns:6em 1fr 3em 4.5em 5em;gap:8px;align-items:center;text-align:right;padding:6px 0}.bar>*:first-child{text-align:left}.bar div{background:var(--secondary,#e8edee);border-radius:4px}i{display:block;height:12px;background:var(--chart-2,#6d859d);border-radius:4px}.bar.leader i{background:var(--success,#007965)}small,header{font-size:13px;color:var(--muted-foreground,#526576)}.scroll{overflow:auto}table{width:100%;border-collapse:collapse;font-size:13px;white-space:nowrap}th,td{text-align:right;padding:7px 5px;border-bottom:1px solid var(--border,#cedadd)}th:first-child{text-align:left}details{border-top:1px solid var(--border,#cedadd);padding:10px 0}summary{cursor:pointer;overflow-wrap:anywhere}pre{white-space:pre-wrap;overflow-wrap:anywhere;font:13px/1.6 var(--font-mono,monospace)}img{display:block;max-width:100%;margin:auto}section{margin:24px 0} @media(max-width:500px){.bar{font-size:12px;gap:4px;grid-template-columns:5.7em 1fr 2.8em 3.8em 4.6em}}`;
const top = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Matato · Explanation skill comparison</title><style>${style}</style><body><header>MATATO &nbsp; / &nbsp; 3 questions · 9 answers · ${escape(rows[0].model)}</header>
<section><div class="bar"><b>Skill</b><span></span><b>/100</b><b>Tokens</b><b>Est. USD</b></div>${bars}</section>
<h2>Ratings out of 4 and token breakdown</h2><div class="scroll"><table><thead><tr><th>Skill</th><th>Facts</th><th>Language</th><th>Reading</th><th>Tokens</th><th>Cost</th><th>Input</th><th>Cache</th><th>Output</th></tr></thead><tbody>${table}</tbody></table></div>`;
function answer(t: Trial) {
  const images = Array.from(t.answer.matchAll(/```mermaid/g), (_, i) => {
    const file = join(dir, `${t.file}.${i}.png`);
    return existsSync(file)
      ? `<details><summary>Rendered diagram ${i + 1}</summary><img loading="lazy" alt="Diagram ${i + 1}; source in the answer below" src="data:image/png;base64,${readFileSync(file).toString("base64")}"></details>`
      : "<p>Preview unavailable. See Mermaid source below.</p>";
  });
  return `<details><summary><b>${t.skill}</b> · ${t.facts}/${t.language}/${t.reading} · ${count(t.usage.totalTokens)} tokens · ${money(t.usage.cost.total)}<br>${escape(t.note)}</summary>${images.join("")}<pre>${escape(t.answer)}</pre></details>`;
}
const cases = Object.entries(checks).map(([id, facts], index) => {
  const group = rows.filter((t) => t.id === id);
  return `<section><h2>${index + 1}. ${escape(group[0].question)}</h2><p><small>Check for: ${facts.join(" · ")}</small></p>${group.map(answer).join("")}</section>`;
});
const method = `<h2>How to read the scores</h2><p>Each question counts equally. Ratings show facts, language and reading in that order. The reviewer gave one point per listed fact (40% overall). Language (20%) rewards direct verbs, familiar wording, consistent terms and concise sentences. Reading (20%) rewards an early answer, distinct groups, no redundant walkthrough and diagrams readable at about 800 px without zoom.</p><p>Total tokens and estimated USD each count for 10%. Each efficiency rating is 4 × lowest total ÷ skill total. Input, cache and output are Pi counts for all three calls per skill. USD is Pi’s estimate, not an invoice. Cost and tokens overlap. Ratings reflect one reviewer, not a user study.</p><p>Pi ${escape(rows[0].pi)}, medium thinking. Source and skill text pinned to ${escape(rows[0].revision)}. Each call had the same numbered source for its question, plus the skill and its direct references. No tools, delegation or history. This tests explanations, not discovery or full workflow cost. One generation per cell. Replaying saved answers and hash-linked reviews produces the same scores; new model calls can differ.</p>`;
const verdict = `<h2>${heading}: ${leaders.map((t) => t.skill).join(", ")}</h2><p>${escape(read("verdict.txt"))}</p>`;
const save = (name: string, html: string) =>
  writeFileSync(join(dir, name), html + "</body></html>");
save("summary.html", top + verdict);
save(
  "report.html",
  top +
    verdict +
    method +
    "<h2>Original answers</h2><p>Expand a row for the full response and any saved diagram previews.</p>" +
    cases.join(""),
);
console.table(totals);
