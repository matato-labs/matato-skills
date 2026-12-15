import { readFileSync, writeFileSync } from "node:fs";
import { Type, type Static } from "typebox";
import { Value } from "typebox/value";

const label = Type.String({ pattern: "\\S" });
const branch = Type.Object({
  when: label,
  then: label,
  status: Type.Union([
    Type.Literal("covered"),
    Type.Literal("gap"),
    Type.Literal("uncertain"),
  ]),
  source: label,
  evidence: label,
  note: label,
});
const flow = Type.Object({
  name: label,
  entry: label,
  branches: Type.Array(branch, { minItems: 1 }),
});
const report = Type.Object({
  title: label,
  scope: label,
  flows: Type.Array(flow, { minItems: 1 }),
});

const template = readFileSync(
  new URL("template.html", import.meta.url),
  "utf8",
);
const escape = (text: string) =>
  text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

function renderBranch(item: Static<typeof branch>) {
  const { status, when, then, source, evidence, note } = item;
  const captions = {
    covered: "Assertion",
    gap: "Suggested scenario",
    uncertain: "Verify",
  };
  return `<details data-status="${status}">
    <summary><span>${escape(when)}</span><span>${escape(then)}</span><b>${status}</b></summary>
    <div class="proof"><strong>${captions[status]}</strong>
    <p>${escape(note)}</p><code>${escape(source)}</code><div>${escape(evidence)}</div></div>
  </details>`;
}

function renderFlow(item: Static<typeof flow>) {
  return `<section><h2>${escape(item.name)}</h2><div class="tree">
    <strong>${escape(item.entry)}</strong>
    <div>${item.branches.map(renderBranch).join("")}</div></div></section>`;
}

export function render(input: string) {
  const data: Static<typeof report> = JSON.parse(input);
  Value.Assert(report, data);
  const branches = data.flows.flatMap((item) => item.branches);
  const labels = {
    all: "All branches",
    gap: "Gaps",
    uncertain: "Uncertain",
    covered: "Covered",
  };
  const filters = Object.entries(labels).map(([status, name]) => {
    const count = branches.filter(
      (item) => status === "all" || item.status === status,
    ).length;
    if (!count) return "";
    return `<button value="${status}" aria-pressed="${status === "all"}">${name} <b>${count}</b></button>`;
  });
  const values = new Map([
    ["title", escape(data.title)],
    ["scope", escape(data.scope)],
    ["filters", filters.join("")],
    ["graphs", data.flows.map(renderFlow).join("")],
  ]);
  return template.replace(
    /{{(\w+)}}/g,
    (token, key: string) => values.get(key) ?? token,
  );
}

if (import.meta.main) {
  const [input, output] = process.argv.slice(2);
  if (!input || !output)
    throw new Error("Usage: bun render.ts review.json review.html");
  writeFileSync(output, render(readFileSync(input, "utf8")), { flag: "wx" });
  console.log(output);
}
