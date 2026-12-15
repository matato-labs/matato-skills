import { expect, test } from "bun:test";
import { render } from "./render.ts";

const cell = {
  status: "gap",
  outcome: "Pending",
  source: "orders.ts:4",
  evidence: "orders.feature:9",
  note: "Retry once",
};
const model = {
  name: "Refund",
  axis: "Order",
  columns: ["Timeout"],
  rows: [{ state: "Paid", cells: [cell] }],
};
const report = { title: "Orders", scope: "Local", models: [model] };

test("maps each combination to a unique scenario panel and counts verdicts separately", () => {
  const statuses = ["gap", "covered", "unreachable", "uncertain"];
  const rows = statuses.map((status) => ({
    state: status,
    cells: [{ ...cell, status }],
  }));
  const html = render(
    JSON.stringify({
      ...report,
      models: [model, { ...model, name: "Cancel", rows }],
    }),
  );
  expect(html).toContain("All cells <b>5");
  expect(html).toContain("Gaps <b>2");
  expect(html).toContain("Covered <b>1");
  expect(html).toContain("Unreachable <b>1");
  expect(html).toContain("Uncertain <b>1");
  const controls = Array.from(
    html.matchAll(/aria-controls="([^"]+)"/g),
    (match) => match[1],
  );
  expect(new Set(controls).size).toBe(5);
  for (const id of controls)
    expect(html).toContain(`<aside id="${id}" hidden>`);
  expect(html).toContain("Paid × Timeout → Pending");
  expect(html).toContain(cell.note);
  expect(html).not.toContain(cell.source);
  expect(html).not.toContain(cell.evidence);
});

const term = {
  production: "refundPending",
  bdd: "awaiting refund",
  status: "alias",
  note: "The refund has not settled.",
  source: cell.source,
  evidence: cell.evidence,
};

test("separates language gaps from state gaps and preserves aliases by context", () => {
  const terms = [
    term,
    { ...term, status: "aligned", bdd: "refund pending" },
    { ...term, status: "conflict" },
    { ...term, status: "ambiguous" },
    { ...term, status: "codeOnly", bdd: null },
    { ...term, status: "bddOnly", production: null },
    { ...term, status: "uncertain" },
  ];
  const models = [
    { ...model, terms },
    { ...model, name: "Dispute", terms: [term] },
  ];
  const html = render(JSON.stringify({ ...report, models }));
  for (const count of [
    "All terms <b>8",
    "Aligned <b>1",
    "Aliases <b>2",
    "Gaps <b>4",
    "Uncertain <b>1",
    "All cells <b>2",
    "Gaps <b>2",
  ]) {
    expect(html).toContain(count);
  }
  expect(html).toContain(term.production);
  expect(html).toContain(term.bdd);
  expect(html).toContain(term.note);
  expect(html).not.toContain(term.source);
  expect(html).not.toContain(term.evidence);
});

test("escapes domain terms and keeps older state reports usable", () => {
  const terms = [
    { ...term, production: "<script>", bdd: "<b>", note: "A & B" },
  ];
  const html = render(
    JSON.stringify({ ...report, models: [{ ...model, terms }] }),
  );
  expect(html).toContain("&lt;script&gt;");
  expect(html).toContain("&lt;b&gt;");
  expect(html).toContain("A &amp; B");
  expect(render(JSON.stringify(report))).not.toContain("Ubiquitous language");
});

test("requires a missing counterpart for one-sided terms", () => {
  for (const change of [
    { status: "bddOnly" },
    { status: "codeOnly" },
    { bdd: null },
  ]) {
    const models = [{ ...model, terms: [{ ...term, ...change }] }];
    expect(() => render(JSON.stringify({ ...report, models }))).toThrow();
  }
});

test("preserves multiline scenarios", () => {
  const note = "Given no stock\n  When I order\n  Then reject";
  const rows = [{ state: "Paid", cells: [{ ...cell, note }] }];
  const html = render(
    JSON.stringify({ ...report, models: [{ ...model, rows }] }),
  );
  expect(html).toContain(`${note}</p>`);
  expect(html).toContain("white-space: pre-wrap");
});

test("rejects incomplete or ambiguous matrices instead of guessing coverage", () => {
  for (const change of [
    { columns: ["Timeout", "Offline"] },
    { columns: ["A", "A"], rows: [{ state: "Paid", cells: [cell, cell] }] },
    { rows: [...model.rows, ...model.rows] },
    { rows: [] },
    { rows: [{ state: "Paid", cells: [{ ...cell, source: " " }] }] },
  ]) {
    expect(() =>
      render(JSON.stringify({ ...report, models: [{ ...model, ...change }] })),
    ).toThrow();
  }
});

test("renders untrusted notes as text and omits unused filters", () => {
  const rows = [
    {
      state: "Paid",
      cells: [{ ...cell, note: "<script>bad()</script> & {{scope}}" }],
    },
  ];
  const html = render(
    JSON.stringify({ ...report, models: [{ ...model, rows }] }),
  );
  expect(html).toContain("&lt;script&gt;bad()&lt;/script&gt; &amp; {{scope}}");
  expect(html).not.toContain('value="uncertain"');
});
