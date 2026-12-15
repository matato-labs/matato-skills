import { readFileSync, writeFileSync } from "node:fs";
import { Type, type Static } from "typebox";
import { Value } from "typebox/value";
import { renderLanguage, term } from "./language.ts";
import { escape, label, renderFilters } from "./report.ts";
import { cell, scenario, renderTree } from "./tree.ts";

const context = { name: label, terms: Type.Optional(Type.Array(term)) };
const matrix = Type.Object({
  ...context,
  axis: label,
  columns: Type.Array(label, { minItems: 1, uniqueItems: true }),
  rows: Type.Array(
    Type.Object({
      state: label,
      cells: Type.Array(cell, { minItems: 1 }),
    }),
    { minItems: 1 },
  ),
  scenarios: Type.Optional(Type.Never()),
});
const model = Type.Union([
  Type.Object({
    ...context,
    scenarios: Type.Array(scenario, { minItems: 1 }),
    rows: Type.Optional(Type.Never()),
  }),
  matrix,
]);
const report = Type.Object({
  title: label,
  scope: label,
  models: Type.Array(model, { minItems: 1 }),
});
const template = readFileSync(
  new URL("template.html", import.meta.url),
  "utf8",
);

function fromMatrix({ name, columns, rows }: Static<typeof matrix>) {
  const seen = new Set<string>();
  return rows.flatMap(({ state, cells }) => {
    if (seen.has(state)) throw new Error(`${name}: duplicate state ${state}`);
    seen.add(state);
    if (cells.length !== columns.length)
      throw new Error(`${name}: ${state} needs ${columns.length} cells`);
    return cells.map((item, i) => ({ ...item, path: [state, columns[i]] }));
  });
}

export function render(input: string) {
  const data: Static<typeof report> = JSON.parse(input);
  Value.Assert(report, data);
  const models = data.models.map((item) => ({
    name: item.name,
    scenarios: item.scenarios ?? fromMatrix(item),
  }));
  const filters = renderFilters(
    {
      all: "All outcomes",
      covered: "Covered",
      gap: "Not covered",
      uncertain: "Uncertain",
      unreachable: "Unreachable",
    },
    models.flatMap((item) => item.scenarios.map((entry) => entry.status)),
  );
  const values = new Map([
    ["title", escape(data.title)],
    ["scope", escape(data.scope)],
    ["language", renderLanguage(data.models)],
    ["filters", filters],
    [
      "models",
      models
        .map((item, i) => renderTree(item.name, item.scenarios, i))
        .join(""),
    ],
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
