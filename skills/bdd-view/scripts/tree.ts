import { Type, type Static } from "typebox";
import { escape, label, review } from "./report.ts";

export const cell = Type.Object({
  status: Type.Union([
    Type.Literal("covered"),
    Type.Literal("gap"),
    Type.Literal("uncertain"),
    Type.Literal("unreachable"),
  ]),
  outcome: label,
  ...review,
});
export const scenario = Type.Object({
  ...cell.properties,
  path: Type.Array(label, { minItems: 1 }),
});

type Scenario = Static<typeof scenario>;
type Status = Scenario["status"];
type Node = { name: string; children: Map<string, Node>; leaf?: Scenario };
const captions = {
  covered: "Assertion",
  gap: "Suggested scenario",
  uncertain: "Verify",
  unreachable: "Constraint",
};
const icons = { covered: "✓", gap: "×", uncertain: "?", unreachable: "∅" };

function insert(root: Node, item: Scenario) {
  let node = root;
  for (const name of item.path) {
    if (node.leaf)
      throw new Error(
        `Extend the terminal path: ${node.leaf.path.join(" → ")}`,
      );
    if (!node.children.has(name))
      node.children.set(name, { name, children: new Map() });
    node = node.children.get(name)!;
  }
  if (node.leaf || node.children.size)
    throw new Error(`Duplicate or incomplete path: ${item.path.join(" → ")}`);
  node.leaf = item;
}

function renderLeaf(item: Scenario, id: string, panels: Array<string>) {
  const { status, path, outcome, note } = item;
  const title = escape([...path, outcome].join(" → "));
  panels.push(`<aside id="${id}" data-status="${status}" hidden><strong>${title}</strong>
    <p><b>${captions[status]}:</b> ${escape(note)}</p></aside>`);
  return `<button class="leaf" aria-expanded="false" aria-controls="${id}" data-status="${status}">
    <span aria-label="${status}">${icons[status]}</span><b>${escape(path.at(-1)!)}</b><span>${escape(outcome)}</span></button>`;
}

type Counts = Record<Status, number>;
function summary({ covered, gap, uncertain, unreachable }: Counts) {
  const total = covered + gap + uncertain;
  if (!total)
    return { status: "unreachable", title: `${unreachable} unreachable` };
  const title = `${covered}/${total} covered`;
  if (covered === total) return { status: "covered", title };
  if (gap === total) return { status: "gap", title };
  if (uncertain)
    return { status: "uncertain", title: `${title} · ${uncertain} uncertain` };
  return { status: "partial", title };
}

function renderNode(
  node: Node,
  id: string,
  panels: Array<string>,
): { html: string; counts: Counts } {
  const counts = { covered: 0, gap: 0, uncertain: 0, unreachable: 0 };
  if (node.leaf) {
    counts[node.leaf.status]++;
    return {
      html: `<div class="row">${renderLeaf(node.leaf, id, panels)}</div>`,
      counts,
    };
  }
  const children = Array.from(node.children.values(), (child, i) => {
    const result = renderNode(child, `${id}n${i}`, panels);
    counts.covered += result.counts.covered;
    counts.gap += result.counts.gap;
    counts.uncertain += result.counts.uncertain;
    counts.unreachable += result.counts.unreachable;
    return result.html;
  });
  const { status, title } = summary(counts);
  const html = `<div class="row"><button class="branch" data-status="${status}" aria-expanded="true" aria-controls="${id}">${escape(node.name)}<small>${title}</small></button>
    <div class="children" id="${id}">${children.join("")}</div></div>`;
  return { html, counts };
}

export function renderTree(
  name: string,
  scenarios: Array<Scenario>,
  index: number,
) {
  const root: Node = { name, children: new Map() };
  for (const item of scenarios) insert(root, item);
  const panels: Array<string> = [];
  const { html } = renderNode(root, `tree${index}`, panels);
  const depth = Math.max(...scenarios.map((item) => item.path.length));
  return `<section><h2>${escape(name)}</h2><div class="scroll"><div class="tree" style="--levels:${depth}">
    <svg aria-hidden="true"></svg>${html}</div></div><div aria-live="polite">${panels.join("")}</div></section>`;
}
