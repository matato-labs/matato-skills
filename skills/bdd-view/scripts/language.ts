import { Type, type Static } from "typebox";

import { escape, label, renderFilters, review } from "./report.ts";

export const term = Type.Union([
  Type.Object({
    ...review,
    production: label,
    bdd: label,
    status: Type.Union([
      Type.Literal("aligned"),
      Type.Literal("alias"),
      Type.Literal("ambiguous"),
      Type.Literal("conflict"),
      Type.Literal("uncertain"),
    ]),
  }),
  Type.Object({
    ...review,
    production: label,
    bdd: Type.Null(),
    status: Type.Literal("codeOnly"),
  }),
  Type.Object({
    ...review,
    production: Type.Null(),
    bdd: label,
    status: Type.Literal("bddOnly"),
  }),
]);

type Term = Static<typeof term>;
type Context = { name: string; terms?: Array<Term> };
const verdicts = {
  aligned: ["aligned", "Aligned"],
  alias: ["alias", "Alias"],
  ambiguous: ["gap", "Ambiguous"],
  conflict: ["gap", "Conflict"],
  codeOnly: ["gap", "Not in Gherkin"],
  bddOnly: ["gap", "BDD only"],
  uncertain: ["uncertain", "Uncertain"],
} as const;

function renderTerm(item: Term) {
  const [group, verdict] = verdicts[item.status];
  return `<li data-group="${group}">
    <div><small>Production</small><code>${escape(item.production ?? "Not named")}</code></div>
    <div><small>BDD</small>${escape(item.bdd ?? "Not named")}</div>
    <div><b>${verdict}</b> ${escape(item.note)}</div>
  </li>`;
}

function renderContext({ name, terms }: Context) {
  if (!terms?.length) return "";
  return `<section><h2>${escape(name)}</h2><ul>${terms.map(renderTerm).join("")}</ul></section>`;
}

export function renderLanguage(models: Array<Context>) {
  const terms = models.flatMap((item) => item.terms ?? []);
  if (!terms.length) return "";
  const labels = {
    all: "All terms",
    gap: "Gaps",
    aligned: "Aligned",
    alias: "Aliases",
    uncertain: "Uncertain",
  };
  const filters = renderFilters(
    labels,
    terms.map((item) => verdicts[item.status][0]),
  );
  return `<nav id="views" aria-label="Report view">
    <button aria-controls="states" aria-pressed="true">State coverage</button>
    <button aria-controls="language" aria-pressed="false">Ubiquitous language</button>
  </nav>
  <div id="language" hidden>
    <nav aria-label="Filter terms">${filters}</nav>
    <div class="headings"><strong>Production</strong><strong>BDD</strong><strong>Meaning and alignment</strong></div>
    ${models.map(renderContext).join("")}
  </div>`;
}
