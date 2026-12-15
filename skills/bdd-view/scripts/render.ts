import { readFileSync, writeFileSync } from "node:fs";
import { Type, type Static } from "typebox";
import { Value } from "typebox/value";

const label = Type.String({ pattern: "\\S" });
const status = Type.Union([
  Type.Literal("covered"),
  Type.Literal("gap"),
  Type.Literal("uncertain"),
  Type.Literal("unreachable"),
]);
const cell = Type.Object({
  status,
  outcome: label,
  source: label,
  evidence: label,
  note: label,
});
const row = Type.Object({
  state: label,
  cells: Type.Array(cell, { minItems: 1 }),
});
const model = Type.Object({
  name: label,
  axis: label,
  columns: Type.Array(label, { minItems: 1, uniqueItems: true }),
  rows: Type.Array(row, { minItems: 1 }),
});
const report = Type.Object({
  title: label,
  scope: label,
  models: Type.Array(model, { minItems: 1 }),
});
const template = readFileSync(
  new URL("template.html", import.meta.url),
  "utf8",
);
const escape = (value: string) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
const captions = {
  covered: "Assertion",
  gap: "Suggested scenario",
  uncertain: "Verify",
  unreachable: "Constraint",
};

function renderCell(item: Static<typeof cell>, key: string, context: string) {
  const { status, outcome, source, evidence, note } = item;
  return {
    button: `<td><button data-status="${status}" aria-expanded="false" aria-controls="${key}"><b>${status}</b>${escape(outcome)}</button></td>`,
    detail: `<aside id="${key}" hidden><strong>${escape(context)} → ${escape(outcome)}</strong>
      <p><b>${captions[status]}:</b> ${escape(note)}</p><code>${escape(source)}</code><div>${escape(evidence)}</div></aside>`,
  };
}

function renderModel(item: Static<typeof model>, index: number) {
  const { name, axis, columns, rows } = item;
  const seen = new Set<string>();
  const details: Array<string> = [];
  const body = rows.map(({ state, cells }, r) => {
    if (seen.has(state)) throw new Error(`${name}: duplicate state ${state}`);
    seen.add(state);
    if (cells.length !== columns.length)
      throw new Error(`${name}: ${state} needs ${columns.length} cells`);
    const buttons = cells.map((entry, c) => {
      const result = renderCell(
        entry,
        `cell${index}r${r}c${c}`,
        `${state} × ${columns[c]}`,
      );
      details.push(result.detail);
      return result.button;
    });
    return `<tr><th scope="row">${escape(state)}</th>${buttons.join("")}</tr>`;
  });
  const headers = [axis, ...columns].map(
    (heading) => `<th scope="col">${escape(heading)}</th>`,
  );
  return `<section><h2 id="model${index}">${escape(name)}</h2><div class="scroll"><table aria-labelledby="model${index}">
    <thead><tr>${headers.join("")}</tr></thead><tbody>${body.join("")}</tbody></table></div>${details.join("")}</section>`;
}

export function render(input: string) {
  const data: Static<typeof report> = JSON.parse(input);
  Value.Assert(report, data);
  const cells = data.models.flatMap((item) =>
    item.rows.flatMap((entry) => entry.cells),
  );
  const labels = {
    all: "All cells",
    gap: "Gaps",
    covered: "Covered",
    uncertain: "Uncertain",
    unreachable: "Unreachable",
  };
  const filters = Object.entries(labels).map(([key, title]) => {
    const count = cells.filter(
      (item) => key === "all" || item.status === key,
    ).length;
    if (!count) return "";
    return `<button value="${key}" aria-pressed="${key === "all"}">${title} <b>${count}</b></button>`;
  });
  const values = new Map([
    ["title", escape(data.title)],
    ["scope", escape(data.scope)],
    ["filters", filters.join("")],
    ["models", data.models.map(renderModel).join("")],
  ]);
  return template.replace(
    /{{(\w+)}}/g,
    (token, key: string) => values.get(key) ?? token,
  );
}

if (import.meta.main) {
  const [input, output] = process.argv.slice(2);
  if (!input || !output)
    throw new Error("Usage: bun render.ts states.json states.html");
  writeFileSync(output, render(readFileSync(input, "utf8")), { flag: "wx" });
  console.log(output);
}
